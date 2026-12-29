// 版面檢查:各種螢幕尺寸下,整頁面板的每一顆按鈕都要「看得到、按得到」。
// 2026-11-30 Mia:「不想再看到更新後各個裝置破版或畫面超出版面按不到按鈕」→ 改畫面(app.html / *.js 的 UI)上線前必跑這支。
//
//   node scripts/layout-check.mjs            全部尺寸 × 全部畫面,有問題結束碼 1
//   node scripts/layout-check.mjs --shots    另外把每個畫面截圖存到 /tmp/stayjp-layout/(要自己看一眼)
//   node scripts/layout-check.mjs --only=393x759
//   node scripts/layout-check.mjs --lang=th    用外語介面跑(改了字或翻譯後跑 ko/vi/id/th 至少各一次)
//
// 檢查兩件事:
//   ① 靜態:CSS 不准用 100vh / 100dvh 定「高度」(max-height 可以)。iPhone App 的 WebView 被原生內縮,
//      dvh 會比實際可視範圍高 → 面板底部跑到螢幕外(11/30 兩位用戶回報的就是這個)。要滿版就跟著 position:fixed;inset:0 的外層用 100%。
//   ② 動態:無頭 WebKit 開線上同一份檔案(route 到本機),每個畫面把面板裡每顆按鈕捲到中間,
//      量它是不是完整落在可視範圍內、有沒有被別的東西蓋住、有沒有橫向捲動。
//
// 需要 playwright-core@1.48.2(對得上本機 ~/Library/Caches/ms-playwright/webkit-2083),裝在 ~/stayjp-autopilot/node_modules。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const SHOTS = argv.includes('--shots');
const ONLY = (argv.find(a => a.startsWith('--only=')) || '').split('=')[1];
const LANG = (argv.find(a => a.startsWith('--lang=')) || '').split('=')[1];   // --lang=ko|vi|id|th|en:外語字比較長,容易撐破版面
const OUT = '/tmp/stayjp-layout';
let fail = 0; const warn = new Set(), miss = new Set();
const bad = (m) => { fail++; console.log('  ✗ ' + m); };

// ── ① 靜態 ──
console.log('① 靜態:不准用 vh/dvh 定高度');
const SKIP = /^(admin|content-|grammar-detail|grammar-n|vocab-n|articles|article-|ui-map|path-skit-n|ex-furigana|sw\.js)/;
for (const f of fs.readdirSync(ROOT).filter(x => /\.(html|js)$/.test(x) && !SKIP.test(x))) {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const re = /(^|[^-\w])height\s*:\s*[^;}"'`]*\b100d?vh\b[^;}"'`]*/g;
  let m; while ((m = re.exec(src))) {
    const line = src.slice(0, m.index).split('\n').length;
    if (/layout-ok/.test(src.split('\n')[line - 1])) continue;          // 真的需要的那行自己加註解 layout-ok 並寫原因
    bad(`${f}:${line}  ${m[0].trim().slice(0, 70)}  ← 改成跟外層(fixed;inset:0)走的 100%,或 max-height`);
  }
}
if (!fail) console.log('  ✓ 沒有');

// ── ② 動態 ──
const require = createRequire(path.join(os.homedir(), 'stayjp-autopilot/node_modules/'));
let webkit;
try { ({ webkit } = require('playwright-core')); } catch (e) {
  console.log('✗ 找不到 playwright-core:cd ~/stayjp-autopilot && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm i playwright-core@1.48.2'); process.exit(1);
}
// 寬x高 = 網頁實際拿到的大小(iPhone App 要扣掉上下安全區)
const SIZES = [
  ['320x520', 'iPhone SE 一代 App'], ['375x603', 'iPhone SE/8 App'], ['393x759', 'iPhone 15 Pro App'],
  ['430x839', 'iPhone Pro Max App'], ['360x700', 'Android 小螢幕'], ['412x840', 'Android 大螢幕'],
  ['744x1053', 'iPad mini 直'], ['768x954', 'iPad 直'], ['1180x750', 'iPad 橫'], ['1280x720', '電腦']
].filter(s => !ONLY || s[0] === ONLY);
const FONT = ['', 'large', 'xlarge'];   // 文字大小:標準 / 大 / 特大(12/1:大字體問題最多,三種都跑)
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };

