// 單字音檔稽核:每個單字「實際送去合成的文字」被語音引擎念成什麼,跟單字表的讀音比(需要本機語音引擎在跑)。
// 2026-12-02 用戶回報「有些單字語音跟拼音不同」→ 掃出 26 個(字首 は 被當助詞念成 wa、へ 念成 e、つかう 念成 つかー…),已用 overrides 改餵漢字重錄。
// 用法:node scripts/tts/audit-word-readings.mjs → 結果在 scripts/tts/word-reading-mismatch.tsv(助詞 は 本來就念 wa 的片語會列在裡面,屬正常)
// 每個單字:送給 VOICEVOX 的文字(讀音假名,套過 overrides)實際念成什麼,跟讀音假名比
import fs from 'node:fs'; import vm from 'node:vm';
const R = new URL('../../', import.meta.url).pathname;
const { loadOverrides, applyOverrides, audioQuery } = await import(R + 'scripts/tts/_lib.mjs');
const ov = loadOverrides();
const kata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
// 正規化:長音統一(オウ→オー 類)、去掉符號
const norm = s => { let k = kata(s).replace(/[\/'_、。・\s~〜～（）()！？!?「」]/g, ''); let o = ''; const V = { ア: 'ア', イ: 'イ', ウ: 'ウ', エ: 'エ', オ: 'オ' }; const vow = c => { const t = 'アカサタナハマヤラワガザダバパァャ'.includes(c) ? 'ア' : 'イキシチニヒミリギジヂビピィ'.includes(c) ? 'イ' : 'ウクスツヌフムユルグズヅブプゥュヴ'.includes(c) ? 'ウ' : 'エケセテネヘメレゲゼデベペェ'.includes(c) ? 'エ' : 'オコソトノホモヨロヲゴゾドボポォョ'.includes(c) ? 'オ' : ''; return t; };
  for (let i = 0; i < k.length; i++) { const c = k[i], p = o[o.length - 1]; if (c === 'ー') { o += vow(p) || ''; continue; } o += c; }
  // オウ→オオ、エイ→エエ(發音上等價)
  let r = ''; for (let i = 0; i < o.length; i++) { const c = o[i], p = r[r.length - 1]; if (c === 'ウ' && p && vow(p) === 'オ') { r += 'オ'; continue; } if (c === 'イ' && p && vow(p) === 'エ') { r += 'エ'; continue; } r += c; } return r.replace(/ヲ/g, 'オ').replace(/ヂ/g, 'ジ').replace(/ヅ/g, 'ズ'); };
const out = []; let n = 0;
for (const lv of ['n5', 'n4', 'n3', 'n2', 'n1']) {
  const src = fs.readFileSync(R + 'vocab-' + lv + '.js', 'utf8'); const ctx = {}; vm.createContext(ctx); vm.runInContext(src + ';this.__V=VOCAB_' + lv.toUpperCase(), ctx);
  const seen = new Set();
  const items = ctx.__V.filter(d => { const t = (d.r || d.w || '').trim(); if (!t || seen.has(t)) return false; seen.add(t); return true; });
  let i = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (i < items.length) { const d = items[i++]; const t = (d.r || d.w).trim(); const fed = applyOverrides(t, ov); if (fed === '__SKIP__') continue; try { const q = await audioQuery(fed); const said = norm(q.kana || (q.accent_phrases || []).map(p => p.moras.map(m => m.text).join('')).join('')); const want = norm(t); n++; if (said !== want) out.push([lv, d.w, t, fed === t ? '' : fed, said, want].join('\t')); } catch (e) { out.push([lv, d.w, t, 'ERR ' + e.message.slice(0, 40)].join('\t')); } } }));
  console.log(lv, items.length, '累計不一致', out.length);
}
fs.writeFileSync(R + 'scripts/tts/word-reading-mismatch.tsv', out.join('\n'));
console.log('檢查', n, '不一致', out.length);
