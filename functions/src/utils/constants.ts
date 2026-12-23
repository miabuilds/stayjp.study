// Stay-jp-notes 訂閱方案配置
// 改價要同時改:pricing.html(方案卡+PLAN_TERMS+meta) / index.html(方案卡+JSON-LD) /
//   ui-map.js(改過的中文句要同步英文 key) / trial-email-cron.ts / stayjp-app/src/lib/subscription.ts
//   / App Store Connect + Play Console(商店價各自獨立,要手動改)
// 前端會把「頁面顯示的金額」以 expected_twd 送進 createPayment 核對,不一致會擋單
// (防 service worker 舊快取頁顯示舊價、實扣新價)→ 改價要「先推 Pages、確認上線、再 deploy functions」

import { defineSecret } from "firebase-functions/params";

// ECPay 機密設定。金流相關 function 都要在 options 加 `secrets: ECPAY_SECRETS`,
// 否則 `firebase functions:secrets:set` 設的值不會注入 process.env,會 fallback 到沙盒。
// 設定方式（值由 owner 設,不進 git）：
//   firebase functions:secrets:set ECPAY_MERCHANT_ID   # 正式商店代號
//   firebase functions:secrets:set ECPAY_HASH_KEY      # 正式 HashKey
//   firebase functions:secrets:set ECPAY_HASH_IV       # 正式 HashIV
//   firebase functions:secrets:set ECPAY_PRODUCTION    # 輸入 true
//   firebase deploy --only functions
// ECPAY_PRODUCTION 決定「打正式還是測試主機」,金流跟發票都要看它 → 抽出來共用,
// 同一個名字不能 defineSecret 兩次。
const ECPAY_PRODUCTION_SECRET = defineSecret("ECPAY_PRODUCTION");

export const ECPAY_SECRETS = [
  defineSecret("ECPAY_MERCHANT_ID"),
  defineSecret("ECPAY_HASH_KEY"),
  defineSecret("ECPAY_HASH_IV"),
  ECPAY_PRODUCTION_SECRET,
];

// 電子發票金鑰。⚠️ 與金流「完全不同」的一組,不可共用 ECPAY_HASH_KEY
//   firebase functions:secrets:set ECPAY_INV_MERCHANT_ID / ECPAY_INV_HASH_KEY / ECPAY_INV_HASH_IV
// ⚠️ 一定要連 ECPAY_PRODUCTION 一起注入。2026-09-23 踩到:字軌 cron 只帶了三個發票金鑰,
//    ECPAY_PRODUCTION 沒注入 → production=false → 拿「正式商店代號」去打「測試主機」
//    → TransCode=115「功能尚未開通」。更危險的是對帳 cron 若補開,會在測試主機「成功」開出假發票。
export const INVOICE_SECRET_NAMES = [
  defineSecret("ECPAY_INV_MERCHANT_ID"),
  defineSecret("ECPAY_INV_HASH_KEY"),
  defineSecret("ECPAY_INV_HASH_IV"),
  ECPAY_PRODUCTION_SECRET,
];

// 同時要金流 + 發票的 function(ecpayCallback、refund)用這個。
// ⚠️ 不能寫 [...ECPAY_SECRETS, ...INVOICE_SECRET_NAMES]:兩邊都有 ECPAY_PRODUCTION,
//    Cloud Run 會拒收「Duplicate secret environment variable」,整支部署失敗(2026-09-23 踩到)。
export const PAYMENT_AND_INVOICE_SECRETS = [...new Set([...ECPAY_SECRETS, ...INVOICE_SECRET_NAMES])];

export const EARLY_BIRD_LIMIT = 100;
// 早鳥收官:此刻起不再接受「新購」早鳥(既有早鳥續扣不受影響——續扣走 callback 沿用 is_early_bird 原價)
export const EARLY_BIRD_END_MS = Date.UTC(2026, 7, 27, 3, 0, 0);   // 2026-08-27 12:00 JST

export type PlanKey = "monthly" | "yearly" | "yearly_early_bird" | "lifetime"
  | "group4_yearly" | "group4_lifetime";   // 揪團(2026-10-18,官網限定;只做 4 人)
export type Source = "web" | "app" | "group";   // group = 揪團團員(權益跟著主揪,自己沒有付款紀錄)
export type SubStatus = "trialing" | "active" | "cancelled" | "expired" | "refunded" | "voided";

