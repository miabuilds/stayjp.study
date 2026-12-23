// HTTP function:查「我現在有沒有新人限時 9 折、到幾點」。官網 pricing / 倒數條、App Paywall 都打這支。
// 要登入(Bearer idToken);沒登入回 { until: 0 }。回應只有截止時間,不外洩付款紀錄。
// 2026-12-17:多回 winback = 取消訂閱後個人限時價的截止時間(ms;沒有就 0)。第一次查到符合條件的人會在這裡建立期限(utils/winback.ts)。
import * as functions from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import { getNewbieOffer } from "./utils/newbie";
import { getWinback } from "./utils/winback";
import { NEWBIE } from "./utils/constants";
import { getFamily, FAMILY_SECRETS } from "./utils/family";

if (admin.apps.length === 0) admin.initializeApp();

export const newbieOffer = functions.onRequest(
  { secrets: FAMILY_SECRETS, cors: true, region: "asia-east1", invoker: "public", maxInstances: 5, timeoutSeconds: 30, memory: "256MiB", concurrency: 40 },
  async (req, res) => {
    const idToken = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!idToken) { res.json({ until: 0, winback: 0, family: false, launch: NEWBIE.launch, hours: NEWBIE.hours }); return; }
    try {
      const dec = await admin.auth().verifyIdToken(idToken);
      const uid = dec.uid;
      // family = Stay 家族價資格(2026-12-23):買過別的 Stay App → 年費/買斷 8 折(utils/family.ts)
      const [{ until }, wb, family] = await Promise.all([getNewbieOffer(uid), getWinback(uid, { create: true }), getFamily(uid, dec.email || "")]);
      res.json({ until, winback: wb.endsAt, family, launch: NEWBIE.launch, hours: NEWBIE.hours });
    } catch {
      res.json({ until: 0, winback: 0, family: false, launch: NEWBIE.launch, hours: NEWBIE.hours });
    }
  },
);
