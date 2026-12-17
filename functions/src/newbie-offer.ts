// HTTP function:查「我現在有沒有新人限時 9 折、到幾點」。官網 pricing / 倒數條、App Paywall 都打這支。
// 要登入(Bearer idToken);沒登入回 { until: 0 }。回應只有截止時間,不外洩付款紀錄。
// 2026-12-17:多回 winback = 取消訂閱後個人限時價的截止時間(ms;沒有就 0)。第一次查到符合條件的人會在這裡建立期限(utils/winback.ts)。
import * as functions from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import { getNewbieOffer } from "./utils/newbie";
import { getWinback } from "./utils/winback";
import { NEWBIE } from "./utils/constants";

if (admin.apps.length === 0) admin.initializeApp();

export const newbieOffer = functions.onRequest(
  { cors: true, region: "asia-east1", invoker: "public", maxInstances: 5, timeoutSeconds: 30, memory: "256MiB", concurrency: 40 },
  async (req, res) => {
    const idToken = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!idToken) { res.json({ until: 0, winback: 0, launch: NEWBIE.launch, hours: NEWBIE.hours }); return; }
    try {
      const uid = (await admin.auth().verifyIdToken(idToken)).uid;
      const [{ until }, wb] = await Promise.all([getNewbieOffer(uid), getWinback(uid, { create: true })]);
      res.json({ until, winback: wb.endsAt, launch: NEWBIE.launch, hours: NEWBIE.hours });
    } catch {
      res.json({ until: 0, winback: 0, launch: NEWBIE.launch, hours: NEWBIE.hours });
    }
  },
);