export const PLANS: Record<PlanKey, {
  price_twd: number;
  period_days: number;
  ecpay_period_type: "M" | "Y";
  ecpay_frequency: number;
  display_name: string;
}> = {
  monthly: {
    price_twd: 390,   // 2026-09-14 調漲(290→390,年費 1/5 原則襯托年費;舊訂戶綠界照舊授權金額續扣,自動凍漲)
    period_days: 30,
    ecpay_period_type: "M",
    ecpay_frequency: 1,
    display_name: "月費",
  },
  yearly: {
    price_twd: 1990,   // 2026-09-14 調漲(1490→1990);官網輸有效推薦碼 → 現折 WEB_CODE_DISCOUNT_TWD
    period_days: 365,
    ecpay_period_type: "Y",
    ecpay_frequency: 1,
    display_name: "年費",
  },
  yearly_early_bird: {
    price_twd: 990,
    period_days: 365,
    ecpay_period_type: "Y",
    ecpay_frequency: 1,
    display_name: "早鳥年費",
  },
  lifetime: {
    price_twd: 4990,   // 2026-10-13 5990→4990(Mia:5,990 三週只賣 1 張、雙十 3,990 四天 21 張);9/14 曾 2990→5990
    period_days: 365 * 100,    // 100 年 ~= 終身,實際 willRenew=false
    ecpay_period_type: "M",     // 不續扣
    ecpay_frequency: 1,
    display_name: "終身方案",
  },
  // ── 揪團方案(2026-10-18 Mia 定價,官網/綠界限定;App 內不賣、不提)──
  // 主揪付全額,其他人用邀請連結加入(functions/src/group.ts)。只做 4 人;價格 = 個人價 × 4 × 75 折(取整到尾數 90)。
  // 揪團不參加任何打折檔期(SALE 不列),活動只送東西(天數/AI 加量包)。
  group4_yearly:   { price_twd: 5990,  period_days: 365,       ecpay_period_type: "Y", ecpay_frequency: 1, display_name: "揪團年費(4人)" },
  group4_lifetime: { price_twd: 14990, period_days: 365 * 100, ecpay_period_type: "M", ecpay_frequency: 1, display_name: "揪團買斷(4人)" },
};

// 揪團:每個方案的座位數(含主揪本人)
export const GROUP_SEATS: Partial<Record<PlanKey, number>> = { group4_yearly: 4, group4_lifetime: 4 };
export const isGroupPlan = (plan: string): boolean => plan in GROUP_SEATS;
// 一次性買斷(不續扣、退款 7 天內)。⚠️ 新增買斷類方案一律走這個判斷,不要再寫 plan === "lifetime"
export const isLifetimePlan = (plan: string): boolean => plan === "lifetime" || plan === "group4_lifetime";

// ───── PayPal(網頁海外用戶,一次性付款:早鳥年費 / 買斷)─────────────────
// 設定:firebase functions:secrets:set PAYPAL_CLIENT_SECRET
//       上線再:firebase functions:secrets:set PAYPAL_PRODUCTION (輸入 true) + 換 live client id
export const PAYPAL_SECRETS = [
  defineSecret("PAYPAL_CLIENT_SECRET"),
  defineSecret("PAYPAL_PRODUCTION"),   // 設 "true" 走正式;未設/非 true → sandbox
];

// Client ID 是公開值(前端 SDK 也會用);依 PAYPAL_PRODUCTION 選 live / sandbox,可用 env 覆寫。
const PAYPAL_SANDBOX_CLIENT_ID =
  "AeWHhYkZLsmyZzCrVRuxvbBfpeNEqGGDeEQe1uAoAvLA6DFPD_w3yF2-UUzZmcv_mfLWVTzaSzv25Dwt";
const PAYPAL_LIVE_CLIENT_ID =
  "Aeuts8UKvc-wbXSHPrGCuWXOh9_ZnvYugi-ElkAls1eOxEWjjv-Td0N74w0xIQdXLtkW39SIKYewCtFB";

export function paypalConfig() {
  const isProduction = process.env.PAYPAL_PRODUCTION === "true";
  return {
    clientId: process.env.PAYPAL_CLIENT_ID
      || (isProduction ? PAYPAL_LIVE_CLIENT_ID : PAYPAL_SANDBOX_CLIENT_ID),
    secret: process.env.PAYPAL_CLIENT_SECRET || "",
    isProduction,
    currency: "USD",
  };
}

