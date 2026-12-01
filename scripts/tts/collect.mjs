#!/usr/bin/env node
// Walk every data source on the site, gather every Japanese string we want spoken,
// and write a deduped list to texts.json.
//
// Sources:
//   index.html  — N5 + N4 grammar entries (inline)
//   grammar-n3.js / n2.js / n1.js — N3..N1 grammar
//   vocab-n5.js .. vocab-n1.js — vocab entries (use r||w for accuracy)
//   confusables.js — cf.words[].w + cf.eg[].j
//   verbs.html — hardcoded speak('xxx') call sites
//
// Each text is stored ONCE with the list of source labels that referenced it.

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, TEXTS_JSON, hashText, stripHtml } from './_lib.mjs';

const map = new Map(); // text -> Set<string source label>
function add(text, source) {
  const t = (text || '').trim();
  if (!t) return;
  if (!map.has(t)) map.set(t, new Set());
  map.get(t).add(source);
}

// ---- helpers ------------------------------------------------------------
function evalArrayFromFile(file, varName) {
  const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const fn = new Function(code + `; return typeof ${varName} !== 'undefined' ? ${varName} : null;`);
  return fn();
}

// Scan a chunk of source for {id:"<level>-N",...,eg:[{j:"...",z:"..."}, ...]} and emit each j.
function harvestInlineGrammar(src, levelPrefix, sourceLabel) {
  const entryRe = new RegExp(`\\{id:"(${levelPrefix}-\\d+)",.*?eg:\\[(.*?)\\](?:,n:"(?:\\\\.|[^"\\\\])*")?\\}`, 'g');
  const egRe = /\{j:"((?:\\.|[^"\\])*)",z:"(?:\\.|[^"\\])*"(?:,g:"(?:\\.|[^"\\])*")?\}/g;   // g=動詞類別小標(2026-09-15 起,可有可無)
  let m;
  while ((m = entryRe.exec(src))) {
    const block = m[2];
    let e;
    egRe.lastIndex = 0;
    while ((e = egRe.exec(block))) {
      const j = stripHtml(e[1]);
      if (j) add(j, `${sourceLabel}#${m[1]}`);
    }
  }
}

// ---- collect ------------------------------------------------------------
console.log('Scanning sources...');

// Grammar:N5/N4 早期 inline 在 index.html,後來搬出去獨立檔(Firestore content/master 同步用)
// 兩處都掃,index.html 是歷史遺留,grammar-{n5,n4}.js 是當前真實 source of truth
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
harvestInlineGrammar(html, 'n5', 'grammar-n5-inline');
harvestInlineGrammar(html, 'n4', 'grammar-n4-inline');

// Grammar in standalone files (N5 N4 N3 N2 N1) — N5/N4 是 2026-05 後新增的 fallback 檔
for (const lv of ['n5', 'n4', 'n3', 'n2', 'n1']) {
  const file = `grammar-${lv}.js`;
  if (!fs.existsSync(path.join(ROOT, file))) continue;
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  harvestInlineGrammar(src, lv, `grammar-${lv}`);
}

// Vocab — every file uses const VOCAB_<LEVEL> = [{w,r,m,c,...}, ...]
for (const lv of ['n5', 'n4', 'n3', 'n2', 'n1']) {
  const file = `vocab-${lv}.js`;
  const data = evalArrayFromFile(file, `VOCAB_${lv.toUpperCase()}`);
  if (!Array.isArray(data)) continue;
  for (const item of data) {
    const text = (item.r || item.w || '').trim();
    if (!text) continue;
    add(text, `vocab-${lv}`);
    // Example sentence (item.ex.j = {j,z,e}) — 點例句喇叭讀 j 原文
    if (item.ex && item.ex.j) {
      const j = stripHtml(item.ex.j);
      if (j) add(j, `vocab-${lv}#${item.w || text}`);
    }
  }
}

// 闖關文法那一步的「用你剛背的字造句」(path-skit-n*.js 的 PATH_EG):2026-12-01 才發現這 2,327 句從來沒進過這裡,
// 所以每一關文法頁的喇叭按了都沒聲音(試用回饋)。
{
  const vm = await import('node:vm');
  const ctx = { window: {} }; ctx.window = ctx; vm.createContext(ctx);
  for (const f of fs.readdirSync(ROOT).filter((x) => /^path-skit-n\d-\d+\.js$/.test(x)).sort()) {
    try { vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx); } catch (e) { console.warn('path-skit 讀取失敗', f, e.message); }
  }
  let n = 0;
  for (const [k, arr] of Object.entries(ctx.PATH_EG || {})) for (const e of arr || []) { const j = stripHtml(e.j); if (j) { add(j, `path-eg#${k}`); n++; } }
  console.log('  path-eg', n);
}

// Confusables — cf.words[].w + cf.eg[].j
const confSrc = fs.readFileSync(path.join(ROOT, 'confusables.js'), 'utf8');
const CONFUSABLES = (new Function(confSrc + '; return typeof CONFUSABLES !== "undefined" ? CONFUSABLES : null;'))();
if (Array.isArray(CONFUSABLES)) {
  for (const cf of CONFUSABLES) {
    if (Array.isArray(cf.words)) {
      for (const w of cf.words) add(w.w, 'confusables-word');
    }
    if (Array.isArray(cf.eg)) {
      for (const e of cf.eg) add(stripHtml(e.j), 'confusables-eg');
    }
  }
}

