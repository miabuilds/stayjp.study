// Mia 的電子報(2026-12-18 起搬到 miabuilds.dev/letters;stayjp.study/letters 留轉址頁):App 開發、商業模式、旅居生活。2026-10 起。
//
//   newsletterSubscribe — 官網表單 POST {email} → newsletter_subs/{sha256(email)} 直接 active,寄歡迎信(10/20 起單一確認)
//   newsletterConfirm   — (舊)確認信裡的連結 ?t=token → active,導回 letters?subscribed=1;舊信還在別人信箱裡,保留
//   newsletterUnsub     — 每封信底部的退訂連結 ?t=token → unsubscribed(一鍵,不用登入)
//   newsletterCron      — 每小時:讀線上的 /letters/feed.json,send_at 已過、還沒寄完的那期 → 排進 mail 集合
//
// 發一期 = 寫 letters-src/<slug>.md(front matter 寫 send_at)→ node scripts/build-letters.mjs → push。
// 不用登後台、不用本機 admin 憑證:寄送狀態全在 Firestore newsletter_issues/{slug},寄過的人記在 subs.got[slug],
// 一天最多 DAILY_CAP 封(跟試用信、活動信共用 SMTP 每日額度),寄不完隔天接著寄,不會重複。
//
// 隱私:名單只有 Admin SDK 讀得到(firestore.rules 末尾全拒)。不跟 StayJP 會員名單混用 —— 會員沒同意收這種信。

import * as https from "firebase-functions/v2/https";
import * as scheduler from "firebase-functions/v2/scheduler";
import * as admin from "firebase-admin";
import crypto from "crypto";
import { db, FieldValue } from "./utils/firestore";

if (admin.apps.length === 0) admin.initializeApp();

const SITE = "https://miabuilds.dev";   // 電子報頁面、feed.json、寄信版都在這(接案站 repo 的 letters/)
const FN = "https://asia-east1-jpnote-1bdd6.cloudfunctions.net";
const CORS = [/^https:\/\/miabuilds\.dev$/, /^https:\/\/stayjp\.study$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];
const DAILY_CAP = 200;                 // SMTP 每天 300,留 100 給試用信/系統信
const REPLY_TO = "mia@miabuilds.dev";   // 2026-12-18 Cloudflare Email Routing 轉到 stayjpplan@gmail.com
// 寄件人先留 founder@stayjp.study:miabuilds.dev 還沒在 Brevo 做網域驗證,直接換會被改寫或進垃圾信。驗證好再換。
// 寄件人:founder@ 已在 Brevo 驗證(見 stayjp-domain-email)。SMTP 不認的話信會被退或改寫,上線後先用真信箱測一次確認信。
const FROM = "Mia｜一人公司實驗室 <founder@stayjp.study>";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const idOf = (email: string) => crypto.createHash("sha256").update(email).digest("hex").slice(0, 32);
const newToken = () => crypto.randomBytes(18).toString("base64url");
const twDay = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);

function shell(inner: string): string {
  return `<div style="max-width:560px;margin:0 auto;padding:24px 20px;font-family:-apple-system,'PingFang TC','Noto Sans TC',sans-serif;color:#222;line-height:1.8;font-size:16px">${inner}</div>`;
}

