// 檢查 grammar-drill.js 的 GQ_ALT(變化題誤答)每一題在 GQ_WHY 都有詳解,而且三個誤答各有一句說明
import fs from 'fs';
const s = fs.readFileSync(new URL('../grammar-drill.js', import.meta.url), 'utf8');
const grab = (name) => { const a = s.indexOf('const ' + name + ' = {'), b = s.indexOf('\n  };', a); return eval('(' + s.slice(s.indexOf('{', a), b + 4).replace(/;$/, '') + ')'); };
const ALT = grab('GQ_ALT'), WHY = grab('GQ_WHY'); let bad = 0;
for (const k of Object.keys(ALT)) {
  const w = WHY[k];
  if (!w) { console.log('缺詳解:', k); bad++; continue; }
  if (!Array.isArray(w[3]) || w[3].length !== ALT[k].length || w[3].some((x) => !x)) { console.log('誤答說明數量不對:', k); bad++; }
  if (!w[2]) { console.log('缺規則:', k); bad++; }
}
for (const k of Object.keys(WHY)) if (!ALT[k]) { console.log('GQ_WHY 多了(GQ_ALT 沒有):', k); bad++; }
console.log(bad ? `✗ ${bad} 個問題` : `✓ ${Object.keys(ALT).length} 題都有詳解`); process.exit(bad ? 1 : 0);
