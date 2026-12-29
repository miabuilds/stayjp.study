// 把 StayJP 每日銷售摘要推到 StayHQ 總部(POST /api/ingest/daily)。跑在 daily-digest workflow 之後;本機也能跑。
//   HQ_URL(總部網址)  HQ_TOKEN(站對站 token)  用法:node scripts/hq-push.mjs [days=14]   DRY=1 只印不送
// 口徑同 daily-sales.mjs:只算 status=success、amount_twd>0、subscribe/renew、非 sandbox;退款=amount<0。
// 淨額是估計:App 商店 15%、綠界 2.8%、PayPal 4.5%、其他 3%。精確數字看 revenue-reconcile.mjs。
import { createHash } from 'node:crypto';
import { db, admin } from './lib/fire-admin.mjs';
const DAYS = Number(process.argv[2] || 14);
const HQ_URL = (process.env.HQ_URL || '').replace(/\/$/, ''); const HQ_TOKEN = process.env.HQ_TOKEN || '';
if (!process.env.DRY && (!HQ_URL || !HQ_TOKEN)) { console.error('缺 HQ_URL / HQ_TOKEN'); process.exit(1); }
const toMs = (v) => (v == null ? 0 : typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : typeof v.toMillis === 'function' ? v.toMillis() : (Date.parse(v) || 0));
const dayTW = (ms) => new Date(ms + 8 * 3600e3).toISOString().slice(0, 10);
// 起點對齊台灣時間的 0 點:邊界那天要算整天。原本從「現在往回推 N 天」的同一個鐘點開始,邊界日只算到後半天,
// 推上總部會把那天原本完整的數字蓋成半天(2026-11-24 發現:總部的 StayJP 本月淨額每天被吃掉一點)。
const since = Math.floor((Date.now() + 8 * 3600e3) / 864e5) * 864e5 - 8 * 3600e3 - (DAYS - 1) * 864e5;
const FEE = (pm) => /apple|ios|app_store|google|play|android/i.test(pm || '') ? 0.15 : /ecpay/i.test(pm || '') ? 0.028 : /paypal/i.test(pm || '') ? 0.045 : 0.03;
const days = {}; const D = (k) => (days[k] ||= { day: k, gross_twd: 0, net_twd: 0, paid_n: 0, new_paid_n: 0, refund_n: 0, refund_twd: 0, trial_n: 0, new_users: 0, extra: { by_plan: {}, by_pm: {} } });
for (const d of (await db.collection('transactions').get()).docs) {
  const t = d.data(); const ms = toMs(t.occurred_at || t.paid_at || t.created_at); if (!ms || ms < since || t.is_sandbox) continue;
  const amt = Number(t.amount_twd) || 0; const x = D(dayTW(ms));
  if (amt > 0 && (t.type === 'subscribe' || t.type === 'renew') && t.status === 'success') {
    x.paid_n++; x.gross_twd += amt; x.net_twd += amt * (1 - FEE(t.payment_method)); if (t.type === 'subscribe') x.new_paid_n++;
    x.extra.by_plan[t.plan || '?'] = (x.extra.by_plan[t.plan || '?'] || 0) + amt; x.extra.by_pm[t.payment_method || '?'] = (x.extra.by_pm[t.payment_method || '?'] || 0) + amt;
    // 綠界月費(首期+每月續扣)另外記一格,總部「每月收入」表的「其中月費每月扣款」用(2026-12-03)
    if (/ecpay/i.test(t.payment_method || '') && t.plan === 'monthly') x.extra.ecpay_monthly = (x.extra.ecpay_monthly || 0) + amt;
  } else if (amt < 0) { x.refund_n++; x.refund_twd += -amt; }
}
for (const d of (await db.collection('trial_used').get()).docs) { const ms = toMs(d.data().started_at); if (ms >= since) D(dayTW(ms)).trial_n++; }
// 新帳號:users 文件沒有建立時間,改讀 Firebase Auth 的 creationTime(分頁 1000 筆,最多 30 頁);順便建 uid→信箱 給家族價名單用
const emailOf = {};
const createdOf = {};   // uid → 建立時間(新人留存世代用)
const created = [];   // 每個帳號的建立時間 → 算「到那天為止的註冊總數」
let authOk = true;   // listUsers 沒權限時 → 新帳號/家族價不送(null),總部保留上次的值,不會被 0 蓋掉
try {
  let token; for (let i = 0; i < 30; i++) {
    const page = await admin.auth().listUsers(1000, token);
    for (const u of page.users) { const ms = Date.parse(u.metadata.creationTime || ''); if (ms >= since) D(dayTW(ms)).new_users++; if (u.email) emailOf[u.uid] = u.email; created.push(ms || 0); if (ms) createdOf[u.uid] = ms; }
    token = page.pageToken; if (!token) break;
  }
} catch (e) { authOk = false; console.error('listUsers 失敗(新帳號/家族價這次不送,保留總部舊值):', e.message.slice(0, 160)); }
// 家族價名單:真的付過錢的用戶(subscription 有效或買斷、非贈送、非沙盒)→ sha256(小寫信箱)。其他 App 登入時查總部給家族價
const family = [];
const now = Date.now();
// 用戶活躍(2026-11-24 Mia:總覽要看 DAU/MAU):同一次讀取多拿 study_log(不多花讀取數)。
//   活躍 = 當天 study_log 有紀錄(真的有做題/背單字;只有連勝救星 freeze 的不算),所以只算登入用戶,跟 GA 的瀏覽人數不是同一群。
const daysOf = {};     // uid → 有學的日期
const actByDay = {};   // 台灣日期 → Set(uid)
const snap = { paid: 0, lifetime: 0, gift: 0 };
for (const d of (await db.collection('users').select('subscription', 'study_log').get()).docs) {
  const sl = d.data().study_log;
  if (sl && typeof sl === 'object' && !Array.isArray(sl)) for (const k of Object.keys(sl)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
    const v = sl[k]; if (v && typeof v === 'object' && v.freeze && Object.keys(v).length === 1) continue;
    (actByDay[k] ||= new Set()).add(d.id); (daysOf[d.id] ||= []).push(k);
  }
  const sub = d.data().subscription; if (!sub || sub.is_sandbox) continue;
  const paid = ['active', 'cancelled'].includes(sub.status) && (sub.plan === 'lifetime' || toMs(sub.expiresAt) > now || sub.source === 'group');
  if (!paid) continue;
  if (sub.is_gift) { snap.gift++; continue; }
  snap.paid++; if (sub.plan === 'lifetime') snap.lifetime++;
  const em = (emailOf[d.id] || '').trim().toLowerCase(); if (!em) continue;
  family.push({ h: createHash('sha256').update(em).digest('hex'), since: sub.startedAt ? new Date(toMs(sub.startedAt)).toISOString().slice(0, 19).replace('T', ' ') : '' });
}
// KOL 抽成碼 → 總部夥伴正本(舊人照既有 commission_pct;個人推薦碼 type:user 不算夥伴)
const partners = [];
for (const d of (await db.collection('ref_codes').get()).docs) {
  const c = d.data(); if (c.type !== 'kol') continue;
  partners.push({ code: d.id, name: c.kol || c.display_name || '', email: c.email || c.payout_email || '', rate_pct: typeof c.commission_pct === 'number' ? c.commission_pct : 20, active: c.active !== false });
}
// 流量:GA4 每日活躍用戶/工作階段/瀏覽(需要 Actions 的 OAUTH_* + GA4_PROPERTY_ID;本機沒有就略過,欄位維持上次的值)
const PW_SINCE = '2026-12-29'; // 付費牆曝光事件上線日,要跟 stayhq worker.js 的 PRODUCTS.stayjp.paywallSince 一樣
let gaOk = false, pwOk = false;
try {
  if (process.env.OAUTH_REFRESH_TOKEN && process.env.GA4_PROPERTY_ID) {
    const tk = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: process.env.OAUTH_CLIENT_ID, client_secret: process.env.OAUTH_CLIENT_SECRET, refresh_token: process.env.OAUTH_REFRESH_TOKEN, grant_type: 'refresh_token' }) })).json();
    const n = Math.min(DAYS, 90);
    const r = await (await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${process.env.GA4_PROPERTY_ID}:runReport`, { method: 'POST', headers: { Authorization: `Bearer ${tk.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ dateRanges: [{ startDate: `${n}daysAgo`, endDate: 'today' }], dimensions: [{ name: 'date' }], metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }], limit: 400 }) })).json();
    for (const row of r.rows || []) {
      const d = row.dimensionValues[0].value; const k = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
      // GA 的「N daysAgo」比銷售起點早一天:那天不在這次重算的範圍內,建了列就會用 0 把總部那天的收入蓋掉(2026-11-25:雙11 兩天被清成 0)
      if (k < dayTW(since)) continue;
      const x = D(k); x.visitors = Number(row.metricValues[0].value) || 0; x.pageviews = Number(row.metricValues[1].value) || 0;
    }
    // 付費牆曝光(2026-12-29 起才有記):網頁=價目表被打開、App=原生付費牆被叫出來,兩邊都送 GA 事件 paywall_view
    try {
    const pw = await (await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${process.env.GA4_PROPERTY_ID}:runReport`, { method: 'POST', headers: { Authorization: `Bearer ${tk.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ dateRanges: [{ startDate: `${n}daysAgo`, endDate: 'today' }], dimensions: [{ name: 'date' }], metrics: [{ name: 'eventCount' }],
        dimensionFilter: { filter: { fieldName: 'eventName', stringFilter: { matchType: 'EXACT', value: 'paywall_view' } } }, limit: 400 }) })).json();
    if (pw.error) throw new Error('GA paywall_view: ' + (pw.error.message || 'error'));
    for (const row of pw.rows || []) {
      const d = row.dimensionValues[0].value; const k = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
      if (k < dayTW(since) || k < PW_SINCE) continue;
      D(k).paywall_n = Number(row.metricValues[0].value) || 0;
    }
    pwOk = true;
    } catch (e) { console.log('付費牆曝光沒抓到(這次不送,總部保留原值):' + e.message); }
    gaOk = true;
  }
} catch (e) { console.error('GA 抓失敗(流量欄位略過):', e.message); }
// 未處理回饋,不帶信箱。兩條線都要送:
//   reports = App 內回報(status=new、近 30 天)
//   feedback = 意見表單(還沒結案的:不是 resolved/replied/wontfix/spam/done)。
// 2026-11-09 Mia 發現 feedback 兩則 in_progress 一直沒修、總覽卻看不到 → 以前只送 reports。
// in_progress 不看天數:回了「已記下」但還沒修的,不能因為過 30 天就從總覽消失。
const feedback = [];
const CLOSED = new Set(['resolved', 'replied', 'wontfix', 'spam', 'done', 'ignored']);
try {
  const cut = Date.now() - 30 * 864e5;
  for (const d of (await db.collection('reports').where('status', '==', 'new').get()).docs) {
    const r = d.data(); const ms = toMs(r.created_at); if (ms && ms < cut) continue;
    feedback.push({ ext_id: d.id, ts: ms ? new Date(ms).toISOString().slice(0, 19).replace('T', ' ') : '', type: r.kind || '', message: [r.detail, r.desc].filter(Boolean).join(':').slice(0, 240), page: String(r.page || '').slice(0, 200) });
  }
} catch (e) { console.error('reports 讀取失敗:', e.message); }
try {
  const cut = Date.now() - 30 * 864e5;
  for (const d of (await db.collection('feedback').orderBy('createdAt', 'desc').limit(300).get()).docs) {
    const f = d.data(); const st = f.status || 'new';
    if (CLOSED.has(st)) continue;
    const ms = toMs(f.createdAt); if (st === 'new' && ms && ms < cut) continue;
    feedback.push({ ext_id: 'fb:' + d.id, ts: ms ? new Date(ms).toISOString().slice(0, 19).replace('T', ' ') : '', type: (f.type || '') + (st !== 'new' ? '·' + st : ''), message: String(f.message || '').slice(0, 240), page: '意見表單' });
  }
} catch (e) { console.error('feedback 讀取失敗:', e.message); }
{
  const todayK = dayTW(Date.now()); created.sort((x, y) => x - y);
  const uniq = (endMs, n) => { const s = new Set(); for (let i = 0; i < n; i++) for (const u of actByDay[dayTW(endMs - i * 864e5)] || []) s.add(u); return s.size; };
  for (let ms = since + 1; dayTW(ms) <= todayK; ms += 864e5) {
    const k = dayTW(ms); const x = D(k);
    const act = { dau: (actByDay[k] || new Set()).size, wau: uniq(ms, 7), mau: uniq(ms, 30) };
    if (authOk) { const end = since + (Math.round((ms - since) / 864e5) + 1) * 864e5; let lo = 0, hi = created.length; while (lo < hi) { const m = (lo + hi) >> 1; created[m] < end ? (lo = m + 1) : (hi = m); } act.total = lo; }
    x.extra.act = act;
    if (k === todayK) x.extra.snap = snap;
  }
  // 新人留存(2026-11-24):照註冊週分世代,全部用固定窗口(註冊後第幾天),新舊世代才能比。還沒滿窗口的送 null。
  //   act=註冊 7 天內有學過  back=隔天之後(第 1~7 天)有再回來學  w2=第二週(第 7~13 天)還有學  d5=14 天內學滿 5 天
  if (authOk) {
    const nowMs = Date.now(), wk0 = Date.parse(todayK + 'T00:00:00Z') - ((new Date(todayK + 'T00:00:00Z').getUTCDay() + 6) % 7) * 864e5;   // 本週一(台灣日期)
    const coh = [];
    for (let w = 10; w >= 1; w--) {
      const a = wk0 - w * 7 * 864e5, b = a + 7 * 864e5; const c = { w: new Date(a).toISOString().slice(0, 10), n: 0, act: 0, back: 0, w2: 0, d5: 0 };
      for (const uid in createdOf) {
        const sd = Date.parse(dayTW(createdOf[uid]) + 'T00:00:00Z'); if (sd < a || sd >= b) continue;
        c.n++; const offs = new Set((daysOf[uid] || []).map((k) => Math.round((Date.parse(k + 'T00:00:00Z') - sd) / 864e5)).filter((o) => o >= 0 && o < 14));
        const any = (lo, hi) => { for (const o of offs) if (o >= lo && o <= hi) return true; return false; };
        if (any(0, 6)) c.act++; if (any(1, 7)) c.back++; if (any(7, 13)) c.w2++; if (offs.size >= 5) c.d5++;
      }
      const lastSignup = b - 864e5, age = Math.floor((Date.parse(todayK + 'T00:00:00Z') - lastSignup) / 864e5);   // 這個世代最晚註冊的人已經過了幾天
      if (age <= 6) c.act = null; if (age <= 7) c.back = null; if (age <= 13) { c.w2 = null; c.d5 = null; }
      coh.push(c);
    }
    D(todayK).extra.coh = coh;
  }
}
const rows = Object.values(days).sort((a, b) => (a.day < b.day ? -1 : 1)).map((r) => ({
  ...r,
  new_users: authOk ? r.new_users : null,
  visitors: gaOk ? (r.visitors || 0) : null, pageviews: gaOk ? (r.pageviews || 0) : null,
  // 開始記之前的日子送 null(總部保留原值),之後沒事件的日子是真的 0
  paywall_n: pwOk && r.day >= PW_SINCE ? (r.paywall_n || 0) : null,
}));
console.log(`StayJP 近 ${DAYS} 天:${rows.length} 天有資料,夥伴碼 ${partners.length} 組,家族價名單 ${family.length} 人,未處理回饋 ${feedback.length} 則`);
for (const r of rows.slice(-(Number(process.env.SHOW) || 7))) console.log(`  ${r.day}  ${r.paid_n} 筆  毛 NT$${r.gross_twd}  淨≈NT$${Math.round(r.net_twd)}  退 ${r.refund_n}  試用 ${r.trial_n}  新帳號 ${r.new_users}`);
if (process.env.DRY) { if (process.env.SHOW_ACT) { for (const r of rows.slice(-3)) console.log("  act", r.day, JSON.stringify(r.extra.act), JSON.stringify(r.extra.snap || "")); for (const c of rows[rows.length - 1].extra.coh || []) console.log("  coh", JSON.stringify(c)); } process.exit(0); }
const res = await fetch(HQ_URL + '/api/ingest/daily', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + HQ_TOKEN }, body: JSON.stringify({ product: 'stayjp', rows, partners, family: authOk ? family : undefined, feedback }) });
const out = await res.text(); console.log('HQ 回應', res.status, out.slice(0, 200));
if (!res.ok) process.exit(1);

