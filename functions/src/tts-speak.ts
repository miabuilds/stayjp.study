// 雲端語音合成:text → Google Cloud Text-to-Speech → mp3(base64)。
// 給「情境對話」模式的 AI 回覆發聲用 —— 對話是即時生成的,沒辦法像主站那樣預錄 VOICEVOX,
// 所以改接 Google TTS(ja-JP Neural2,自然好聽)。
// 認證:用 functions 的 ADC(google-auth-library 自動取用執行環境的 service account),
// 不需 API key、不需額外 SDK。TTS API 已在專案啟用。
// ⚠️ 測試版:限 admin 呼叫 → 真實用戶打不到、不產生成本、不曝光。
import * as functions from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import * as admin from "firebase-admin";
import { GoogleAuth } from "google-auth-library";
import { getAiConfig, consumeQuota, isPremiumUser } from "./ai-quota";

if (admin.apps.length === 0) admin.initializeApp();

const ADMIN_EMAILS = ["stayjpplan@gmail.com", "abc83327@gmail.com"];
const googleAuth = new GoogleAuth({ scopes: "https://www.googleapis.com/auth/cloud-platform" });

// 允許的日語聲音(擋掉亂帶參數);預設女聲 B。
const VOICES: Record<string, string> = {
  "f": "ja-JP-Neural2-B",   // 女
  "m": "ja-JP-Neural2-C",   // 男
  "f2": "ja-JP-Neural2-D",  // 女(另一種音色)
};

// 角色聊天(2026-12-20)三位角色的聲音:ElevenLabs 聲音庫(Mia 試聽後選的)。
// [ElevenLabs voice id, 失敗/到上限/沒金鑰時退回的 Google 聲音]
const ELEVENLABS_API_KEY = defineSecret("ELEVENLABS_API_KEY");
const EL_CHAR: Record<string, [string, string]> = {
  koharu: ["6KjeF79VZF00h2NU8wKp", "f"],
  aoi: ["lhTvHflPVOqgSWyuWQry", "f2"],
  ren: ["pUgmTF2V1ptIKsYb6qON", "m"],
};
// ElevenLabs 按字計費、點數是預付的 → 全站每天有上限,超過就退回 Google。
// 2026-12-21 Mia:「先做每日上限」→ 200 句。
// 2026-12-29:12/21 升級的點數 8 天用完 → 上限改成照「字元」算(句子長短差很多,照句數擋不住);
//   config/ai 的 elDailyChars 可以不部署直接調。失敗的那次把字元退回去;
//   ElevenLabs 回「額度用完」後 30 分鐘內不再去問(省一趟來回,使用者不用多等)。
const EL_DAILY_CHARS = 1200;
const elDay = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
async function elQuota(chars: number, cap: number): Promise<boolean> {
  try {
    const ref = admin.firestore().doc("counters/tts_el_" + elDay());
    return await admin.firestore().runTransaction(async (tx) => {
      const d: any = (await tx.get(ref)).data() || {};
      if ((d.chars || 0) + chars > cap) return false;
      tx.set(ref, { n: (d.n || 0) + 1, chars: (d.chars || 0) + chars }, { merge: true });
      return true;
    });
  } catch { return false; }   // 計數壞了就不用按字計費的那條路
}
async function elRefund(chars: number): Promise<void> {
  try {
    await admin.firestore().doc("counters/tts_el_" + elDay()).set(
      { n: admin.firestore.FieldValue.increment(-1), chars: admin.firestore.FieldValue.increment(-chars) }, { merge: true });
  } catch { /* 退不回去就算了,只會讓當天少用一點 */ }
}
// 好聲音(ElevenLabs)只給付費用戶;免費帳號一共可以試聽幾句(預設 5,一生一次;config/ai 的 elFreeTrial 可調)(2026-12-29 Mia)。
const EL_FREE_TRIAL = 5;
async function elTrialLeft(uid: string, max: number): Promise<boolean> {
  try { const d: any = (await admin.firestore().doc("el_trial/" + uid).get()).data() || {}; return Number(d.n || 0) < max; } catch { return false; }
}
async function elTrialUse(uid: string): Promise<void> {
  try { await admin.firestore().doc("el_trial/" + uid).set({ n: admin.firestore.FieldValue.increment(1) }, { merge: true }); } catch { /* ignore */ }
}
let elDownUntil = 0;   // 這台執行個體記得的「額度用完」時間;另外寫一份到 Firestore 給其他執行個體看
async function elIsDown(): Promise<boolean> {
  if (Date.now() < elDownUntil) return true;
  try {
    const d: any = (await admin.firestore().doc("counters/tts_el_down").get()).data() || {};
    if (Number(d.until) > Date.now()) { elDownUntil = Number(d.until); return true; }
  } catch { /* 讀不到就當作沒壞 */ }
  return false;
}
async function elMarkDown(): Promise<void> {
  elDownUntil = Date.now() + 30 * 60 * 1000;
  try { await admin.firestore().doc("counters/tts_el_down").set({ until: elDownUntil }); } catch { /* ignore */ }
}
async function elevenSpeak(voiceId: string, text: string, cap: number): Promise<string | null> {
  let key = "";
  try { key = ELEVENLABS_API_KEY.value(); } catch { key = ""; }
  if (!key) return null;
  if (await elIsDown()) return null;
  if (!(await elQuota(text.length, cap))) return null;
  try {
    const r = await fetch("https://api.elevenlabs.io/v1/text-to-speech/" + voiceId + "?output_format=mp3_44100_64", {
      method: "POST",
      headers: { "xi-api-key": key, "content-type": "application/json" },
      signal: (AbortSignal as any).timeout ? (AbortSignal as any).timeout(20000) : undefined,
      body: JSON.stringify({ text, model_id: "eleven_v3", language_code: "ja" }),   // 試聽時用的同一組設定
    });
    if (!r.ok) {
      const et = await r.text().catch(() => "");
      console.warn("[tts-el] " + r.status + " " + et.slice(0, 120));
      if (/quota_exceeded/.test(et)) await elMarkDown();
      await elRefund(text.length);
      return null;
    }
    return Buffer.from(await r.arrayBuffer()).toString("base64");
  } catch { await elRefund(text.length); return null; }
}