function page(title: string, body: string): string {
  return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="background:#faf8f4;margin:0">${shell(`<h1 style="font-size:22px">${title}</h1><p>${body}</p><p><a href="${SITE}/letters/" style="color:#c0392b">回到電子報</a></p>`)}</body></html>`;
}

// ── 訂閱 ──
export const newsletterSubscribe = https.onRequest(
  { cors: CORS, region: "asia-east1", invoker: "public", maxInstances: 3, timeoutSeconds: 15, memory: "256MiB" },
  async (req, res) => {
    if (req.method !== "POST") { res.status(405).json({ ok: false }); return; }
    const body = typeof req.body === "string" ? (() => { try { return JSON.parse(req.body); } catch { return {}; } })() : (req.body || {});
    const email = String(body.email || "").trim().toLowerCase();
    if (body.website) { res.json({ ok: true }); return; }          // 蜜罐欄位:機器人填了就假裝成功
    if (!EMAIL_RE.test(email) || email.length > 200) { res.status(400).json({ ok: false, err: "email" }); return; }
    // 2026-11-07 資安稽核:同 IP 每日最多 5 次訂閱(防拿別人信箱亂灌歡迎信);IP 只存雜湊
    const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || String(req.ip || "");
    if (ip) {
      const ipKey = crypto.createHash("sha256").update("nl:" + twDay() + ":" + ip).digest("hex").slice(0, 32);
      const ipRef = db.doc(`newsletter_meta/ip_${twDay()}_${ipKey}`);
      const allowed = await db.runTransaction(async (tx) => {
        const n = Number((await tx.get(ipRef)).data()?.n || 0);
        if (n >= 5) return false;
        tx.set(ipRef, { n: n + 1, expires_at: Date.now() + 2 * 86400e3 }, { merge: true });
        return true;
      }).catch(() => true);
      if (!allowed) { res.status(429).json({ ok: false, err: "rate_limited" }); return; }
    }

    // 來源(哪個頁面／哪個活動帶來的):是訪客端送來的字,只收小寫英數、底線、連字號,最長 40 字,不合就當一般訂閱。
    // 之後不管在哪裡顯示這個欄位,都要當成不可信的字串處理(跳脫後再顯示)。
    const rawSrc = String(body.source || "");
    const source = /^[a-z0-9_-]{1,40}$/.test(rawSrc) ? rawSrc : "letters";

    const id = idOf(email), ref = db.doc(`newsletter_subs/${id}`);
    const snap = await ref.get();
    const cur = snap.data() || {};
    if (cur.status === "active") {
      // 已經訂閱的人從別的入口再留一次:不重寄信,只把這個來源記上去。最多記 10 個,避免被灌大。
      const had: string[] = Array.isArray(cur.sources) ? cur.sources : [];
      if (!had.includes(source) && had.length < 10) await ref.set({ sources: FieldValue.arrayUnion(source) }, { merge: true }).catch(() => {});
      res.json({ ok: true, already: true }); return;
    }
    // 同一信箱 10 分鐘內只寄一次歡迎信(防灌)
    if (cur.confirmSentAt && Date.now() - cur.confirmSentAt.toMillis() < 10 * 60e3) { res.json({ ok: true }); return; }

    // 歡迎信也算進每日 SMTP 額度(以前只算期刊信,歡迎信無上限)
    const capRef = db.doc(`newsletter_meta/cap_${twDay()}`);
    const capOk = await db.runTransaction(async (tx) => {
      const used = Number((await tx.get(capRef)).data()?.sent || 0);
      if (used >= DAILY_CAP) return false;
      tx.set(capRef, { sent: used + 1 }, { merge: true });
      return true;
    }).catch(() => true);
    if (!capOk) { res.status(429).json({ ok: false, err: "daily_cap" }); return; }
    // 2026-10-20 Mia:改單一確認 —— 填完就訂閱成功(雙重確認會流失兩三成)。
    // 保護:歡迎信底部一鍵退訂(被亂填的人退得掉)、前端擋常見打錯字網域、歡迎信寄失敗就標 bounced 不再寄(runNewsletter 開頭處理)。
    const token = cur.token || newToken();
    await ref.set({
      email, token, status: "active", source, sources: FieldValue.arrayUnion(source),
      createdAt: cur.createdAt || FieldValue.serverTimestamp(), confirmedAt: FieldValue.serverTimestamp(), confirmSentAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    const unsub = `${FN}/newsletterUnsub?t=${token}`, prefs = `${SITE}/letters/prefs.html?t=${encodeURIComponent(token)}`;
    const feed = await fetch(`${SITE}/letters/feed.json`).then((r) => r.ok ? r.json() : null).catch(() => null);
    const latest = ((feed && feed.issues) || []).filter((i: any) => Date.parse(i.send_at) <= Date.now()).slice(0, 3);
    const list = latest.length ? `<p style="margin:22px 0 6px;font-weight:600">先看看最近寫了什麼：</p><ul style="margin:0 0 8px;padding-left:1.2em">${latest.map((i: any) =>
      `<li style="margin:6px 0"><a href="${SITE}${i.url}" style="color:#2F9A35">${String(i.title).replace(/</g, "&lt;")}</a></li>`).join("")}</ul>` : "";
    await db.collection("mail").add({
      to: email,
      from: FROM,
      replyTo: REPLY_TO,
      message: {
        subject: "歡迎訂閱「一人公司實驗室」",
        html: shell(`<p>嗨，我是 Mia，謝謝你訂閱「一人公司實驗室」。</p><p>這裡會寫我一個人做 App 的實驗紀錄：開發、定價、營收變化，還有邊旅居邊工作的日子。大約兩週一封。</p>${list}
<p style="margin:26px 0"><a href="${prefs}" style="background:#0D0F13;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600">告訴我你想看什麼</a></p>
<p>有任何想法，直接回這封信就會寄到我信箱。</p>
<p style="color:#999;font-size:13px;margin-top:28px">不是你本人訂的？<a href="${unsub}" style="color:#999">按這裡退訂</a>，之後就不會再收到。</p>`),
        headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      },
      _campaign: "newsletter_welcome", _nlSub: id, _createdAt: FieldValue.serverTimestamp(),
    });
    res.json({ ok: true, t: token });
  },
);

// ── 確認 ──
export const newsletterConfirm = https.onRequest(
  { region: "asia-east1", invoker: "public", maxInstances: 3, timeoutSeconds: 15, memory: "256MiB" },
  async (req, res) => {
    const t = String(req.query.t || "");
    const q = t ? await db.collection("newsletter_subs").where("token", "==", t).limit(1).get() : null;
    if (!q || q.empty) { res.status(404).send(page("連結失效", "這個確認連結找不到了，可以回電子報頁面重新訂閱一次。")); return; }
    const doc = q.docs[0];
    if (doc.data().status !== "active") await doc.ref.set({ status: "active", confirmedAt: FieldValue.serverTimestamp() }, { merge: true });
    res.redirect(302, `${SITE}/letters/?subscribed=1&t=${encodeURIComponent(t)}`);   // 帶 token:訂閱完成畫面直接問「想看什麼」
  },
);

// ── 退訂(一鍵,GET/POST 都吃:POST 是給信箱的 List-Unsubscribe-Post 用的)──
export const newsletterUnsub = https.onRequest(
  { region: "asia-east1", invoker: "public", maxInstances: 3, timeoutSeconds: 15, memory: "256MiB" },
  async (req, res) => {
    const t = String(req.query.t || "");
    const q = t ? await db.collection("newsletter_subs").where("token", "==", t).limit(1).get() : null;
    if (q && !q.empty) await q.docs[0].ref.set({ status: "unsubscribed", unsubAt: FieldValue.serverTimestamp() }, { merge: true });
    res.status(200).send(page("已經退訂了", "之後不會再寄電子報給你。謝謝你看到這裡。"));
  },
);

// ── 寄送 ──
interface Issue { slug: string; title: string; send_at: string; email_url: string; email?: boolean; }

export async function runNewsletter(): Promise<string> {
  const feed = await fetch(`${SITE}/letters/feed.json?_=${Date.now()}`).then((r) => r.ok ? r.json() : null).catch(() => null);
  const issues: Issue[] = (feed && Array.isArray(feed.issues)) ? feed.issues : [];
  // 歡迎信寄失敗(信箱不存在/打錯字)→ 標 bounced,之後不寄(這種退信多了會拖垮整個寄信信譽)
  const bad = await db.collection("mail").where("_campaign", "==", "newsletter_welcome").where("delivery.state", "==", "ERROR").get().catch(() => null);
  for (const m of bad?.docs || []) {
    const sid = m.data()._nlSub; if (!sid) continue;
    const sr = db.doc(`newsletter_subs/${sid}`), sd = (await sr.get()).data();
    if (sd && sd.status === "active") await sr.set({ status: "bounced", bouncedAt: FieldValue.serverTimestamp() }, { merge: true });
  }
  const due = issues.filter((i) => i.email !== false && i.send_at && Date.parse(i.send_at) <= Date.now())
    .sort((a, b) => Date.parse(a.send_at) - Date.parse(b.send_at));

  const capRef = db.doc(`newsletter_meta/cap_${twDay()}`);
  let used = Number((await capRef.get()).data()?.sent || 0);
  const log: string[] = [];

  for (const it of due) {
    if (used >= DAILY_CAP) break;
    const iref = db.doc(`newsletter_issues/${it.slug}`);
    const st = (await iref.get()).data() || {};
    if (st.done) continue;
    // 太舊的期數不補寄(第一次上線時不要把歷史文章全寄一遍)
    if (!st.started && Date.now() - Date.parse(it.send_at) > 3 * 86400e3) {
      await iref.set({ done: true, skipped: "too_old" }, { merge: true }); continue;
    }
    const html = await fetch(`${SITE}${it.email_url}?_=${Date.now()}`).then((r) => r.ok ? r.text() : "").catch(() => "");
    if (!html.includes("{{UNSUB}}")) { log.push(`${it.slug}: 信件 HTML 抓不到或缺退訂連結,不寄`); continue; }

    const subs = await db.collection("newsletter_subs").where("status", "==", "active").get();
    let sent = 0, left = 0;
    for (const d of subs.docs) {
      const s = d.data();
      if (s.got && s.got[it.slug]) continue;
      if (used >= DAILY_CAP) { left++; continue; }
      const unsub = `${FN}/newsletterUnsub?t=${s.token}`;
      await db.collection("mail").add({
        to: s.email,
        from: FROM,
        replyTo: REPLY_TO,
        message: {
          subject: it.title,
          html: html.split("{{UNSUB}}").join(unsub).split("{{TOKEN}}").join(encodeURIComponent(s.token)),   // {{TOKEN}}=「想看什麼」回饋頁
          headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        },
        _campaign: `newsletter_${it.slug}`, _createdAt: FieldValue.serverTimestamp(),
      });
      await d.ref.set({ got: { [it.slug]: FieldValue.serverTimestamp() } }, { merge: true });
      sent++; used++;
    }
    await capRef.set({ sent: used }, { merge: true });
    await iref.set({ started: true, sent: FieldValue.increment(sent), done: left === 0, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    log.push(`${it.slug}: 這次排寄 ${sent},剩 ${left}`);
  }
  const msg = log.length ? log.join(" | ") : "沒有到期的期數";
  console.log(`[newsletter] ${msg}(今日已用 ${used}/${DAILY_CAP})`);
  return msg;
}

export const newsletterCron = scheduler.onSchedule(
  { schedule: "every 60 minutes", timeZone: "Asia/Taipei", region: "asia-east1", maxInstances: 1, timeoutSeconds: 300, memory: "256MiB" },
  async () => { await runNewsletter(); },
);

// ── 讀者回饋:想看哪類內容(2026-10-20 Mia)──
// 用訂閱 token 認人(不用登入):訂閱完成畫面、每封信底部「想看什麼」連結都帶 t。
// POST {t, action:"get"} → 目前選的;{t, action:"save", topics[], note} → 存 subs.prefs,並留一筆 newsletter_feedback 歷史。
export const NL_TOPICS = ["dev", "pricing", "marketing", "review", "ai", "nomad", "solo"];
export const newsletterPrefs = https.onRequest(
  { cors: CORS, region: "asia-east1", invoker: "public", maxInstances: 3, timeoutSeconds: 15, memory: "256MiB" },
  async (req, res) => {
    if (req.method !== "POST") { res.status(405).json({ ok: false }); return; }
    const body = typeof req.body === "string" ? (() => { try { return JSON.parse(req.body); } catch { return {}; } })() : (req.body || {});
    const t = String(body.t || "");
    const q = t ? await db.collection("newsletter_subs").where("token", "==", t).limit(1).get() : null;
    if (!q || q.empty) { res.status(404).json({ ok: false, err: "token" }); return; }
    const doc = q.docs[0], cur = doc.data();
    if (body.action === "save") {
      const topics = Array.isArray(body.topics) ? [...new Set<string>(body.topics.map(String))].filter((x) => NL_TOPICS.includes(x)) : [];
      const note = String(body.note || "").trim().slice(0, 500);
      if (!topics.length && !note) { res.status(400).json({ ok: false, err: "empty" }); return; }
      // 同一人 1 分鐘內只記一筆歷史(防連點灌資料),prefs 本身照存
      const last = cur.prefs?.at?.toMillis?.() || 0;
      await doc.ref.set({ prefs: { topics, note, at: FieldValue.serverTimestamp() } }, { merge: true });
      if (Date.now() - last > 60e3) await db.collection("newsletter_feedback").add({ sub: doc.id, email: cur.email, topics, note, at: FieldValue.serverTimestamp() });
      res.json({ ok: true });
      return;
    }
    const e = String(cur.email || "");
    res.json({ ok: true, topics: cur.prefs?.topics || [], note: cur.prefs?.note || "", email: e.replace(/^(.).*(@.*)$/, "$1***$2") });
  },
);

// ── 後台:訂閱名單+回饋+各期寄送(admin-letters.html 用;限 admin 信箱)──
const ADMIN_EMAILS = ["stayjpplan@gmail.com", "abc83327@gmail.com"];
const ms = (v: any) => (v && typeof v.toMillis === "function" ? v.toMillis() : 0);
export const newsletterAdmin = https.onRequest(
  { cors: CORS, region: "asia-east1", invoker: "public", maxInstances: 2, timeoutSeconds: 30, memory: "256MiB" },
  async (req, res) => {
    try {
      const tok = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
      if (!tok) { res.status(401).json({ error: "auth" }); return; }
      const dec = await admin.auth().verifyIdToken(tok);
      if (!ADMIN_EMAILS.includes((dec.email || "").toLowerCase()) || dec.email_verified !== true) { res.status(403).json({ error: "forbidden" }); return; }
      const [subs, fb, iss] = await Promise.all([
        db.collection("newsletter_subs").get(),
        db.collection("newsletter_feedback").orderBy("at", "desc").limit(300).get(),
        db.collection("newsletter_issues").get(),
      ]);
      res.json({
        subs: subs.docs.map((d) => { const x = d.data(); const got = x.got || {};
          return { id: d.id, email: x.email, status: x.status, source: x.source || "", created: ms(x.createdAt), confirmed: ms(x.confirmedAt), unsub: ms(x.unsubAt),
            got: Object.keys(got).length, topics: x.prefs?.topics || [], note: x.prefs?.note || "", prefsAt: ms(x.prefs?.at) }; }),
        feedback: fb.docs.map((d) => { const x = d.data(); return { email: x.email, topics: x.topics || [], note: x.note || "", at: ms(x.at) }; }),
        issues: iss.docs.map((d) => { const x = d.data(); return { slug: d.id, sent: x.sent || 0, done: !!x.done, skipped: x.skipped || "", updated: ms(x.updatedAt) }; }),
      });
    } catch (e) { console.error("newsletterAdmin", e); res.status(500).json({ error: "internal" }); }
  },
);
