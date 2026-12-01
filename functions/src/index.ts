// Cloud Functions entry — export 所有 HTTP / scheduled functions
//
// 部署:`pnpm deploy` (or `firebase deploy --only functions`)
// 部署前先設環境變數:
//   firebase functions:secrets:set ECPAY_MERCHANT_ID
//   firebase functions:secrets:set ECPAY_HASH_KEY
//   firebase functions:secrets:set ECPAY_HASH_IV
//   firebase functions:secrets:set ECPAY_PRODUCTION
//   firebase functions:secrets:set SITE_ORIGIN
//   firebase functions:secrets:set REVENUECAT_WEBHOOK_SECRET

export { createPayment } from "./create-payment";
export { groupApi } from "./group";   // 揪團(2026-10-18 做、10/19 上線,前端 group.html)
export { buddyApi } from "./buddy";   // 讀書夥伴/讀書小屋(2026-10-20,免費;前端 buddy.html)
export { shujiApi } from "./shuji";   // 熟記本互查:這個 Google/Apple 帳號是不是 StayJP 付費會員(2026-10-30 熟記本已獨立,只剩這支)
export { ecpayCallback } from "./ecpay-callback";
export { ecpayReturn } from "./ecpay-return";
export { refund } from "./refund";
export { cancelSubscription } from "./cancel-subscription";
export { precheck } from "./precheck-http";
export { chargeback } from "./chargeback";
export { revenuecatWebhook } from "./revenuecat-webhook";
export { dailyRetryCron } from "./daily-retry-cron";
export { adminResetBilling } from "./admin-reset-billing";
export { adminListSubscribers } from "./admin-list-subscribers";
export { adminGaStats } from "./admin-ga-stats";
export { speakFeedback } from "./speak-feedback";
export { speakChat } from "./speak-chat";
export { askTutor } from "./ask-tutor";
export { ytCaptions, ytCaptionsSeed } from "./yt-captions";
export { ttsSpeak } from "./tts-speak";
export { redeemCode } from "./redeem-code";
export { adminUnblockUser } from "./admin-unblock-user";
export { adminUserStats } from "./admin-user-stats";
export { kolStats } from "./kol-stats";
// KOL 連結點擊 + App 註冊 IP 歸因(IP 只存加鹽雜湊、48h 刪除;見 ref-click.ts)
export { refClick, claimRefByIp, refClickCleanup } from "./ref-click";
export { validateRefCode } from "./validate-ref-code";
export { newbieOffer } from "./newbie-offer";
export { getMyRefCode } from "./get-my-ref-code";
export { partnerJoin } from "./partner-join";
export { partnerUpdatePayout } from "./partner-update-payout";
export { commissionLockCron } from "./commission-lock-cron";
export { adminSettleKolPayout } from "./admin-settle-kol-payout";
export { kolRequestPayout } from "./kol-request-payout";
export { dailySubAuditCron } from "./daily-sub-audit-cron";
export { earlybirdCloseCron } from "./earlybird-close-cron";
export { adminFreeAccess } from "./admin-free-access";
export { adminCleanupPending } from "./admin-cleanup-pending";
export { adminRecomputeEarlyBird } from "./admin-recompute-earlybird";
export { adminSetSubscription } from "./admin-set-subscription";
export { adminErrorLog } from "./admin-error-log";
export { deleteAccount } from "./delete-account";
export { mintCustomToken } from "./mint-custom-token";
export { paypalCreateOrder } from "./paypal-create-order";
export { paypalCaptureOrder } from "./paypal-capture-order";
export { paypalRefund } from "./paypal-refund";
export { paymentHealth } from "./payment-health";

export { adminPurgeTest } from "./admin-purge-test";

export { rcSyncSubscription } from "./rc-sync-subscription";
export { startTrial } from "./start-trial";
export { trialEmailCron } from "./trial-email-cron";
export { examCampaignCron } from "./exam-campaign-cron";
export { kolCommissionReconcileCron } from "./kol-commission-reconcile-cron";
// 雙11 檔期已結束(11/13 起 no-op),不再匯出;雲端那支可 `firebase functions:delete sale1111Cron`
export { salejlptCron } from "./salejlpt-cron";   // 考後發奮圖強優惠活動信(12/7、12/13)

// 每日盯梢發票字軌(財政部配號由綠界業務兩個月申請一次,我們只能提早知道要催)
export { invoiceWordCron } from "./invoice-word-cron";
// 每日對帳:收了幾筆錢 vs 開了幾張發票,漏開隔天就會被抓到
export { invoiceAuditCron } from "./invoice-audit-cron";

// Mia 的電子報(stayjp.study/letters):訂閱(雙重確認)/退訂/每小時照 feed.json 排寄
export { newsletterSubscribe, newsletterConfirm, newsletterUnsub, newsletterCron, newsletterPrefs, newsletterAdmin } from "./newsletter";
export { adminEcpayPeriodLog } from "./admin-ecpay-period-log";
// 回饋/回報一有變動就把未處理清單推到總部後台(原本靠 GitHub 排程,常被跳過半天)
export { hqFeedbackPush, hqReportPush } from "./hq-feedback-push";

// 伺服器推播(2026-11):App 登記 Expo push token + owner 後台統計/發送(push.ts)
export { pushRegister, adminPushStats, adminPushSend } from "./push";
