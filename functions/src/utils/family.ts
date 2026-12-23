// Stay 家族價資格(2026-12-23):這個帳號有沒有買過「別的」Stay App。後端唯一真相;newbieOffer(給畫面)與 createPayment(算錢)共用。
//
// 來源:總部 StayHQ 的 family_members(各站每天把付費會員的信箱 sha256 同步上去)→ GET /api/family/check?h=<sha256>&exclude=stayjp
//       (站對站 token;跟 hq-feedback-push 用同一組 secret HQ_URL / HQ_TOKEN)。
// 人工開通:users/{uid}.family = { on: true, note, at } → 直接算有(總部還沒同步到、或客服個案)。
// 查不到/逾時/出錯一律回 false(fail-closed:錢不會少收;畫面和建單都問同一支,不一致時 createPayment 回 409 帶 family 讓前端對齊)。
import * as admin from "firebase-admin";
import * as crypto from "crypto";
import { defineSecret } from "firebase-functions/params";

export const HQ_URL = defineSecret("HQ_URL");
export const HQ_TOKEN = defineSecret("HQ_TOKEN");
export const FAMILY_SECRETS = [HQ_URL, HQ_TOKEN];

export async function getFamily(uid: string, email: string): Promise<boolean> {
  try {
    const u = (await admin.firestore().doc(`users/${uid}`).get()).data() || {};
    if (u.family && u.family.on === true) return true;
    const em = String(email || "").toLowerCase().trim();
    if (!em) return false;
    let base = "", token = "";
    try { base = (HQ_URL.value() || "").trim().replace(/\/$/, ""); token = (HQ_TOKEN.value() || "").trim(); } catch { return false; }
    if (!base || !token) return false;
    const h = crypto.createHash("sha256").update(em).digest("hex");
    const r = await fetch(`${base}/api/family/check?h=${h}&exclude=stayjp`, {
      headers: { Authorization: "Bearer " + token },
      signal: (AbortSignal as any).timeout ? (AbortSignal as any).timeout(5000) : undefined,
    });
    if (!r.ok) { console.warn("[family] 總部回 " + r.status); return false; }
    const j: any = await r.json();
    return j && j.family === true;
  } catch (e) {
    console.warn("[family] 判定失敗,當作沒有家族價:", e);
    return false;
  }
}
