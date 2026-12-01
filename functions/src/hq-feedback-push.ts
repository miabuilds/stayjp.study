// Firestore 觸發:回饋/回報一有新增或狀態變動,就把「還沒處理的清單」整批推到總部後台。
//
// 為什麼(2026-12-01):總部上 StayJP 的未處理回饋原本靠 GitHub Actions 排程(scripts/hq-push.mjs,每 2 小時)推,
// 但 GitHub 的排程常被跳過,實際隔 7~14 小時才跑一次 → 總部看不到剛進來的回饋。
// 改成事件觸發:feedback(意見表單)或 reports(App 內回報)有任何寫入就推一次,標成已解決的也會立刻從總部消失。
// 排程那支照舊跑(收入、流量、活躍等數字還是靠它),兩邊送的回饋清單口徑一樣。
//
// 總部那支 API 是「整批覆蓋」,所以每次都送完整的未處理清單;rows 送空陣列不會動到收入等資料。
// 總部網址、站對站 token 走 secret(HQ_URL / HQ_TOKEN),缺了就什麼都不做(不影響使用者送回饋)。

import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { defineSecret } from "firebase-functions/params";
import * as admin from "firebase-admin";
import axios from "axios";

if (admin.apps.length === 0) admin.initializeApp();

const HQ_URL = defineSecret("HQ_URL");
const HQ_TOKEN = defineSecret("HQ_TOKEN");

const CLOSED = new Set(["resolved", "replied", "wontfix", "spam", "done", "ignored"]);
const toMs = (v: unknown): number => {
  const x = v as { toMillis?: () => number; _seconds?: number; seconds?: number } | undefined;
  if (!x) return 0;
  if (typeof x.toMillis === "function") return x.toMillis();
  const s = x._seconds ?? x.seconds;
  return typeof s === "number" ? s * 1000 : 0;
};
const fmt = (ms: number): string => (ms ? new Date(ms).toISOString().slice(0, 19).replace("T", " ") : "");

// 跟 scripts/hq-push.mjs 同一套口徑:reports 只列 status=new 且 30 天內;feedback 列還沒結案的(in_progress 不看天數)
async function openList(): Promise<Array<Record<string, string>>> {
  const db = admin.firestore();
  const out: Array<Record<string, string>> = [];
  const cut = Date.now() - 30 * 864e5;
  const rs = await db.collection("reports").where("status", "==", "new").get();
  for (const d of rs.docs) {
    const r = d.data();
    const ms = toMs(r.created_at);
    if (ms && ms < cut) continue;
    out.push({ ext_id: d.id, ts: fmt(ms), type: String(r.kind || ""), message: [r.detail, r.desc].filter(Boolean).join(":").slice(0, 240), page: String(r.page || "").slice(0, 200) });
  }
  const fs = await db.collection("feedback").orderBy("createdAt", "desc").limit(300).get();
  for (const d of fs.docs) {
    const f = d.data();
    const st = String(f.status || "new");
    if (CLOSED.has(st)) continue;
    const ms = toMs(f.createdAt);
    if (st === "new" && ms && ms < cut) continue;
    out.push({ ext_id: "fb:" + d.id, ts: fmt(ms), type: String(f.type || "") + (st !== "new" ? "·" + st : ""), message: String(f.message || "").slice(0, 240), page: "意見表單" });
  }
  return out;
}

async function push(source: string): Promise<void> {
  // secret 要在 handler 裡讀(模組頂層讀會是空的)
  const url = (HQ_URL.value() || "").replace(/\/$/, "");
  const token = HQ_TOKEN.value() || "";
  if (!/^https:\/\//.test(url) || !token) { console.warn("[hq-feedback] 缺 HQ_URL / HQ_TOKEN,略過"); return; }
  const feedback = await openList();
  const res = await axios.post(url + "/api/ingest/daily", { product: "stayjp", rows: [], feedback }, {
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    timeout: 15000,
    validateStatus: () => true,
  });
  console.log("[hq-feedback]", source, "未處理", feedback.length, "則 → 總部", res.status);
}

const OPTS = { region: "asia-east1", secrets: [HQ_URL, HQ_TOKEN], maxInstances: 2, timeoutSeconds: 60, memory: "256MiB" as const, retry: false };

// 只有「新增、刪除、狀態變了」才推;附圖張數、備註這類欄位更新不用推
const changed = (before: FirebaseFirestore.DocumentData | undefined, after: FirebaseFirestore.DocumentData | undefined): boolean =>
  !before || !after || String(before.status || "") !== String(after.status || "");

export const hqFeedbackPush = onDocumentWritten({ document: "feedback/{id}", ...OPTS }, async (event) => {
  if (!changed(event.data?.before.data(), event.data?.after.data())) return;
  try { await push("feedback"); } catch (e) { console.error("[hq-feedback] 推送失敗", (e as Error).message); }
});

export const hqReportPush = onDocumentWritten({ document: "reports/{id}", ...OPTS }, async (event) => {
  if (!changed(event.data?.before.data(), event.data?.after.data())) return;
  try { await push("reports"); } catch (e) { console.error("[hq-feedback] 推送失敗", (e as Error).message); }
});