export const ttsSpeak = functions.onRequest(
  { cors: true, region: "asia-east1", secrets: [ELEVENLABS_API_KEY] },
  async (req, res) => {
    try {
      if (req.method !== "POST") { res.status(405).json({ error: "method_not_allowed" }); return; }   // 爬蟲 GET 戳門 → 405,不進錯誤日誌
      const idToken = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
      const decoded = await admin.auth().verifyIdToken(idToken);
      const isAdmin = ADMIN_EMAILS.includes((decoded.email || "").toLowerCase()) && decoded.email_verified === true;
      const cfg = await getAiConfig();
      if (!isAdmin && !cfg.public) {
        res.status(403).json({ error: "測試版限 admin 帳號" }); return;
      }
      if (!isAdmin) {
        const blocked = await consumeQuota(decoded.uid, "tts", cfg);
        if (blocked) { res.status(402).json({ error: "quota", message: blocked }); return; }
      }
      const { text, voice, rate } = (req.body || {}) as { text?: string; voice?: string; rate?: number };
      if (!text || !text.trim()) { res.status(400).json({ error: "缺 text" }); return; }

      let vKey = voice || "f";
      if (Object.prototype.hasOwnProperty.call(EL_CHAR, vKey)) {
        const [elId, back] = EL_CHAR[vKey];
        const capRaw = Number((cfg as any).elDailyChars);
        // 角色的名字寫成漢字時 ElevenLabs 會念成別的音(蓮 → はす,2026-12-23 錄開場白時抓到)→ 送去念之前換成假名;畫面上的字不變
        const say = text.slice(0, 400).replace(/蓮/g, "れん");
        const trialRaw = Number((cfg as any).elFreeTrial);
        const paid = isAdmin || (await isPremiumUser(decoded.uid));
        const trial = !paid && (await elTrialLeft(decoded.uid, Number.isFinite(trialRaw) && trialRaw >= 0 ? trialRaw : EL_FREE_TRIAL));
        const b64 = paid || trial ? await elevenSpeak(elId, say, Number.isFinite(capRaw) && capRaw >= 0 ? capRaw : EL_DAILY_CHARS) : null;
        if (b64) { if (trial) await elTrialUse(decoded.uid); res.json({ audio: b64, engine: "elevenlabs" }); return; }
        vKey = back;
      }
      const voiceName = VOICES[vKey] || VOICES.f;
      const speakingRate = Math.min(1.3, Math.max(0.7, Number(rate) || 1.0));

      const client = await googleAuth.getClient();
      const at = await client.getAccessToken();
      const r = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
        method: "POST",
        headers: { "Authorization": "Bearer " + at.token, "content-type": "application/json" },
        body: JSON.stringify({
          input: { text: text.slice(0, 400) },
          voice: { languageCode: "ja-JP", name: voiceName },
          audioConfig: { audioEncoding: "MP3", speakingRate, pitch: 0 },
        }),
      });
      const j: any = await r.json();
      if (!r.ok) { res.status(502).json({ error: "TTS " + r.status, detail: JSON.stringify(j).slice(0, 300) }); return; }
      res.json({ audio: j.audioContent });   // base64 mp3;前端用 data:audio/mp3;base64, 播放
    } catch (e: any) {
      res.status(500).json({ error: String((e && e.message) || e) });
    }
  },
);