// ── 反向同步(2026-10-30):總部有、StayJP 沒有的聯盟碼 → 補進 Firestore ref_codes(type:kol),
//    讓別站/總部新增的 KOL 碼在 StayJP 網頁+App 也能用。只新增不覆蓋(既有碼的抽成/狀態以 StayJP 為準)
try {
  const ex = await (await fetch(HQ_URL + '/api/partners/export', { headers: { Authorization: 'Bearer ' + HQ_TOKEN } })).json();
  const mine = new Set((await db.collection('ref_codes').get()).docs.map((d) => d.id));
  const ov = {}; for (const r of ex.rates || []) if (r.product === 'stayjp') ov[r.code] = r.rate_pct;
  let added = 0;
  for (const p of ex.partners || []) {
    if (!p.active || mine.has(p.code) || !/^[A-Z0-9_-]{3,32}$/.test(p.code)) continue;
    await db.doc('ref_codes/' + p.code).create({ type: 'kol', kol: p.name || p.code, email: p.email || '', active: true,
      commission_pct: ov[p.code] ?? p.rate_pct ?? 10, source: 'stayhq', created_at: new Date() }).then(() => added++).catch((e) => console.error('補碼失敗', p.code, e.message));
  }
  console.log(`聯盟碼反向同步:總部 ${(ex.partners || []).length} 組,StayJP 新增 ${added} 組`);
} catch (e) { console.error('聯盟碼反向同步失敗:', e.message); }

