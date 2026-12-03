// path.js — 闖關路徑(2026-09-20,Mia:像多鄰國一關一關,讓大家知道每天要學啥)。
// 每個等級的關卡由既有內容自動生成,不另外編內容:
//   一般關 = 該級單字表連續 10 個字(走 SRS 引擎,真的會排進複習)+ 1 個文法點(卡片+例句發音)+ 5 題 JLPT 精編題
//   每 5 關接 1 個「小考」= 10 題 JLPT 精編題
// 進度存 localStorage path_progress(已加進 SYNC_KEYS):{ level, n5:{ done:{k:stars}, days:{date:n} }, ... }
// 對外:Path.hubCardHtml() 面板卡、Path.openMap() 全地圖、Path.startUnit(k)、Path.setLevel(lv)、Path.sig()、window.ensureJlptQ()
(function (root) {
  const KEY = 'path_progress';
  const LEVELS = ['n5', 'n4', 'n3', 'n2', 'n1'];
  const WORDS = 10, LESSONS_PER_BOSS = 5, QUIZ_N = 5, BOSS_N = 10;
  const QUIZ_TYPES = ['kanji', 'context', 'grammar'];
  const L = (zh, en) => { try { return (typeof enOr === 'function') ? enOr((typeof cvt === 'function' ? cvt(zh) : zh), en) : zh; } catch (e) { return zh; } };
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const strip = s => String(s || '').replace(/<[^>]+>/g, '');
  function today() { return DayKey.today(); }   // 本地日曆日(day-key.js),與 study_log 同一套日界
  function box() { return document.getElementById('quizBox'); }
  function bg() { return document.getElementById('quizBg'); }
  function show() { const b = bg(); if (b) b.classList.add('show'); fitBox(); setTimeout(fitBox, 500); }   // 第二次:等彈出動畫(縮放)結束再量一次才準
  // 2026-11-27 Mia:「彈窗很網頁、不絲滑」「動畫跟文字要一個畫面看完」→ 闖關流程改成整頁式:
  //   手機滿版(吃 safe-area)、電腦固定大小的面板;內容是直向 flex,主按鈕固定在最下面,中間自己捲。
  //   只在闖關進行中掛 pt-full,遮罩一關掉就拿掉(別的彈窗不受影響)。
  function fullOn() {
    const b = bg(); if (!b) return; ensureCss(); b._ptArmed = b.classList.contains('show'); b.classList.add('pt-full');
    // _ptArmed:遮罩「開過」之後關掉才收滿版樣式。以前只看有沒有 show,結果先做過一輪複習(observer 已存在)再進關卡時,
    // 小劇場是非同步才開遮罩,pt-full 一掛上去就被 observer 當成「已關」拔掉 → 小劇場變成小視窗(2026-11-29 做引導版首頁時抓到)
    // ⚠️ observer 裡一定要先判斷有沒有 pt-full:classList.remove 就算沒這個 class 也會重寫屬性 → 再觸發 observer → 無限迴圈卡死整頁
    if (!b._ptObs) { b._ptObs = new MutationObserver(function () { if (b.classList.contains('show')) b._ptArmed = true; if (!b.classList.contains('show') && b.classList.contains('pt-full') && b._ptArmed) { b._ptArmed = false; b.classList.remove('pt-full'); const qb = b.querySelector('.quiz-box'); if (qb) qb.style.height = ''; } else if (b.classList.contains('show')) fitBox(); }); b._ptObs.observe(b, { attributes: true, attributeFilter: ['class'] }); }
    fitBox();
    if (!root._ptFitBound) { root._ptFitBound = 1; root.addEventListener('resize', fitBox); }
  }
  // 大字模式(html[data-fs] 對 .quiz-box 用 zoom 放大):有的瀏覽器會把面板高度也一起放大 → 超出螢幕、上下被切掉
  // (2026-11-27 Mia 網頁版截圖)。各家 zoom 算法不同,所以直接量實際高度,超出就按比例縮回去。
  // 2026-12-01 真正的原因(三位用戶回報「按鈕在畫面外按不到」,11/30 修了兩次都沒修到):
  //   這些用戶都開了「大字/特大字」(html[data-fs] 對 .quiz-box 下 zoom:1.15/1.28)。
  //   面板高度一旦用「絕對長度」(100dvh、或 JS 寫死的 px),zoom 會把它一起放大 → 面板比螢幕高 15~28%,底部整排按鈕在螢幕外。
  //   舊版 WebKit(iPhone App 的 WebView)量 zoom 過的元素會把尺寸「除回去」再回報,所以以前這裡用 getBoundingClientRect 量出來
  //   永遠「剛好」,不但修不到,11/30 我加的「不足就拉高」還把本來對的 100% 又寫成 px 放大回去。
  // 結論:高度只用 CSS 的 100%(跟著外層 fixed;inset:0,百分比不會被 zoom 再放大),JS 一律不碰高度。
  function fitBox() {
    const b = bg(); if (!b) return;
    const box = b.querySelector('.quiz-box'); if (box && box.style.height) box.style.height = '';
  }
  function hide() { const b = bg(); if (b) b.classList.remove('show'); try { if (typeof doRender === 'function') { if (root.hubInvalidate) root.hubInvalidate(); doRender(); } } catch (e) {} }
  function hydrate() { try { if (root.Icons && Icons.hydrate) Icons.hydrate(); } catch (e) {} }
  function logAct(t) { try { if (root.StayDaily) StayDaily.log(t); else if (typeof Calendar !== 'undefined') Calendar.logActivity(t); } catch (e) {} }

  // ── 進度 ──
  function prog() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {} try { if (typeof saveAllCloud === 'function') saveAllCloud(); } catch (e) {} }
  function lvProg(lv) { const p = prog(); const x = p[lv] || {}; return { done: x.done || {}, days: x.days || {} }; }
  function level() {
    const p = prog(); if (LEVELS.includes(p.level)) return p.level;
    try { const g = localStorage.getItem('goal_level'); if (LEVELS.includes(g)) return g; } catch (e) {}
    return (typeof currentLevel !== 'undefined' && LEVELS.includes(currentLevel)) ? currentLevel : 'n5';
  }
  function setLevel(lv) { if (!LEVELS.includes(lv)) return; const p = prog(); p.level = lv; save(p); try { if (root.hubInvalidate) root.hubInvalidate(); if (typeof doRender === 'function') doRender(); } catch (e) {} }
  /** Premium(網頁訂閱/試用,或 App 內原生已購買)→ 全部關卡解鎖,想從哪關開始都行(2026-10-24 Mia)。沒有 ToolQuota 一律當免費,閘門留著比較安全 */
  function premium() { try { return !!(root.ToolQuota && ((ToolQuota.isPremium && ToolQuota.isPremium()) || (ToolQuota.shouldGate && !ToolQuota.shouldGate()))); } catch (e) { return false; } }
  function markDone(lv, k, stars) {
    const p = prog(); p[lv] = p[lv] || {}; p[lv].done = p[lv].done || {}; p[lv].days = p[lv].days || {};
    p[lv].done[k] = Math.max(p[lv].done[k] || 0, stars);
    p[lv].last = k;   // 最近過的關:Premium 自由跳關後,「下一關」接在它後面而不是跳回第 1 關
    p[lv].days[today()] = (p[lv].days[today()] || 0) + 1;
    save(p);
  }
  function todayCount(lv) { return lvProg(lv).days[today()] || 0; }
  // 自動定位(Mia:已經學一半的人怎麼辦):第一次進某級時,看 srs_data 裡這級已學過的字,
  // 連續「這關 10 個字裡 ≥ 半數學過」的關(含夾在中間的小考)直接標成已學過(done=0、skip=1),從第一個不熟的關開始。
  // 只做一次(placed 旗標);使用者可按「從第 1 關開始」清掉。
  function autoPlace(lv) {
    const p = prog(); if (p[lv] && p[lv].placed) return;
    let srs = {}; try { srs = JSON.parse(localStorage.getItem('srs_data')) || {}; } catch (e) {}
    const us = units(lv); const done = {}, skip = {}; let at = 0;
    for (let k = 0; k < us.length; k++) {
      const u = us[k];
      if (u.boss) { if (at === k) { done[k] = 0; skip[k] = 1; at = k + 1; } continue; }   // 前面的課都跳過,小考也跟著跳
      const known = u.words.filter(w => srs[lv + ':' + w.w]).length;
      if (u.words.length && known >= Math.ceil(u.words.length / 2)) { done[k] = 0; skip[k] = 1; at = k + 1; } else break;
    }
    p[lv] = Object.assign({ done: {}, days: {} }, p[lv] || {});
    Object.keys(done).forEach(k => { if (p[lv].done[k] == null) p[lv].done[k] = 0; });
    p[lv].skip = Object.assign({}, p[lv].skip || {}, skip);
    p[lv].placed = { at, n: Object.keys(skip).length, dismissed: false };
    save(p);
  }
  // 從第 k 關開始:把前面全部當作「已學過」(和自動定位同一套標記),之後從這裡接下去
  function startFrom(k) {
    var lv = level(), us = units(lv);
    if (!(k >= 0 && k < us.length)) return;
    var p = prog(); p[lv] = Object.assign({ done: {}, days: {}, skip: {} }, p[lv] || {});
    p[lv].done = Object.assign({}, p[lv].done); p[lv].skip = Object.assign({}, p[lv].skip);
    for (var i = 0; i < k; i++) { if (p[lv].done[i] == null) { p[lv].done[i] = 0; p[lv].skip[i] = 1; } }
    for (var j = k; j < us.length; j++) { delete p[lv].done[j]; delete p[lv].skip[j]; }   // 這關以後一律清掉,真的從這裡開始
    p[lv].placed = { at: k, n: k, dismissed: true };
    save(p); openMap(); startUnit(k);
  }
  function resetLevel(lv) {
    const p = prog(); p[lv] = { done: {}, days: {}, skip: {}, placed: { at: 0, n: 0, dismissed: true } }; save(p);
    try { if (root.hubInvalidate) root.hubInvalidate(); if (typeof doRender === 'function') doRender(); } catch (e) {}
    if (document.getElementById('pathMask')) openMap();
  }
  function dismissPlaced(lv) { const p = prog(); if (p[lv] && p[lv].placed) { p[lv].placed.dismissed = true; save(p); } try { if (root.hubInvalidate) root.hubInvalidate(); if (typeof doRender === 'function') doRender(); } catch (e) {} }
  function placedInfo(lv) { const p = prog()[lv]; return (p && p.placed && p.placed.n > 0 && !p.placed.dismissed) ? p.placed : null; }
  function isSkipped(lv, k) { const p = prog()[lv]; return !!(p && p.skip && p.skip[k]); }

  // ── 關卡生成(純由等級內容推導,不存內容)──
  /**
   * 這一關的代表例句。文法的 eg[0].j 裡用 <em> 標了目標句型 → 換成帶色的 span。
   * 沒有例句就回空字串,呼叫端自己退回「列單字」。
   */
  function egOf(u) {
    try {
      var e = u.grammar && u.grammar.eg && u.grammar.eg[0];
      if (!e || !e.j) return '';
      // 只放行 <em>(資料自己的標記),其餘一律轉義 —— 內容會進 innerHTML
      var html = String(e.j).split(/(<\/?em>)/).map(function (seg) {
        if (seg === '<em>') return '<span class="pt-hl">';
        if (seg === '</em>') return '</span>';
        return esc(seg);
      }).join('');
      return '<span class="pt-eg1">' + html + '</span>';
    } catch (err) { return ''; }
  }

  /** 這一關「用剛背的字造的例句」(path-eg.js);沒有就回 null,呼叫端照舊用文法表的例句 */
  function ownEgs(lv, u) {
    try { const a = root.PATH_EG && root.PATH_EG[lv + ':' + u.i]; return (a && a.length && !u.boss) ? a : null; } catch (e) { return null; }
  }
  function units(lv) {
    const V = (typeof getVocabData === 'function' ? getVocabData(lv) : []) || [];
    const G = (typeof getGrammarData === 'function' ? (getGrammarData(lv).data || []) : []) || [];
    const out = []; const chunks = Math.ceil(V.length / WORDS);
    for (let i = 0; i < chunks; i++) {
      const g = G.length ? G[i % G.length] : null;
      out.push({ k: out.length, boss: false, i, words: V.slice(i * WORDS, (i + 1) * WORDS), grammar: g,
        title: g ? strip(g.t) : L('單字 ' + (i * WORDS + 1) + '–' + Math.min((i + 1) * WORDS, V.length), 'Words ' + (i * WORDS + 1) + '–' + Math.min((i + 1) * WORDS, V.length)) });
      if ((i + 1) % LESSONS_PER_BOSS === 0 || i === chunks - 1) out.push({ k: out.length, boss: true, i, title: L('小考', 'Checkpoint'), words: [], grammar: null });
    }
    return out;
  }
  function currentIndex(lv) {
    const d = lvProg(lv).done; const us = units(lv);
    // Premium 跳著玩:先找最近過的那關之後第一個沒過的,後面都過了才回頭補前面
    if (premium()) { const last = (prog()[lv] || {}).last; if (last != null) { for (let k = last + 1; k < us.length; k++) if (d[k] == null) return k; } }
    for (let k = 0; k < us.length; k++) if (d[k] == null) return k; return us.length;
  }
  function sig() { try { const lv = level(); return lv + '/' + Object.keys(lvProg(lv).done).length + '/' + currentIndex(lv) + '/' + todayCount(lv) + '/' + units(lv).length + '/' + ((root.StudyPlan && StudyPlan.rhythm) ? StudyPlan.rhythm() : ''); } catch (e) { return ''; } }

  // ── JLPT 精編題(app.html 不預載 447KB,要用才抓)──
  let _qP = null;
  function ensureJlptQ() {
    if (root.JLPT_Q) return Promise.resolve(true);
    if (_qP) return _qP;
    _qP = new Promise(res => { const s = document.createElement('script'); s.src = 'jlpt-questions.js'; s.onload = () => res(true); s.onerror = () => { _qP = null; res(false); }; document.head.appendChild(s); });
    return _qP;
  }
  root.ensureJlptQ = ensureJlptQ;
  // 固定種子洗牌:同一關每次抽到同一組題(重考才有意義)
  //
  // ⚠️ 2026-09-24 使用者回報「答案都是第四個選項」—— 實測 300 次有 299 次正解落在第 4 個。
  //    原因是整數溢位:舊版算 s * 1103515245,s 可到 2^31,乘完 ≈ 2.4e18,
  //    遠超過 JS 安全整數 9e15 → 低位被精度吃掉,LCG 退化成幾乎固定的序列,等於沒洗。
  //    改用 Math.imul 做 32 位元乘法(不會溢位),並取高位元當亂數來源(LCG 低位品質差)。
  // 固定亂數(0~1):同一關每次出一樣的題,給 VocabDistract 用
  function seededRand(seed) {
    let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s >>> 8) / 16777216; };
  }
  function seededPick(arr, n, seed) {
    const a = arr.slice();
    let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
    var next = function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;   // Numerical Recipes 的 LCG,32 位元
      return s >>> 8;                                   // 取高 24 位:低位週期短,別用
    };
    for (var i = a.length - 1; i > 0; i--) {
      var j = next() % (i + 1);
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a.slice(0, n);
  }
  // ── 小測出題:只考「這一關(含之前)教過的」────────────────
  // 2026-09-20 Mia 實測回饋:「第一關的小考是關卡還沒教的」——原本是從整個等級的題庫亂抽。
  // 現在:①精編題庫只留考到教過內容的題 ②至少 2 題直接出自這關剛背的 10 個字(保證對得上)。
  function taughtOf(lv, k) {
    const us = units(lv), words = [], grams = [];
    for (let i = 0; i <= Math.min(k, us.length - 1); i++) {
      const u = us[i]; if (!u) continue;
      (u.words || []).forEach(w => words.push(w));
      if (u.grammar) grams.push(u.grammar);
    }
    return { words: words, grams: grams };
  }
  function gKey(g) { try { return String(strip(g && g.t) || '').replace(/[〜~･・\s]/g, '').trim(); } catch (e) { return ''; } }
  function qInScope(q, words, grams) {
    const stem = String(q.q || '');
    const m = stem.match(/【([^】]+)】/);
    if (m) return words.some(w => w.w === m[1] || (w.w && w.w.length >= 2 && m[1].indexOf(w.w) >= 0));   // 漢字読み:底線目標詞要教過
    if (q.t === 'context') {                                                                              // 文脈規定:正解那個詞要教過
      const ans = String((q.o || [])[q.a] || '');
      return words.some(w => ans && (w.w === ans || w.r === ans));
    }
    if (q.t === 'grammar') {                                                                              // 文法形式:考的句型要教過
      return grams.some(g => { const s = gKey(g); return s && (stem.indexOf(s) >= 0 || (q.o || []).some(o => String(o).indexOf(s) >= 0)); });
    }
    return words.some(w => w.w && w.w.length >= 2 && stem.indexOf(w.w) >= 0);
  }
  // 直接用剛背的字出題(讀音 / 意思 / 中→日),資料驅動、一定只考教過的
  function genFromWords(lv, words, n, seed) {
    if (!words.length || n <= 0) return [];
    const all = (typeof getVocabData === 'function' ? getVocabData(lv) : []) || [];
    const bank = words.length >= 8 ? words : (all.length ? all : words);
    const src = seededPick(words, words.length, seed + 3);
    const out = [];
    for (let i = 0; i < src.length && out.length < n; i++) {
      const w = src[i]; if (!w || !w.w) continue;
      const hasKanji = !!(w.r && w.w !== w.r);
      const VD = root.VocabDistract;
      // 中文意思跟漢字同字(命題=命題、論拠=論據)→ 考意思/中→日 等於對字,一律考讀音(2026-10-21 用戶回饋「答案太明顯」)
      const kind = (hasKanji && VD && VD.isTransparent(w)) ? 0 : hasKanji ? (i % 3) : (i % 2 === 0 ? 1 : 2);   // 沒漢字的字不出讀音題
      if (kind === 0) {
        let wrongs = [];
        try { if (root.Quiz && Quiz.genPhoneticConfusables) wrongs = seededPick(Quiz.genPhoneticConfusables(w.r) || [], 3, seed + i); } catch (e) {}
        const seen = {}; seen[w.r] = 1; wrongs.forEach(function (x) { seen[x] = 1; });
        // 混淆項不夠 → 用同等級「長度相近」的真讀音補(以前隨便拿,しべん/じべん/しぺん/ていせつ 長度一看就知道)
        // 優先:共用漢字的字的讀音(来年→来月/今年);再來:有漢字、讀音長度相近的字
        if (wrongs.length < 3) {
          const lvAll = (all.length ? all : bank).filter(x => x.r && !seen[x.r] && x.w !== x.r && /[一-鿿々]/.test(x.w));
          const kin = VD ? lvAll.filter(x => VD.sharesKanji(w.w, x.w) && Math.abs(x.r.length - w.r.length) <= 1) : [];
          const near = lvAll.filter(x => Math.abs(x.r.length - w.r.length) <= 1 && kin.indexOf(x) < 0);
          const fill = seededPick(kin, 3 - wrongs.length, seed + i + 7).map(x => x.r);
          fill.forEach(function (r) { seen[r] = 1; });
          wrongs = wrongs.concat(fill);
          if (wrongs.length < 3) wrongs = wrongs.concat(seededPick(near.filter(x => !seen[x.r]).length >= 3 - wrongs.length ? near.filter(x => !seen[x.r]) : bank.filter(x => x.r && !seen[x.r]), 3 - wrongs.length, seed + i + 9).map(x => x.r));
        }
        if (wrongs.length < 3) continue;
        out.push({ lv: lv, t: 'kanji', a: 0, o: [w.r].concat(wrongs),
          q: L('「#」的讀音是?', 'How do you read 「#」?').replace('#', w.w),   // 用 # 當空格,外語對照表才查得到(以前把字串接進去,韓越印泰只能退回英文)
          x: '<b>' + w.w + '＝' + w.r + '</b>' + (w.m ? '（' + w.m + '）' : '') });
      } else if (kind === 1) {
        // 干擾項從整個等級挑(以前只從這一關剛背的字抽 → 刪去法就能選)
        const wrongs = (VD ? VD.meanings(w, all.length ? all : bank, 3, seededRand(seed + i + 11)) : seededPick(bank.filter(x => x.m && x.m !== w.m), 3, seed + i + 11)).map(x => x.m);
        if (wrongs.length < 3) continue;
        out.push({ lv: lv, t: 'para', a: 0, o: [w.m].concat(wrongs),
          q: L('「#」的意思是?', 'What does 「#」 mean?').replace('#', w.w + (hasKanji ? '（' + w.r + '）' : '')),
          x: '<b>' + w.w + (hasKanji ? '（' + w.r + '）' : '') + '＝' + w.m + '</b>' });
      } else {
        const wrongs = (VD ? VD.words(w, all.length ? all : bank, 3, seededRand(seed + i + 13)) : seededPick(bank.filter(x => x.w !== w.w && x.m !== w.m), 3, seed + i + 13)).map(x => x.w);
        if (wrongs.length < 3) continue;
        out.push({ lv: lv, t: 'para', a: 0, o: [w.w].concat(wrongs),
          q: L('「#」的日文是?', 'Which is Japanese for 「#」?').replace('#', w.m),
          x: '<b>' + w.w + (hasKanji ? '（' + w.r + '）' : '') + '＝' + w.m + '</b>' });
      }
    }
    return out;
  }
  // 題庫題的「首次可出關」:這題從第幾關開始算教過(之後每一關都會繼續符合 qInScope)。
  // ⚠️ 2026-10-06 用戶回報「每一關小測都出現『台風の( )で、電車が止まった』」:
  //    N2 前期符合條件的題庫題只有幾題,而答案「影響」第 1 關就教過 → 之後每關都抽到它。
  //    改成:題庫題只在「剛教到」的那幾關出(一般關 FRESH_UNITS 關內、小考看自己那 5 關),
  //    過了就讓位給「用這關新字自動生的題」(要多少有多少,不會重複)。
  const FRESH_UNITS = 2;
  const _anchorCache = {};
  function anchorsOf(lv) {
    const all = root.JLPT_Q || [];
    const ck = lv + ':' + all.length;   // 題庫是延後載入的:還沒載好時算出來的是空表,不能快取住
    if (_anchorCache[ck]) return _anchorCache[ck];
    const us = units(lv), bank = all.filter(q => q.lv === lv && QUIZ_TYPES.includes(q.t));
    const map = new Map(); let left = bank.slice();
    for (let k = 0; k < us.length && left.length; k++) {
      const t = taughtOf(lv, k);
      left = left.filter(q => { if (qInScope(q, t.words, t.grams)) { map.set(q, k); return false; } return true; });
    }
    if (all.length && us.length) _anchorCache[ck] = map;
    return map;
  }
  function questionsFor(lv, k, n) {
    const t = taughtOf(lv, k);
    const u = units(lv)[k] || {};
    const own = (u.words && u.words.length) ? u.words : t.words;
    const isBoss = !(u.words && u.words.length);
    const span = isBoss ? LESSONS_PER_BOSS + 1 : FRESH_UNITS;
    const anchors = anchorsOf(lv);
    const pool = (root.JLPT_Q || []).filter(q => {
      if (q.lv !== lv || !QUIZ_TYPES.includes(q.t) || !qInScope(q, t.words, t.grams)) return false;
      const a = anchors.has(q) ? anchors.get(q) : 0;
      return a > k - span;   // 只留最近幾關才剛教到的題
    });
    const ownN = own.length ? Math.min(2, n) : 0;                    // 至少 2 題出自這關剛學的字
    const out = seededPick(pool, Math.max(0, n - ownN), k + 1);
    const seen = {}; out.forEach(q => { seen[q.q] = 1; });
    genFromWords(lv, own, n - out.length, k + 1).forEach(q => { if (!seen[q.q]) { seen[q.q] = 1; out.push(q); } });
    if (out.length < n) seededPick(pool, n, k + 101).forEach(q => { if (out.length < n && !seen[q.q]) { seen[q.q] = 1; out.push(q); } });
    // ⚠️ 2026-09-24 使用者回報「小測關卡的問題不斷重複」。
    //    實測 N5:題庫過濾成「只考教過的內容」後,第 6 關小考只有 4 題可出但要 10 題、
    //    第 12 關只有 6 題要 10 題 —— 不足的部分原本就只能重複同幾題。
    //    一般關不會發生,因為它能從「這關剛學的 10 個字」自動生題;
    //    小考自己沒有單字(words: []),所以補不了 → 這裡讓它改用「教過的所有字」生題。
    if (out.length < n && t.words.length) {
      genFromWords(lv, t.words, n - out.length, k + 211).forEach(function (q) {
        if (out.length < n && !seen[q.q]) { seen[q.q] = 1; out.push(q); }
      });
    }
    return out.slice(0, n);
  }

  // 連續「每日通關」天數:days 紀錄裡連著幾天都達到當天建議關數(以今天/昨天起算)
  function clearStreak(lv) {
    const days = lvProg(lv).days, need = (root.StudyPlan && StudyPlan.modeInfo) ? StudyPlan.modeInfo().units : 2;
    let n = 0; const d = new Date();
    if (!((days[DayKey.of(d)] || 0) >= need)) d.setDate(d.getDate() - 1);   // 今天還沒過完不算斷
    for (let i = 0; i < 400; i++) { const k = DayKey.of(d); if ((days[k] || 0) >= need) { n++; d.setDate(d.getDate() - 1); } else break; }
    return n;
  }
  // 今日任務(2026-10 改版:迷你闖關小徑,多鄰國式):今天要過的關畫成圓形節點 + 連線,
  // 目前這關放大+脈動光圈、旁邊站小狸,下面一顆大「開始」。點節點行為跟以前一樣 = Path.startUnit(k)。
  // 資料全部沿用:currentIndex / todayCount / done[k] 星等 / isSkipped / StudyPlan.modeInfo().units。
  // 小狸隨狀態換表情(Mia 2026-10-06:一個畫面一隻主角就好,用表情變化取代多放圖案)
  //   還沒開始=拿書等你;做了一半=握拳加油;全部做完=舉手歡呼;晚上 10 點後還沒開始=打瞌睡
  function mascotFor(tc, allDone) {
    if (allDone) return 'tanuki-yatta.png';
    if (tc > 0) return 'tanuki-ganbaro.png';
    // 還沒開始:綁頭巾準備開衝(原本 hero 抱書,跟右下角 AI 助教的抱書小狸太像 → 2026-10 Mia 要求換)
    return new Date().getHours() >= 22 ? 'tanuki-sleep.png' : 'tanuki-headband.png';
  }
  function questCardHtml(lv, us) {
    const cur = currentIndex(lv), doneMap = lvProg(lv).done, doneN = Object.keys(doneMap).length, total = us.length;
    const suggest = (root.StudyPlan && StudyPlan.modeInfo) ? StudyPlan.modeInfo().units : 2;
    const tc = todayCount(lv), left = Math.max(0, suggest - tc);
    const streak = clearStreak(lv);
    const allDone = left === 0;
    const nameOf = u => u.boss ? L('小考', 'Checkpoint') : esc(u.title);
    const metaOf = u => u.boss ? L(BOSS_N + ' 題', BOSS_N + ' questions') : L(u.words.length + ' 字 · 1 文法 · ' + QUIZ_N + ' 題', u.words.length + ' words · 1 grammar · ' + QUIZ_N + ' q');
    const starsHtml = k => { if (isSkipped(lv, k)) return '<span class="pq-known">' + L('已學過', 'Known') + '</span>'; const n = doneMap[k] || 0; let s = ''; for (let i = 0; i < 3; i++) s += '<i data-ic=star class="' + (i < n ? 'on' : '') + '"></i>'; return '<span class="pq-stars">' + s + '</span>'; };
    // 今天的節點 = 今天已過的(從 cur 往回 tc 關)+ 接下來還要過的(left 關);全過了就多一個虛線「再多一關」
    const ks = [];
    for (let k = Math.max(0, cur - tc); k < Math.min(total, cur + left); k++) ks.push(k);
    if (allDone && cur < total) ks.push(cur);
    const shown = ks.slice(-5);   // 一天過很多關時只畫最後 5 個,390px 也排得下
    const nodes = shown.map((k, i) => {
      const u = us[k], done = k < cur, isCur = k === cur && !allDone, extra = k === cur && allDone;
      const cls = done ? 'done' : isCur ? 'cur' : extra ? 'extra' : 'todo';
      const face = done ? '<i data-ic=check></i>' : extra ? '+' : u.boss ? '<i data-ic=target></i>' : (k + 1);
      return (i ? '<i class="pq-link' + (done ? ' done' : '') + '"></i>' : '')
        + '<button type="button" class="pq-node ' + cls + (u.boss ? ' boss' : '') + '" data-k="' + k + '" onclick="Path.startUnit(' + k + ')" aria-label="' + esc(L('第 ' + (k + 1) + ' 關', 'Level ' + (k + 1))) + '">'
        + '<span class="pq-dot">' + face + '</span>'
        + '<span class="pq-lbl">' + (extra ? L('再一關', 'Extra') : L('第 ' + (k + 1) + ' 關', 'Lv ' + (k + 1))) + '</span>'
        + (done ? starsHtml(k) : '')
        + '</button>';
    }).join('');
    const head = allDone ? L('今天完成了!', 'Done for today!')
      : tc === 0 ? L('今天 ' + suggest + ' 關,從這裡開始', suggest + (suggest > 1 ? ' levels' : ' level') + ' today — start here')
      : L('再 ' + left + ' 關就完成今天', left + ' more to finish today');
    const sub = allDone ? L('今天的 ' + suggest + ' 關都過了。想多學就再一關,不想也沒關係。', 'Today\'s ' + suggest + ' done. One more if you like — or rest.')
      : (nameOf(us[cur]) ? L('第 ' + (cur + 1) + ' 關', 'Level ' + (cur + 1)) + ' · ' + nameOf(us[cur]) + ' <span class="pq-meta">· ' + metaOf(us[cur]) + '</span>' : '');
    return '<div class="pt-card pt-quest pq' + (allDone ? ' cleared' : '') + '" data-tc="' + tc + '" data-lv="' + lv + '" data-cur="' + cur + '">'
      + '<div class="pt-top"><button type="button" class="pt-lv" onclick="Path.openMap()">' + L('今日關卡', 'Today\'s quests') + ' · ' + lv.toUpperCase() + ' <span class="pt-arrow-sm">›</span></button>'
        + '<span class="pt-today' + (allDone ? ' ok' : '') + '">' + (streak > 0 ? '<i data-ic=fire></i> ' + L('連續通關 ' + streak + ' 天', streak + '-day clear streak') : L('今天 ' + tc + ' / ' + suggest + ' 關', 'Today ' + tc + ' / ' + suggest)) + '</span></div>'
      + (placedInfo(lv) ? '<div class="pt-placed"><span>' + L('你已經學過前 ' + placedInfo(lv).n + ' 關的單字,直接從第 ' + (placedInfo(lv).at + 1) + ' 關開始', 'You already know the words in the first ' + placedInfo(lv).n + ' levels — starting at level ' + (placedInfo(lv).at + 1)) + '</span><span class="pt-placed-btns"><button type="button" class="pt-link" onclick="Path.resetLevel(\'' + lv + '\')">' + L('從第 1 關開始', 'Start from level 1') + '</button><button type="button" class="pt-link" onclick="Path.dismissPlaced(\'' + lv + '\')">' + L('知道了', 'OK') + '</button></span></div>' : '')
      + '<div class="pq-head">' + head + '</div>'
      + '<div class="pq-sub">' + sub + '</div>'
      + '<div class="pq-track"><div class="pq-path">' + nodes + '</div>'
        + '<img class="pq-mascot' + (allDone ? ' yay' : '') + '" src="images/mascot/' + mascotFor(tc, allDone) + '" alt=""></div>'
      + (allDone
        ? (cur < total ? '<button type="button" class="pt-cta pt-cta-sub pq-go" onclick="Path.startUnit(' + cur + ')">' + L('再多一關', 'One more') + ' · ' + nameOf(us[cur]) + '</button>' : '')
        : '<button type="button" class="pt-cta pq-go" onclick="Path.startUnit(' + cur + ')"><i data-ic=play></i> ' + L('開始', 'Start') + '</button>')
      + '<div class="pq-foot"><span class="pq-lvn">' + L(lv.toUpperCase() + ' ' + doneN + ' / ' + total + ' 關', lv.toUpperCase() + ' ' + doneN + ' / ' + total) + '</span><i class="pq-minibar"><b style="width:' + Math.round(doneN / total * 100) + '%"></b></i><button type="button" class="pt-link" onclick="StudyPlan.setRhythm(\'free\')">' + L('改成自由節奏', 'Free pace') + '</button></div>'
      + (doneN < 5 ? plcBtn() : '')
      + '</div>';
  }

  // ── 程度測驗入口(2026-10-24 Mia:像 StayKR 一樣讓人測程度、知道從哪關開始)。placement.js 9/20 就有,但入口只在 onboarding,舊用戶看不到 ──
  function plcBtn() {
    if (!root.Placement) return '';
    return '<button type="button" class="pt-plc" onclick="Path.testLevel()"><i data-ic=target></i><span>' + L('學過一點日文?3 分鐘測程度,從適合的關卡開始', 'Know some Japanese? 3-min test to find your starting level') + '</span></button>';
  }
  /** 從地圖開測驗要先收地圖:測驗開在 .quiz-bg(z 300),會被 .pt-mask(z 9200)整個蓋住 */
  function testLevel() { if (!root.Placement) return; closeMap(); var m = document.getElementById('pathMenu'); if (m) m.remove(); Placement.start(); }

  // ── 面板卡 ──
  function hubCardHtml() {
    ensureCss();
    const lv = level(), us = units(lv);
    if (!us.length) return '';
    autoPlace(lv);
    // 首頁一出現就趁空檔先載下一關的小劇場劇本,點進去不用等(2026-11-27)
    try { const nu = us[currentIndex(lv)]; if (nu && !nu.boss && root.PathSkit && PathSkit.ensure) setTimeout(() => PathSkit.ensure(lv, nu.i), 1500); } catch (e) {}
    if (root.StudyPlan && StudyPlan.rhythm && StudyPlan.rhythm() === 'path' && currentIndex(lv) < us.length) return questCardHtml(lv, us);
    const cur = currentIndex(lv), doneN = Object.keys(lvProg(lv).done).length, total = us.length;
    const suggest = (root.StudyPlan && StudyPlan.modeInfo) ? StudyPlan.modeInfo().units : 2;
    const tc = todayCount(lv);
    const pct = Math.round(doneN / total * 100);
    if (cur >= total) {
      const next = LEVELS[LEVELS.indexOf(lv) + 1];
      return '<div class="pt-card pt-all"><div class="pt-top"><b>' + L(lv.toUpperCase() + ' 全部通關 🎉', lv.toUpperCase() + ' complete 🎉') + '</b></div>'
        + '<div class="pt-sub">' + L('恭喜!', 'Congrats!') + (next ? L(' 要不要往 ' + next.toUpperCase() + ' 前進?', ' Move on to ' + next.toUpperCase() + '?') : '') + '</div>'
        + (next ? '<button type="button" class="pt-cta" onclick="Path.setLevel(\'' + next + '\')">' + L('開始 ' + next.toUpperCase(), 'Start ' + next.toUpperCase()) + ' →</button>' : '')
        + '</div>';
    }
    const u = us[cur];
    return '<div class="pt-card">'
      + '<div class="pt-top"><button type="button" class="pt-lv" onclick="Path.openMap()">' + L('闖關', 'Path') + ' · ' + lv.toUpperCase() + '</button>'
        + '<span class="pt-today' + (tc >= suggest ? ' ok' : '') + '">' + L('今天 ' + tc + ' / ' + suggest + ' 關', 'Today ' + tc + ' / ' + suggest) + '</span></div>'
      + '<button type="button" class="pt-main" onclick="Path.openMap()">'
        + '<span class="pt-node' + (u.boss ? ' boss' : '') + '">' + (u.boss ? '<i data-ic=target></i>' : (cur + 1)) + '</span>'
        + '<span class="pt-tx"><b>' + L('第 ' + (cur + 1) + ' 關', 'Level ' + (cur + 1)) + (u.boss ? '' : ' · ' + esc(u.title)) + '</b>'
        + '<small>' + (u.boss ? L(BOSS_N + ' 題小考,複習前面 5 關', BOSS_N + '-question checkpoint') : L(u.words.length + ' 個單字 · 1 個文法 · ' + QUIZ_N + ' 題', u.words.length + ' words · 1 grammar · ' + QUIZ_N + ' questions')) + '</small></span>'
        + '<span class="pt-arrow">›</span>'
      + '</button>'
      + '<div class="pt-bar"><i style="width:' + pct + '%"></i></div>'
      + '<div class="pt-prog">' + L('已完成 ' + doneN + ' / ' + total + ' 關', doneN + ' / ' + total + ' done') + ' · <button type="button" class="pt-link" onclick="StudyPlan.setRhythm(\'path\')">' + L('改成每日關卡任務', 'Switch to daily quests') + '</button></div>'
      + '<button type="button" class="pt-cta" onclick="Path.startUnit(' + cur + ')">' + L('開始第 ' + (cur + 1) + ' 關', 'Start level ' + (cur + 1)) + ' →</button>'
      + (doneN < 5 ? plcBtn() : '')
      + '</div>';
  }

  // ── 全地圖(整頁,不是彈窗:清單很長,彈窗要滑回最上面才關得掉)──
  /** 只收起闖關地圖(不碰 quiz 層),進關卡前一定要呼叫,否則地圖會蓋住單字卡 */
  function closeMap() {
    var m = document.getElementById('pathMask'); if (m) m.remove();
    var mm = document.getElementById('pathMenu'); if (mm) mm.remove();
    document.body.classList.remove('pt-open');
  }

  var mapOpen = { lv: null, ch: {} };   // 哪幾章展開(只記在記憶體,換級數就重來)
  function togCh(c) {
    mapOpen.ch[c] = !mapOpen.ch[c];
    var b = document.querySelector('#pathMask .pt-mapbody'), y = b ? b.scrollTop : 0;
    openMap();
    b = document.querySelector('#pathMask .pt-mapbody'); if (b) b.scrollTop = y;
  }
  function openMap() {
    ensureCss();
    var lv = level(); autoPlace(lv);
    var us = units(lv), d = lvProg(lv).done, cur = currentIndex(lv);
    var chips = LEVELS.map(function (l) { return '<button type="button" class="pt-chip' + (l === lv ? ' on' : '') + '" onclick="Path.setLevel(\'' + l + '\');Path.openMap()">' + l.toUpperCase() + '</button>'; }).join('');
    var doneN = Object.keys(d).length;
    // 2026-11-30 Mia:「闖關地圖可以像 StayTW 一樣可愛點嗎」→ 蛇行圓形關卡 + 彩色章節橫幅 + 狸太郎站在目前關卡。
    // 88 關不再整條攤開:只開目前這一章,其他章收成一條橫幅(點了展開,只記在記憶體)。
    var PER = LESSONS_PER_BOSS + 1, curCh = cur >= 0 && cur < us.length ? Math.floor(cur / PER) : -1;
    if (mapOpen.lv !== lv) { mapOpen = { lv: lv, ch: {} }; if (curCh >= 0) mapOpen.ch[curCh] = true; }
    var HUES = [12, 36, 150, 198, 262, 330], ZIG = [0, 58, 84, 58, 0, -58, -84, -58];
    var STK = ['tanuki-run', 'tanuki-cheer', 'tanuki-p05', 'tanuki-p12', 'tanuki-p08', 'tanuki-p06'];
    var body = '';
    for (var c = 0; c * PER < us.length; c++) {
      var k0 = c * PER, k1 = Math.min(us.length, k0 + PER), chN = k1 - k0, chDone = 0;
      for (var ci = k0; ci < k1; ci++) if (d[ci] != null) chDone++;
      var hue = HUES[c % HUES.length], op = !!mapOpen.ch[c], here = c === curCh, clear = chDone === chN;
      var firstT = us[k0] && !us[k0].boss ? esc(us[k0].title) : '';
      body += '<button type="button" class="pt-uh' + (op ? ' op' : '') + (here ? ' here' : '') + (clear ? ' clear' : '') + '" style="--h:' + hue + '" onclick="Path.togCh(' + c + ')" aria-expanded="' + op + '">'
        + '<span class="pt-uno">' + L('第 ' + (c + 1) + ' 章', 'Chapter ' + (c + 1)) + (clear ? ' ✓' : '') + '</span>'
        + '<span class="pt-uc">' + chDone + ' / ' + chN + ' <em>' + (op ? '▴' : '▾') + '</em></span>'
        + '<b>' + L('第 ' + (k0 + 1) + '–' + k1 + ' 關', 'Levels ' + (k0 + 1) + '–' + k1) + (firstT ? '<small>' + firstT + L(' 起', ' …') + '</small>' : '') + '</b>'
        + '<span class="pt-ubar"><i style="width:' + Math.round(chDone / chN * 100) + '%"></i></span>'
        + '</button>';
      if (!op) continue;
      // 路邊的狸太郎:一章一隻,放在離目前關卡 ≥2、而且偏最旁邊的那一關
      var stkAt = -1;
      for (var si = k0; si < k1; si++) { if (Math.abs(ZIG[si % ZIG.length]) === 84 && Math.abs(si - cur) >= 2) { stkAt = si; break; } }
      body += '<div class="pt-snake" style="--h:' + hue + '">';
      for (var k = k0; k < k1; k++) {
        var u = us[k], x = ZIG[k % ZIG.length];
        var st = (d[k] != null) ? 'done' : (k === cur ? 'cur' : (premium() ? 'open' : 'lock'));
        var face = st === 'done' ? '<i data-ic=check></i>' : (u.boss ? '<i data-ic=target></i>' : (k + 1));
        var sub = isSkipped(lv, k) ? L('已學過', 'Already known')
          : (d[k] != null) ? '<span class="pt-stars">' + '★'.repeat(d[k]) + '<span class="dim">' + '★'.repeat(3 - d[k]) + '</span></span>'
          : u.boss ? L(BOSS_N + ' 題', BOSS_N + ' questions') : '';
        body += '<div class="pt-st' + (st === 'cur' ? ' cur' : '') + '" style="--x:' + x + 'px">'
          + (st === 'cur' ? '<span class="pt-tip">' + L('從這裡開始', 'Start here') + '</span>' : '')
          + '<button type="button" class="pt-nd ' + st + (u.boss ? ' boss' : '') + '" onclick="' + (st === 'lock' ? 'Path.askStartFrom(' + k + ')' : 'Path.startUnit(' + k + ')') + '" aria-label="' + L('第 ' + (k + 1) + ' 關', 'Level ' + (k + 1)) + '"><span>' + face + '</span></button>'
          + (st === 'cur' ? '<img class="pt-bud ' + (x > 0 ? 'l' : 'r') + '" src="images/mascot/tanuki-p08.png" alt="">' : '')
          + '<div class="pt-lb"><b>' + (u.boss ? L('小考', 'Checkpoint') : esc(u.title)) + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'
          + (k === stkAt ? '<img class="pt-stk ' + (x > 0 ? 'l' : 'r') + '" src="images/mascot/' + STK[c % STK.length] + '.png" alt="" loading="lazy">' : '')
          + '</div>';
      }
      body += '<div class="pt-st" style="--x:0px"><div class="pt-goal' + (clear ? ' on' : '') + '">' + (clear ? '<i data-ic=check></i>' : '★') + '</div>'
        + (clear ? '<div class="pt-lb"><b>' + L('這一章破關！', 'Chapter clear!') + '</b></div>' : '') + '</div></div>';
    }
    var mask = document.getElementById('pathMask');
    if (!mask) { mask = document.createElement('div'); mask.id = 'pathMask'; mask.className = 'pt-mask'; document.body.appendChild(mask); }
    mask.innerHTML = '<div class="pt-hdr">'
      + '<button type="button" class="pt-hdr-x" onclick="Path.close()" aria-label="close"><i data-ic=x></i></button>'
      + '<div class="pt-hdr-t"><b>' + L('闖關地圖', 'Path') + '</b><small>' + L('已完成 ' + doneN + ' / ' + us.length + ' 關', doneN + ' / ' + us.length + ' done') + '</small></div>'
      + '<button type="button" class="pt-hdr-m" onclick="Path.menu()" aria-label="menu">⋯</button>'
      + '<div class="pt-chips">' + chips + '</div>'
      + '</div>'
      + '<div class="pt-mapbody"><div class="pt-mapin">'
      + nextCard(lv, us, cur)
      + '<div class="pt-map-sub">' + (premium()
        ? L('每關:10 個單字 → 1 個文法 → 5 題,每 5 關一次小考。Premium <b>全部關卡都解鎖</b>,點任何一關都能直接開始;右上角 ⋯ 可以清空重刷。', 'Each level: 10 words → 1 grammar → 5 questions; checkpoint every 5. Premium: <b>every level is unlocked</b> — tap any to start; ⋯ to reset.')
        : L('每關:10 個單字 → 1 個文法 → 5 題,每 5 關一次小考。<b>點還沒解鎖的關</b>可以直接從那裡開始;右上角 ⋯ 可以清空重刷。', 'Each level: 10 words → 1 grammar → 5 questions; checkpoint every 5. <b>Tap a locked level</b> to start there; ⋯ to reset.')) + '</div>'
      + (doneN < 5 ? plcBtn() : '')
      + body + '</div></div>';
    document.body.classList.add('pt-open');
    // 地圖一打開就先在背景抓「目前這關」的小劇場資料、題庫、開場圖 → 按下關卡時多半已經到了,不用等(Mia 2026-12-01:按了停一兩秒)
    try { setTimeout(function () {
      var cu = us[cur]; if (!cu || cu.boss) { ensureJlptQ(); return; }
      ensureJlptQ();
      if (root.PathSkit && PathSkit.ensure) PathSkit.ensure(lv, cu.i).then(function () { try { if (PathSkit.prewarm) PathSkit.prewarm(lv, cu.i); } catch (e) {} }, function () {});
    }, 250); } catch (e) {}
    hydrate();
    // ⚠️ 不能用 scrollIntoView:它會連外層一起捲,把 position:sticky 的頂列推出畫面(實測頂列被切掉)
    // 有「接下來這關」大卡時就停在最上面 —— 那張卡本來就是為了「進來只有一個動作」而做的,
    // 再自動捲到清單中間會把它推出畫面(2026-09-24 截圖發現)。
    // 沒有大卡(全部破關)才沿用舊行為捲到目前關卡。
    try {
      var body = mask.querySelector('.pt-mapbody');
      if (body && !mask.querySelector('.pt-next')) {
        var c = mask.querySelector('.pt-st.cur');
        if (c) body.scrollTop = Math.max(0, c.offsetTop - body.clientHeight / 2);
      }
    } catch (e) {}
  }
  /**
   * 地圖最上面的「接下來這關」大卡。
   * 88 關攤成一條,使用者要自己找哪個是現在該做的 —— 把它抽出來放頂部配一顆大按鈕,
   * 進來只有一個動作可做(競品 TOPIK Note 就是這樣,Mia 2026-09-24 指出「想一直做下去」)。
   */
  function nextCard(lv, us, cur) {
    var u = us[cur]; if (!u) return '';        // 全破了就不顯示
    var chapter = Math.floor(cur / (LESSONS_PER_BOSS + 1)) + 1;
    var eg = u.boss ? '' : egOf(u);
    var steps = u.boss ? BOSS_N : (u.words.length + 1 + QUIZ_N);
    return '<div class="pt-next">'
      + '<div class="pt-next-hd"><span>' + L('第 ' + chapter + ' 章 · 接下來', 'Chapter ' + chapter + ' · Up next')
        + '</span><span>' + L('第 ' + (cur + 1) + ' / ' + us.length + ' 關', (cur + 1) + ' / ' + us.length) + '</span></div>'
      + '<div class="pt-next-t">' + (u.boss ? L('小考', 'Checkpoint') : esc(u.title)) + '</div>'
      + (eg ? '<div class="pt-next-eg">' + eg + '</div>' : '')
      + '<div class="pt-next-bar"><i style="width:0%"></i></div>'
      + '<div class="pt-next-n">0 / ' + steps + '</div>'
      + '<button type="button" class="pt-next-go" onclick="Path.startUnit(' + cur + ')">'
        + '<i data-ic=play></i> ' + L('開始這一關', 'Start this level') + '</button>'
      + '</div>';
  }

  function menu() {
    var lv = level();
    var m = document.getElementById('pathMenu');
    if (m) { m.remove(); return; }
    m = document.createElement('div'); m.id = 'pathMenu'; m.className = 'pt-menu';
    m.innerHTML = '<button type="button" onclick="Path.confirmReset()"><b>' + L('清空 ' + lv.toUpperCase() + ' 進度', 'Reset ' + lv.toUpperCase()) + '</b><small>' + L('全部關卡回到未完成,從第 1 關重刷(單字複習紀錄不受影響)', 'All levels back to not-done; your SRS reviews are untouched') + '</small></button>'
      + (root.Placement ? '<button type="button" onclick="Path.testLevel()"><b>' + L('測一下程度', 'Placement test') + '</b><small>' + L('3 分鐘、最多 24 題,測完直接切到適合的級別', '3 min, up to 24 questions; jumps you to the right level') + '</small></button>' : '')
      + '<button type="button" onclick="Path.menu()"><b>' + L('取消', 'Cancel') + '</b></button>';
    document.getElementById('pathMask').appendChild(m);
  }
  function confirmReset() {
    var lv = level();
    var go = function () { var m = document.getElementById('pathMenu'); if (m) m.remove(); resetLevel(lv); };
    ask(L('確定把 ' + lv.toUpperCase() + ' 的闖關進度全部清空、從第 1 關重刷嗎?', 'Reset all ' + lv.toUpperCase() + ' path progress and start from level 1?'), go);
  }
  function askStartFrom(k) {
    ask(L('把第 ' + (k + 1) + ' 關之前都當作已學過,從這一關開始?', 'Mark everything before level ' + (k + 1) + ' as known and start there?'), function () { startFrom(k); });
  }
  // 小確認框:自己畫,掛在 #pathMask 裡面。
  // ⚠️ 不要用 AppUI.confirm:它的遮罩掛在 body 且 z-index 比整頁地圖低 → 會被地圖蓋住,看起來像沒反應(實測)。
  // 也不用 window.confirm(App 內 WebView 會擋)。
  function ask(msg, onYes) {
    var d = document.createElement('div'); d.className = 'pt-ask';
    d.innerHTML = '<div class="pt-ask-box"><p>' + esc(msg) + '</p><div class="pt-ask-btns">'
      + '<button type="button" class="no">' + L('取消', 'Cancel') + '</button>'
      + '<button type="button" class="yes">' + L('確定', 'OK') + '</button></div></div>';
    (document.getElementById('pathMask') || document.body).appendChild(d);
    d.querySelector('.no').onclick = function () { d.remove(); };
    d.querySelector('.yes').onclick = function () { d.remove(); onYes(); };
  }
  function close() {
    run = null; try { if (root.PathSkit) PathSkit.stop(); } catch (e) {}
    var m = document.getElementById('pathMask'); if (m) m.remove();
    document.body.classList.remove('pt-open');
    hide();
  }

  // ── 單元流程:單字(SRS)→ 文法卡 → 小測 → 結算 ──
  let run = null;
  function startUnit(k) {
    const lv = level(), us = units(lv), u = us[k]; if (!u) return;
    // ⚠️ 從闖關地圖按「開始」時,地圖遮罩(.pt-mask z-index:9200)還蓋在畫面上,
    //    而單字卡/小測是開在 .quiz-bg(z-index:300)—— 東西有開,只是整個被地圖蓋住,
    //    使用者看到的就是「按了完全沒反應」(Mia 2026-09-23 從抽籤導過去時回報)。
    //    要進關卡就先把地圖收起來。
    closeMap();
    run = { lv, k, u, correct: 0, total: 0, stepsDone: 0 };
    fullOn();
    // 按下關卡就先把面板開出來(載入中),不要讓畫面停在原地等資料:以前等小劇場/題庫下載的一兩秒什麼都沒變,會以為沒按到(Mia 2026-12-01)
    try { ensureCss(); box().innerHTML = '<div class="pt-step"><div class="qhd"><span>' + L('第 ' + (k + 1) + ' 關', 'Level ' + (k + 1)) + '</span><button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="Path.close()"><i data-ic=x></i></button></div><div class="pt-wait"><span class="pt-wait-dot"></span><span class="pt-wait-dot"></span><span class="pt-wait-dot"></span><div class="pt-wait-t">' + L('準備中…', 'Getting ready…') + '</div></div></div>'; show(); hydrate(); } catch (e) {}
    if (u.boss) { ensureJlptQ().then(() => quizStep(BOSS_N)); return; }
    if (!root.SRS || !u.words.length) { grammarStep(); return; }
    // 先把題庫排在背景抓,背完單字時題目已就位
    ensureJlptQ();
    const words = () => { SRS.start(lv, { words: u.words, onDone: () => grammarStep() }); fullOn(); };   // SRS 會自己關開遮罩,滿版樣式要再掛一次
    // 2026-11-27 試作:這關有課前小劇場(path-skit.js)就先演,台詞用的就是這關要背的字和文法;可跳過
    const myRun = run;
    const go = () => {
      if (run !== myRun) return;   // 等資料的時候使用者已經關掉/開了別關
      if (root.PathSkit && PathSkit.has(lv, u.i)) { ensureCss(); PathSkit.play(box(), lv, u.i, { no: k + 1, words: u.words, onDone: words, onQuit: close }); show(); return; }
      words();
    };
    if (root.PathSkit && PathSkit.ensure) { let done = false; const once = () => { if (!done) { done = true; go(); } }; PathSkit.ensure(lv, u.i).then(once, once); setTimeout(once, 1500); } else go();
  }
  function grammarStep() {
    if (!run) return; fullOn(); const g = run.u.grammar;
    if (!g) { quizStep(QUIZ_N); return; }
    logAct('grammar');
    // 2026-11-27 試作:這關有「用剛背的字造的例句」(path-eg.js)就用它,句子下面標出用到哪幾個剛背的字
    const own = ownEgs(run.lv, run.u);
    const wordOf = {}; (run.u.words || []).forEach(w => { wordOf[w.w] = w; });
    const egs = (own || (g.eg || []).slice(0, 2)).map(e => {
      const j = strip(e.j);
      // 例句漢字標平假名(用戶 2026-10-09 回饋;同 grammar-drill 用 Rich 版,保留 <em>)
      const jh = root.furiganaHTMLRich ? (() => { try { return root.furiganaHTMLRich(e.j); } catch (x) { return e.j; } })() : e.j;
      return '<div class="pt-eg"><div class="pt-eg-j">' + jh.replace(/<em>/g, '<b>').replace(/<\/em>/g, '</b>') + ' <button type="button" class="pt-spk" onclick="speak(\'' + esc(j).replace(/'/g, "\\'") + '\')" aria-label="play"><i data-ic=volume></i></button></div><div class="pt-eg-z">' + esc(own ? PathSkit.tr(e.z) : (e.z || '')) + '</div>'
        + ((own && e.w && e.w.length) ? '<div class="pt-eg-w">' + e.w.map(x => { const w = wordOf[x]; return '<span class="pt-eg-chip">' + esc(x) + (w && w.r && w.r !== x ? ' <small>' + esc(w.r) + '</small>' : '') + '</span>'; }).join('') + '</div>' : '')
        + '</div>';
    }).join('');
    box().innerHTML = '<div class="pt-step">'
      + stepHead(L('文法', 'Grammar'), 2)
      + '<div class="pt-scroll"><div class="pt-g-t">' + esc(strip(g.t)) + '</div>'
      + (g.p ? '<div class="pt-g-p">' + esc(strip(g.p)) + '</div>' : '')
      + (g.ex ? '<div class="pt-g-ex">' + esc(strip(g.ex)) + '</div>' : '')
      + (own ? '<div class="pt-eg-hd"><i data-ic=star></i> ' + L('用你剛背的字造句', 'Sentences with the words you just learned') + '</div>' : '')
      + egs + '</div>'
      + '<button type="button" class="pt-cta" onclick="Path._quiz()">' + L('懂了,做 ' + QUIZ_N + ' 題 →', 'Got it — ' + QUIZ_N + ' questions →') + '</button>'
      + '</div>';
    show(); hydrate();
    // 「用你剛背的字造句」這批例句不是每句都有錄音:對照表載好後,沒有錄音的那句把喇叭拿掉(不留一顆按了沒聲音的鈕)
    try { (root.ensureTTS ? root.ensureTTS() : Promise.resolve()).then(function () {
      const T = root.__TTS || {}; if (!root.__TTS_READY) return;
      box().querySelectorAll('.pt-eg .pt-spk').forEach(function (b) { const m = /speak\('((?:[^'\\]|\\.)*)'\)/.exec(b.getAttribute('onclick') || ''); const tx = m ? m[1].replace(/\\'/g, "'") : ''; if (tx && !T[tx.trim()]) b.remove(); });
    }); } catch (e) {}
  }
  function stepHead(label, n) {
    const total = run.u.boss ? 1 : 3;
    return '<div class="qhd"><span>' + L('第 ' + (run.k + 1) + ' 關', 'Level ' + (run.k + 1)) + ' · ' + label + (total > 1 ? ' <span style="color:var(--tx3)">' + n + '/' + total + '</span>' : '') + '</span><button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="Path.close()"><i data-ic=x></i></button></div>';
  }
  let qs = [], qi = 0;
  function quizStep(n) {
    if (!run) return; fullOn();
    qs = root.JLPT_Q ? questionsFor(run.lv, run.k, n) : []; qi = 0;
    if (!qs.length) { finish(); return; }
    renderQ();
  }
  // 選項重排(正解在精編題庫裡常是第 1 個 → 顯示時依「題號+關卡」固定種子打散;q.a 仍指原始索引)
  function shuffledOrder(q, seed) { return seededPick(q.o.map((_, i) => i), q.o.length, seed + 17); }
  function renderQ() {
    const q = qs[qi]; const order = shuffledOrder(q, run.k * 31 + qi);
    const opts = order.map((i, pos) => '<button type="button" class="pt-opt" data-i="' + i + '" onclick="PickSubmit.pick(this,function(b){Path._ans(b,' + i + ')})"><span class="no">' + (pos + 1) + '</span><span>' + esc(q.o[i]) + '</span></button>').join('');
    box().innerHTML = '<div class="pt-step">'
      + stepHead(L('小測', 'Quiz') + ' ' + (qi + 1) + '/' + qs.length, 3)
      + '<div class="pt-q">' + esc(q.q) + '</div>'
      + '<div class="pt-opts">' + opts + '</div>' + PickSubmit.btnHtml()
      + '<div class="pt-explain" id="ptExplain"></div>'
      + '</div>';
    show(); hydrate();
  }
  function _ans(el, i) {
    const q = qs[qi]; const ok = i === q.a;
    box().querySelectorAll('.pt-opt').forEach(b => { b.disabled = true; const bi = +b.dataset.i; if (bi === q.a) b.classList.add('ok'); else if (bi === i && !ok) b.classList.add('ng'); });
    run.total++; if (ok) run.correct++;
    logAct('quiz');
    const ex = document.getElementById('ptExplain');
    ex.innerHTML = '<div class="pt-verdict ' + (ok ? 'ok' : 'ng') + '">' + (ok ? L('答對了!', 'Correct!') : L('答錯了', 'Not quite')) + '</div>' + (q.x ? '<div class="pt-x">' + q.x + '</div>' : '')
      + _repLink(q, i)
      + '<button type="button" class="pt-cta" onclick="Path._next()">' + (qi + 1 >= qs.length ? L('看結果 →', 'Results →') : L('下一題 →', 'Next →')) + '</button>';
    ex.style.display = 'block';
  }
  // 「這題有誤?回報」:用戶 2026-11 回饋小測遇到怪題沒地方回報(原本只有刷題特區有)
  function _repLink(q, i) {
    try {
      if (!root.stayjpReportHref) return '';
      const plain = s => String(s == null ? '' : s).replace(/<[^>]+>/g, '');
      const rep = root.stayjpReportHref('關卡小測', q.id || plain(q.q).slice(0, 24), (q.id ? '題目 ID：' + q.id + '\n' : '') + '題幹：' + plain(q.q).slice(0, 80) + '\n選項：' + (q.o || []).map(plain).join(' / ') + '\n正解：' + plain((q.o || [])[q.a]) + '\n我選的：' + plain((q.o || [])[i]));
      return '<a href="' + rep + '" target="_blank" rel="noopener" style="display:block;text-align:right;margin-top:10px;font-size:12px;color:var(--tx3);text-decoration:none"><i data-ic=flag></i> ' + L('這題有誤?回報', 'Report this question') + '</a>';
    } catch (e) { return ''; }
  }
  function _next() { qi++; if (qi >= qs.length) finish(); else renderQ(); }
  function finish() {
    if (!run) return;
    const r = run; run = null;
    const ratio = r.total ? r.correct / r.total : 1;
    const stars = ratio >= 0.8 ? 3 : ratio >= 0.6 ? 2 : 1;
    markDone(r.lv, r.k, stars);
    const us = units(r.lv), nextK = r.k + 1, hasNext = nextK < us.length;
    const suggest = (root.StudyPlan && StudyPlan.modeInfo) ? StudyPlan.modeInfo().units : 2, tc = todayCount(r.lv);
    box().innerHTML = '<div class="pt-done">'
      + '<img src="images/mascot/' + (stars === 3 ? 'tanuki-p06.png' : 'tanuki-p03.png') + '" alt="">'
      + '<div class="pt-stars">' + '★'.repeat(stars) + '<span class="dim">' + '★'.repeat(3 - stars) + '</span></div>'
      + '<h3>' + L('第 ' + (r.k + 1) + ' 關完成', 'Level ' + (r.k + 1) + ' complete') + '</h3>'
      + (r.total ? '<div class="pt-done-sub">' + L('小測 ' + r.correct + ' / ' + r.total, 'Quiz ' + r.correct + ' / ' + r.total) + '</div>' : '')
      + '<div class="pt-done-sub">' + (tc >= suggest ? L('今天的 ' + suggest + ' 關達標了,明天見!', 'Today\'s ' + suggest + ' levels done — see you tomorrow!') : L('今天 ' + tc + ' / ' + suggest + ' 關,再一關就更穩', tc + ' / ' + suggest + ' today — one more?')) + '</div>'
      + ((root.HubGuide && HubGuide.flowOn()) ? HubGuide.afterHtml('path') : '')   // 引導版首頁:從「今天的三步」進來的,主按鈕接下一步
      + (hasNext ? '<button type="button" class="pt-cta' + ((root.HubGuide && HubGuide.flowOn()) ? ' pt-cta-sub' : '') + '" onclick="Path.startUnit(' + nextK + ')">' + L('下一關 →', 'Next level →') + '</button>' : '')
      + '<button type="button" class="pt-cta pt-cta-sub" onclick="Path.close()">' + L('回面板', 'Back') + '</button>'
      + '</div>';
    show(); hydrate();
    // 開心時刻 → 評分提醒(rate-prompt.js 自己延遲、判資格、一天最多一次)
    try { if (root.RatePrompt) { if (tc >= suggest) RatePrompt.moment('quests_cleared'); else if (r.total && ratio >= 0.8) RatePrompt.moment('result_80'); } } catch (e) {}
  }

  function ensureCss() {
    if (document.getElementById('ptCss')) return;
    const st = document.createElement('style'); st.id = 'ptCss';
    st.textContent = [
      '.pt-card{background:var(--bg2);border:1px solid var(--bd);border-radius:20px;padding:18px 20px 16px;margin:0 0 14px;box-shadow:var(--sh2)}',
      '.pt-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}',
      '.pt-lv{font:inherit;font-weight:800;font-size:13px;color:var(--tx2);background:none;border:0;padding:0;cursor:pointer}',
      '.pt-today{font-size:11.5px;font-weight:800;color:var(--tx2);background:var(--bg3);border-radius:999px;padding:3px 10px}.pt-today.ok{background:var(--correct-bg,#dcfce7);color:var(--correct-tx,#166534)}',
      '.pt-main{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:none;border:0;padding:0;font:inherit;color:var(--tx);cursor:pointer}',
      '.pt-node{flex:none;width:44px;height:44px;border-radius:50%;background:var(--ac);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:17px;box-shadow:0 3px 0 rgba(0,0,0,.18)}.pt-node.boss{background:#7C3AED}',
      '.pt-tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.pt-tx b{font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pt-tx small{font-size:12px;color:var(--tx2)}',
      '.pt-arrow{color:var(--tx3);font-size:20px}',
      '.pt-bar{height:6px;border-radius:999px;background:var(--prog-empty,#e5e7eb);margin:14px 0 6px;overflow:hidden}.pt-bar i{display:block;height:100%;background:var(--ac);border-radius:999px}',
      '.pt-plc{display:flex;align-items:center;gap:8px;width:100%;margin-top:12px;padding:11px 12px;border:1.5px dashed var(--bd);border-radius:12px;background:none;color:var(--ac);font:inherit;font-size:13.5px;font-weight:700;text-align:left;cursor:pointer;line-height:1.4}.pt-plc svg{flex:none;width:16px;height:16px}.pt-mapbody>.pt-plc{margin:0 0 12px}',
      '.pt-prog{font-size:12px;color:var(--tx2)}',
      '.pt-cta{display:block;width:100%;margin-top:14px;background:var(--ac);color:#fff;border:0;border-radius:12px;padding:13px 14px;font-size:15px;font-weight:800;cursor:pointer;font-family:inherit}',
      '.pt-cta-sub{background:var(--bg3);color:var(--tx);margin-top:8px}',
      '.pt-sub{font-size:13px;color:var(--tx2)}',
      // 整頁地圖(2026-09-20 Mia:關閉鈕不要讓使用者滑到最上面;彈窗改整頁)
      '.pt-mask{position:fixed;inset:0;z-index:9200;background:var(--bg,#FAF9F6);display:flex;flex-direction:column}',
      'body.pt-open{overflow:hidden}body.pt-open #tutorFab,body.pt-open .bt,body.pt-open #quotaBadge{display:none!important}',
      '.pt-hdr{flex:none;position:sticky;top:0;background:var(--bg,#FAF9F6);border-bottom:1px solid var(--bd);padding:calc(8px + env(safe-area-inset-top)) 12px 8px;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px}',
      '.pt-hdr-x,.pt-hdr-m{font:inherit;background:none;border:0;color:var(--tx2);font-size:20px;line-height:1;cursor:pointer;padding:6px 8px;border-radius:10px}',
      '.pt-hdr-t{text-align:center;min-width:0}.pt-hdr-t b{display:block;font-size:15px}.pt-hdr-t small{display:block;font-size:11.5px;color:var(--tx2)}',
      '.pt-hdr .pt-chips{grid-column:1/-1;margin:6px 0 0;justify-content:center}',
      '.pt-mapbody{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:12px 16px calc(28px + env(safe-area-inset-bottom))}',
      // ── 蛇行地圖(2026-11-30)──
      '.pt-mapin{max-width:560px;margin:0 auto}',
      '.pt-uh{--h:12;display:grid;grid-template-columns:1fr auto;grid-template-areas:"no c" "b b" "bar bar";gap:3px 10px;width:100%;text-align:left;margin:16px 0 0;padding:14px 16px 13px;border-radius:18px;cursor:pointer;font:inherit;color:var(--tx);background:hsl(var(--h) 60% 50%/.1);border:1px solid hsl(var(--h) 50% 50%/.28);box-shadow:0 4px 0 hsl(var(--h) 45% 50%/.22)}',
      '.pt-uh.op,.pt-uh.here{color:#fff;background:linear-gradient(135deg,hsl(var(--h) 68% 56%),hsl(calc(var(--h) + 14) 66% 50%));border-color:transparent;box-shadow:0 5px 0 hsl(var(--h) 58% 38%)}',
      '.pt-uh:active{transform:translateY(3px);box-shadow:0 2px 0 hsl(var(--h) 55% 38%/.6)}',
      '.pt-uno{grid-area:no;font-size:11.5px;font-weight:800;letter-spacing:.08em;color:hsl(var(--h) 55% 45%)}.pt-uh.op .pt-uno,.pt-uh.here .pt-uno{color:#fff;opacity:.9}',
      '.pt-uc{grid-area:c;font-size:12.5px;font-weight:700;white-space:nowrap;opacity:.9}.pt-uc em{font-style:normal;margin-left:2px}',
      '.pt-uh b{grid-area:b;font-size:17px;font-weight:800;line-height:1.35}.pt-uh b small{display:inline-block;margin-left:8px;font-size:12.5px;font-weight:600;opacity:.82}',
      '.pt-ubar{grid-area:bar;display:block;height:6px;border-radius:3px;background:hsl(var(--h) 40% 50%/.2);overflow:hidden;margin-top:8px}.pt-ubar i{display:block;height:100%;border-radius:3px;background:hsl(var(--h) 60% 50%)}',
      '.pt-uh.op .pt-ubar,.pt-uh.here .pt-ubar{background:rgba(255,255,255,.3)}.pt-uh.op .pt-ubar i,.pt-uh.here .pt-ubar i{background:#fff}',
      '.pt-snake{position:relative;display:flex;flex-direction:column;align-items:center;margin:12px 0 4px;padding:26px 0 14px;border-radius:26px;overflow:hidden;background:radial-gradient(circle,hsl(var(--h) 60% 50%/.16) 1.6px,transparent 2px) 0 0/20px 20px,hsl(var(--h) 60% 50%/.06)}',
      '.pt-st{position:relative;transform:translateX(var(--x));display:flex;flex-direction:column;align-items:center;margin-bottom:14px}.pt-st.cur{margin-top:40px}.pt-st:last-child{margin-bottom:0}',
      '.pt-nd{--c:hsl(var(--h) 62% 52%);--s:hsl(var(--h) 55% 38%);position:relative;width:64px;height:60px;border-radius:50%;border:0;cursor:pointer;font:inherit;font-size:21px;font-weight:900;display:grid;place-items:center;background:var(--c);color:#fff;box-shadow:0 6px 0 var(--s)}',
      '.pt-nd:active{transform:translateY(4px);box-shadow:0 2px 0 var(--s)}.pt-nd i{width:24px;height:24px}',
      '.pt-nd.done{--c:#E2A321;--s:#B37D12}.pt-nd.done::after{content:"✦";position:absolute;top:-8px;right:-10px;font-size:13px;color:#F5B74A;animation:ptTw 2.2s ease-in-out infinite}',
      '.pt-nd.open{--c:var(--bg2);--s:hsl(var(--h) 45% 50%/.35);color:hsl(var(--h) 55% 48%);border:2px solid hsl(var(--h) 50% 50%/.4)}',
      '.pt-nd.lock{--c:var(--bg2);--s:hsl(var(--h) 35% 50%/.28);color:hsl(var(--h) 30% 55%);border:2px solid hsl(var(--h) 35% 50%/.22)}',
      '.pt-nd.boss{border-radius:20px}.pt-nd.boss.lock,.pt-nd.boss.open{color:#7C3AED}',
      '.pt-nd.cur{width:76px;height:72px;font-size:26px;animation:ptPulse 1.8s ease-in-out infinite}',
      '.pt-lb{margin-top:10px;max-width:150px;text-align:center;line-height:1.35}.pt-lb b{display:block;font-size:12.5px;font-weight:700;color:var(--tx2);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.pt-st.cur .pt-lb b{color:var(--tx);font-size:13.5px}',
      '.pt-lb small{display:block;margin-top:2px;font-size:11.5px;color:var(--tx3)}.pt-stars{color:#F5B301;letter-spacing:1px}.pt-stars .dim{opacity:.28}',
      '.pt-tip{position:absolute;bottom:calc(100% + 10px);left:50%;transform:translateX(-50%);white-space:nowrap;background:var(--bg2);color:hsl(var(--h) 60% 45%);border:2px solid hsl(var(--h) 50% 50%/.35);box-shadow:0 3px 0 hsl(var(--h) 50% 50%/.25);font-size:12.5px;font-weight:800;padding:5px 12px;border-radius:14px;animation:ptBob 1.6s ease-in-out infinite;z-index:1}',
      '.pt-tip::after{content:"";position:absolute;top:100%;left:50%;transform:translateX(-50%);border:7px solid transparent;border-top-color:hsl(var(--h) 50% 50%/.35)}',
      '.pt-bud{position:absolute;top:2px;width:62px;height:62px;object-fit:contain;pointer-events:none;animation:ptBob 1.8s ease-in-out infinite}.pt-bud.r{left:calc(50% + 46px)}.pt-bud.l{right:calc(50% + 46px)}',
      '.pt-stk{position:absolute;top:-8px;width:78px;height:78px;object-fit:contain;pointer-events:none;transform-origin:50% 100%;animation:ptSway 3.6s ease-in-out infinite}.pt-stk.l{right:calc(50% + 64px)}.pt-stk.r{left:calc(50% + 64px)}',
      '.pt-goal{width:54px;height:54px;border-radius:16px;display:grid;place-items:center;background:var(--bg2);color:hsl(var(--h) 50% 50%/.6);font-size:22px;border:2px dashed hsl(var(--h) 50% 50%/.4)}.pt-goal.on{background:#E2A321;color:#fff;border:0;box-shadow:0 5px 0 #B37D12}.pt-goal i{width:22px;height:22px}',
      '@keyframes ptPulse{0%,100%{box-shadow:0 6px 0 var(--s),0 0 0 0 hsl(var(--h) 62% 52%/.4)}50%{box-shadow:0 6px 0 var(--s),0 0 0 12px hsl(var(--h) 62% 52%/0)}}',
      '@keyframes ptBob{0%,100%{translate:0 0}50%{translate:0 -5px}}@keyframes ptSway{0%,100%{rotate:-4deg}50%{rotate:4deg}}@keyframes ptTw{0%,100%{opacity:.4;scale:.8}50%{opacity:1;scale:1.15}}',
      '@media (prefers-reduced-motion:reduce){.pt-nd.cur,.pt-tip,.pt-bud,.pt-stk,.pt-nd.done::after{animation:none}}',
      '.pt-rw{display:flex;align-items:center;gap:6px}.pt-rw .pt-row{flex:1}',
      '.pt-here{flex:none;font:inherit;background:none;border:0;color:var(--tx3);font-size:15px;cursor:pointer;padding:8px 6px;border-radius:10px}.pt-here:active{background:var(--bg3)}',
      '.pt-menu{position:absolute;right:12px;top:calc(50px + env(safe-area-inset-top));background:var(--bg2);border:1px solid var(--bd);border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.16);overflow:hidden;min-width:250px;z-index:2}',
      '.pt-menu button{display:block;width:100%;text-align:left;font:inherit;background:none;border:0;border-bottom:1px solid var(--bd);padding:11px 14px;cursor:pointer;color:var(--tx)}.pt-menu button:last-child{border-bottom:0}.pt-menu b{display:block;font-size:14px}.pt-menu small{display:block;font-size:11.5px;color:var(--tx2);line-height:1.45;margin-top:2px}',
      '.pt-ask{position:fixed;inset:0;z-index:9300;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;padding:24px}',
      '.pt-ask-box{background:var(--bg2);border-radius:16px;padding:18px;max-width:340px;width:100%}.pt-ask-box p{margin:0 0 14px;font-size:14.5px;line-height:1.6}',
      '.pt-ask-btns{display:flex;gap:8px}.pt-ask-btns button{flex:1;font:inherit;font-size:14px;font-weight:800;border-radius:10px;padding:10px;cursor:pointer;border:1px solid var(--bd);background:var(--bg3);color:var(--tx)}.pt-ask-btns .yes{background:var(--ac);color:#fff;border-color:var(--ac)}',
      '.pt-chips{display:flex;gap:6px;margin:10px 0 8px}.pt-chip{font:inherit;font-weight:800;font-size:12.5px;border:1.5px solid var(--bd);background:var(--bg);color:var(--tx2);border-radius:999px;padding:5px 12px;cursor:pointer}.pt-chip.on{border-color:var(--ac);color:var(--ac);background:var(--soft,rgba(var(--ac-rgb),.08))}',
      '.pt-map-sub{font-size:12px;color:var(--tx2);margin-bottom:8px;line-height:1.5}',
      // 章節標題改成一整列:標籤 + 幾關完成 + 進度條(進度條讓人想填滿,比純數字有效)
      // 「接下來這關」大卡:進地圖只有一個動作
      '.pt-next{background:var(--bg2);border:1px solid var(--bd);border-radius:18px;padding:16px 16px 14px;margin:4px 0 6px;box-shadow:0 2px 10px rgba(0,0,0,.04)}',
      '.pt-next-hd{display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;color:var(--ac);margin-bottom:8px}',
      '.pt-next-hd span:last-child{color:var(--tx2)}',
      '.pt-next-t{font-size:19px;font-weight:800;color:var(--tx);line-height:1.4}',
      '.pt-next-eg{font-size:14px;line-height:1.7;color:var(--tx);margin-top:6px}',
      '.pt-next-bar{height:6px;border-radius:999px;background:var(--bd,#E8E5E0);overflow:hidden;margin:14px 0 4px}',
      '.pt-next-bar i{display:block;height:100%;background:var(--ac);border-radius:999px}',
      '.pt-next-n{font-size:11.5px;color:var(--tx2);text-align:right}',
      '.pt-next-go{width:100%;margin-top:12px;border:0;border-radius:999px;background:var(--ac);color:#fff;font-size:16px;font-weight:800;padding:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px}',
      '.pt-next-go i{width:17px;height:17px}',
      '.pt-ch{display:flex;align-items:center;gap:10px;margin:20px 0 10px}',
      '.pt-ch>span:first-child{font-size:11.5px;font-weight:800;color:#fff;background:var(--ac);border-radius:999px;padding:4px 12px;flex:none}',
      '.pt-ch-n{font-size:11.5px;font-weight:700;color:var(--tx2);flex:none}',
      '.pt-ch-bar{flex:1;height:5px;border-radius:999px;background:var(--bd,#E8E5E0);overflow:hidden}',
      '.pt-ch-bar i{display:block;height:100%;background:var(--ac);border-radius:999px;transition:width .3s}',
      // 關卡卡上的例句:目標句型標色,一眼看到「學完會講這句」
      '.pt-eg1{font-size:12.5px;line-height:1.6}',
      '.pt-hl{color:var(--ac);font-weight:800}',
      '.pt-mapbody .pt-row{position:relative;width:88%}.pt-mapbody .pt-rw:nth-of-type(4n+1) .pt-row{margin-left:0}.pt-mapbody .pt-rw:nth-of-type(4n+2) .pt-row{margin-left:6%}.pt-mapbody .pt-rw:nth-of-type(4n+3) .pt-row{margin-left:12%}.pt-mapbody .pt-rw:nth-of-type(4n) .pt-row{margin-left:6%}',
      '.pt-mapbody .pt-row::before{content:"";position:absolute;left:29px;top:-9px;width:2px;height:9px;background:var(--bd)}.pt-mapbody .pt-row.boss{width:100%;margin-left:0;background:linear-gradient(135deg,rgba(124,58,237,.08),transparent)}',
      '.pt-quest-sub{font-size:13px;color:var(--tx2);margin:-4px 0 10px}.pt-quests{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;position:relative}',
      '.pt-qrow{min-width:0;max-width:100%}.pt-tx b{display:block}',
      '.pt-qrow{display:flex;align-items:center;gap:12px;width:100%;text-align:left;font:inherit;color:var(--tx);background:var(--bg);border:1.5px solid var(--bd);border-radius:14px;padding:10px 12px;cursor:pointer;position:relative}',
      '.pt-qrow.cur{border-color:var(--ac);background:var(--soft,rgba(var(--ac-rgb),.08))}.pt-qrow.done{opacity:.7}.pt-qrow.done .pt-node{background:var(--correct-bd,#16a34a)}.pt-qrow.more{border-style:dashed}.pt-qrow.more .pt-node{background:var(--bg3);color:var(--tx2);box-shadow:none}',
      '.pt-qrow .pt-node{width:38px;height:38px;font-size:15px}.pt-qrow .pt-tx b{font-size:14px}.pt-qrow .pt-tx small{font-size:11.5px;color:#F5B301}.pt-qrow:not(.done) .pt-tx small{color:var(--tx2)}',
      '.pt-qrow + .pt-qrow::before{content:"";position:absolute;left:29px;top:-9px;width:2px;height:9px;background:var(--bd)}',
      '.pt-clear{display:flex;align-items:center;gap:12px;margin:-2px 0 12px}.pt-clear img{width:64px;height:auto}.pt-clear b{display:block;font-size:16px}.pt-clear small{font-size:12.5px;color:var(--tx2);line-height:1.5}',
      '.pt-placed{display:flex;flex-direction:column;gap:6px;background:var(--bg3);border-radius:12px;padding:10px 12px;margin:-2px 0 10px;font-size:12.5px;color:var(--tx);line-height:1.5}.pt-placed-btns{display:flex;gap:14px}.pt-placed .pt-link{font-size:12.5px;color:var(--ac);text-decoration:none;font-weight:700}',
      '.pt-arrow-sm{color:var(--tx3);font-weight:400}.pt-link{font:inherit;font-size:12px;color:var(--tx3);background:none;border:0;padding:0;cursor:pointer;text-decoration:underline}',
      '.pt-row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;font:inherit;color:var(--tx);background:var(--bg);border:1.5px solid var(--bd);border-radius:14px;padding:10px 12px;margin-bottom:8px;cursor:pointer}',
      '.pt-row.cur{border-color:var(--ac);background:var(--soft,rgba(var(--ac-rgb),.08))}.pt-row.lock{opacity:.6}.pt-row.open .pt-node{background:var(--bg3);color:var(--tx2);box-shadow:none}.pt-row.lock .pt-node{background:var(--bg3);color:var(--tx3);box-shadow:none}.pt-row.done .pt-node{background:var(--correct-bd,#16a34a)}',
      '.pt-row .pt-node{width:36px;height:36px;font-size:14px}.pt-row .pt-tx b{font-size:14px}.pt-row .pt-tx small{font-size:11.5px}.pt-row small .dim,.pt-stars .dim{opacity:.25}',
      '.pt-go{font-size:12px;font-weight:800;color:#fff;background:var(--ac);border-radius:999px;padding:4px 10px}',
      '.pt-step{padding-bottom:4px}.pt-g-t{font-size:20px;font-weight:900;margin:14px 0 6px;line-height:1.3}.pt-g-p{font-size:14px;color:var(--ac);font-weight:700;margin-bottom:8px}.pt-g-ex{font-size:13.5px;color:var(--tx2);line-height:1.6;margin-bottom:12px}',
      '.pt-eg{background:var(--bg3);border-radius:12px;padding:10px 12px;margin-bottom:8px}.pt-eg-j{font-size:16px;line-height:1.7}.pt-eg-j b{color:var(--ac)}.pt-eg-z{font-size:13px;color:var(--tx2);margin-top:2px}'
      + '.quiz-bg.pt-full{background:rgba(20,16,12,.55)}'
      + '.quiz-bg.pt-full .quiz-box{width:100%;max-width:460px;height:min(760px,calc(100% - 40px));max-height:none;border-radius:26px;padding:20px 20px 18px;display:flex;flex-direction:column;overflow-y:auto;overscroll-behavior:contain;box-shadow:0 30px 80px rgba(0,0,0,.35);animation:ptPanelIn .42s cubic-bezier(.2,.9,.25,1) !important}'
      + '.quiz-bg.pt-full .quiz-box>*{animation:ptStepIn .32s cubic-bezier(.2,.8,.2,1) both}'
      + '.quiz-bg.pt-full .pt-step,.quiz-bg.pt-full .ps{display:flex;flex-direction:column;flex:1 1 auto;min-height:0}'
      + '.quiz-bg.pt-full .pt-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;margin:12px -4px 14px;padding:0 4px;border-top:1px solid var(--bd);-webkit-overflow-scrolling:touch}'
      + '.quiz-bg.pt-full .pt-step>.pt-cta{flex:0 0 auto;margin-top:0}'
      // 闖關裡的翻卡(srs.js):卡片吃滿剩下的高度、字放大、翻面後按鈕落到最下面(大拇指按得到),統計縮成標題下一行小字(2026-11-27 Mia:空白好多)
      + '.quiz-bg.pt-full .srs-card:has(>.srs-front){flex:1 1 auto;min-height:0;order:2;margin:14px 0 0;justify-content:flex-start;overflow-y:auto;-webkit-overflow-scrolling:touch}'
      + '.quiz-bg.pt-full .srs-card:has(>.srs-front)~.srs-stats-wrap{order:1;justify-content:flex-start;margin:6px 0 0;padding-bottom:12px;border-bottom:1px solid var(--line,var(--bd))}'
      + '.quiz-bg.pt-full .srs-card:has(>.srs-front)~.srs-stats-wrap .srs-donut{display:none}'
      + '.quiz-bg.pt-full .srs-card:has(>.srs-front)~.srs-stats-wrap .srs-legend{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12.5px}'
      + '.quiz-bg.pt-full .srs-front,.quiz-bg.pt-full .srs-back{flex:1 0 auto;align-self:stretch;display:flex;flex-direction:column;justify-content:center}'
      + '.quiz-bg.pt-full .srs-front .qmain,.quiz-bg.pt-full .srs-back .qmain{font-size:clamp(44px,13vw,64px);line-height:1.2}'
      + '.quiz-bg.pt-full .srs-back>:first-child{margin-top:auto}'
      + '.quiz-bg.pt-full .srs-back .srs-btns{margin-top:auto;padding-top:18px;width:100%}.quiz-bg.pt-full .srs-card .srs-btn{flex:1;min-height:48px;padding:12px 8px;font-size:16px}'
      // 打字/聽打卡(沒有 .srs-front):不准被壓扁,長例句時讓整個 quiz-box 捲動,下一題/重打框才滑得到(2026-11-28 用戶回饋「按下一題無法滑動上去」)
      + '.quiz-bg.pt-full .srs-card:not(:has(>.srs-front)){flex:0 0 auto;min-height:0}'
      + '.quiz-bg.pt-full .srs-spk-row{flex-wrap:wrap;gap:8px}.quiz-bg.pt-full .srs-type-res .srs-spk{padding:0 16px;min-height:46px;font-size:15px}'
      // 翻卡/打字/聽打切換:從標題列旁的小膠囊改成標題下獨立一排、三等分、iOS 分段樣式(按得到、不擠標題)
      + '.quiz-bg.pt-full .qhd:has(.srs-seg){flex-wrap:wrap;row-gap:12px}'
      + '.quiz-bg.pt-full .qhd .srs-seg{order:3;flex:1 0 100%;margin:0;border:0;border-radius:12px;padding:3px;background:var(--bg3);gap:3px}'
      + '.quiz-bg.pt-full .qhd .srs-seg button{flex:1;justify-content:center;min-height:38px;border-radius:9px;background:transparent;color:var(--tx2);font-size:14px;font-weight:600;gap:6px}'
      + '.quiz-bg.pt-full .qhd .srs-seg button.on{background:var(--bg2);color:var(--tx);box-shadow:0 1px 3px rgba(0,0,0,.12)}'
      + '.quiz-bg.pt-full .qhd .srs-seg button i{width:15px;height:15px}'
      // 2026-12-03:外語+特大字(越/印/泰)三顆塞不下,第一顆被推出框外 → 按鈕可縮、字可換行
      + '.quiz-bg.pt-full .qhd .srs-seg button{min-width:0;white-space:normal;overflow-wrap:break-word;line-height:1.2;text-align:center}.quiz-bg.pt-full .qhd .srs-seg button i{flex:none}'
      + 'html[data-fs=large] .quiz-bg.pt-full .qhd .srs-seg button,html[data-fs=xlarge] .quiz-bg.pt-full .qhd .srs-seg button{flex-direction:column;gap:2px;padding:5px 4px}'
      + '.quiz-bg.pt-full .qhd .qclose{margin-left:auto !important}'
      // 2026-11-30:關閉鈕原本 38×24,手指不好按 → 40px 圓鈕(layout-check.mjs 抓到的)
      + '.quiz-bg.pt-full .qhd .qclose{flex:none;width:40px !important;height:40px;padding:0 !important;border-radius:50%;display:grid;place-items:center}.quiz-bg.pt-full #qDunno{min-height:38px;padding:0 16px !important;font-size:13px !important}'
      + '@media (max-width:600px){.quiz-bg.pt-full{align-items:stretch;background:var(--bg2);backdrop-filter:none;-webkit-backdrop-filter:none}'
      + '.quiz-bg.pt-full .quiz-box{max-width:none;height:100%;border-radius:0;border:0;box-shadow:none;padding:calc(14px + env(safe-area-inset-top,0px)) 18px calc(16px + env(safe-area-inset-bottom,0px));animation:ptSheetIn .38s cubic-bezier(.2,.9,.25,1) !important}}'
      // 快速背單字／單字測驗也用整頁面板(2026-11-29):設定畫面的「開始」貼底;翻卡撐滿、三顆按鈕貼卡片底;測驗題目置中、選項貼底
      + '.quiz-bg.pt-full .quiz-box:has(>.qf)>.qstart{margin-top:auto;min-height:50px;font-size:16px}.quiz-bg.pt-full .quiz-box:has(>.qf)>.qf{margin-bottom:6px}'
      + '.quiz-bg.pt-full .quiz-box:has(>.qf) .qo button{min-height:40px;padding:8px 14px;font-size:14.5px}'
      + '.quiz-bg.pt-full .fc-card{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow-y:auto;-webkit-overflow-scrolling:touch;margin:14px 0}'
      + '.quiz-bg.pt-full .fc-card .fc-face{flex:1 0 auto;flex-direction:column;justify-content:center}.quiz-bg.pt-full .fc-card .fc-face:not([style*="none"]){display:flex}'
      + '.quiz-bg.pt-full .fc-card .fc-word{font-size:clamp(40px,12vw,60px);line-height:1.25}'
      + '.quiz-bg.pt-full .fc-card .fc-face>.fc-word:first-child{margin-top:auto}.quiz-bg.pt-full .fc-card .fc-btns{margin-top:auto;padding-top:18px}.quiz-bg.pt-full .fc-card #fcFront>:last-child{margin-bottom:auto}'
      + '.quiz-bg.pt-full .fc-card .fc-btn{min-height:50px}'
      + '.quiz-bg.pt-full .quiz-box:has(#qDunno)>.qprompt{flex:1 0 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px}'
      + '.quiz-bg.pt-full .quiz-box:has(#qDunno) .qmain{font-size:clamp(34px,10vw,52px);line-height:1.3}'
      + '.quiz-bg.pt-full .quiz-box:has(#qDunno)>*{flex-shrink:0}'
      + '.quiz-bg.pt-full .quiz-box:has(#qDunno)>.qopts{gap:12px;margin-top:14px}.quiz-bg.pt-full .quiz-box:has(#qDunno) .qopt{min-height:58px;font-size:16.5px}'
      + 'body:has(.quiz-bg.pt-full.show) #quotaBadge,body:has(.quiz-bg.pt-full.show) #iosAppBar{display:none !important}'   // iPhone 網頁版的「下載 App」橫條會蓋住面板標題和關閉鈕
      + '@keyframes ptPanelIn{from{opacity:0;transform:translateY(26px) scale(.97)}to{opacity:1;transform:none}}'
      + '@keyframes ptSheetIn{from{opacity:.4;transform:translateY(100%)}to{opacity:1;transform:none}}'
      + '@keyframes ptStepIn{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:none}}'
      + '@media (prefers-reduced-motion:reduce){.quiz-bg.pt-full .quiz-box,.quiz-bg.pt-full .quiz-box>*{animation:none !important}}'
      + '.pt-eg-hd{font-size:13px;font-weight:800;color:var(--ac);margin:14px 0 12px;display:flex;align-items:center;gap:6px}.pt-eg{margin-bottom:12px}.pt-eg-w{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;padding-top:8px;border-top:1px dashed var(--bd)}.pt-eg-chip{font-size:12.5px;font-weight:700;background:var(--bg2);border:1px solid var(--bd);border-radius:999px;padding:3px 10px}.pt-eg-chip small{font-weight:400;color:var(--tx2)}',
      '.pt-wait{flex:1;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;align-content:center;gap:8px;min-height:220px}.pt-wait-dot{width:10px;height:10px;border-radius:50%;background:var(--ac);animation:ptWait 1s ease-in-out infinite}.pt-wait-dot:nth-child(2){animation-delay:.15s}.pt-wait-dot:nth-child(3){animation-delay:.3s}.pt-wait-t{flex-basis:100%;text-align:center;font-size:13.5px;color:var(--tx2);margin-top:6px}@keyframes ptWait{0%,100%{transform:translateY(0);opacity:.35}50%{transform:translateY(-7px);opacity:1}}',
      '.pt-spk{font:inherit;background:none;border:0;color:var(--ac);cursor:pointer;vertical-align:middle;padding:0 4px}',
      '.pt-q{font-size:18px;line-height:1.7;margin:14px 0 12px;font-weight:600}.pt-opts{display:grid;gap:8px}',
      '.pt-opt{font:inherit;text-align:left;font-size:16px;line-height:1.5;background:var(--bg);border:1.5px solid var(--bd);border-radius:14px;padding:13px 14px;cursor:pointer;color:var(--tx);display:flex;gap:10px;align-items:baseline}.pt-opt .no{color:var(--tx3);font-size:13px}',
      '.pt-opt.ok{border-color:var(--correct-bd,#16a34a);background:var(--correct-bg,#dcfce7)}.pt-opt.ng{border-color:var(--wrong-bd,#dc2626);background:var(--wrong-bg,#fef2f2)}.pt-opt[disabled]{cursor:default}',
      '.pt-explain{display:none;margin-top:14px;border-top:1px solid var(--bd);padding-top:12px}.pt-verdict{font-weight:800;margin-bottom:6px}.pt-verdict.ok{color:var(--correct-tx,#166534)}.pt-verdict.ng{color:var(--wrong-tx,#991b1b)}.pt-x{font-size:14px;line-height:1.7;color:var(--tx)}',
      // 今日關卡迷你小徑(2026-10 改版)
      '.pq .pt-top{margin-bottom:12px}.pq-head{font-size:19px;font-weight:900;color:var(--tx);line-height:1.35;letter-spacing:.01em}',
      '.pq-sub{font-size:13px;color:var(--tx2);margin-top:4px;line-height:1.5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pq.cleared .pq-sub{white-space:normal}.pq-meta{color:var(--tx3)}',
      '.pq-track{display:flex;align-items:flex-end;gap:12px;margin:16px 0 4px;min-height:96px}',
      '.pq-path{flex:1;min-width:0;display:flex;align-items:flex-start;justify-content:center;padding-top:6px}',
      '.pq-link{flex:1 1 18px;max-width:56px;min-width:14px;height:6px;border-radius:999px;background:var(--bd);margin-top:27px;align-self:flex-start}.pq-link.done{background:var(--correct-bd,#16a34a)}',
      '.pq-node{flex:none;display:flex;flex-direction:column;align-items:center;gap:5px;font:inherit;color:var(--tx);background:none;border:0;padding:0;cursor:pointer;min-width:54px;-webkit-tap-highlight-color:transparent}',
      '.pq-dot{position:relative;width:46px;height:46px;margin-top:7px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:17px;color:#fff;background:var(--ac);box-shadow:0 4px 0 rgba(0,0,0,.16);transition:transform .15s}',
      '.pq-node:active .pq-dot{transform:translateY(2px);box-shadow:0 2px 0 rgba(0,0,0,.16)}',
      '.pq-dot svg{width:22px!important;height:22px!important;stroke-width:3}',
      '.pq-node.done .pq-dot{background:var(--correct-bd,#16a34a)}',
      '.pq-node.todo .pq-dot{background:var(--bg3);color:var(--tx3);box-shadow:0 4px 0 var(--bd)}',
      '.pq-node.extra .pq-dot{background:var(--bg2);color:var(--tx3);border:2px dashed var(--bd);box-shadow:none;font-size:22px;font-weight:700}',
      '.pq-node.boss .pq-dot{background:#7C3AED}.pq-node.boss.done .pq-dot{background:var(--correct-bd,#16a34a)}.pq-node.boss.todo .pq-dot{background:var(--bg3)}',
      '.pq-node.cur .pq-dot{width:60px;height:60px;margin-top:0;font-size:22px}',
      '.pq-node.cur .pq-dot::after{content:"";position:absolute;inset:-7px;border-radius:50%;border:3px solid rgba(var(--ac-rgb),.45);animation:pqPulse 1.8s ease-out infinite}',
      '@keyframes pqPulse{0%{transform:scale(.9);opacity:1}100%{transform:scale(1.22);opacity:0}}',
      '.pq-lbl{font-size:11.5px;font-weight:700;color:var(--tx2);white-space:nowrap}.pq-node.cur .pq-lbl{color:var(--ac);font-weight:900}',
      '.pq-stars{display:flex;gap:1px;line-height:1}.pq-stars i svg{width:12px!important;height:12px!important;color:var(--bd)}.pq-stars i.on svg{color:#F5B301}.pq-stars i.on svg path{fill:#F5B301}',
      '.pq-known{font-size:10.5px;color:var(--tx3)}',
      '.pq-mascot{flex:none;width:64px;height:auto;align-self:flex-end;animation:hubBob 3.2s ease-in-out infinite}.pq-mascot.yay{width:76px}.pq-mascot[src*="sleep"]{width:88px}',
      '.pq-go{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:14px;padding:15px 14px;font-size:16.5px;border-radius:14px;box-shadow:0 4px 0 color-mix(in srgb,var(--ac) 70%,#000)}.pq-go:active{transform:translateY(2px);box-shadow:0 2px 0 color-mix(in srgb,var(--ac) 70%,#000)}.pq-go svg{width:16px!important;height:16px!important}',
      '.pq-go.pt-cta-sub{box-shadow:0 3px 0 var(--bd);border:1px solid var(--bd);font-size:14.5px;padding:13px 14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block}',
      '.pq.cleared{background:linear-gradient(160deg,var(--correct-bg,#dcfce7),var(--bg2) 70%)}',
      '.pq-foot{display:flex;align-items:center;gap:10px;margin-top:14px;padding-top:12px;padding-right:64px;border-top:1px solid var(--bd);font-size:11.5px;color:var(--tx3)}.pq-lvn{flex:none;font-variant-numeric:tabular-nums}.pq-minibar{flex:1;height:4px;border-radius:999px;background:var(--bd);overflow:hidden}.pq-minibar b{display:block;height:100%;background:var(--tx3);border-radius:999px}.pq-foot .pt-link{flex:none;font-size:11.5px}',
      // 剛過完一關回面板:最新那顆打勾節點彈一下
      '.pq-node.pq-pop .pq-dot{animation:pqPop .7s cubic-bezier(.3,1.6,.5,1) .15s backwards}.pq-node.pq-pop .pq-dot svg{animation:pqTick .5s ease .45s backwards}',
      '@keyframes pqPop{0%{transform:scale(.4);background:var(--ac)}60%{transform:scale(1.18)}100%{transform:scale(1)}}@keyframes pqTick{from{opacity:0;transform:scale(.3) rotate(-25deg)}to{opacity:1;transform:none}}',
      '@media (prefers-reduced-motion:reduce){.pq-node.cur .pq-dot::after,.pq-mascot,.pq-node.pq-pop .pq-dot,.pq-node.pq-pop .pq-dot svg{animation:none}}',
      '.pt-done{text-align:center;padding:6px 0}.pt-done img{width:120px;height:auto}.pt-stars{font-size:28px;color:#F5B301;letter-spacing:.1em;margin:6px 0}.pt-done h3{margin:4px 0 6px}.pt-done-sub{font-size:13.5px;color:var(--tx2);line-height:1.6}',
    ].join('');
    document.head.appendChild(st);
  }

  root.Path = { todayCount, fullOn, hubCardHtml, openMap, togCh, close, startUnit, setLevel, level, units, currentIndex, sig, resetLevel, dismissPlaced, startFrom, askStartFrom, menu, confirmReset, testLevel, premium, _quiz: () => quizStep(QUIZ_N), _gram: () => grammarStep(), _ans, _next, _qFor: questionsFor };
})(window);
