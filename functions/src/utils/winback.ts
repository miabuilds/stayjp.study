// 取消訂閱後的個人限時價(2026-12-17 Mia 定案)。後端唯一真相;newbieOffer(會建立)與 createPayment(只讀)共用。
//
// 對象:自己取消訂閱的人(subscription.cancelAskAt 有值、willRenew=false),不含買斷、揪團、退款戶。
// 價格:年費/買斷照 SALE.prices(考後檔那組:1,490 / 4,190),月費不動 —— resolveWebPrice 的 winback 參數。
// 期限:第一次被 newbieOffer 查到時建立 users/{uid}.winback = { cancelAt, endsAt, createdAt },
//       endsAt = max(now, 訂閱到期日) + 72 小時;到期日在 35 天之後(年繳取消)就不拿來延長,直接 now + 72 小時。
// 一個帳號只給一次:winback 文件一旦存在就永遠用那個 endsAt,之後再取消也不重建。
// 之後又續訂(willRenew 變 true)、買了買斷、或取消後又有成功付款 → 失效。
// 查不到/出錯一律回 0(fail-closed:錢不會少收)。
import * as admin from "firebase-admin";
import { isGroupPlan, isLifetimePlan } from "./constants";

export const WINBACK = {
  hours: 72,
  /** 訂閱到期日離現在超過這麼多天 → 不等到期,從現在起算 */
  extendWithinDays: 35,
  /** 取消超過這麼多天才第一次被查到 → 不給(跟取消問卷只問 45 天內的取消一致;不讓很久以前取消的人一上線全部拿到) */
  maxCancelAgeDays: 45,
};

type SubLike = {
  plan?: unknown; status?: unknown; source?: unknown; willRenew?: unknown; cancelAskAt?: unknown; expiresAt?: unknown;
} | null | undefined;

/** 訂閱文件「現在」符不符合取消後限時價的條件(純函式)。 */
export function winbackEligible(sub: SubLike): boolean {
  if (!sub) return false;
  if (!(Number(sub.cancelAskAt) > 0)) return false;          // 不是自己取消的(ATM/超商、兌換碼、贈送本來就 willRenew=false)
  if (sub.willRenew !== false) return false;                 // 又續訂回來了
  const plan = String(sub.plan || "");
  if (!plan || isLifetimePlan(plan) || isGroupPlan(plan)) return false;
  if (sub.source === "group") return false;                  // 揪團團員(權益跟主揪)
  if (sub.status === "refunded" || sub.status === "voided") return false;
  return true;
}

/** 新建立時的截止時間(純函式)。expiresAt = subscription.expiresAt(ms)。 */
export function winbackEndsAt(now: number, expiresAt: number): number {
  const exp = Number(expiresAt) || 0;
  const base = exp > now && exp - now <= WINBACK.extendWithinDays * 864e5 ? exp : now;
  return base + WINBACK.hours * 3600e3;
}

/** 取消之後有沒有再成功付過錢(ATM/超商一次性年費不會把 willRenew 改回 true,要靠交易紀錄判斷)。 */
async function paidAfter(uid: string, sinceMs: number): Promise<boolean> {
  const snap = await admin.firestore().collection("transactions").where("uid", "==", uid).get();
  return snap.docs.some((d) => {
    const t = d.data();
    if (t.is_sandbox === true || !(Number(t.amount_twd) > 0)) return false;
    if (t.status !== "success" || (t.type !== "subscribe" && t.type !== "renew")) return false;
    const at = typeof t.occurred_at?.toMillis === "function" ? t.occurred_at.toMillis() : 0;
    return at > sinceMs;
  });
}

/**
 * 回傳 { endsAt }:endsAt >= now 才算有效;0 = 沒有。
 * @param opts.create true = 符合條件但還沒建立就建立(只有 newbieOffer 用);false = 只讀(createPayment)
 */
export async function getWinback(uid: string, opts: { create: boolean }, now = Date.now()): Promise<{ endsAt: number }> {
  try {
    const db = admin.firestore();
    const ref = db.doc(`users/${uid}`);
    const data = (await ref.get()).data() || {};
    if (!winbackEligible(data.subscription)) return { endsAt: 0 };
    const cancelAt = Number(data.subscription.cancelAskAt);

    const existing = Number(data.winback?.endsAt) || 0;
    if (data.winback) {                                     // 給過了:永遠用原本那個期限
      if (!(existing >= now)) return { endsAt: 0 };
      if (await paidAfter(uid, Number(data.winback.cancelAt) || cancelAt)) return { endsAt: 0 };
      return { endsAt: existing };
    }
    if (!opts.create) return { endsAt: 0 };
    if (now - cancelAt > WINBACK.maxCancelAgeDays * 864e5) return { endsAt: 0 };
    if (await paidAfter(uid, cancelAt)) return { endsAt: 0 };

    // 建立(transaction:同時兩個分頁查也只會建一次;建立前重讀一次條件)
    const endsAt = await db.runTransaction(async (tx) => {
      const d = (await tx.get(ref)).data() || {};
      if (d.winback) return Number(d.winback.endsAt) || 0;
      if (!winbackEligible(d.subscription)) return 0;
      const e = winbackEndsAt(now, Number(d.subscription.expiresAt) || 0);
      tx.set(ref, { winback: { cancelAt: Number(d.subscription.cancelAskAt), endsAt: e, createdAt: now } }, { merge: true });
      return e;
    });
    return { endsAt: endsAt >= now ? endsAt : 0 };
  } catch (e) {
    console.warn("[winback] 判定失敗,當作沒有限時價:", e);
    return { endsAt: 0 };
  }
}