// 在頁面裡量:最上層面板裡每顆看得到的按鈕
const MEASURE = async (pageSel) => {
  const roots = pageSel ? [document.querySelector(pageSel)].filter(Boolean) : [...document.querySelectorAll('.isx, #tourTip, #auiMask, #tutorPanel, .vl-mask, #shadowMask.on, #quizBg.show')].filter(e => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0);   // 最上層的排前面
  const root = roots[0]; if (!root) return { err: pageSel ? '找不到 ' + pageSel : '沒有面板開著' };
  const out = [];
  const W = innerWidth, H = innerHeight;
  // ⚠️ 大字/特大字是對 .quiz-box 下 CSS zoom。舊版 WebKit(含 iPhone App 的 WebView)的 getBoundingClientRect
  // 會把被 zoom 的元素「除回去」再回報 → 面板實際高 971 卻回報 759,量起來全都沒問題,但畫面上底部整排按鈕在螢幕外
  // (2026-11-30~12/01 三位開大字的用戶回報,這支檢查兩次都放行)。所以先探測引擎,量到的座標要乘回 zoom。
  const pr = document.createElement('div'); pr.style.cssText = 'position:fixed;left:0;top:0;width:10px;height:10px;zoom:2;visibility:hidden'; document.body.appendChild(pr);
  const legacy = pr.getBoundingClientRect().width < 15; pr.remove();
  const zoomOf = el => { let z = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const v = parseFloat(getComputedStyle(n).zoom); if (v && v !== 1) z *= v; } return z; };
  // 整頁型畫面(我的、面板)被 zoom 的是「會跟著頁面捲動的內容區」:舊引擎回報的座標是沒放大的版面位置,
  // 捲下去之後直接乘 zoom 會差很多(2026-12-04 全域字級上線前,設定頁每顆按鈕都被誤判成「捲不進畫面」)。
  // 正確換算:以最外層被 zoom 的那塊為原點,原點不動、裡面的距離乘 zoom。
  const zRoot = el => { let zr = null; for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const v = parseFloat(getComputedStyle(n).zoom); if (v && v !== 1) zr = n; } return zr; };
  const rectOf = el => { const r0 = el.getBoundingClientRect(); const z = legacy ? zoomOf(el) : 1;
    if (pageSel && legacy && z !== 1) { const zr = zRoot(el), o = zr.getBoundingClientRect(); const X = v => o.left + (v - o.left) * z, Y = v => o.top + (v - o.top) * z; return { top: Y(r0.top), bottom: Y(r0.bottom), left: X(r0.left), right: X(r0.right), width: r0.width * z, height: r0.height * z }; }
    return { top: r0.top * z, bottom: r0.bottom * z, left: r0.left * z, right: r0.right * z, width: r0.width * z, height: r0.height * z }; };
  // 畫面上直接印出程式碼(圖示標籤被當成文字顯示;2026-12-02 刷題紀錄印出 <i data-ic=edit></i>)
  { const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let nd; while ((nd = tw.nextNode())) { const tx = nd.nodeValue; if (/<\/?[a-z]+[ >]|data-ic=|&lt;|&amp;[a-z]+;/.test(tx) && nd.parentElement && !/^(SCRIPT|STYLE|TEXTAREA|CODE|PRE)$/.test(nd.parentElement.tagName) && nd.parentElement.getBoundingClientRect().width > 0) { out.push('畫面上印出程式碼:「' + tx.trim().slice(0, 40) + '」'); break; } } }
  if (document.documentElement.scrollWidth > W + 1) out.push('整頁可以左右捲(' + document.documentElement.scrollWidth + ' > ' + W + ')');
  const box = root.querySelector('.quiz-box, .shadow-box') || root;
  const br = rectOf(box);
  if (!pageSel && (br.top < -1 || br.bottom > H + 1)) out.push('面板超出畫面:top ' + Math.round(br.top) + ' bottom ' + Math.round(br.bottom) + ' / 可視高 ' + H);
  if (br.left < -1 || br.right > W + 1) out.push('面板左右超出畫面');
  const els = [...root.querySelectorAll('button, a[href], input, select, textarea')].filter(e => {
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.disabled;
  });
  for (const e of els) {
    e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });   // instant:頁面有 scroll-behavior:smooth 時不等動畫,不然量到的是還沒捲到的位置
    const r = rectOf(e);
    const name = (e.getAttribute('aria-label') || e.textContent || e.placeholder || e.className || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 16);
    if (r.top < -1 || r.bottom > H + 1) { out.push('按鈕「' + name + '」捲不進畫面(top ' + Math.round(r.top) + ' bottom ' + Math.round(r.bottom) + ' / ' + H + ')'); continue; }
    if (r.left < -1 || r.right > W + 1) { out.push('按鈕「' + name + '」左右超出畫面'); continue; }
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!pageSel && hit && !(e.contains(hit) || hit.contains(e)) && !root.contains(hit)) out.push('按鈕「' + name + '」被面板外的東西蓋住(' + (hit.id || hit.className || hit.tagName) + ')');
    // 字塞不下(被切掉或頂到邊框):內容比按鈕本身寬
    if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1) out.push('按鈕「' + name + '」字塞不下(字寬 ' + e.scrollWidth + ' > 按鈕 ' + e.clientWidth + ')');
    else if (e.tagName === 'BUTTON' && e.children.length === 0 && e.textContent.trim() && r.width >= 40 && r.height >= 24 && getComputedStyle(e).borderLeftWidth !== '0px') {   // 純文字按鈕:字離左右邊框不到 4px 也算擠
      const rg = document.createRange(); rg.selectNodeContents(e); const tr = rg.getBoundingClientRect();
      const r1 = e.getBoundingClientRect();   // 字和按鈕用同一種(沒乘 zoom 的)座標比
      if (tr.width && (tr.left - r1.left < 4 || r1.right - tr.right < 4)) out.push('按鈕「' + name + '」字頂到邊框');
    }
    // 按鈕完全沒吃到樣式(2026-12-01:小劇場和送出鈕的 <style> 用了同一個 id,後載的那份被跳過 → 送出鈕變成一條灰灰扁扁的原生按鈕)
    if (e.tagName === 'BUTTON' && e.textContent.trim() && r.width > 120) { const cs = getComputedStyle(e); const linkLike = (cs.backgroundColor === 'rgba(0, 0, 0, 0)' || cs.backgroundColor === 'transparent') && parseFloat(cs.borderTopWidth) === 0;   /* 刻意做成文字連結的按鈕(透明底、沒邊框)不算 */ if (!linkLike && parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) === 0 && r.height < 28) out.push('按鈕「' + name + '」沒吃到樣式(高 ' + Math.round(r.height) + '、沒有內距;檢查 <style> id 有沒有跟別支撞名)'); }
    // 大按鈕黏在上一顆按鈕上(同層或上一個區塊的最後一顆),中間要留空
    if (e.tagName === 'BUTTON' && r.width > br.width * 0.5) { const pv = e.previousElementSibling; const pb = pv && (pv.tagName === 'BUTTON' ? pv : (pv.lastElementChild && pv.lastElementChild.tagName === 'BUTTON' ? pv.lastElementChild : null)); if (pb && !(pv.tagName === 'BUTTON' && pv.parentElement === e.parentElement && pv.className === e.className)) { const p2 = rectOf(pb); if (p2.width > br.width * 0.5 && p2.height > 0 && r.top - p2.bottom < 6 && r.top - p2.bottom > -4) out.push('按鈕「' + name + '」黏在上一顆按鈕上(間距 ' + Math.round(r.top - p2.bottom) + 'px)'); } }
    if (r.height < 32 || r.width < 32) out.push('~按鈕「' + name + '」偏小(' + Math.round(r.width) + '×' + Math.round(r.height) + ')');   // ~ 開頭=提醒,不算失敗
  }
  // 內容被切掉又捲不了:overflow 是 hidden/clip、內容卻比框高(刻意只顯示幾行的 line-clamp / 省略號不算)
  if (!pageSel) for (const e of root.querySelectorAll('*')) {
    if (e.scrollHeight <= e.clientHeight + 4 || e.clientHeight < 24) continue;
    const cs = getComputedStyle(e);
    if (!/hidden|clip/.test(cs.overflowY) || cs.webkitLineClamp !== 'none' && cs.webkitLineClamp !== '' || cs.textOverflow === 'ellipsis' || cs.position === 'absolute' && !e.textContent.trim()) continue;
    if (!e.textContent.trim() || e.closest('svg') || /^(IMG|SVG|RUBY|RT|BUTTON)$/i.test(e.tagName)) continue;
    if (e.classList.contains('ps-stage') || e.closest('.ps-stage') || e === root) continue;   // 小劇場舞台是圖層,本來就裁切
    out.push('內容被切掉又不能捲(' + (e.id ? '#' + e.id : '.' + String(e.className).split(' ')[0]) + ':內容高 ' + e.scrollHeight + ' > 框 ' + e.clientHeight + ')');
  }
  // 點例句裡的字跳出來的小視窗:不管字在哪、字級多大,都要整個在畫面內
  const jl = [...root.querySelectorAll('.jlk')].filter(x => x.getBoundingClientRect().width > 0);
  for (const t of (jl.length > 2 ? [jl[0], jl[jl.length - 1]] : jl)) {
    t.scrollIntoView({ block: 'nearest', behavior: 'instant' }); t.click();
    const q = document.getElementById('jlkPop');
    if (!q) { out.push('點「' + t.textContent.slice(0, 6) + '」沒有跳出小視窗'); continue; }
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 80)));   // 等它擺好(圖示畫出來、寬度定下來)再量
    const qr = q.getBoundingClientRect();
    if (qr.top < -1 || qr.bottom > H + 1 || qr.left < -1 || qr.right > W + 1) out.push('單字小視窗超出畫面(top ' + Math.round(qr.top) + ' bottom ' + Math.round(qr.bottom) + ' right ' + Math.round(qr.right) + ' / ' + W + '×' + H + ')');
    const x = q.querySelector('.jx'); if (x) x.click(); else q.remove();
  }
  // 一排選項換行後剩一顆自己佔一整排(4+1 那種):同一個容器 ≥3 顆按鈕、最後一排只有一顆而且比別人寬很多
  const seen = new Set();
  for (const e of els) {
    const par = e.parentNode; if (!par || seen.has(par) || e.tagName !== 'BUTTON') continue; seen.add(par);
    const kids = [...par.children].filter(k => k.tagName === 'BUTTON' && k.getBoundingClientRect().width > 0); if (kids.length < 3) continue;
    const rows = {}; kids.forEach(k => { const rr = k.getBoundingClientRect(); (rows[Math.round(rr.top)] = rows[Math.round(rr.top)] || []).push(rr.width); });
    const tops = Object.keys(rows).map(Number).sort((a, b) => a - b); if (tops.length < 2) continue;
    const last = rows[tops[tops.length - 1]], first = rows[tops[0]];
    if (last.length === 1 && first.length >= 2 && last[0] > Math.max(...first) * 1.6 && last[0] >= par.getBoundingClientRect().width * 0.85) out.push('一排選項換行後最後一顆自己佔一整排(「' + kids[kids.length - 1].textContent.trim().slice(0, 12) + '」)');
  }
  return { n: els.length, out };
};