// ── StayJP 分潤明細 → 總部 attributions(2026-11-02):夥伴共用成績頁要看到 StayJP 的成交。
//    StayJP 自己算好的金額/費率/狀態為準(upsert,作廢會蓋過去);只送 KOL 碼(type:kol)、不送買家資料
try {
  const kolCodes = new Set(partners.map((p) => p.code));
  let sent = 0, fail = 0;
  for (const d of (await db.collection('commissions').get()).docs) {
    const c = d.data(); if (!kolCodes.has(c.code)) continue;
    if (c.origin === 'hq') continue;   // 這筆本來就是從總部拉回來的其他 App 分潤(見下一段),不能再當成 StayJP 的推回去
    const ts = new Date((Number(c.paid_at) || Date.now()) + 8 * 3600e3).toISOString().slice(0, 19).replace('T', ' ');
    const r = await fetch(HQ_URL + '/api/ingest/attribution', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + HQ_TOKEN },
      body: JSON.stringify({ product: 'stayjp', code: c.code, event_type: c.state === 'void' ? 'void' : 'paid', gross_twd: c.gross_twd || 0, net_twd: c.profit_twd || 0,
        rate_pct: c.rate, commission_twd: c.state === 'void' ? 0 : (c.amount_twd || 0), ext_id: 'stayjp:' + d.id, ts, upsert: true }) });
    r.ok ? sent++ : fail++;
  }
  console.log(`StayJP 分潤明細推總部:${sent} 筆${fail ? `,失敗 ${fail}` : ''}`);
} catch (e) { console.error('分潤明細推送失敗:', e.message); }

