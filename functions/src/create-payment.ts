// HTTP function:前端 [訂閱] 按鈕呼叫 → 回傳 ECPay 結帳 URL + 表單參數
//
// 流程:
//   1. 驗證 Firebase Auth token(從前端 idToken)
//   2. precheck:不能重複訂、不能黑名單、確認允許的 plan
//   3. 寫 transaction(status: pending)當預單號
//   4. 組綠界 AioCheckOut 表單 + CheckMacValue
//   5. 回傳 { endpoint, params } 給前端 → 前端 auto-submit POST 到綠界

import * as functions from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import { PLANS, PlanKey, WEB_CODE_DISCOUNT_TWD, SALE, resolveWebPrice, isCampaignRefCode, ecpayConfig, ecpayEndpoint, ECPAY_SECRETS, isGroupPlan } from "./utils/constants";
import { checkMacValue, ecpayDateTimeTW, generateMerchantTradeNo } from "./utils/ecpay";
import { isValidTaxId } from "./utils/ecpay-invoice";
import {
  precheckSubscribe, writeTransaction, emailHash,
} from "./utils/firestore";
import { getNewbieOffer } from "./utils/newbie";
import { getWinback } from "./utils/winback";
import { getFamily, FAMILY_SECRETS } from "./utils/family";
import { FAMILY_PRICES } from "./utils/constants";

if (admin.apps.length === 0) admin.initializeApp();

