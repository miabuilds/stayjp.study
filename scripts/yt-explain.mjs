// YouTube 跟讀(歌曲):幫快取裡每句歌詞補「這句拆解」——重點單字(wd)和文法(gr),前端在句子下面直接攤開。
//
// 寫入格式(Firestore 不收巢狀陣列,同 tk 用 tab 分隔字串):
//   lines[i].wd = ['表層\t平假名讀音\t中文意思', ...]   最多 4 個,表層一定是該句的子字串
//   lines[i].gr = ['句中片段\t中文說明', ...]           最多 3 個,片段一定是該句的子字串
// 讀音優先用 yt-ruby 的 tk(kuromoji+修正表),對不到才用模型給的。產過的句子不重產(省錢),--force 才重跑。
//
// 用法:node scripts/yt-explain.mjs <videoId...>          只處理指定影片(先跑過 yt-ruby)
//       node scripts/yt-explain.mjs --dry <videoId>      只印結果不寫入
// 金鑰:.env 的 PROJECT_ANTHROPIC_KEY(不讀全域 ANTHROPIC_API_KEY)。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const COL = 'yt_captions_cache';
const MODEL = 'claude-haiku-5-5';
const args = process.argv.slice(2);
const dry = args.includes('--dry'), force = args.includes('--force');
const ids = args.filter(a => !a.startsWith('--'));
if (!ids.length) { console.error('用法:node scripts/yt-explain.mjs [--dry] [--force] <videoId...>'); process.exit(1); }
const env = fs.existsSync(path.join(ROOT, '.env')) ? fs.readFileSync(path.join(ROOT, '.env'), 'utf8') : '';
const KEY = (env.match(/^PROJECT_ANTHROPIC_KEY=["']?([^"'\n]+)/m) || [])[1];
if (!KEY) { console.error('.env 沒有 PROJECT_ANTHROPIC_KEY'); process.exit(1); }

const SYS = `你是教台灣人日文的老師,幫日文歌詞逐句做「單字＋文法」拆解,給 N5~N3 程度的學習者看。全部用台灣繁體中文、台灣用語。
每句輸出:
- w:這句裡值得學的實詞(名詞/動詞/形容詞/副詞),最多 4 個,照句中出現順序。每個 = [句中原樣的寫法, 平假名讀音, 簡短中文意思(8 字內)]。
  「句中原樣的寫法」必須是該句裡連續出現的字串(動詞形容詞照句中的活用形抄,例:抱きしめて)。助詞、です/ます、太基本的字(私、あなた、する)不用列,除非整句沒別的字。
- g:這句用到的文法點,最多 3 個。每個 = [句中片段, 中文說明(18 字內)]。片段必須是該句裡連續出現的字串,要包含那個助詞或句型本身(例:"あなたは"→"你（は 標出主題）";"わたしの光"→"我的光（の 表所屬）";"忘れられない"→"忘不了（可能形的否定）")。說明要講「這裡為什麼這樣用」,不要只翻譯。
- 純狀聲詞、純英文、空白或重複到沒東西可講的句子,w 和 g 給空陣列。
- 歌詞常省略助詞、倒裝、用古語(ぬ/けり/まま),遇到就在 g 點出來。
只輸出 JSON 陣列,不要任何其他文字:[{"i":句號,"w":[[..],[..]],"g":[[..],[..]]}, ...],每個輸入句號都要有一筆。`;

async function ask(batch) {
  const user = batch.map(b => `${b.i}\t${b.ja}${b.zh ? '\t(參考譯文:' + b.zh + ')' : ''}`).join('\n');
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 8000, system: SYS, messages: [{ role: 'user', content: user }] }),
    });
    if (r.status === 429 || r.status >= 500) { await new Promise(s => setTimeout(s, 5000 * (attempt + 1))); continue; }
    if (!r.ok) throw new Error('API ' + r.status + ' ' + (await r.text()).slice(0, 200));
    const j = await r.json();
    const txt = (j.content || []).map(c => c.text || '').join('');
    const a = txt.indexOf('['), b = txt.lastIndexOf(']');
    try { return { rows: JSON.parse(txt.slice(a, b + 1)), usage: j.usage }; } catch (e) { if (attempt === 2) throw new Error('回傳不是 JSON'); }
  }
  throw new Error('API 連續失敗');
}

