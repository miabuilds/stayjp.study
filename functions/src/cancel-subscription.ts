// HTTP function:用戶按 [關閉自動續訂] → 通知綠界停止定期定額
//
// 修正版(2026-05-28):
//   - 用對 API:PeriodAction Action=CancelRevoke(不是 DoAction Action=N)
//   - 用 MerchantTradeNo(不是 TradeNo)— PeriodAction 用 MerchantTradeNo
//   - lifetime 跳過 ECPay 呼叫(沒定期定額,只是一次性付款)

import * as functions from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import { ECPAY_SECRETS, isLifetimePlan } from "./utils/constants";
import { ecpayPeriodCancel, ecpayPeriodState } from "./utils/ecpay";
import { getSubscription, patchSubscription, writeTransaction } from "./utils/firestore";

if (admin.apps.length === 0) admin.initializeApp();

export const cancelSubscription = functions.onRequest(
  {
    secrets: ECPAY_SECRETS,
    cors: true,
    region: "asia-east1",
    invoker: "public",
    maxInstances: 5,
    timeoutSeconds: 60,
    memory: "256MiB",
    concurrency: 40,
  },
  async (req, res) => {
    try {
      if (req.method !== "POST") {
        res.status(405).json({ error: "method_not_allowed" });
        return;
      }

      const idToken = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
      if (!idToken) { res.status(401).json({ error: "missing_auth" }); return; }
      const decoded = await admin.auth().verifyIdToken(idToken);
      const uid = decoded.uid;

      const sub = await getSubscription(uid);
      if (!sub) { res.status(400).json({ error: "no_subscription" }); return; }

      if (sub.source !== "web") {
        res.status(400).json({
          error: "wrong_platform",
          reason: "App 訂閱請至「設定 → Apple ID / Google Pay」管理。",
        });
        return;
      }

      // 2026-12-30:訂閱因扣款失敗降成 expired,但綠界那張定期定額沒停、每月還在試扣。
      // 以前這裡一律回 already_cancelled → 用戶畫面是免費版、卻沒有任何地方能停扣款。
      // 只停綠界的扣款約定,不動 status / expiresAt(本來就沒有權益了)。
      if (sub.status === "expired" && !isLifetimePlan(sub.plan) && sub.ecpay_order && sub.pay_type !== "atm" && sub.pay_type !== "cvs") {
        const order = String(sub.ecpay_order);
        const before = await ecpayPeriodState(order);
        let stopped = before === "stopped";
        let note = "綠界已是停止狀態";
        if (!stopped) {
          const r = await ecpayPeriodCancel(order);
          stopped = r.ok || r.orderNotFound;
          note = r.msg;
          // 取消回應看不懂時再問一次狀態,以綠界實際狀態為準
          if (!stopped) stopped = (await ecpayPeriodState(order)) === "stopped";
        }
        await writeTransaction({
          uid, type: "cancel", source: "web", plan: sub.plan, amount_twd: 0,
          payment_method: "ecpay", external_id: order,
          status: stopped ? "success" : "failed",
          note: `過期訂閱停止扣款: ${String(note).slice(0, 300)}`,
        });
        if (!stopped) {
          res.status(500).json({ error: "ecpay_cancel_failed", reason: "綠界端停止扣款失敗,請稍後再試或聯絡客服。" });
          return;
        }
        await patchSubscription(uid, { ecpay_live: false, willRenew: false, failed_retries: 0 });
        res.json({ ok: true, message: "已停止自動扣款,之後不會再扣款。", new_status: sub.status, expires_at: sub.expiresAt });
        return;
      }

      if (sub.status !== "active") {
        res.status(400).json({
          error: "already_cancelled",
          reason: `訂閱狀態為「${sub.status}」,無需取消。`,
        });
        return;
      }

      // lifetime:沒定期定額,跳過綠界,只更新 Firestore
      const isRecurring = !isLifetimePlan(sub.plan);

      let ecpayOk = true;
      let ecpayMsg = "";

      if (isRecurring && sub.ecpay_order) {
        // 停止定期定額:CreditCardPeriodAction Action=Cancel(共用 utils/ecpay.ecpayPeriodCancel,delete-account 也用)
        const r = await ecpayPeriodCancel(sub.ecpay_order);
        ecpayOk = r.ok; ecpayMsg = r.msg;
      }

      if (isRecurring && !ecpayOk) {
        // 綠界「不存在的訂單」(RtnCode=90100150):定期定額約定在首次授權後需數分鐘才會登錄到
        // PeriodAction 系統。分三種情況處理,別一律卡死用戶:
        const orderNotFound = /RtnCode=90100150\b/.test(ecpayMsg) || ecpayMsg.includes("不存在的訂單");
        const recentlySubscribed = (Date.now() - (sub.startedAt || 0)) < 15 * 60 * 1000;

        if (orderNotFound && recentlySubscribed) {
          // (a) 訂閱剛成立 → 約定還在建立,請稍後再試。不改 DB(避免誤判),用戶可重試。
          res.status(409).json({
            error: "too_soon",
            reason: "訂閱剛成立,綠界扣款約定建立中,請約 10 分鐘後再回來按一次取消。",
          });
          return;
        }
        if (!orderNotFound) {
          // (c) 其他綠界錯誤(網路 / 其他 RtnCode）→ 維持嚴格:不更新 DB,避免兩邊不一致。
          await writeTransaction({
            uid, type: "cancel", source: "web", plan: sub.plan, amount_twd: 0,
            payment_method: "ecpay", external_id: sub.ecpay_order || "",
            status: "failed", note: `ECPay PeriodAction Cancel failed: ${ecpayMsg}`,
          });
          res.status(500).json({
            error: "ecpay_cancel_failed",
            reason: "綠界端取消失敗,請稍後再試或聯絡客服。",
            ecpay_response: ecpayMsg,
          });
          return;
        }
        // (b) orderNotFound 但訂閱已成立 >15 分鐘 → 綠界查無此定期約定 = 沒有會扣款的訂單,
        //     放行本地取消(不會再被扣)。落 note 標註,往下走正常的 cancelled 更新。
        ecpayMsg = `綠界查無定期訂單,視為已無扣款約定(${ecpayMsg})`;
      }

      // 更新 Firestore — willRenew=false,status="cancelled"
      // expiresAt 不變,讓 user 用到當期到期日
      await patchSubscription(uid, {
        willRenew: false,
        status: "cancelled",
        cancelAskAt: Date.now(), cancelAskTrial: false, cancelAskWhy: "web",   // 取消問卷(cancelsurvey.js)
      });

      await writeTransaction({
        uid,
        type: "cancel",
        source: "web",
        plan: sub.plan,
        amount_twd: 0,
        payment_method: "ecpay",
        external_id: sub.ecpay_order || "",
        status: "success",
        note: `ECPay: ${ecpayMsg || "lifetime - no recurring to cancel"}`,
      });

      const expiresDate = new Date(sub.expiresAt).toLocaleDateString("zh-TW");
      res.json({
        ok: true,
        message: `已關閉自動續訂,可繼續使用至 ${expiresDate}。`,
        new_status: "cancelled",
        expires_at: sub.expiresAt,
      });
    } catch (err) {
      console.error("cancelSubscription error:", err);
      res.status(500).json({ error: "internal", message: String(err) });
    }
  },
);