export const createPayment = functions.onRequest(
  {
    secrets: [...ECPAY_SECRETS, ...FAMILY_SECRETS],
    cors: true,
    region: "asia-east1",
    invoker: "public",
    maxInstances: 10,        // 防 DDoS 同時最多 10 個實例
    timeoutSeconds: 30,       // 30 秒沒回應就終止(綠界 API 通常 1-3 秒)
    memory: "256MiB",
    concurrency: 80,          // 單實例最多並發 80 個 request,夠了
  },
  async (req, res) => {
    try {
      if (req.method !== "POST") {
        res.status(405).json({ error: "method_not_allowed" });
        return;
      }

      // ── 1. 驗證 Firebase Auth ──
      const idToken = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
      if (!idToken) { res.status(401).json({ error: "missing_auth" }); return; }
      const decoded = await admin.auth().verifyIdToken(idToken);
      const uid = decoded.uid;
      const email = decoded.email || "";
      if (!email) { res.status(400).json({ error: "missing_email" }); return; }

      // ── 2. precheck ──
      const plan = (req.body?.plan || "") as PlanKey;
      if (!PLANS[plan]) { res.status(400).json({ error: "invalid_plan", plan }); return; }

      // 選填統編(報帳用):前端已驗檢查碼,這裡再驗一次;不合法就擋,別讓客人以為有打統編結果發票沒有
      const taxId = String(req.body?.tax_id || "").replace(/\D/g, "");
      if (taxId && !isValidTaxId(taxId)) { res.status(400).json({ error: "invalid_tax_id", reason: "統一編號格式不正確,請再確認一次。" }); return; }

      // ── 2.4 建單金額:推薦碼折價 + 雙十檔期(官網限定),一律走 resolveWebPrice ──
      // 帳上推薦碼有效(存在/active/非停權/非本人的碼/未過期)→ 有折價;活動碼沒有 KOL 搶先資格。
      // 解析失敗一律當「沒有碼」續行(fail-closed 到「不折推薦碼」,錢不會少收;檔期價人人有不受影響)。
      let codeApplied = "";
      let hasValidRef = false;
      let isCampaign = false;
      if (WEB_CODE_DISCOUNT_TWD[plan] || SALE.prices[plan] != null) {
        try {
          const uSnap = await admin.firestore().doc(`users/${uid}`).get();
          const code = String(uSnap.data()?.ref_code || "").toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32);
          if (code) {
            const cSnap = await admin.firestore().doc(`ref_codes/${code}`).get();
            const c = cSnap.data();
            const notExpired = typeof c?.expires_at !== "number" || c.expires_at > Date.now();   // 活動碼到期不再折價
            const valid = cSnap.exists && !!c && c.active !== false && c.status !== "suspended" && c.owner_uid !== uid && notExpired;
            if (valid) { hasValidRef = true; isCampaign = isCampaignRefCode(c); codeApplied = code; }
          }
        } catch (e) { console.warn("推薦碼折價解析失敗,以無碼價續行:", e); }
      }
      // 新人限時 9 折:沒有有效碼的新人,價格比照「活動碼」(有碼折、沒有 KOL 搶先);不歸因任何碼、不產分潤
      let newbie = false;
      if (!hasValidRef && WEB_CODE_DISCOUNT_TWD[plan] && !isGroupPlan(plan)) {   // 揪團不套新人價(只認 KOL/推薦碼)
        newbie = (await getNewbieOffer(uid)).until > Date.now();
      }
      // 取消後的個人限時價(只讀既有的 users/{uid}.winback,期限由 newbieOffer 建立):有效 → 年費/買斷視同檔期價。
      // 月費、揪團沒有檔期價,不用查。
      let winbackEndsAt = 0;
      if (SALE.prices[plan] != null && !isGroupPlan(plan)) {
        winbackEndsAt = (await getWinback(uid, { create: false })).endsAt;
      }
      if (winbackEndsAt > 0) newbie = false;   // 新人價不跟取消後限時價疊加(只有真的推薦碼才再折;pricing.html _newbieOn 同步)
      // Stay 家族價(買過別的 Stay App):年費/買斷 8 折,跟上面那些取最低、不疊加。揪團、月費沒有。
      const family = FAMILY_PRICES[plan] != null ? await getFamily(uid, email) : false;
      const priced = resolveWebPrice(plan, Date.now(), hasValidRef || newbie, hasValidRef ? isCampaign : true, winbackEndsAt > 0, family);
      const priceTwd = priced.twd;
      const discount = priced.refOff;
      if (!discount || newbie) codeApplied = "";

      // ── 2.5 核對前端顯示的金額(防 service worker 舊快取頁:畫面寫舊價、實際扣新價,
      //        違反消保法「下單前明示金額」。前端從 resolvedTerms 帶 expected_twd,不一致就擋)──
      const expectedTwd = Number(req.body?.expected_twd);
      if (!Number.isFinite(expectedTwd) || expectedTwd !== priceTwd) {
        res.status(409).json({
          error: "price_mismatch",
          current_twd: priceTwd,
          family,                   // 前端照這個對齊家族價資格(newbie-offer.js syncFamily)
          winback: winbackEndsAt,   // 前端拿這個把「個人限時價」狀態對齊後端(newbie-offer.js syncWinback),重新整理後才不會再 409
          reason: "方案價格已更新(或推薦碼狀態變動),頁面將重新整理,請再訂閱一次(未扣款)。",
        });
        return;
      }

      const check = await precheckSubscribe(uid, email);
      if (!check.ok) { res.status(403).json({ error: "precheck_failed", reason: check.reason }); return; }
      if (!check.allowed_plans?.includes(plan)) {
        res.status(403).json({
          error: "plan_not_allowed",
          reason: plan === "yearly_early_bird"
            ? "早鳥名額已滿或您不符合資格,請改選一般年費 / 月費。"
            : "此方案目前不開放。",
          allowed_plans: check.allowed_plans,
        });
        return;
      }

      // ── 3. 寫 pending transaction ──
      const merchantTradeNo = generateMerchantTradeNo();
      const planInfo = PLANS[plan];
      await writeTransaction({
        uid,
        type: "subscribe",
        source: "web",
        plan,
        amount_twd: priceTwd,
        payment_method: "ecpay",
        external_id: merchantTradeNo,
        status: "pending",
        email_hash: emailHash(email),
        note: "等待 ECPay 扣款 callback" + (priced.family ? `(Stay 家族價 ${priced.twd})` : "") + (priced.winback ? `(取消後限時價 ${SALE.prices[plan]})` : priced.onSale ? `(${SALE.id} 檔期價 ${SALE.prices[plan]})` : "") + (codeApplied ? `(推薦碼 ${codeApplied} 折 ${discount})` : "") + (newbie && discount ? `(新人價 折 ${discount})` : "") + (taxId ? `(統編 ${taxId})` : ""),
      });

      // ── 4. 組綠界表單 ──
      const cfg = ecpayConfig();
      const params: Record<string, string | number> = {
        MerchantID: cfg.merchantId,
        MerchantTradeNo: merchantTradeNo,
        MerchantTradeDate: ecpayDateTimeTW(),
        PaymentType: "aio",
        TotalAmount: priceTwd,
        TradeDesc: encodeURIComponent("StayJP Premium 訂閱"),
        ItemName: `StayJP Premium ${planInfo.display_name}`,
        ChoosePayment: "ALL",
        EncryptType: 1,
        // ── 通知 URL ──
        ReturnURL: cfg.callbackUrl,
        // ↑ ReturnURL 必須是 server-to-server callback,直接打 Cloud Function URL
        OrderResultURL: cfg.returnUrl,
        // ↑ user POST 過來,function 302 轉到 account.html (GitHub Pages 不接受 POST)
        ClientBackURL: `${cfg.siteOrigin}/${isGroupPlan(plan) ? "group.html" : "pricing.html"}`,   // 綠界頁「返回商店」:揪團回揪團頁
        // ── 自訂帶回(callback 用來識別)──
        CustomField1: uid,
        CustomField2: plan,
        // 統編跟著訂單走,callback 開發票時帶上;定期定額續扣的 callback 也會帶回,每期發票都有統編
        CustomField3: taxId,
      };

      // 定期定額(訂閱制)— lifetime 不設,單次付款
      if (plan === "monthly") {
        params.PeriodAmount = priceTwd;
        params.PeriodType = "M";
        params.Frequency = 1;
        params.ExecTimes = 99;     // 上限 99 期月費(綠界限制)
        params.PeriodReturnURL = cfg.callbackUrl;
      } else if (plan === "yearly" || plan === "yearly_early_bird" || plan === "group4_yearly") {
        params.PeriodAmount = priceTwd;   // 實扣價(檔期價/折後價)→ 定期定額之後每期都鎖這個金額
        params.PeriodType = "Y";
        params.Frequency = 1;
        params.ExecTimes = 99;
        params.PeriodReturnURL = cfg.callbackUrl;
      }
      // lifetime:不設 Period* 欄位,綠界當一次性付款處理

      // ── 5. 算 CheckMacValue ──
      params.CheckMacValue = checkMacValue(params);

      res.json({
        endpoint: ecpayEndpoint(),
        params,
        merchantTradeNo,
      });
    } catch (err) {
      console.error("createPayment error:", err);
      res.status(500).json({ error: "internal", message: String(err) });
    }
  },
);