const clean = s => String(s == null ? '' : s).replace(/[\t\n\r]+/g, ' ').trim();
const isHira = s => /^[ぁ-ゖー]+$/.test(s);
function apply(line, row) {
  const ja = line.ja || '';
  const tkRead = {};
  (line.tk || []).forEach(t => { const p = t.split('\t'); if (p[1]) tkRead[p[0]] = p[1]; });
  const wd = [], gr = [];
  for (const w of (row.w || [])) {
    if (!Array.isArray(w) || w.length < 3) continue;
    const s = clean(w[0]), m = clean(w[2]); let r = clean(w[1]);
    if (!s || !m || !ja.includes(s)) continue;
    if (tkRead[s]) r = tkRead[s];
    if (!isHira(r)) r = '';
    if (r === s) r = '';
    if (wd.length < 4 && !wd.some(x => x.startsWith(s + '\t'))) wd.push([s, r, m].join('\t'));
  }
  for (const g of (row.g || [])) {
    if (!Array.isArray(g) || g.length < 2) continue;
    const s = clean(g[0]), m = clean(g[1]);
    if (!s || !m || !ja.includes(s)) continue;
    if (gr.length < 3) gr.push([s, m].join('\t'));
  }
  const pos = x => ja.indexOf(x.split('\t')[0]);
  wd.sort((a, b) => pos(a) - pos(b)); gr.sort((a, b) => pos(a) - pos(b));
  line.wd = wd; line.gr = gr;
}

const { db } = await import('./lib/fire-admin.mjs');
let tin = 0, tout = 0;
for (const id of ids) {
  const ref = db.collection(COL).doc(id), d = await ref.get();
  if (!d.exists) { console.log(`✗ ${id} 快取裡沒有`); continue; }
  const x = d.data(), lines = x.lines || [];
  const todo = lines.map((l, i) => ({ i, ja: (l.ja || '').trim(), zh: l.zh || '' })).filter(b => b.ja && (force || !lines[b.i].wd));
  if (!todo.length) { console.log(`– ${id} 已經有拆解`); continue; }
  let got = 0;
  for (let k = 0; k < todo.length; k += 20) {
    const batch = todo.slice(k, k + 20);
    // 一批回傳壞掉(被截斷/格式錯)就拆成一半重試;拆到剩一句還是壞,那句先跳過(不寫 wd,下次再跑會補)
    const run = async (part) => {
      try {
        const { rows, usage } = await ask(part);
        tin += usage.input_tokens; tout += usage.output_tokens;
        const byI = {}; (rows || []).forEach(r => { if (r && Number.isInteger(r.i)) byI[r.i] = r; });
        for (const b of part) { apply(lines[b.i], byI[b.i] || {}); if (lines[b.i].wd.length || lines[b.i].gr.length) got++; }
      } catch (e) {
        if (part.length === 1) { console.log(`  ! ${id} 第 ${part[0].i + 1} 句跳過:${e.message}`); return; }
        const h = Math.ceil(part.length / 2);
        await run(part.slice(0, h)); await run(part.slice(h));
      }
    };
    await run(batch);
  }
  if (dry) lines.slice(0, 8).forEach(l => console.log(l.ja, '\n   單字', JSON.stringify(l.wd), '\n   文法', JSON.stringify(l.gr)));
  else await ref.update({ lines, explainAt: Date.now() });
  console.log(`${dry ? '(試跑)' : '✅'} ${id} ${String(todo.length).padStart(3)}句,有拆解 ${got} | ${(x.title || '').slice(0, 30)}`);
}
console.log(`tokens in ${tin} / out ${tout}`);
process.exit(0);