// 要檢查的畫面:[名字, 在頁面裡執行把它打開]
const reset = () => {
  try { if (window.IntroSheet) IntroSheet.close(); if (window.Tour) Tour.stop(); document.querySelectorAll('.isx, #tourTip, #tourHole, #tourBlock').forEach(e => e.remove()); } catch (e) {}
  Object.keys(localStorage).forEach(k => { if (/quota|tq_|tool/i.test(k)) localStorage.removeItem(k); });   // 免費額度視窗會擋住
  try { if (window.VocabListen) VocabListen.close(); } catch (e) {}
  try { if (window.Tutor) Tutor.close(); } catch (e) {}
  document.querySelectorAll('#auiMask, #jlkPop').forEach(e => e.remove());
  const b = document.getElementById('quizBg'); if (b) b.classList.remove('show');
  document.querySelectorAll('#shadowMask').forEach(e => e.remove());
};
const longWords = () => ((typeof getVocabData === 'function' ? getVocabData('n3') : []) || []).slice().sort((a, b) => ((b.ex && b.ex.j) || '').length - ((a.ex && a.ex.j) || '').length).slice(0, 3);
const quizQ = (ty) => { Quiz.start(); document.querySelector('#qType [data-v="' + ty + '"]').click(); document.querySelector('#qCount [data-v="10"]').click(); Quiz.begin(); };
const quizA = () => { const i = document.getElementById('tyInput'); if (i) { i.value = 'あ'; Quiz.submitTyping(); } else if (document.querySelector('#quizBox .hw-grid')) { Quiz.markUnknown(); } else { Quiz.pick(0); Quiz.submit(); } };
// 模擬考整套跑完停在結果頁(弱點分析 + 分數曲線)。prem=true 看 Premium 版,false 看免費的鎖頭示意畫面
const mockResult = (prem) => {
  const mk = (d, sc) => ({ date: new Date(Date.now() - d * 86400e3).toISOString(), level: 'n3', totalScore: sc, totalQuestions: 50, sections: [], timeUsed: '20:00', passed: sc >= 30,
    types: { '漢字讀音': [6, 11], '言い換え': [5, 9], '中→日': [3, 5], '文法形式判斷': [5, 10], '文の組み立て': [3, 8], '短文讀解': [4, 7] } });
  localStorage.setItem('mock_exam_history', JSON.stringify([mk(30, 21), mk(21, 26), mk(9, 31)]));
  ['n5', 'n4', 'n3', 'n2', 'n1'].forEach(l => localStorage.removeItem('mock_completed_' + l));
  const sg = ToolQuota.shouldGate, ip = ToolQuota.isPremium;
  ToolQuota.shouldGate = () => !prem; ToolQuota.isPremium = () => prem;
  try {
    MockExam.start(); MockExam.beginExam();
    for (let i = 0, k = 0; i < 300; i++) {
      const box = document.getElementById('quizBox'), o = box.querySelectorAll('.me-opt');
      if (o.length && !o[0].disabled) { MockExam.answer(k++ % 4); const nx = box.querySelector('.qopts + button.qstart'); if (nx) nx.click(); else break; }
      else if (box.querySelector('[onclick="MockExam.startTimer()"]')) MockExam.startTimer();
      else break;
    }
  } finally { ToolQuota.shouldGate = sg; ToolQuota.isPremium = ip; }
};
const SCREENS = [
  ['闖關小劇場', () => Path.startUnit(0)],
  ['闖關文法頁', () => Path._gram(), true],
  ['闖關小測(看過小劇場之後)', () => Path._quiz(), true],
  ['闖關小測・選了一個', () => { const b = document.querySelector('.pt-opt'); if (b) b.click(); }, true],
  ['闖關小測・送出後', () => { const b = document.querySelector('.ps-submit'); if (b) b.click(); }, true],
  ['複習卡正面(長例句)', `(${longWords})().length && (SRS.start('n3', { words: (${longWords})() }), Path.fullOn())`],
  ['複習卡背面', () => { const c = document.querySelector('.srs-card'); if (c) c.click(); }, true],
  ['複習卡打字', () => SRS.setTypeMode && SRS.setTypeMode(true), true],
  ['單字測驗設定', () => Quiz.start()],
  ...['word2meaning', 'meaning2word', 'reading', 'typing', 'listen', 'cloze', 'handwrite'].flatMap(ty => [
    ['單字測驗 ' + ty + ' 題目', `(${quizQ})('${ty}')`], ['單字測驗 ' + ty + ' 詳解', quizA, true]]),
  ['文法測驗題目', () => { GrammarDrill.start(); const m = document.querySelector('#gdMode [data-v="quiz"]'); if (m) m.click(); GrammarDrill.begin(); }],
  ['文法測驗詳解', () => { const o = document.querySelector('#quizBox .qopt'); if (o) o.click(); const s = document.querySelector('#quizBox .ps-submit, #quizBox .qstart'); if (s) s.click(); }, true],
  ['文法翻牌正面', () => { GrammarDrill.start(); const m = document.querySelector('#gdMode button:not([data-v="quiz"])'); if (m) m.click(); const l = document.querySelector('#gdLevel [data-v="n1"]'); if (l) l.click(); GrammarDrill.begin(); }],
  ['文法翻牌背面', () => GrammarDrill.flip(), true],
  ['複習卡打字・答錯', `(${longWords})().length && (SRS.start('n3', { words: (${longWords})() }), Path.fullOn(), SRS.setTypeMode && SRS.setTypeMode(true), setTimeout(() => { const i = document.getElementById('srsTypeIn'); if (i) { i.value = 'あ'; SRS.checkTyped(); } }, 250))`],
  ['快速背單字', () => { if (window.FlashCard && FlashCard.start) FlashCard.start(); }],
  ['快速背單字 翻卡正面', () => { FlashCard.setTypeMode(false); FlashCard.start(); FlashCard.begin(); }],
  ['快速背單字 翻卡背面', () => FlashCard.flip(), true],
  ['程度測驗', () => { if (window.Placement) Placement.start(); }],
  ['小狸助教', () => { if (window.Tutor) Tutor.open(); }],
  ['提示視窗', () => { if (window.AppUI) AppUI.alert('這是一段比較長的提示文字,用來確認放大字級之後提示視窗的按鈕還在畫面裡面、文字不會被切掉。'); }],
  ['確認視窗', () => { if (window.AppUI) AppUI.confirm('確定要清除全部學習紀錄嗎?這個動作沒辦法復原,清掉之後進度會從頭開始。'); }],
  ['模擬考結果・弱點分析(Premium)', `(${mockResult})(true)`],
  ['模擬考結果・弱點分析(免費鎖頭)', `(${mockResult})(false)`],
  ['模擬考開始頁・分數曲線', () => MockExam.start()],
  ['用聽的背單字 設定', () => VocabListen.open()],
  ['用聽的背單字 播放', () => VocabListen.start(), true],
  ['我的・統計', () => { Stats.openProfile(); Stats.switchTab('stats'); }, false, '#statContent'],
  ['我的・收藏', () => Stats.switchTab('collection'), true, '#statContent'],
  ['我的・設定', () => Stats.switchTab('settings'), true, '#statContent'],
  ['首頁・考試計畫卡(Premium)', `(${examCard})(true)`, false, '.ep-card'],
  ['首頁・考試計畫卡(免費版)', `(${examCard})(false)`, false, '.ep-card'],
  ['新功能介紹(整頁)第 1 頁', () => WhatsNew.preview()],
  ['新功能介紹(整頁)最後一頁', () => IntroSheet.go(9), true],
  ['有新版本提醒(整頁)', () => AppUpdate.preview('1.0.13', 'ios')],
  ['照三步走(整頁)第 1 頁', () => { localStorage.setItem('ui_hub', 'guide'); HubGuide.intro(true); }],
  ['照三步走(整頁)第 2 頁', () => IntroSheet.go(1), true],
  ['照三步走(整頁)第 3 頁', () => IntroSheet.go(2), true],
  ['新手導覽 第 1 步', () => { document.body.classList.remove('profile-view'); goHub(); Tour.start(true); }],
  ['新手導覽 第 3 步', () => { Tour.next(); Tour.next(); }, true],
  ['跟讀面板(模擬)', () => { const m = document.createElement('div'); m.id = 'shadowMask'; m.className = 'cc-mask shadow-mask on'; m.innerHTML = '<div class="shadow-box"><div class="sh-hd"><button class="qstart">關閉</button></div><div style="flex:1"></div><button class="qstart">底部按鈕</button></div>'; document.body.appendChild(m); }]
];
// 首頁考試計畫卡:60 天後考 N2、連續 3 天沒做完。prem=true 看重排後的版本,false 看免費版(固定量 + 升級說明)
function examCard(prem) {   // function 宣告會提升,所以可以放在 SCREENS 後面
  const t = DayKey.today(), start = DayKey.addDays(t, -4), exam = DayKey.addDays(start, 60);
  localStorage.setItem('goal_level', 'n2'); localStorage.setItem('base_level', 'n3'); localStorage.setItem('hg_skip_zero', '1'); localStorage.setItem('exam_date', exam);
  localStorage.setItem('exam_plan_v1', JSON.stringify({ v: 1, exam, goal: 'n2', base: 'n3', start, r: 7, gBase: 0, glog: {} }));
  ToolQuota.shouldGate = () => !prem; ToolQuota.isPremium = () => prem;
  document.body.classList.remove('profile-view'); goHub(); hubInvalidate(); renderHub();
}