// ── 其他 App 的分潤 → StayJP commissions(2026-11-17 Mia:KOL 領款併進同一個流程)。
//    總部 attributions 裡 StayTW/KR/TH/BirdSpeak/Ajolito 的成交,寫成 commissions/hq_<ext_id>(origin:'hq'),
//    之後 30 天鎖定(commissionLockCron)→ 可領(kolRequestPayout)→ 結算(adminSettleKolPayout)→ 退款扣回 全走 StayJP 既有流程。
//    金額/費率照總部算好的,建立後不再改;只有「後來退款」會把它翻成 void(已付過的由下次結算扣回,同 voidKolCommission)。
//    DRY=1 只印不寫。
try {
  const ex = await (await fetch(HQ_URL + '/api/attributions/export', { headers: { Authorization: 'Bearer ' + HQ_TOKEN } })).json();
  const codes = {}; for (const d of (await db.collection('ref_codes').get()).docs) codes[d.id] = d.data();
  let made = 0, voided = 0, skip = 0;
  for (const r of ex.rows || []) {
    const rc = codes[r.code];
    if (!rc || rc.type === 'user') { skip++; continue; }                     // StayJP 沒這組 KOL 碼(或是個人碼)→ 不入帳
    const id = 'hq_' + String(r.ext_id).replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 120);
    const ref = db.doc('commissions/' + id);
    const cur = await ref.get();
    if (!cur.exists) {
      const paidAt = Date.parse(String(r.ts).replace(' ', 'T').replace(/Z?$/, 'Z')) || Date.now();
      const gross = Math.round(Number(r.gross_twd) || 0), profit = Math.round(Number(r.net_twd) || 0), amount = Math.max(0, Math.round(Number(r.commission_twd) || 0));
      if (!(amount > 0)) { skip++; continue; }
      const doc = { code: r.code, owner_uid: rc.owner_uid || '', buyer_uid: 'hq:' + r.product + ':' + (r.buyer_ref || id),
        plan: r.name || r.product, product: r.product, gross_twd: gross, fee_twd: gross - profit, profit_twd: profit, rate: Number(r.rate_pct) || 0, amount_twd: amount,
        paid_at: paidAt, lock_at: paidAt + 30 * 864e5, state: r.refunded ? 'void' : 'pending', ...(r.refunded ? { void_reason: 'refund', voided_at: Date.now() } : {}),
        source: /^staypay:/.test(String(r.ext_id)) ? 'web' : 'app', origin: 'hq', txn_id: String(r.ext_id), created_at: paidAt };
      if (process.env.DRY) console.log('  [DRY] 會新增', id, doc.code, doc.plan, 'NT$' + doc.amount_twd, doc.state, new Date(paidAt).toISOString().slice(0, 10));
      else await ref.create(doc);
      made++;
    } else if (r.refunded && ['pending', 'locked', 'paid'].includes(cur.data().state)) {
      if (process.env.DRY) console.log('  [DRY] 會作廢', id);
      else await ref.set({ state: 'void', void_reason: 'refund', voided_at: Date.now() }, { merge: true });
      voided++;
    }
  }
  console.log(`其他 App 分潤併入 StayJP 領款:總部 ${(ex.rows || []).length} 筆,新增 ${made}、作廢 ${voided}、略過 ${skip}`);
} catch (e) { console.error('其他 App 分潤併入失敗:', e.message); }
