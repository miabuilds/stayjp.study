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
// 「有檔」= 本機有檔而且已經傳上 R2(上傳紀錄 scripts/out/tts-g/<聲音>/uploaded.txt)。
// 2026-12-18:只看本機的話,補錄到一半(產了還沒上傳)跑這支會把那些句子從缺檔表拿掉 → 線上 404 沒聲音。沒有上傳紀錄時才退回只看本機。
const have = voices.map(v => {
  const local = new Set(fs.readdirSync(path.join(gdir, v)).filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4)));
  const log = path.join(root, 'scripts/out/tts-g', v, 'uploaded.txt');
  if (!fs.existsSync(log)) return local;
  const up = new Set(fs.readFileSync(log, 'utf8').split('\n').map(x => x.trim().replace(/\.mp3$/, '')).filter(Boolean));
  return new Set([...local].filter(h => up.has(h)));
});
// 強制退回標準聲的句子(scripts/tts/g-force-miss.txt,一行一句原文):Premium 那一版確定念錯、還沒重錄驗過的。
// 2026-12-18:標準聲念錯的句子修正重錄後,Premium 版當初是照舊讀音釘的,也是錯的 → 先列在這裡,重錄驗過再從檔案拿掉。
const forceFile = path.join(root, 'scripts/tts/g-force-miss.txt');
const forced = new Set(fs.existsSync(forceFile) ? fs.readFileSync(forceFile, 'utf8').split('\n').map(x => x.trim()).filter(x => x && !x.startsWith('#')).map(t => win.__TTS[t]).filter(Boolean) : []);
const miss = hashes.filter(h => forced.has(h) || !have.every(s => s.has(h)));
const cfgPath = path.join(root, 'tts-config.js');
const cfg = fs.readFileSync(cfgPath, 'utf8');
const A = '/*G_MISS_BEGIN*/', B = '/*G_MISS_END*/';
const i = cfg.indexOf(A), j = cfg.indexOf(B);
if (i < 0 || j < 0) { console.error('tts-config.js 找不到 G_MISS 標記'); process.exit(2); }
const next = cfg.slice(0, i + A.length) + "'" + miss.join(' ') + "'" + cfg.slice(j);
console.log(`全站 ${hashes.length} 句,Premium 缺 ${miss.length} 句`);
if (process.argv.includes('--check')) { if (next !== cfg) { console.error('TTS_G_MISS 跟現況不一致,請跑 node scripts/tts/gen-g-miss.mjs'); process.exit(1); } console.log('一致'); }
else if (next !== cfg) { fs.writeFileSync(cfgPath, next); console.log('已更新 tts-config.js'); } else console.log('沒有變動');