console.log('② 動態:' + SIZES.length + ' 種尺寸 × ' + FONT.length + ' 種字級 × ' + SCREENS.length + ' 個畫面');
if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
const browser = await webkit.launch();
for (const [size, label] of SIZES) {
  const [w, h] = size.split('x').map(Number);
  for (const fs_ of FONT) {
    const tag = size + (fs_ === 'xlarge' ? ' 特大字' : fs_ === 'large' ? ' 大字' : '');
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 700, hasTouch: w < 1000, locale: 'zh-TW', userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36' });
    await ctx.route('https://stayjp.study/**', r => {
      const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname));
      if (fs.existsSync(f) && fs.statSync(f).isFile()) r.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || 'application/octet-stream' });
      else r.fulfill({ status: 404, body: '' });
    });
    await ctx.route(/^https?:\/\/(?!stayjp\.study)/, r => r.abort());   // 不連外(Firebase、GA、字型)
    if (LANG) await ctx.addInitScript(l => { try { localStorage.setItem('ui_lang', l); localStorage.setItem('l10n_debug', '1'); } catch (e) {} }, LANG);
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 120)));
    await p.goto('https://stayjp.study/app.html?open=x', { waitUntil: 'load' });
    await p.waitForTimeout(2200);
    await p.evaluate(() => { if (window.IntroSheet) IntroSheet.close(); document.querySelectorAll('.hg-intro-mask, .ob-mask, .cc-mask.on, [id*=welcome i]').forEach(e => { const b = [...e.querySelectorAll('button')].pop(); if (b) b.click(); }); }).catch(() => {});
    for (const tx of ['知道了，開始今天的三步', '先逛逛,跳過']) { try { await p.getByText(tx).click({ timeout: 1500 }); await p.waitForTimeout(300); } catch (e) {} }
    // 平板(iPad 直/橫)會多放大一階(html.tablet);無頭瀏覽器的觸控判斷不可靠,這裡直接照尺寸掛上
    await p.evaluate(on => { document.documentElement.classList.toggle('tablet', on); dispatchEvent(new Event('resize')); }, /iPad/.test(label));
    if (fs_) await p.evaluate(v => { document.documentElement.setAttribute('data-fs', v); dispatchEvent(new Event('resize')); }, fs_);
    let problems = 0, n = 0;
    for (const [name, open, keep, pageSel] of SCREENS) {
      try {
        if (!keep) await p.evaluate(reset);
        await p.evaluate(typeof open === 'string' ? open : `(${open})()`);
        await p.waitForTimeout(750);
        try { await p.getByText('先逛逛,跳過').click({ timeout: 300 }); await p.waitForTimeout(300); } catch (e) {}
        await p.evaluate(kp => { if (!kp && window.IntroSheet && document.getElementById('hgIntro')) IntroSheet.close(); document.querySelectorAll('#onbMask, .hg-intro').forEach(e => e.remove()); }, /照三步走/.test(name));   // 新手歡迎/改版說明視窗(外語按鈕字不同,直接拿掉)
        const r = await p.evaluate(MEASURE, pageSel || '');
        if (SHOTS) await p.screenshot({ path: `${OUT}/${tag.replace(/\s/g, '_')}-${name.replace(/[\s()/]/g, '_')}.png` });
        if (r.err) { bad(`[${tag}] ${name}:${r.err}`); problems++; continue; }
        n += r.n;
        for (const o of r.out) { if (o[0] === '~') { warn.add(name + ':' + o.slice(1)); continue; } bad(`[${tag}] ${name}:${o}`); problems++; }
      } catch (e) { bad(`[${tag}] ${name}:開不起來(${String(e.message).split('\n')[0].slice(0, 100)})`); problems++; }
    }
    if (LANG) { try { const ms = await p.evaluate(() => { const m = window.__L10N_MISS; return m ? (Array.isArray(m) ? m : (m instanceof Set ? [...m] : Object.keys(m))) : []; }); ms.forEach(x => miss.add(x)); } catch (e) {} }
    for (const e of [...new Set(errs)]) { bad(`[${tag}] 頁面 JS 錯誤:${e}`); problems++; }
    console.log(`  ${problems ? '✗' : '✓'} ${tag.padEnd(16)} ${label}  量了 ${n} 顆按鈕${problems ? ',' + problems + ' 個問題' : ''}`);
    await ctx.close();
  }
}
await browser.close();
if (warn.size) { console.log('\n提醒(不擋上線):按鈕偏小,手指不好按'); for (const w of warn) console.log('  · ' + w); }
if (miss.size) { console.log('\n還是中文、沒翻到的字(' + miss.size + '):丟進 scripts/out/l10n/ui-extra.json 再跑 gen-l10n ui + build'); console.log(JSON.stringify([...miss])); }
console.log(fail ? `\n✗ 共 ${fail} 個問題,修完再上線` : '\n✓ 全部通過' + (SHOTS ? '(截圖在 ' + OUT + ')' : ''));
process.exit(fail ? 1 : 0);