export function paypalApiBase() {
  return paypalConfig().isProduction
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

// ⚠️ PayPal 已於 2026-08-31 全面下架(使用量極低,海外導 App 內購買)。前端入口已移除;
// 後端 functions 保留只為既有 PayPal 買家的退費/對帳,此表僅供 paypal-refund 對帳參考。
// 金額用 USD(PayPal 不直接收 TWD);對帳 ledger 仍記 TWD 標價(PLANS.price_twd)。
// PayPal 是一次性付款不自動續訂 → 不在「續扣鎖價」承諾範圍;調價日(9/7)yearly 要同步改 ~58。
export const PAYPAL_PRICES_USD: Partial<Record<PlanKey, number>> = {
  yearly: 48,                // ≈ NT$1,490
  yearly_early_bird: 32,
  lifetime: 96,
};

// ── 推薦碼折價(官網/綠界限定;iOS/Play 牌價無碼折,引流至低抽成通路)──
// createPayment 建單時:users/{uid}.ref_code 存在且該碼有效(ref_codes 存在/active/非停權/非本人)
// → 建單金額 = price_twd − 折價。定期定額 PeriodAmount 用折後價 → 折後價終身續扣(=「鎖 1,790」承諾)。
// 年費走折價後,callback 不再另發 +30 天(避免雙重好康;月費 +7 天、買斷 AI 加量照舊)。
// 話術=「推薦碼 9 折」,實際取整到十位(1,791→1,790、4,491→4,490,比 9 折再便宜一點)
export const WEB_CODE_DISCOUNT_TWD: Partial<Record<PlanKey, number>> = {
  yearly: 200,     // 折後 1,790,定期定額終身鎖
  lifetime: 500,   // 折後 4,490,一次性(2026-10-13 起;原 5,990−600=5,390);App 內=lifetime_ref 商品
  // 揪團 KOL 碼再約 9 折(取整到尾數 90):年費 5,390、買斷 13,490。新人 9 折不適用揪團(create-payment 擋)
  group4_yearly: 600,
  group4_lifetime: 1500,
};

// ── 雙十檔期(2026-10,Mia 定案)── 官網限定、不用輸碼、人人有;有效推薦碼再疊折。
// 時間一到全自動恢復原價,不必回來改任何東西。前端 campaign.js 的 SALE 必須與這裡一字不差
// (createPayment 會核對 expected_twd,兩邊算出來的價錢不同就擋單)。
//   檔期:2026-10-08 00:00 ~ 2026-10-11 23:59:59(台灣時間)
//   KOL 搶先:2026-10-07 20:00 起,帳上有有效 KOL/個人碼(非活動碼)的人先享檔期價
//   年費 1,990→1,490(定期定額 PeriodAmount=實扣價 → 之後每年續扣都鎖 1,490)、買斷 5,990→3,990;月費不動
//   檔期內有效推薦碼再折:年費 −150(=1,340)、買斷 −400(=3,590);檔期外照舊 WEB_CODE_DISCOUNT_TWD
// ── 雙11 檔期(2026-11-04 Mia 定案)── 同一套機制,只換時間與活動名;價格沿用雙十(商店商品不用重送審)。
//   檔期:2026-11-09 00:00 ~ 2026-11-11 23:59:59(台灣時間,三天);KOL 搶先 2026-11-08 20:00
//   揪團:價格不變、檔期內新開的「揪團年費」四個人每人多送一個月(saleGroupBonusDays);買斷團不送
// ── 考後「發奮圖強優惠」(2026-11-25 Mia 定案,取代原訂聖誕檔)── 同一套機制;年費 1,490,買斷 4,190(有碼 1,340/3,790);揪團年費每人多送一個月。
//   檔期:2026-12-07 00:00 ~ 2026-12-13 23:59:59(台灣時間,七天);沒有 KOL 搶先(kolEarlyStart = start)
export const SALE = {
  id: "jlpt_2026_12",
  start: Date.UTC(2026, 11, 6, 16, 0, 0),          // 2026-12-07 00:00 台灣
  kolEarlyStart: Date.UTC(2026, 11, 6, 16, 0, 0),  // 這檔沒有搶先(= start)
  end: Date.UTC(2026, 11, 13, 15, 59, 59),         // 2026-12-13 23:59:59 台灣(含)
  prices: { yearly: 1490, lifetime: 4190 } as Partial<Record<PlanKey, number>>,
  refDiscount: { yearly: 150, lifetime: 400 } as Partial<Record<PlanKey, number>>,
  groupBonusDays: { group4_yearly: 30 } as Partial<Record<PlanKey, number>>,
};
/** 檔期內(含 KOL 搶先)新開的揪團送幾天;不在檔期或不是送天數的方案 → 0。前端 campaign.js 的 SALE.groupBonusDays 要一致。 */
export function saleGroupBonusDays(plan: PlanKey, now: number): number {
  if (!(now >= SALE.kolEarlyStart && now <= SALE.end)) return 0;
  return SALE.groupBonusDays[plan] || 0;
}

// ── 新人限時 9 折(2026-10-13 Mia 定案)── 官網+App 都有,不用輸碼。
//   對象:從沒成功付款過的帳號(退過費的也不算新人)。
//   時間:帳號建立起 72 小時;上線前就註冊的現有免費用戶,從 launch 起算 72 小時(=統一給一次)。
//   價格:等同推薦碼價(年費 1,790 年年鎖、買斷 4,490;月費不折、不送 +7 天)。檔期價比較低時照檔期價。
//   前端 campaign.js 的 NEWBIE 必須跟這裡一致(scripts/test-sale-price.cjs 對答案)。
export const NEWBIE = {
  launch: Date.UTC(2026, 9, 15, 12, 0, 0),   // 2026-10-15 20:00 台灣
  hours: 72,
};
/** 新人價的截止時間(ms);launch 前一律 0(還沒開始)。純函式,前後端同一個算法。 */
export function newbieUntil(createdMs: number, now: number): number {
  if (!(now >= NEWBIE.launch) || !(createdMs > 0)) return 0;
  return Math.max(createdMs, NEWBIE.launch) + NEWBIE.hours * 3600e3;
}

/**
 * ref_codes 文件是不是「活動碼」(官方/限期碼,如 TSUKIMI、STAYJP200)。
 * 活動碼照樣可以拿推薦碼折價,但「沒有」KOL 搶先資格 —— 搶先是給 KOL/個人碼的粉絲的。
 */
export function isCampaignRefCode(c: { type?: unknown; expires_at?: unknown } | undefined | null): boolean {
  if (!c) return false;
  return c.type === "official" || c.type === "campaign" || typeof c.expires_at === "number";
}

/**
 * 官網(綠界)建單金額的唯一算法。純函式,createPayment 與測試共用。
 * @param hasValidRefCode 帳上推薦碼有效(存在/active/非停權/非本人/未過期)
 * @param isCampaignCode  該碼是活動碼(見 isCampaignRefCode)→ 沒有 KOL 搶先資格
 * @param winback         取消後的個人限時價有效(utils/winback.ts)→ 視同在檔期內(年費/買斷走 SALE.prices,
 *                        有效推薦碼照樣再折 SALE.refDiscount);揪團、月費沒有檔期價所以不受影響。
 *                        回傳的 winback=true 表示「這個價錢是靠個人限時價拿到的」(真的檔期中則為 false)。
 */
/**
 * Stay 家族價(2026-12-23 Mia:「補啊」):買過其他 Stay App(BirdSpeak、StayTW、StayKR…)的帳號,StayJP 年費/買斷 = 原價 8 折(取整 10 元)。
 * 跟其他 App 2026-11-05 定的規則一樣:跟推薦碼、新人價、檔期價「取最低、不疊加」;月費、揪團沒有家族價。
 * 資格由 utils/family.ts 問總部;前端 campaign.js 的 FAMILY 必須與這裡一字不差。
 */
export const FAMILY_PRICES: Partial<Record<PlanKey, number>> = { yearly: 1590, lifetime: 3990 };

export function resolveWebPrice(plan: PlanKey, now: number, hasValidRefCode: boolean, isCampaignCode: boolean, winback = false, family = false) {
  const base = resolveWebPriceBase(plan, now, hasValidRefCode, isCampaignCode, winback);
  const fp = FAMILY_PRICES[plan];
  if (family && fp != null && fp < base.twd) {
    return { twd: fp, list: base.list, onSale: false, refOff: 0, winback: false, family: true };
  }
  return { ...base, family: false };
}
function resolveWebPriceBase(plan: PlanKey, now: number, hasValidRefCode: boolean, isCampaignCode: boolean, winback = false) {
  const list = PLANS[plan].price_twd;
  const salePrice = SALE.prices[plan];
  const inWindow = now >= SALE.start && now <= SALE.end;
  const kolEarly = now >= SALE.kolEarlyStart && now < SALE.start && hasValidRefCode && !isCampaignCode;
  if (salePrice != null && (inWindow || kolEarly || winback)) {
    const refOff = hasValidRefCode ? (SALE.refDiscount[plan] || 0) : 0;
    return { twd: salePrice - refOff, list, onSale: true, refOff, winback: !(inWindow || kolEarly) };
  }
  const refOff = hasValidRefCode ? (WEB_CODE_DISCOUNT_TWD[plan] || 0) : 0;
  return { twd: list - refOff, list, onSale: false, refOff, winback: false };
}

// 退費規則(全自動)
export const REFUND_POLICY = {
  full_refund_days: 7,             // 首次訂閱 7 天內全退
  blacklist_after_refunds: 2,      // 退費滿 2 次 email 永久 blacklist
  no_early_bird_after_refunds: 1,  // 退費 1 次後不享早鳥
};

// 失敗扣款 grace period:超過 N 天還在 failed → 訂閱降級為 expired
// 注意:實際 retry 行為由 ECPay 定期定額系統內部處理(我們沒主動 retry)。
// 14 天只是粗略 grace,還沒對照 ECPay 官方文件確認他們重試次數 / 間隔。
// TODO:查綠界文件確認定期定額扣款失敗重試流程,調整這個值。
export const FAILED_PAYMENT_GRACE_DAYS = 14;

// 環境設定 — 從 functions config 讀
export function ecpayConfig() {
  const isProduction = process.env.ECPAY_PRODUCTION === "true";
  // ⚠️ 資安:正式環境「絕不」fallback 到綠界官方公開的 sandbox 測試金鑰。
  // 否則若正式 secret 沒注入,驗簽會用「全世界都知道的金鑰」→ 任何人可偽造 callback 免費開通/封鎖帳號。
  // 正式模式缺金鑰 → 直接丟錯(fail-closed);sandbox 才允許用公開測試金鑰。
  if (isProduction && (!process.env.ECPAY_HASH_KEY || !process.env.ECPAY_HASH_IV || !process.env.ECPAY_MERCHANT_ID)) {
    throw new Error("ECPay production 金鑰未設定,拒絕以測試金鑰運行");
  }
  return {
    merchantId: process.env.ECPAY_MERCHANT_ID || "3002607",     // sandbox default(僅測試環境)
    hashKey:    process.env.ECPAY_HASH_KEY    || "pwFHCqoQZGmho4w6",   // sandbox 公開金鑰(僅測試環境;正式已於上方擋掉)
    hashIV:     process.env.ECPAY_HASH_IV     || "EkRm7iFT261dpevs",
    isProduction,
    siteOrigin: process.env.SITE_ORIGIN || "https://stayjp.study",
    // 綠界 ECPay 的 callback URL — stayjp.study 是 GitHub Pages,沒有 /api/* proxy
    // 改用 Cloud Function 直接 public URL
    callbackUrl: process.env.ECPAY_CALLBACK_URL || "https://ecpaycallback-lsd7okt5qa-de.a.run.app",
    // user POST redirect URL — ECPay 結帳完把 user 送到這個 function,function 302 轉到 account.html
    returnUrl: process.env.ECPAY_RETURN_URL || "https://ecpayreturn-lsd7okt5qa-de.a.run.app",
  };
}

export function ecpayEndpoint() {
  const cfg = ecpayConfig();
  return cfg.isProduction
    ? "https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5"
    : "https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5";
}

// 信用卡單筆退費 / 取消授權 — DoAction Action=R / E / N (限該筆 TradeNo)
export function ecpayRefundEndpoint() {
  const cfg = ecpayConfig();
  return cfg.isProduction
    ? "https://payment.ecpay.com.tw/CreditDetail/DoAction"
    : "https://payment-stage.ecpay.com.tw/CreditDetail/DoAction";
}

// 定期定額 停止訂閱 — PeriodAction Action=CancelRevoke (用 MerchantTradeNo)
export function ecpayPeriodActionEndpoint() {
  const cfg = ecpayConfig();
  return cfg.isProduction
    ? "https://payment.ecpay.com.tw/Cashier/CreditCardPeriodAction"
    : "https://payment-stage.ecpay.com.tw/Cashier/CreditCardPeriodAction";
}

// 定期定額 訂單查詢 — QueryCreditCardPeriodInfo (用 MerchantTradeNo)
// 回傳 JSON,ExecLog[] 內每期扣款有各自的 TradeNo/gwsr。
// 退定期定額某一期必須用「該期 ExecLog 的 TradeNo」,不能用 callback 首次存的號碼,
// 否則單筆 DoAction 會回「訂單不存在」。
export function ecpayPeriodQueryEndpoint() {
  const cfg = ecpayConfig();
  return cfg.isProduction
    ? "https://payment.ecpay.com.tw/Cashier/QueryCreditCardPeriodInfo"
    : "https://payment-stage.ecpay.com.tw/Cashier/QueryCreditCardPeriodInfo";
}

// 2026-11-07 資安稽核:admin-* 函式的 CORS 只開給官網(以前 cors:true 全開;Bearer 不會自動帶所以沒 CSRF,但沒必要全開)
export const ADMIN_CORS = [/^https:\/\/stayjp\.study$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];
