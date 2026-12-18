#!/usr/bin/env node
// 上線前的語音檢查(2026-12-18:「買了完整版後很多聲音沒辦法出來」那次之後加的)。
// 要抓的是「內容加了、音檔沒跟上」:
//   ① 站上每一句會掛喇叭的文字(collect.mjs 重收一次)都要有標準聲音檔 —— 缺一句就擋(結束碼 1)
//   ② tts-config.js 的 Premium 缺檔表要跟本機 Premium 音檔一致(gen-g-miss --check)—— 不一致就擋,
//      不然新句子在 Premium 聲音下會直接沒聲音
//   ③ 缺檔表有多少句只是提醒(那些句子會播標準聲,不會沒聲音),超過門檻再擋
// 用法:node scripts/tts/ship-check.mjs            (ship-queue 的 StayJP 上線腳本推 main 之前跑)
//       TTS_G_MISS_MAX=500 node scripts/tts/ship-check.mjs   調 ③ 的門檻(預設 6000,補錄完再調低)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const run = (args) => execFileSync('node', args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
let bad = 0;

// ① 重收文字 → 每一句都要有標準聲
try { run(['scripts/tts/collect.mjs']); } catch (e) { console.log('✗ collect.mjs 跑不起來:' + String(e.stderr || e.message).slice(0, 300)); process.exit(1); }
const texts = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/tts/texts.json'), 'utf8'));
const dir = path.join(ROOT, 'audio/tts');
const have = new Set(fs.readdirSync(dir).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)));
const man = fs.readFileSync(path.join(dir, 'manifest.js'), 'utf8');
const miss = texts.filter((t) => !have.has(t.hash) || !man.includes(t.hash));
if (miss.length) {
  bad = 1;
  console.log(`✗ 有 ${miss.length} 句沒有標準聲音檔(先跑 npm run tts:generate):`);
  miss.slice(0, 15).forEach((t) => console.log('   ' + String(t.text).slice(0, 40) + '  ← ' + (t.sources || []).slice(0, 2).join(',')));
} else console.log(`✓ 標準聲:${texts.length} 句都有音檔`);

// ② Premium:線上(R2)沒有、缺檔表又沒列的句子 = 會沒聲音 → 擋。反過來(表裡多列了已經有檔的)只是多播標準聲,不擋。
//    「線上有沒有」看上傳紀錄 scripts/out/tts-g/<聲音>/uploaded.txt(只在本機有檔但還沒上傳的不算)
const cfg0 = fs.readFileSync(path.join(ROOT, 'tts-config.js'), 'utf8');
const tbl = new Set(((cfg0.match(/G_MISS_BEGIN\*\/'([^']*)'/) || [])[1] || '').split(' ').filter(Boolean));
const hashes = [...new Set(texts.map((t) => t.hash))];
let silent = new Set(), noLog = false;
for (const v of ['leda', 'charon']) {
  const f = path.join(ROOT, 'scripts/out/tts-g', v, 'uploaded.txt');
  if (!fs.existsSync(f)) { noLog = true; continue; }
  const up = new Set(fs.readFileSync(f, 'utf8').split('\n').map((x) => x.trim().replace(/\.mp3$/, '')).filter(Boolean));
  hashes.forEach((h) => { if (!up.has(h) && !tbl.has(h)) silent.add(h); });
}
if (noLog) { bad = 1; console.log('✗ 找不到 Premium 上傳紀錄(scripts/out/tts-g/*/uploaded.txt),無法確認線上有沒有檔'); }
else if (silent.size) {
  bad = 1;
  console.log(`✗ 有 ${silent.size} 句 Premium 線上沒有檔、缺檔表也沒列 → 選自然語音的人會沒聲音(跑 npm run tts:google:miss 再 commit tts-config.js):`);
  texts.filter((t) => silent.has(t.hash)).slice(0, 10).forEach((t) => console.log('   ' + String(t.text).slice(0, 40)));
} else console.log('✓ Premium:線上沒有檔的句子都在缺檔表裡(會播標準聲)');

// ③ 缺檔表大小
const cfg = fs.readFileSync(path.join(ROOT, 'tts-config.js'), 'utf8');
const m = cfg.match(/G_MISS_BEGIN\*\/'([^']*)'/);
const n = m ? m[1].split(' ').filter(Boolean).length : 0;
const max = +(process.env.TTS_G_MISS_MAX || 6000);
if (n > max) { bad = 1; console.log(`✗ Premium 還沒錄的句子有 ${n} 句,超過門檻 ${max}(跑 npm run tts:google && npm run tts:google:upload)`); }
else console.log((n ? '△' : '✓') + ` Premium 還沒錄的句子:${n} 句(這些會播標準聲)`);

process.exit(bad);
