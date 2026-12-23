// 角色聊天固定開場白的預錄音檔:chat-chars.js 每個情境的 op.jp → images/chars/open/<角色>-<情境>.mp3
// 跟線上 ttsSpeak 同一組設定(ElevenLabs eleven_v3、language_code ja、同一把聲音)。
//   ELEVENLABS_API_KEY=... node scripts/gen-char-open-audio.mjs            只錄還沒有檔的
//   ELEVENLABS_API_KEY=... node scripts/gen-char-open-audio.mjs koharu-m1  指定重錄(可多個)
// eleven_v3 偶爾會念歪(2026-12-23 實測 6 次錯 1 次)→ 錄完每個檔都要用 whisper 聽寫對過才收,念歪的指定重錄。
// op.say = 只給錄音用的寫法(畫面照 op.jp):名字「蓮」會被念成はす,所以錄音時寫成假名。
// 改了 op.jp 一定要重錄,並把 speak-chat.html 裡 images/chars/open/…mp3?v= 的版號加一。
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VOICE = { koharu: '6KjeF79VZF00h2NU8wKp', aoi: 'lhTvHflPVOqgSWyuWQry', ren: 'pUgmTF2V1ptIKsYb6qON' };   // 跟 functions/src/tts-speak.ts 的 EL_CHAR 同一組
const KEY = process.env.ELEVENLABS_API_KEY; if (!KEY) { console.log('缺 ELEVENLABS_API_KEY'); process.exit(1); }
globalThis.window = {}; await import(path.join(ROOT, 'chat-chars.js'));
const only = process.argv.slice(2); const OUT = path.join(ROOT, 'images/chars/open'); fs.mkdirSync(OUT, { recursive: true });
let chars = 0;
for (const k of Object.keys(window.CH_CHARS)) for (const m of window.CH_CHARS[k].mis) {
  const id = k + '-' + m.id, f = path.join(OUT, id + '.mp3');
  if (!m.op || !m.op.jp) continue;
  if (only.length ? !only.includes(id) : fs.existsSync(f)) continue;
  const r = await fetch('https://api.elevenlabs.io/v1/text-to-speech/' + VOICE[k] + '?output_format=mp3_44100_64', {
    method: 'POST', headers: { 'xi-api-key': KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ text: m.op.say || m.op.jp, model_id: 'eleven_v3', language_code: 'ja' }) });
  if (!r.ok) { console.log('✗', id, r.status, (await r.text()).slice(0, 200)); continue; }
  fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); chars += m.op.jp.length;
  console.log('✓', id, m.op.jp);
}
console.log('用掉約', chars, '字');
