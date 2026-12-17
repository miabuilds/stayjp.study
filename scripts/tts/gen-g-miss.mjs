// gen-g-miss.mjs — 列出「主音檔有、Premium 自然語音還沒產」的句子,寫進 tts-config.js 的 TTS_G_MISS。
// 為什麼:新內容只產了標準聲、沒跑 tts:google 時,選自然語音的人會拿到不存在的網址。
//   speak() 有退路,但文章朗讀、聽力、打字等十幾個播放點沒有 → 直接沒聲音(2026-12 商店評論)。
//   有了這張表,ttsUrl() 對缺檔的句子直接給標準聲,任何播放點都不會靜音。
// 用法:node scripts/tts/gen-g-miss.mjs          (每次產完/上傳完 Premium 音檔、或加了新內容之後跑)
//       node scripts/tts/gen-g-miss.mjs --check  (只檢查:表跟現況不一致就結束碼 1)
// Premium 音檔資料夾:環境變數 TTS_G_DIR,預設 ../stay-jp-audio/tts-g(repo 外)。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const gdir = process.env.TTS_G_DIR || path.resolve(root, '../stay-jp-audio/tts-g');
const win = {}; new Function('window', fs.readFileSync(path.join(root, 'audio/tts/manifest.js'), 'utf8'))(win);
const hashes = [...new Set(Object.values(win.__TTS))].sort();
const voices = ['leda', 'charon'];
const have = voices.map(v => new Set(fs.readdirSync(path.join(gdir, v)).filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4))));
const miss = hashes.filter(h => !have.every(s => s.has(h)));
const cfgPath = path.join(root, 'tts-config.js');
const cfg = fs.readFileSync(cfgPath, 'utf8');
const A = '/*G_MISS_BEGIN*/', B = '/*G_MISS_END*/';
const i = cfg.indexOf(A), j = cfg.indexOf(B);
if (i < 0 || j < 0) { console.error('tts-config.js 找不到 G_MISS 標記'); process.exit(2); }
const next = cfg.slice(0, i + A.length) + "'" + miss.join(' ') + "'" + cfg.slice(j);
console.log(`全站 ${hashes.length} 句,Premium 缺 ${miss.length} 句`);
if (process.argv.includes('--check')) { if (next !== cfg) { console.error('TTS_G_MISS 跟現況不一致,請跑 node scripts/tts/gen-g-miss.mjs'); process.exit(1); } console.log('一致'); }
else if (next !== cfg) { fs.writeFileSync(cfgPath, next); console.log('已更新 tts-config.js'); } else console.log('沒有變動');