// Verbs page — extract every speak('...') argument.
const verbsHtml = fs.readFileSync(path.join(ROOT, 'verbs.html'), 'utf8');
const verbRe = /speak\('([^']+)'\)/g;
let v;
while ((v = verbRe.exec(verbsHtml))) add(v[1], 'verbs');

// Listening — every script:"..." inside listening-items.js (LISTENING_ITEMS_SRC bank).
// Frontend (listening.js:234) feeds script.replace(/\n/g, '。') to speakText, so we mirror that.
// 2026-05-26:從 listening.js 改成 listening-items.js — 資料早就搬走了
const listenSrc = fs.readFileSync(path.join(ROOT, 'listening-items.js'), 'utf8');
const scriptRe = /script:"((?:\\.|[^"\\])*)"/g;
let ls;
while ((ls = scriptRe.exec(listenSrc))) {
  // Decode JS string escapes (\\n -> newline, \" -> ", etc.) then join with 。
  const raw = ls[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  add(raw.replace(/\n/g, '。'), 'listening');
}
// 日檢模式的日文題目(qj)也要有音檔(原文播完接著唸題目)
for (const m of listenSrc.matchAll(/qj:\s*"((?:\\.|[^"\\])*)"/g)) {
  add(m[1].replace(/\\"/g, '"'), 'listening-q');
}

// Articles — 文章閱讀:每篇 body 拆句,去空白(前端 speak 的 key 是去空白的句子)
const artCode = fs.readFileSync(path.join(ROOT, 'articles.js'), 'utf8');
const articles = (new Function('window', artCode + '; return window.ARTICLES;'))({}) || [];
for (const a of articles) {
  const sents = (a.body || '').match(/[^。！？]+[。！？]?/g) || [];
  for (const s of sents) {
    const clean = s.replace(/\s/g, '');
    if (clean) add(clean, `article#${a.id}`);
  }
  // 重點單字的讀音也要有語音(單字分頁的 🔊)。讀音優先,退回漢字。
  for (const v of (a.vocab || [])) {
    const w = (v.r || v.w || '').trim();
    if (w) add(w, `article-vocab#${a.id}`);
  }
}

// 生活會話 — phrases.html 的 SCENES[].lines[].jp(硬編在頁面內的對話句)。
// 前端 speakLine 用 __TTS[l.jp] 找 mp3,沒有就沒喇叭圖示、點了也沒聲。歷史坑:同今日故事,
// 對話句從沒被 collect 掃到 → 30 句幾乎全靜音。併進主流程根治。
const phrasesHtml = fs.readFileSync(path.join(ROOT, 'phrases.html'), 'utf8');
const phraseRe = /jp:\s*'((?:\\.|[^'\\])*)'/g;
let ph;
while ((ph = phraseRe.exec(phrasesHtml))) {
  const j = ph[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\');
  add(j, 'phrases');
}

// JLPT 刷題特區聴解 — jlpt-questions.js 的 at:'…'(合成用文本;au 是顯示原文不合成)。
const jlptQSrc = fs.readFileSync(path.join(ROOT, 'jlpt-questions.js'), 'utf8');
const atRe = /at:\s*'((?:\\.|[^'\\])*)'/g;
let jq;
while ((jq = atRe.exec(jlptQSrc))) {
  const j = jq[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\');
  add(j, 'jlpt-listening');
}

// 接続詞總整理 — conjunctions.html 的 CONJ 例句(eg:'…')。前端 speak(eg) 播 __TTS[eg]。
const conjHtml = fs.readFileSync(path.join(ROOT, 'conjunctions.html'), 'utf8');
const egRe = /eg:\s*'((?:\\.|[^'\\])*)'/g;
let cj;
while ((cj = egRe.exec(conjHtml))) {
  const j = cj[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\');
  add(j, 'conjunctions');
}

// 必學基礎 — essentials-data.js(總表 essentials.html 與日語從頭學小課共用)的資料陣列(數字/量詞/時間/日期/家族/疑問詞/助詞)。
// 前端 speak(讀音);替讀「よん / し」只念第一個。
try {
  const essSrc = fs.readFileSync(path.join(ROOT, 'essentials-data.js'), 'utf8');
  const sandbox = {};
  (new Function('window', 'module', essSrc))(sandbox, undefined);
  const arrs = sandbox.ESS;
  const say = y => String(y).split('/')[0].trim();
  for (const key of ['NUM', 'NUM_CH', 'JI', 'FUN', 'YOUBI', 'GATSU', 'NICHI', 'GIMON']) {
    for (const r of arrs[key]) add(say(r[1]), 'essentials');
  }
  for (const c of arrs.COUNTERS) for (const r of c.rows) add(say(r[1]), 'essentials');
  for (const k of arrs.KAZOKU) { add(say(k[1]), 'essentials'); add(say(k[3]), 'essentials'); }
  for (const j of arrs.JOSHI) { add(j[4], 'essentials'); add(j[1], 'essentials'); }   // 助詞例句(kana 整句)+助詞本身讀音(は→わ)
} catch (e) { console.error('essentials collect fail:', e.message); }

// AI 口說練習 — speak.html 的 SENTS（S('jp','kana','zh') 硬編）。
// 「🔊 聽範例」原本用瀏覽器 TTS（超難聽），改成優先播 VOICEVOX mp3，key 用 jp。
const speakTestHtml = fs.readFileSync(path.join(ROOT, 'speak.html'), 'utf8');
const stRe = /S\('((?:\\.|[^'\\])*)'/g;
let st;
while ((st = stRe.exec(speakTestHtml))) {
  const j = st[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\');
  add(j, 'speak-test');
}

// 今日故事 — scripts/daily-stories/output/*.json,每篇 story.sentences[] 逐句。
// 前端跟讀 key 與 tts.mjs 一致:s.r(讀音覆蓋)優先,退回 s.j。
// 歷史坑:故事只由 scripts/daily-stories/tts.mjs 併進 manifest,但 generate.mjs 用
//   texts.json 重建 manifest 時會把它們洗掉 → 613 句全掉瀏覽器語音。併進主流程根治。
const storiesDir = path.join(ROOT, 'scripts/daily-stories/output');
if (fs.existsSync(storiesDir)) {
  for (const f of fs.readdirSync(storiesDir).filter(f => f.endsWith('.json'))) {
    const d = JSON.parse(fs.readFileSync(path.join(storiesDir, f), 'utf8'));
    if (!d.pass) continue;
    for (const s of d.story?.sentences || []) {
      const t = (s.r || s.j || '').trim();
      if (t) add(t, `daily-story#${f.replace('.json', '')}`);
    }
  }
}

// 五十音 — 每個假名的發音(平假名當 key)
const kanaCode = fs.readFileSync(path.join(ROOT, 'kana.js'), 'utf8');
const KANA = (new Function('window', kanaCode + '; return window.KANA;'))({}) || {};
for (const sec of Object.values(KANA)) {
  for (const row of sec) {
    for (const c of row) { if (c && c.h) add(c.h, 'kana'); }
  }
}

// ---- write --------------------------------------------------------------
const out = [...map.entries()]
  .map(([text, sources]) => ({ text, hash: hashText(text), sources: [...sources] }))
  .sort((a, b) => a.text.localeCompare(b.text, 'ja'));

fs.writeFileSync(TEXTS_JSON, JSON.stringify(out, null, 2), 'utf8');

// Hash collision check (paranoia for 12-char SHA1 prefix at this scale).
const byHash = new Map();
for (const r of out) {
  if (byHash.has(r.hash)) {
    console.error(`HASH COLLISION: ${r.hash} -> "${byHash.get(r.hash)}" vs "${r.text}"`);
  }
  byHash.set(r.hash, r.text);
}

console.log(`Collected ${out.length} unique texts → ${path.relative(ROOT, TEXTS_JSON)}`);
console.log('Source breakdown:');
const buckets = {};
for (const r of out) {
  for (const s of r.sources) {
    const bucket = s.split('#')[0];
    buckets[bucket] = (buckets[bucket] || 0) + 1;
  }
}
for (const [k, v] of Object.entries(buckets).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${k.padEnd(20)} ${v}`);
}

// === Sanity guard:每個預期 source 都該收到合理數量 ===
// 這條 guard 救命的場景:資料檔搬家但 build script 沒跟著改(歷史上踩過 2 次:
//   1. N5/N4 grammar 從 index.html 搬到 grammar-n5.js / grammar-n4.js
//   2. listening 從 listening.js 搬到 listening-items.js
// 漏掉的 source 不會報錯,只會悄悄 fallback 瀏覽器 TTS。加 assertion 強制 fail。
const EXPECTED_MIN = {
  'vocab-n5':         500,
  'vocab-n4':         500,
  'vocab-n3':         1500,
  'vocab-n2':         1500,
  'vocab-n1':         1500,
  'grammar-n5':       100,
  'grammar-n4':       100,
  'grammar-n3':       150,
  'grammar-n2':       150,
  'grammar-n1':       150,
  'confusables-word': 100,
  'confusables-eg':   100,
  'listening':        80,
  'verbs':            10,
  'daily-story':      500,
  'phrases':          25,
  'speak-test':       8,
  'jlpt-listening':   15,
};
const missing = [];
for (const [src, min] of Object.entries(EXPECTED_MIN)) {
  const got = buckets[src] || 0;
  if (got < min) missing.push(`  ${src.padEnd(20)} got ${got} < expected ${min}`);
}
if (missing.length) {
  console.error('\n❌ SOURCE COVERAGE FAIL — 可能某資料檔搬家但 collect.mjs 沒跟著改:');
  console.error(missing.join('\n'));
  process.exit(1);
}
console.log('\n✅ Source coverage OK — 所有預期資料源都收到足夠數量');
