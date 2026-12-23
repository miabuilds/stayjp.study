// ========== FLASHCARD MODE (類 26秒 快速背單字) ==========
// 倒數自動翻面 + 手勢左右滑 + 記錄 SRS

// 易混淆單字自動提示：跨級別建一次「讀音→漢字集合」索引（記憶體快取），
// 卡片渲染時若同讀音存在不同漢字，就提示注意區別（如 撮る／取る 同讀 とる）。
// FlashCard 與 SRS 兩處共用，掛在 window 上、執行期呼叫，不受 script 載入順序影響。
(function () {
  let _readingIdx = null;
  function buildReadingIdx() {
    if (_readingIdx) return _readingIdx;
    _readingIdx = {};
    if (typeof getVocabData !== 'function') return _readingIdx;
    ['n5', 'n4', 'n3', 'n2', 'n1'].forEach(lv => {
      let data; try { data = getVocabData(lv); } catch (e) { data = null; }
      (data || []).forEach(v => {
        if (!v || !v.r || !v.w) return;
        (_readingIdx[v.r] = _readingIdx[v.r] || new Set()).add(v.w);
      });
    });
    return _readingIdx;
  }
  window.sameReadingHint = function (item) {
    if (!item || !item.r) return '';
    const set = buildReadingIdx()[item.r];
    if (!set || set.size < 2) return '';
    // 排除自己與「純假名同形」(w===r)，只留下會混淆的不同漢字
    const others = [...set].filter(w => w !== item.w && w !== item.r);
    if (!others.length) return '';
    // 有音高資料就標 ⓪①②③(用戶 2026-10-09 回饋:先生③/宣誓⓪ 讀音同但重音不同),不受「單字顯示音高」設定影響
    const CIRC = ['⓪','①','②','③','④','⑤','⑥','⑦','⑧','⑨','⑩'];
    const pOf = w => { const P = window.PITCH, n = P && P[w + '|' + item.r]; return typeof n === 'number' ? n : null; };
    const pm = n => n == null ? '' : (CIRC[n] || n);
    const shown = others.slice(0, 3), me = pOf(item.w);
    const list = shown.map(w => '「' + w + '（' + item.r + '）' + pm(pOf(w)) + '」').join('、');
    const diff = me != null && shown.some(w => pOf(w) != null && pOf(w) !== me);
    return '<i data-ic=warning></i> 注意：與' + list + '讀音相同，注意漢字區別'
      + (diff ? '；重音不同，這個字是 ' + pm(me) : '');
  };
})();

const FlashCard = (() => {
  const _alert = (m) => { try { if (window.AppUI && AppUI.alert) return AppUI.alert(m); } catch (e) {} };   // 站內彈窗,不用原生 alert
  const _E = (zh, en) => (typeof enOr === 'function' ? enOr(zh, en) : zh);   // EN 介面(用戶回饋 2026-09-17)
  // 打字模式(用戶回饋:背單字也想打字):看中文打日文;漢字/假名皆可;IME 組字中的 Enter 不送出
  const FC_TYPE_KEY = 'fc_type_mode';
  function typeMode() { try { return localStorage.getItem(FC_TYPE_KEY) === '1'; } catch (e) { return false; } }
  function normJa(x) { return String(x || '').normalize('NFKC').trim().replace(/[\s・･]/g, '').replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60)); }
  function typedRight(item, val) { const v = normJa(val); if (!v) return false; return [item.w, item.r].filter(Boolean).some(c => { const n = normJa(c); return n === v || n.replace(/[〜~()（）]/g, '') === v; }); }
  const EXAM_KEY = 'exam_date';
  const BASE_KEY = 'base_level';    // 目前程度（這級以下視為已懂）'none'|'n5'|'n4'|'n3'|'n2'
  const GOAL_KEY = 'goal_level';    // 目標考級 'n5'|'n4'|'n3'|'n2'|'n1'
  const LEVELS = ['n5','n4','n3','n2','n1'];
  const COUNTDOWN_SEC = 20;

  // 評分規則由 SRS.GRADES 提供（單一來源），這裡只存「本輪內重現」的偏移
  const MAX_REAPPEAR = 2;         // 同一張卡本輪最多重現次數
  const FREE_FC_LIMIT = 5;        // 免費版每次快速背單字只試前 5 張(到了就停 + 彈 paywall)
  const REQUEUE_OFFSET = { soso: 5, unknown: 2 };
  function gradeLabel(grade) {
    return (typeof SRS !== 'undefined' && SRS.GRADES && SRS.GRADES[grade])
      ? SRS.GRADES[grade].label
      : '';
  }

  let queue = [];
  let cur = 0;
  let score = { known: 0, soso: 0, unknown: 0 };
  let reappearCount = {};   // word -> times reappeared
  let level = 'n5';
  let timerId = null;
  let timeLeft = COUNTDOWN_SEC;
  let flipped = false;
  let busy = false;        // 卡片正在飛出去,先不收新的操作
  let fromAns = false;     // 這張是接在上一張後面出來的(不用再跑進場動畫)
  let hist = [];           // 這一輪已經答過的卡 [{item, grade}](「上一張」回頭看用;2026-12-23 用戶回饋)
  let prevAt = -1;         // 「上一張」視窗目前在看 hist 的第幾筆(-1 = 沒開)

  // ── Exam date / 程度 / 目標 ──
  function getExamDate() { return localStorage.getItem(EXAM_KEY) || ''; }
  function setExamDate(d) {
    if (d) localStorage.setItem(EXAM_KEY, d);
    else localStorage.removeItem(EXAM_KEY);
    if (typeof saveAllCloud === 'function') saveAllCloud();
  }
  function getBaseLevel() { return localStorage.getItem(BASE_KEY) || 'none'; }
  function setBaseLevel(v) {
    if (v) localStorage.setItem(BASE_KEY, v);
    else localStorage.removeItem(BASE_KEY);
    if (typeof saveAllCloud === 'function') saveAllCloud();
  }
  function getGoalLevel() { return localStorage.getItem(GOAL_KEY) || ''; }
  function setGoalLevel(v) {
    if (v) localStorage.setItem(GOAL_KEY, v);
    else localStorage.removeItem(GOAL_KEY);
    if (typeof saveAllCloud === 'function') saveAllCloud();
  }
  // 需要學的級別區間：base 以上（不含）～ goal（含）。n5 最簡單，n1 最難。
  function scopeLevels(base, goal) {
    if (!goal) return [];
    const gi = LEVELS.indexOf(goal);
    if (gi < 0) return [];
    const bi = base === 'none' || !base ? -1 : LEVELS.indexOf(base);
    return LEVELS.slice(bi + 1, gi + 1);
  }
  // 真正「學會」= 至少一次標為「記得」。碰過但只打不熟/不會不算
  function countLearned(srs, lv) {
    const pf = lv + ':';
    let n = 0;
    for (const k in srs) if (k.startsWith(pf) && (srs[k].correct || 0) > 0) n++;
    return n;
  }
  function daysUntilExam() {
    const d = getExamDate();
    if (!d) return null;
    const exam = new Date(d); exam.setHours(0,0,0,0);
    const today = new Date(); today.setHours(0,0,0,0);
    return Math.ceil((exam - today) / 86400000);
  }

  // JLPT 一年兩次：7月 & 12月的第一個週日。算出未來幾場考試日期。
  function firstSundayOf(year, month) {
    for (let day = 1; day <= 7; day++) {
      const d = new Date(year, month - 1, day);
      if (d.getDay() === 0) return d;
    }
  }
  function getUpcomingJlptDates(count) {
    const today = new Date(); today.setHours(0,0,0,0);
    const out = [];
    let y = today.getFullYear();
    while (out.length < count) {
      [[7, '第 1 回 (7月)'], [12, '第 2 回 (12月)']].forEach(([m, label]) => {
        if (out.length >= count) return;
        const d = firstSundayOf(y, m);
        if (d >= today) out.push({ date: d, label: `${d.getFullYear()}/${String(m).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')} JLPT ${label}`, iso: d.toISOString().split('T')[0] });
      });
      y++;
    }
    return out;
  }

  // ── Vocab source ──
  function getData(lv) {
    if (typeof getVocabData === 'function') return getVocabData(lv);
    return [];
  }

  // ── Styles (絲滑動效) ──
  function ensureStyles() {
    if (document.getElementById('fc-styles')) return;
    const s = document.createElement('style');
    s.id = 'fc-styles';
    s.textContent = `
      #quizBox .fc-card { animation: fcCardIn .24s cubic-bezier(.2,.8,.2,1); }
      #quizBox .fc-bar-fill { transition: width .1s linear; }
      #quizBox .fc-face { animation: fcFaceIn .22s ease; }
      #quizBox .fc-ex { margin:10px auto 4px; max-width:420px; text-align:left; background:var(--bg3); border:1px solid var(--bd); border-radius:10px; padding:8px 12px; }
      #quizBox .fc-ex-row + .fc-ex-row { margin-top:6px; border-top:1px dashed var(--bd); padding-top:6px; }
      #quizBox .fc-ex-j { font-size:15px; line-height:2; color:var(--tx); display:block; word-break:keep-all; overflow-wrap:anywhere; }
      #quizBox .fc-ex-j ruby { ruby-align:center; }
      #quizBox .fc-ex-j rt { font-size:.55em; color:var(--tx2); }
      #quizBox .fc-ex-spk { display:inline-block; vertical-align:middle; margin-left:6px; color:var(--ac2); cursor:pointer; }
      #quizBox .fc-ex-z { font-size:12.5px; color:var(--tx2); line-height:1.5; margin-top:2px; }
      @keyframes fcCardIn { from { opacity: 0; transform: translateY(8px) scale(.98); } to { opacity: 1; transform: none; } }
      @keyframes fcFaceIn { from { opacity: 0; transform: scale(.96); } to { opacity: 1; transform: scale(1); } }
      #quizBox .fc-btn, #quizBox .qstart, #quizBox .qclose, #quizBox .qo button { transition: transform .12s ease, background .15s ease, border-color .15s ease; }
      #quizBox .fc-btn:active, #quizBox .qstart:active, #quizBox .qo button:active { transform: scale(.96); }
      #quizBox .qo button.on { transition: background .2s ease; }
      #quizBox #fcExam { transition: border-color .15s ease, background .15s ease; }
      #quizBox #fcExam:hover { border-color: var(--ac) !important; }

      /* ── 2026-12-17 翻卡改版:整疊卡片、跟手指滑、3D 翻面(fcx- 開頭,只有翻卡模式用) ── */
      #quizBox:has(.fcx) { background: var(--bg3); overflow-x: hidden; }
      .quiz-bg.pt-full #quizBox:has(.fcx) { max-height: none; }   /* 平板/大字的 85vh 上限會把整頁面板壓矮、底部按鈕被切;高度照 pt-full 的 100% 走 */
      .fcx { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
      .fcx-top { display: flex; align-items: center; gap: 10px; flex: none; }
      .fcx-x { flex: none; width: 40px; height: 40px; margin: 0 0 0 -8px; border: 0; background: none; color: var(--tx); border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background .15s ease, transform .12s ease; }
      .fcx-x:active { background: var(--bd); transform: scale(.92); }
      .fcx-x svg { width: 22px; height: 22px; }
      .fcx-ttl { min-width: 0; display: flex; flex-direction: column; line-height: 1.3; }
      .fcx-ttl b { font-size: 16px; color: var(--tx); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .fcx-ttl span { font-size: 12px; color: var(--tx2); }
      .fcx .srs-seg { margin-right: 0; }
      .fcx .srs-seg button { min-height: 36px; padding: 4px 11px; }
      .fcx-prog { flex: none; height: 6px; border-radius: 3px; background: var(--bd); overflow: hidden; margin: 14px 0 10px; }
      .fcx-prog i { display: block; height: 100%; width: 100%; border-radius: 3px; background: var(--correct-bd); transform-origin: left center; transform: scaleX(0); transition: transform .45s cubic-bezier(.2,.8,.2,1); }
      .fcx-stat { flex: none; display: flex; align-items: center; justify-content: space-between; font-size: 14px; color: var(--tx2); font-variant-numeric: tabular-nums; }
      .fcx-stat > span { display: inline-flex; align-items: center; gap: 5px; min-width: 44px; }
      .fcx-stat > span:last-child { justify-content: flex-end; }
      .fcx-stat svg { width: 15px; height: 15px; }
      .fcx-stat b.pop { animation: fcxPop .34s cubic-bezier(.3,1.6,.5,1); }
      .fcx-k { color: var(--correct-bd); } .fcx-r { color: var(--ac); }
      .fcx-stage { flex: 1 1 auto; min-height: 200px; position: relative; margin: 14px 0 6px; }
      .fcx-card { position: absolute; left: 0; right: 0; top: 0; bottom: 18px; perspective: 1400px; touch-action: pan-y; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; cursor: pointer; will-change: transform; transition: transform .38s cubic-bezier(.2,.9,.3,1.15), opacity .3s ease; }
      .fcx-card.drag { transition: none; cursor: grabbing; }
      .fcx-card.out { transition: transform .3s cubic-bezier(.4,.1,.7,.4), opacity .3s ease; pointer-events: none; }
      .fcx-card.in { animation: fcCardIn .3s cubic-bezier(.2,.8,.2,1); }
      .fcx-peek { transform-origin: 50% 100%; transform: translateY(14px) scale(.93); pointer-events: none; }
      .fcx-peek.in { animation: fcxPeekIn .32s ease both; }
      .fcx-peek .fcx-face { box-shadow: 0 4px 14px rgba(60,40,20,.06); }
      .fcx-in { position: absolute; inset: 0; transform-style: preserve-3d; -webkit-transform-style: preserve-3d; transition: transform .5s cubic-bezier(.3,.9,.3,1.1); }
      .fcx-in.flip { transform: rotateY(180deg); }
      .fcx-face { position: absolute; inset: 0; box-sizing: border-box; background: var(--bg2); border: 1px solid var(--bd); border-radius: 24px; box-shadow: 0 12px 32px rgba(60,40,20,.10), 0 2px 6px rgba(60,40,20,.05); backface-visibility: hidden; -webkit-backface-visibility: hidden; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 22px 18px 16px; overflow: hidden; transition: visibility 0s .2s; }
      .fcx-f { justify-content: center; }
      .fcx-b { transform: rotateY(180deg); overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
      .fcx-b > :first-child { margin-top: auto; } .fcx-b > :last-child { margin-bottom: auto; }
      .fcx-in.flip .fcx-f, .fcx-in:not(.flip) .fcx-b { visibility: hidden; }
      .fcx-word { font-family: "Hiragino Mincho ProN", "Noto Serif JP", serif; font-weight: 700; color: var(--tx); line-height: 1.25; font-size: clamp(44px, 15vw, 68px); overflow-wrap: anywhere; max-width: 100%; text-wrap: balance; }
      .fcx-b .fc-reading, .fcx-b .fc-meaning { text-wrap: balance; }
      .fcx-word.m { font-size: clamp(32px, 10vw, 44px); } .fcx-word.l { font-size: clamp(24px, 7.5vw, 32px); }
      .fcx-b .fcx-word { font-size: 30px; } .fcx-b .fcx-word.l { font-size: 22px; }
      .fcx-b .fc-reading { margin: 4px 0 0; display: inline-flex; align-items: center; gap: 8px; }
      .fcx-b .fc-meaning { margin: 12px 0 14px; }
      .fcx-b .fc-ex { margin: 0 0 12px; width: 100%; box-sizing: border-box; max-width: 420px; background: var(--bg3); }
      .fcx-spk { margin-top: 18px; min-height: 44px; padding: 0 20px; border: 0; border-radius: 22px; background: var(--bg3); color: var(--tx); font-size: 14px; font-weight: 600; display: inline-flex; align-items: center; gap: 7px; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: transform .12s ease, background .15s ease; }
      .fcx-spk:active { transform: scale(.94); background: var(--bd); }
      .fcx-spk.sm { margin: 0; min-height: 0; width: 34px; height: 34px; padding: 0; justify-content: center; color: var(--ac2); }
      .fcx-f::before { content: ''; flex: 1 1 0; } .fcx-tip { flex: 1 0 auto; display: flex; align-items: flex-end; justify-content: center; padding-top: 10px; min-height: 26px; line-height: 1.4; font-size: 12.5px; color: var(--tx3); }
      .fcx-rep { flex: none; color: var(--tx3); font-size: 12px; text-decoration: none; padding: 6px 8px; }
      .fcx-timer { position: absolute; left: 24px; right: 24px; top: 12px; height: 3px; border-radius: 2px; background: var(--bg3); overflow: hidden; }
      .fcx-timer i { display: block; height: 100%; background: var(--ac2); opacity: .55; transform-origin: left center; animation: fcxT linear forwards; }
      .fcx-stamp { position: absolute; top: 22px; padding: 5px 14px; border-radius: 12px; font-size: 17px; font-weight: 800; letter-spacing: .04em; opacity: 0; pointer-events: none; z-index: 2; border: 2px solid currentColor; }
      .fcx-s-yes { left: 18px; transform: rotate(-12deg); color: var(--correct-tx); background: var(--correct-bg); }
      .fcx-s-no { right: 18px; transform: rotate(12deg); color: var(--wrong-tx); background: var(--wrong-bg); }
      .fcx-hint { flex: none; text-align: center; font-size: 12px; color: var(--tx3); margin: 2px 0 10px; }
      .fcx-btns { flex: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
      .fcx-btns .fc-btn { min-width: 0; min-height: 56px; padding: 8px 4px; border-radius: 18px; font-size: 15.5px; transition: transform .14s cubic-bezier(.3,1.4,.5,1), filter .15s ease; }
      .fcx-btns .fc-btn:active { transform: scale(.94); filter: brightness(.96); }
      @keyframes fcxT { from { transform: scaleX(1); } to { transform: scaleX(0); } }
      @keyframes fcxPop { 40% { transform: scale(1.45); } }
      @keyframes fcxPeekIn { from { opacity: 0; transform: translateY(4px) scale(.88); } }
      .fcx-stat b { display: inline-block; }
      .fc-prevbtn { background: none; border: 1px solid var(--bd); border-radius: 999px; min-height: 32px; padding: 0 12px; font: inherit; font-size: 13px; color: var(--tx2); cursor: pointer; display: inline-flex; align-items: center; gap: 4px; }
      .fc-prevbtn[hidden] { display: none; }
      .fcx-stat .fcx-mid { gap: 10px; }
      .fc-prev { position: fixed; inset: 0; z-index: 10060; background: rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; padding: 16px; }
      .fc-prev-box { background: var(--bg); color: var(--tx); border-radius: 20px; width: 100%; max-width: 440px; max-height: 100%; overflow: auto; padding: 18px 18px 16px; box-shadow: 0 12px 40px rgba(0,0,0,.25); }
      .fc-prev-hd { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 13px; color: var(--tx2); margin-bottom: 12px; }
      .fc-prev-hd b { font-weight: 700; color: var(--tx); }
      .fc-prev-g { border-radius: 999px; padding: 3px 10px; font-size: 12px; font-weight: 700; background: var(--bg3); }
      .fc-prev-w { font-size: clamp(30px, 9vw, 40px); font-weight: 800; text-align: center; line-height: 1.25; }
      .fc-prev-box .fc-reading { text-align: center; margin-top: 4px; }
      .fc-prev-box .fc-meaning { text-align: center; margin: 8px 0 12px; }
      .fc-prev-ft { display: flex; gap: 10px; margin-top: 16px; }
      .fc-prev-ft button { flex: 1; min-height: 46px; border-radius: 14px; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; border: 1px solid var(--bd); background: var(--bg2); color: var(--tx); }
      .fc-prev-ft button.pri { background: var(--ac); border-color: var(--ac); color: #fff; }
      .fc-prev-ft button[disabled] { opacity: .4; cursor: default; }
      /* 矮螢幕、特大字:把空間讓給卡片 */
      @media (max-height: 620px) { .fcx-hint { display: none; } .fcx-prog { margin: 10px 0 8px; } .fcx-stage { margin: 10px 0 2px; } .fcx-face { padding: 18px 14px 12px; } .fcx-spk { margin-top: 12px; } .fcx-tip { min-height: 22px; } .fcx-f .fcx-word { font-size: clamp(36px, 12vw, 52px); } .fcx-f .fcx-word.m { font-size: clamp(28px, 9vw, 38px); } .fcx-f .fcx-word.l { font-size: clamp(21px, 6.6vw, 28px); } }
      html[data-fs="large"] .fcx .srs-seg :is(i, svg), html[data-fs="xlarge"] .fcx .srs-seg :is(i, svg) { display: none; }
      html[data-fs="xlarge"] .fcx-hint { display: none; }
      html[data-fs="large"] .fcx-ttl b, html[data-fs="xlarge"] .fcx-ttl b { white-space: normal; font-size: 14px; line-height: 1.25; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
      html[data-fs="large"] .fcx .srs-seg button, html[data-fs="xlarge"] .fcx .srs-seg button { padding: 4px 9px; }
      html[data-fs="xlarge"] .fcx-ttl span, html[data-fs="xlarge"] .fcx-btns .fc-btn-hint { display: none; }
      html[data-fs="xlarge"] .fcx-stage { min-height: 170px; }
      html[data-fs="xlarge"] .fcx-face { padding: 16px 12px 10px; border-radius: 20px; }
      html[data-fs="xlarge"] .fcx-b .fc-meaning { margin: 8px 0 10px; }
      @media (prefers-reduced-motion: reduce) { .fcx-in, .fcx-card, .fcx-card.out { transition-duration: .01s; } .fcx-card.in, .fcx-peek.in { animation: none; } }
    `;
    document.head.appendChild(s);
  }

  // ── Live info panel ──
  function renderStartInfo() {
    const infoEl = document.getElementById('fcInfo');
    if (!infoEl) return;
    const lvEl = document.querySelector('#fcLevel .on');
    const examEl = document.getElementById('fcExam');
    const baseEl = document.getElementById('fcBase');
    const goalEl = document.getElementById('fcGoal');
    const lv = lvEl ? lvEl.dataset.v : 'n5';
    const base = baseEl ? baseEl.value : getBaseLevel();
    const goal = goalEl ? goalEl.value : getGoalLevel();
    const data = getData(lv);
    const srs = JSON.parse(localStorage.getItem('srs_data') || '{}');

    let html = '';
    // 精簡摘要:程度/目標/考試日期在 JLPT 卡設定過,這裡只顯示、不重複填(用戶回饋)
    if (data && data.length) {
      const pf = lv + ':';
      const learned = countLearned(srs, lv);
      const now = Date.now();
      const due = Object.keys(srs).filter(k => k.startsWith(pf) && SRS.isDue(srs[k], now)).length;
      html += `<div><strong>${lv.toUpperCase()}</strong>　${_E('已學','Learned')} ${learned} / ${data.length}（${Math.round(learned/data.length*100)}%）${due>0?`<span style="color:var(--ac)">　${_E('待複習','Due')} ${due}</span>`:''}</div>`;
    } else {
      html += `<div style="color:var(--tx2)">${_E('此級別無單字資料','No vocabulary for this level')}</div>`;
    }
    if (goal) {
      const scope = scopeLevels(base, goal);
      if (scope.length) {
        let totalTarget = 0, totalLearned = 0;
        scope.forEach(l => { const d = getData(l); totalTarget += d ? d.length : 0; totalLearned += countLearned(srs, l); });
        const remaining = totalTarget - totalLearned;
        let extra = '';
        const examIso = getExamDate();
        if (examIso) {
          const d = new Date(examIso); d.setHours(0,0,0,0);
          const t = new Date(); t.setHours(0,0,0,0);
          const days = Math.ceil((d - t) / 86400000);
          if (days > 0 && remaining > 0) extra = _E(`　倒數 ${days} 天・每天 ${Math.ceil(remaining/days)} 個`, ` · ${days} days left · ${Math.ceil(remaining/days)} words/day`);
          else if (days > 0) extra = _E(`　倒數 ${days} 天`, ` · ${days} days left`);
        }
        const baseLabel = (!base || base === 'none') ? _E('零基礎','Beginner') : base.toUpperCase();
        html += `<div style="color:var(--tx2);font-size:12px;margin-top:5px">${baseLabel} → ${goal.toUpperCase()}　${_E('還要背','to go:')} ${remaining} ${_E('個','words')}${extra}</div>`;
      }
    }
    infoEl.innerHTML = html;
  }

  // ── Start panel ──
  function start() {
    ensureStyles();
    const box = document.getElementById('quizBox');
    const curLv = typeof currentLevel !== 'undefined' ? currentLevel : 'n5';
    const exam = getExamDate();
    const base = getBaseLevel();
    const goal = getGoalLevel();
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3 style="margin:0"><i data-ic=bolt></i> 快速背單字</h3>
        <button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="FlashCard.close()"><i data-ic=x></i></button>
      </div>
      <div style="font-size:12.5px;color:var(--tx2);margin-bottom:12px;line-height:1.6">
        ${_E(COUNTDOWN_SEC + ' 秒自動翻面・左滑不會、右滑記得・紀錄自動進複習系統', 'Auto-flips after ' + COUNTDOWN_SEC + 's · swipe left = don\'t know, right = got it · results feed the review system')}
      </div>
      <div class="qf"><label>級別</label><div class="qo" id="fcLevel">
        <button data-v="n5" class="${curLv==='n5'?'on':''}">N5</button>
        <button data-v="n4" class="${curLv==='n4'?'on':''}">N4</button>
        <button data-v="n3" class="${curLv==='n3'?'on':''}">N3</button>
        <button data-v="n2" class="${curLv==='n2'?'on':''}">N2</button>
        <button data-v="n1" class="${curLv==='n1'?'on':''}">N1</button>
      </div></div>
      <div class="qf"><label>${_E('張數','Cards')}</label><div class="qo" id="fcCount">
        <button data-v="10">10</button><button data-v="20" class="on">20</button><button data-v="50">50</button>
      </div></div>
      <div class="qf"><label>${_E('範圍','Range')}</label><div class="qo" id="fcRange">
        <button data-v="new" class="on">${_E('新詞為主','Mostly new')}</button>
        <button data-v="due">${_E('待複習','Due')}</button>
        <button data-v="random">${_E('全部隨機','Random')}</button>
      </div></div>
      <div id="fcInfo" style="background:var(--bg3);border:1px solid var(--bd);border-radius:10px;padding:10px 12px;margin:12px 0;font-size:13px;line-height:1.8;color:var(--tx)"></div>
      <button class="qstart" onclick="FlashCard.begin()">${_E('開始','Start')}</button>
      <button class="qclose" onclick="FlashCard.close()">${_E('取消','Cancel')}</button>`;
    box.querySelectorAll('.qo').forEach(g => {
      g.querySelectorAll('button').forEach(b => {
        b.onclick = () => {
          g.querySelectorAll('button').forEach(x => x.classList.remove('on'));
          b.classList.add('on');
          if (g.id === 'fcLevel') renderStartInfo();
        };
      });
    });
    renderStartInfo();
    if (typeof cvtStaticUI === 'function') cvtStaticUI(document.getElementById('quizBox'));   // 簡中:轉設定框寫死的繁體字(如「範圍」,無日文,安全)
    document.getElementById('quizBg').classList.add('show');
    try { if (window.Path && Path.fullOn) Path.fullOn(); } catch (e) {}   // 2026-11-29 跟複習卡同一套整頁面板(之前只有這裡還是小彈窗)
  }

  function begin() {
    const lvEl = document.querySelector('#fcLevel .on');
    const ctEl = document.querySelector('#fcCount .on');
    const rgEl = document.querySelector('#fcRange .on');
    if (lvEl) level = lvEl.dataset.v;
    const count = ctEl ? parseInt(ctEl.dataset.v) : 20;
    const range = rgEl ? rgEl.dataset.v : 'new';
    const data = getData(level);
    if (!data || !data.length) { _alert(_E('此級別無單字資料','No vocabulary for this level')); return; }
    const srs = typeof SRS !== 'undefined' ? JSON.parse(localStorage.getItem('srs_data') || '{}') : {};
    const pf = level + ':';
    // 「已學」= 至少一次記得；只打過不熟/不會的不算，新詞模式仍會出現
    const learned = new Set(Object.keys(srs).filter(k => k.startsWith(pf) && (srs[k].correct || 0) > 0).map(k => k.slice(pf.length)));
    let pool;
    if (range === 'new') {
      pool = data.filter(d => !learned.has(d.w));
      if (pool.length < count) pool = data; // 學完所有新詞就回到全部
    } else if (range === 'due') {
      const now = Date.now();
      pool = data.filter(d => SRS.isDue(srs[pf + d.w], now));
      if (!pool.length) pool = data.filter(d => !learned.has(d.w));
      if (!pool.length) pool = data;
    } else {
      pool = data;
    }
    queue = [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(count, pool.length));
    cur = 0;
    score = { known: 0, soso: 0, unknown: 0 };
    reappearCount = {}; hist = []; prevAt = -1;
    renderCard();
  }

  function renderCard() {
    if (cur >= queue.length) return showResults();
    // 免費版每次只試前 FREE_FC_LIMIT 張,到了就停並彈 paywall;premium(不被 gate)不限
    if (cur >= FREE_FC_LIMIT && window.ToolQuota && ToolQuota.shouldGate && ToolQuota.shouldGate()) {
      clearInterval(timerId);
      close();
      if (ToolQuota.showPaywall) ToolQuota.showPaywall('flashcard');
      return;
    }
    flipped = false; typedDone = false;
    timeLeft = COUNTDOWN_SEC;
    const item = queue[cur];
    const cfHint = window.sameReadingHint ? window.sameReadingHint(item) : '';
    const box = document.getElementById('quizBox');
    const tm = typeMode();
    if (!tm) return renderFlip(item, cfHint);
    busy = false; fromAns = false;
    box.innerHTML = `
      <div class="qhd">
        <span>${cur+1} / ${queue.length}</span>
        <span class="srs-seg" role="tablist"><button type="button" class="${tm?'':'on'}" onclick="event.stopPropagation();FlashCard.setTypeMode(false)"><i data-ic=refresh></i>${_E('翻卡','Flip')}</button><button type="button" class="${tm?'on':''}" onclick="event.stopPropagation();FlashCard.setTypeMode(true)"><i data-ic=edit></i>${_E('打字','Type')}</button></span>
        <span style="font-weight:600">
          <span style="color:var(--correct-bd)"><i data-ic=check></i>${score.known}</span>
          <span style="color:var(--ac);margin-left:6px">◯${score.soso}</span>
          <span style="color:var(--wrong-bd);margin-left:6px"><i data-ic=x></i>${score.unknown}</span>
        </span>
        <button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="FlashCard.close()"><i data-ic=x></i></button>
      </div>
      <div class="fc-bar"><div class="fc-bar-fill" id="fcBarFill"></div></div>
      <div class="fc-card" id="fcCard" onclick="FlashCard.flip()">
        <div class="fc-face" id="fcFront" ${tm ? 'onclick="event.stopPropagation()" style="cursor:default"' : ''}>
          ${tm
            ? `<div class="fc-meaning" style="font-size:24px;font-weight:800">${typeof cvt==='function'?cvt(item.m):item.m}</div>
          <div class="fc-hint" style="animation:none">${item.c ? '［' + item.c + '］ ' : ''}${_E('打出日文，漢字或假名都可以 → Enter','Type the Japanese — kanji or kana → Enter')}</div>
          <input id="fcTypeIn" class="srs-type-in" lang="ja" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="…" onclick="event.stopPropagation()" onkeydown="if(event.key==='Enter'&&!event.isComposing&&event.keyCode!==229){event.preventDefault();FlashCard.checkTyped();}">
          <div class="srs-btns"><button class="srs-btn srs-hard" onclick="event.stopPropagation();FlashCard.giveUp()">${_E('不會','Don\'t know')}</button><button class="srs-btn srs-ok" onclick="event.stopPropagation();FlashCard.checkTyped()">${_E('送出','Check')}</button></div>
          <div id="fcTypeRes"></div>`
            : `<div class="fc-word">${item.w}</div>
          <div class="fc-hint">${_E('點卡翻面，或等 ' + COUNTDOWN_SEC + ' 秒自動翻', 'Tap to flip, or wait ' + COUNTDOWN_SEC + 's')}</div>`}
        </div>
        <div class="fc-face" id="fcBack" style="display:none">
          <div class="fc-word" style="font-size:28px">${item.w}</div>
          ${item.w!==item.r?`<div class="fc-reading">${item.r}</div>`:''}
          <div class="fc-meaning">${typeof cvt==='function'?cvt(item.m):item.m}</div>
          ${cfHint?`<div class="confuse-hint">${cfHint}</div>`:''}
          ${(exList=>exList.length?`<div class="fc-ex">${exList.map(ex=>`<div class="fc-ex-row"><div class="fc-ex-j">${window.furiganaHTML?window.furiganaHTML(ex.j):ex.j}<svg class="fc-ex-spk" onclick="event.stopPropagation();speak('${(ex.j||'').replace(/'/g,"\\'")}')" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 010 7.07"/></svg></div><div class="fc-ex-z">${(function(){try{if(localStorage.getItem('ui_lang')==='en'&&ex.e)return ex.e;}catch(e){}return typeof cvt==='function'?cvt(ex.z):ex.z;})()}</div></div>`).join('')}</div>`:'')(Array.isArray(item.e)&&item.e.length?item.e:(item.ex&&item.ex.j?[item.ex]:[]))}
          <div class="fc-btns">
            <button class="fc-btn fc-no" onclick="event.stopPropagation();FlashCard.answer('unknown')"><i data-ic=x></i> ${_E('不會','Don\'t know')}<span class="fc-btn-hint">${gradeLabel('unknown')}</span></button>
            <button class="fc-btn fc-soso" onclick="event.stopPropagation();FlashCard.answer('soso')">◯ ${_E('不熟','Fuzzy')}<span class="fc-btn-hint">${gradeLabel('soso')}</span></button>
            <button class="fc-btn fc-yes" onclick="event.stopPropagation();FlashCard.answer('known')"><i data-ic=check></i> ${_E('記得','Got it')}<span class="fc-btn-hint">${gradeLabel('known')}</span></button>
          </div>
          <div class="fc-hint">${tm ? '' : _E('手機可左滑（不會）／右滑（記得）','Swipe left = don\'t know, right = got it')}</div>
        </div>
      </div>
      <div style="display:flex;justify-content:center;align-items:center;gap:14px;margin-top:10px">
        ${hist.length ? `<button type="button" class="fc-prevbtn" style="min-height:44px" onclick="event.stopPropagation();FlashCard.prev()">‹ ${_E('上一張','Previous')}</button>` : ''}
        <button onclick="event.stopPropagation();speak('${(window.wordSpeakKey?wordSpeakKey(item):(item.r||item.w)).replace(/'/g,"\\'")}')" style="background:var(--bg3);border:1px solid var(--bd);border-radius:22px;padding:0 18px;min-height:44px;display:inline-flex;align-items:center;gap:6px;cursor:pointer;color:var(--ac2);font-size:13px"><i data-ic=volume></i> ${_E('播音','Play')}</button>
        <a href="${window.stayjpReportHref?window.stayjpReportHref('單字卡',item.w,'單字：'+item.w+'\n讀音：'+item.r+'\n意思：'+(typeof cvt==='function'?cvt(item.m):item.m)):'#'}" target="_blank" rel="noopener" onclick="event.stopPropagation()" style="color:var(--tx3);font-size:12px;text-decoration:none"><i data-ic=flag></i> ${_E('回報錯誤','Report')}</a>
      </div>`;
    // 不自動播音，使用者要聽點 🔊 按鈕
    if (tm) {
      // 打字模式:不倒數、不綁滑動,直接聚焦輸入框
      clearInterval(timerId); const fill = document.getElementById('fcBarFill'); if (fill) fill.style.width = '100%';
      const inp = document.getElementById('fcTypeIn'); if (inp) setTimeout(() => { try { inp.focus(); } catch (e) {} }, 50);
      return;
    }
  }

  // ── 翻卡模式(2026-12-17 改版) ──
  // 外框(標題、進度、底部三顆按鈕)只畫一次,換卡只換中間那疊,整頁不會每張都閃一下。
  const _m = it => (typeof cvt === 'function' ? cvt(it.m) : it.m);
  const _q = t => String(t || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;');
  const _spk = it => _q(window.wordSpeakKey ? wordSpeakKey(it) : (it.r || it.w));
  const _wc = it => { const n = [...String(it.w || '')].length; return n > 8 ? ' l' : n > 4 ? ' m' : ''; };
  function frontHtml(item, live) {
    return `<div class="fcx-face fcx-f">
          ${live ? `<span class="fcx-timer"><i style="animation-duration:${COUNTDOWN_SEC}s"></i></span>` : ''}
          <div class="fcx-word${_wc(item)}">${item.w}</div>
          <button type="button" class="fcx-spk" ${live ? `onclick="speak('${_spk(item)}')"` : 'tabindex="-1"'}><i data-ic=volume></i> ${_E('播音','Play')}</button>
          ${live ? `<div class="fcx-tip">${_E('點卡翻面，或等 ' + COUNTDOWN_SEC + ' 秒自動翻', 'Tap to flip, or wait ' + COUNTDOWN_SEC + 's')}</div>` : ''}
        </div>`;
  }
  function backHtml(item, cfHint) {
    const exList = Array.isArray(item.e) && item.e.length ? item.e : (item.ex && item.ex.j ? [item.ex] : []);
    const exZ = ex => { try { if (localStorage.getItem('ui_lang') === 'en' && ex.e) return ex.e; } catch (e) {} return typeof cvt === 'function' ? cvt(ex.z) : ex.z; };
    return `<div class="fcx-face fcx-b">
          <div class="fcx-word${_wc(item)}">${item.w}</div>
          <div class="fc-reading">${item.w !== item.r ? item.r : ''}<button type="button" class="fcx-spk sm" onclick="speak('${_spk(item)}')" aria-label="${_E('播音','Play')}"><i data-ic=volume></i></button></div>
          <div class="fc-meaning">${_m(item)}</div>
          ${cfHint ? `<div class="confuse-hint">${cfHint}</div>` : ''}
          ${exList.length ? `<div class="fc-ex">${exList.map(ex => `<div class="fc-ex-row"><div class="fc-ex-j">${window.furiganaHTML ? window.furiganaHTML(ex.j) : ex.j}<svg class="fc-ex-spk" onclick="speak('${_q(ex.j)}')" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 010 7.07"/></svg></div><div class="fc-ex-z">${exZ(ex)}</div></div>`).join('')}</div>` : ''}
          <a class="fcx-rep" href="${window.stayjpReportHref ? window.stayjpReportHref('單字卡', item.w, '單字：' + item.w + '\n讀音：' + item.r + '\n意思：' + _m(item)) : '#'}" target="_blank" rel="noopener"><i data-ic=flag></i> ${_E('回報錯誤','Report')}</a>
        </div>`;
  }
  function renderFlip(item, cfHint) {
    const box = document.getElementById('quizBox');
    let stage = document.getElementById('fcStage');
    if (!stage) {
      fromAns = false;
      box.innerHTML = `
      <div class="fcx">
        <div class="fcx-top">
          <button type="button" class="fcx-x" onclick="FlashCard.close()" aria-label="${_E('返回','Back')}"><i data-ic=x></i></button>
          <div class="fcx-ttl"><b>快速背單字</b><span>${level.toUpperCase()}</span></div>
          <span class="srs-seg" role="tablist"><button type="button" class="on" onclick="FlashCard.setTypeMode(false)"><i data-ic=refresh></i>${_E('翻卡','Flip')}</button><button type="button" onclick="FlashCard.setTypeMode(true)"><i data-ic=edit></i>${_E('打字','Type')}</button></span>
        </div>
        <div class="fcx-prog"><i id="fcxProg"></i></div>
        <div class="fcx-stat"><span class="fcx-k"><i data-ic=check></i><b id="fcxK">0</b></span><span class="fcx-mid"><button type="button" class="fc-prevbtn" id="fcxPrev" hidden onclick="FlashCard.prev()">‹ ${_E('上一張','Previous')}</button><span id="fcxN"></span></span><span class="fcx-r"><i data-ic=refresh></i><b id="fcxR">0</b></span></div>
        <div class="fcx-stage" id="fcStage"></div>
        <div class="fcx-hint">${_E('手機可左滑（不會）／右滑（記得）','Swipe left = don\'t know, right = got it')}</div>
        <div class="fcx-btns">
          <button class="fc-btn fc-no" onclick="FlashCard.answer('unknown')"><i data-ic=x></i> ${_E('不會','Don\'t know')}<span class="fc-btn-hint">${gradeLabel('unknown')}</span></button>
          <button class="fc-btn fc-soso" onclick="FlashCard.answer('soso')">◯ ${_E('不熟','Fuzzy')}<span class="fc-btn-hint">${gradeLabel('soso')}</span></button>
          <button class="fc-btn fc-yes" onclick="FlashCard.answer('known')"><i data-ic=check></i> ${_E('記得','Got it')}<span class="fc-btn-hint">${gradeLabel('known')}</span></button>
        </div>
      </div>`;
      if (typeof cvtStaticUI === 'function') { try { cvtStaticUI(box.querySelector('.fcx-top')); } catch (e) {} }
      stage = document.getElementById('fcStage');
    }
    // 數字、進度條
    const setN = (id, v) => { const el = document.getElementById(id); if (!el || el.textContent === String(v)) return; el.textContent = v; if (fromAns) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } };
    setN('fcxK', score.known); setN('fcxR', score.soso + score.unknown);
    const n = document.getElementById('fcxN'); if (n) n.textContent = (cur + 1) + ' / ' + queue.length;
    const pb = document.getElementById('fcxPrev'); if (pb) pb.hidden = !hist.length;
    const pg = document.getElementById('fcxProg'); if (pg) pg.style.transform = 'scaleX(' + (cur / queue.length) + ')';
    // 這張 + 墊在後面的下一張
    const next = queue[cur + 1];
    stage.innerHTML = (next ? `<div class="fcx-card fcx-peek${fromAns ? ' in' : ''}" id="fcPeek" aria-hidden="true"><div class="fcx-in">${frontHtml(next, false)}</div></div>` : '')
      + `<div class="fcx-card${fromAns ? '' : ' in'}" id="fcCard">
        <div class="fcx-in" id="fcIn">${frontHtml(item, true)}${backHtml(item, cfHint)}</div>
        <div class="fcx-stamp fcx-s-yes">${_E('記得','Got it')}</div><div class="fcx-stamp fcx-s-no">${_E('不會','Don\'t know')}</div>
      </div>`;
    try { if (window.hydrateIcons) hydrateIcons(box); } catch (e) {}
    busy = false; fromAns = false;
    startTimer();
    bindCard();
  }
  function setTypeMode(on) { try { localStorage.setItem(FC_TYPE_KEY, on ? '1' : ''); } catch (e) {} if (queue[cur]) renderCard(); }
  // 打字模式:對了 → 直接算「記得」進 SRS 並顯示正解與例句,按下一題;錯了 → 顯示正解,讓使用者選不熟/不會
  let typedDone = false;
  function revealTyped(right, val) {
    if (typedDone) return; typedDone = true;
    const item = queue[cur];
    const E = x => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const inp = document.getElementById('fcTypeIn'); if (inp) { inp.readOnly = true; inp.classList.add(right ? 'ok' : 'ng'); }
    const btns = document.querySelector('#fcFront .srs-btns'); if (btns) btns.style.display = 'none';
    const res = document.getElementById('fcTypeRes'); if (!res) return;
    // 例句漢字標平假名(用戶 2026-09-22 回饋);furiganaHTMLRich 自帶轉義,可取代 E()
    const _fr = t => { const f = window.furiganaHTMLRich || window.furiganaHTML; try { return f ? f(t) : E(t); } catch (e) { return E(t); } };
    const ex = (item.ex && item.ex.j) ? '<div class="srs-ex-j" style="margin-top:6px">' + _fr(item.ex.j) + '</div><div style="font-size:12.5px;color:var(--tx2)">' + (typeof cvt === 'function' ? cvt(E(item.ex.z || '')) : E(item.ex.z || '')) + '</div>' : '';
    res.innerHTML = '<div style="font-weight:800;font-size:15px;margin-top:10px;color:' + (right ? 'var(--correct-tx,#2E7D57)' : 'var(--ac)') + '">' + (right ? _E('答對了!', 'Correct!') : _E('正解:', 'Answer: ') + E(item.w) + (item.r && item.r !== item.w ? '（' + E(item.r) + '）' : '')) + '</div>'
      + (!right && val ? '<div style="font-size:12.5px;color:var(--tx2)">' + _E('你打的:', 'You typed: ') + E(val) + '</div>' : '')
      + '<div class="srs-type-res"><div style="font-size:18px;font-weight:700">' + E(item.w) + (item.r && item.r !== item.w ? ' <span style="font-size:13px;color:var(--tx2)">' + E(item.r) + '</span>' : '') + '</div>' + ex + '</div>'
      + (right
        ? '<button class="qstart" style="margin-top:10px" id="fcTypeNext" onclick="event.stopPropagation();FlashCard.answer(\'known\')">' + _E('下一題 →', 'Next →') + '</button>'
        : '<div class="fc-btns" style="margin-top:10px"><button class="fc-btn fc-no" onclick="event.stopPropagation();FlashCard.answer(\'unknown\')"><i data-ic=x></i> ' + _E('不會', 'Don\'t know') + '</button><button class="fc-btn fc-soso" onclick="event.stopPropagation();FlashCard.answer(\'soso\')">◯ ' + _E('有點難', 'Almost') + '</button></div>');
    try { if (window.hydrateIcons) hydrateIcons(res); } catch (e) {}
    try { if (typeof speak === 'function') speak(window.wordSpeakKey ? wordSpeakKey(item) : (item.r || item.w)); } catch (e) {}
    if (right) { const b = document.getElementById('fcTypeNext'); if (b) setTimeout(() => { try { b.focus(); } catch (e) {} }, 30); }
  }
  function checkTyped() { const inp = document.getElementById('fcTypeIn'); const val = inp ? inp.value : ''; if (!normJa(val)) { if (inp) inp.focus(); return; } revealTyped(typedRight(queue[cur], val), val); }
  function giveUp() { revealTyped(false, ''); }
  // 結果畫面按 Enter = 下一題(打字模式)
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || !typedDone) return;
    const b = document.getElementById('fcTypeNext'); if (b) { e.preventDefault(); b.click(); }
  });

  // 倒數只是一條會縮短的細線(CSS 動畫),時間到自動翻面
  // ── 上一張(2026-12-23 用戶回饋:背的時候想回頭看前面的字)──
  // 只是回去「看」:蓋一張小視窗顯示答過的那張(字、讀音、意思、例句、可播音),不改已經打的記得/不熟/不會,也不動佇列。
  // 再按一次往更前面一張;「回到這張」關掉。翻卡模式開著的時候先把自動翻面的倒數停掉。
  function prev() {
    if (!hist.length) return;
    if (prevAt < 0) { prevAt = hist.length - 1; if (!typeMode()) stopTimer(); }
    else if (prevAt > 0) prevAt--;
    else return;
    const h = hist[prevAt], item = h.item;
    const exList = Array.isArray(item.e) && item.e.length ? item.e : (item.ex && item.ex.j ? [item.ex] : []);
    const exZ = ex => { try { if (localStorage.getItem('ui_lang') === 'en' && ex.e) return ex.e; } catch (e) {} return typeof cvt === 'function' ? cvt(ex.z) : ex.z; };
    const gName = { known: _E('記得','Got it'), soso: _E('不熟','Fuzzy'), unknown: _E('不會','Don\'t know') }[h.grade] || '';
    let el = document.getElementById('fcPrev');
    if (!el) { el = document.createElement('div'); el.id = 'fcPrev'; el.className = 'fc-prev'; el.addEventListener('click', function (e) { if (e.target === el) closePrev(); }); (document.getElementById('quizBox') || document.body).appendChild(el); }   // 放在 quizBox 裡:例句那幾個樣式是掛在 #quizBox 底下的
    el.innerHTML = `<div class="fc-prev-box" role="dialog" aria-label="${_E('上一張','Previous')}">
        <div class="fc-prev-hd"><span><b>${_E('回頭看','Looking back')}</b> · ${prevAt + 1} / ${hist.length}</span><span class="fc-prev-g">${_E('你選了','You chose')}:${gName}</span></div>
        <div class="fc-prev-w">${item.w}</div>
        <div class="fc-reading">${item.w !== item.r ? item.r : ''}<button type="button" class="fcx-spk sm" onclick="speak('${_spk(item)}')" aria-label="${_E('播音','Play')}"><i data-ic=volume></i></button></div>
        <div class="fc-meaning">${_m(item)}</div>
        ${exList.length ? `<div class="fc-ex">${exList.slice(0, 2).map(ex => `<div class="fc-ex-row"><div class="fc-ex-j">${window.furiganaHTML ? window.furiganaHTML(ex.j) : ex.j}</div><div class="fc-ex-z">${exZ(ex) || ''}</div></div>`).join('')}</div>` : ''}
        <div class="fc-prev-ft"><button type="button" onclick="FlashCard.prev()" ${prevAt > 0 ? '' : 'disabled'}>‹ ${_E('再上一張','One more back')}</button><button type="button" class="pri" onclick="FlashCard.closePrev()">${_E('回到這張','Back to current')}</button></div>
      </div>`;
    try { if (window.hydrateIcons) hydrateIcons(el); } catch (e) {}
  }
  function closePrev() {
    prevAt = -1;
    const el = document.getElementById('fcPrev'); if (el) el.remove();
    const inp = document.getElementById('fcTypeIn'); if (inp && typeMode()) { try { inp.focus(); } catch (e) {} }
  }
  function startTimer() {
    clearInterval(timerId);
    timerId = setTimeout(() => { if (!flipped) flip(); }, COUNTDOWN_SEC * 1000);
  }
  function stopTimer() {
    clearInterval(timerId);
    const t = document.querySelector('#fcCard .fcx-timer'); if (t) t.style.display = 'none';
  }

  // 翻面:3D 轉過去;再點一次可以翻回正面
  function flip() {
    const inner = document.getElementById('fcIn');
    if (!inner || busy) return;
    flipped = !flipped;
    stopTimer();
    inner.classList.toggle('flip', flipped);
  }

  // 卡片飛出去:記得往右、不會往左、不熟往下沉;後面那張同時補上來
  function flyOut(card, grade) {
    stopTimer();
    const w = card.offsetWidth || 320;
    card.classList.remove('drag', 'in'); card.classList.add('out');
    const sy = card.querySelector('.fcx-s-yes'), sn = card.querySelector('.fcx-s-no');
    if (grade === 'known') { if (sy) sy.style.opacity = 1; card.style.transform = 'translate3d(' + (w * 1.35) + 'px,-20px,0) rotate(16deg)'; }
    else if (grade === 'unknown') { if (sn) sn.style.opacity = 1; card.style.transform = 'translate3d(' + (-w * 1.35) + 'px,-20px,0) rotate(-16deg)'; }
    else card.style.transform = 'translate3d(0,46px,0) scale(.9)';
    card.style.opacity = 0;
    const pk = document.getElementById('fcPeek');
    if (pk) { pk.classList.remove('in'); pk.style.transition = 'transform .3s cubic-bezier(.2,.9,.3,1.1)'; pk.style.transform = 'none'; }
  }

  function answer(grade) {
    // 相容：舊呼叫 answer(true/false)
    if (grade === true) grade = 'known';
    else if (grade === false) grade = 'unknown';
    const valid = typeof SRS !== 'undefined' && SRS.GRADES && SRS.GRADES[grade];
    if (!valid) grade = 'unknown';
    if (busy) return;
    const item = queue[cur];
    if (!item) return;
    const card = typeMode() ? null : document.getElementById('fcCard');
    if (card) { busy = true; flyOut(card, grade); }
    score[grade]++;
    hist.push({ item: item, grade: grade });
    // 單一寫入點：走 SRS 模組，不再繞過直寫 localStorage
    // 記錄失敗(例:本機儲存滿)也要讓卡片前進,不能整個按鈕沒反應
    try { if (typeof SRS !== 'undefined' && SRS.recordGrade) SRS.recordGrade(level, item.w, grade); } catch (e) {}
    try { if (typeof Calendar !== 'undefined') Calendar.logActivity('vocab'); } catch (e) {}

    // 「不會」→ 自動收進單字本（含左滑）。去重、靜默(不彈 alert 打斷)，用 toast 提示。
    // 使用者回饋：不會的字要能進單字本，不然常常猜中就漏掉了。
    if (grade === 'unknown' && typeof Stats !== 'undefined' && Stats.addToNotebook) {
      try {
        const added = Stats.addToNotebook(item.w, item.r, item.m, level, true);
        if (added && typeof showToast === 'function') showToast('已加入單字本：' + item.w);
      } catch (e) {}
    }

    // 本輪內重現（不熟/不會）→ 排到「本輪佇列尾端」,等這批跑完再回來。
    // 間隔效應:隔幾張就重現會造成「流暢性錯覺」(靠短期記憶回聲答對,非真記住);
    // 放到尾端(約隔整批)逼使用者從較長期記憶提取,記得更牢,也少了「怎麼又是它」的煩躁。
    // (harry 回饋;REQUEUE_OFFSET 改不再使用,保留定義不影響。)
    if (grade !== 'known') {
      const tries = reappearCount[item.w] || 0;
      if (tries < MAX_REAPPEAR) {
        queue.push(item);   // 放到佇列尾端
        reappearCount[item.w] = tries + 1;
      }
    }

    cur++;
    clearInterval(timerId);
    fromAns = !!card;
    setTimeout(renderCard, card ? 240 : 120);
  }

  // 手勢:卡片跟著手指走(位移+一點傾斜),左右角落的「記得/不會」跟著浮出來;
  // 放手時滑得夠遠或夠快就送出,不然彈回原位。幾乎沒動 = 點一下 = 翻面。
  function bindCard() {
    const card = document.getElementById('fcCard');
    if (!card) return;
    const peek = document.getElementById('fcPeek');
    const sYes = card.querySelector('.fcx-s-yes'), sNo = card.querySelector('.fcx-s-no');
    let pid = null, sx = 0, sy = 0, dx = 0, dy = 0, drag = false, moved = false, t0 = 0, z = 1, raf = 0, lastX = 0, lastT = 0, vx = 0;
    const paint = () => {
      raf = 0;
      const p = Math.min(1, Math.abs(dx) / 110);
      card.style.transform = 'translate3d(' + dx + 'px,' + (dy * .22) + 'px,0) rotate(' + (dx * .045) + 'deg)';
      if (sYes) sYes.style.opacity = dx > 0 ? p : 0;
      if (sNo) sNo.style.opacity = dx < 0 ? p : 0;
      if (peek) peek.style.transform = 'translateY(' + (14 * (1 - p)) + 'px) scale(' + (.93 + .07 * p) + ')';
    };
    const reset = () => {
      card.classList.remove('drag');
      card.style.transform = ''; if (sYes) sYes.style.opacity = 0; if (sNo) sNo.style.opacity = 0;
      if (peek) { peek.style.transition = 'transform .3s ease'; peek.style.transform = ''; }
    };
    card.addEventListener('pointerdown', e => {
      if (busy || pid !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (e.target.closest('button,a,.fc-ex-spk')) return;
      pid = e.pointerId; sx = lastX = e.clientX; sy = e.clientY; dx = dy = vx = 0; drag = moved = false; t0 = lastT = performance.now();
      try { z = parseFloat(getComputedStyle(document.getElementById('quizBox')).zoom) || 1; } catch (er) { z = 1; }   // 大字級是整個面板 zoom,位移要除回去才會剛好跟手
      card.classList.remove('in');
    });
    card.addEventListener('pointermove', e => {
      if (e.pointerId !== pid) return;
      dx = (e.clientX - sx) / z; dy = (e.clientY - sy) / z;
      const now = performance.now();
      if (now - lastT > 16) { vx = (e.clientX - lastX) / (now - lastT); lastX = e.clientX; lastT = now; }
      if (!drag) {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
          drag = true; stopTimer(); card.classList.add('drag');
          if (peek) { peek.classList.remove('in'); peek.style.transition = 'none'; }
          try { card.setPointerCapture(pid); } catch (er) {}
        } else if (Math.abs(dy) > 10) moved = true;
      }
      if (drag && !raf) raf = requestAnimationFrame(paint);
    });
    const end = (e, cancelled) => {
      if (e.pointerId !== pid) return;
      pid = null;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (drag) {
        drag = false;
        const far = Math.abs(dx) > Math.max(64, Math.min(120, card.offsetWidth * .3));
        if (performance.now() - lastT > 90) vx = 0;   // 拖到一半停住再放手:不算快滑,彈回去
        else if (lastT === t0) vx = (e.clientX - sx) / Math.max(1, performance.now() - t0);   // 滑太快、來不及取樣就用整段平均
        const fast = Math.abs(dx) > 36 && Math.abs(vx) > .45 && (vx > 0) === (dx > 0);
        if (!cancelled && (far || fast)) answer(dx > 0 ? 'known' : 'unknown');
        else reset();
      } else if (!cancelled && !moved && Math.abs(dx) < 8 && Math.abs(dy) < 8 && performance.now() - t0 < 600) flip();
    };
    card.addEventListener('pointerup', e => end(e, false));
    card.addEventListener('pointercancel', e => end(e, true));
  }
  // 鍵盤(電腦版):空白鍵翻面、← 不會、↓ 不熟、→ 記得
  document.addEventListener('keydown', function (e) {
    if (prevAt >= 0) { if (e.key === 'Escape' || e.key === 'ArrowUp') { e.preventDefault(); closePrev(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); } return; }
    if (!document.getElementById('fcCard') || busy || e.metaKey || e.ctrlKey || e.altKey) return;
    const bg = document.getElementById('quizBg'); if (!bg || !bg.classList.contains('show')) return;
    if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test((e.target && e.target.tagName) || '')) return;
    const k = e.key;
    if (k === ' ' || k === 'Spacebar') { e.preventDefault(); flip(); }
    else if (k === 'ArrowRight') { e.preventDefault(); answer('known'); }
    else if (k === 'ArrowLeft') { e.preventDefault(); answer('unknown'); }
    else if (k === 'ArrowDown') { e.preventDefault(); answer('soso'); }
    else if (k === 'ArrowUp' && hist.length) { e.preventDefault(); prev(); }
  });

  function showResults() {
    clearInterval(timerId);
    const total = score.known + score.soso + score.unknown;
    const pct = total ? Math.round(score.known / total * 100) : 0;
    const days = daysUntilExam();
    const srs = JSON.parse(localStorage.getItem('srs_data') || '{}');
    const base = getBaseLevel(), goal = getGoalLevel();

    // 本級進度
    const data = getData(level);
    const lvLearned = countLearned(srs, level);
    const lvTotal = data.length;

    // 目標累計
    let scopeHtml = '';
    let scopeRemaining = null;
    if (goal) {
      const scope = scopeLevels(base, goal);
      if (scope.length) {
        let totalTarget = 0, totalLearned = 0;
        scope.forEach(l => {
          const d = getData(l);
          totalTarget += d ? d.length : 0;
          totalLearned += countLearned(srs, l);
        });
        scopeRemaining = totalTarget - totalLearned;
        const baseLabel = (!base || base === 'none') ? _E('零基礎','Beginner') : base.toUpperCase();
        scopeHtml = `<div style="margin-top:4px"><strong>${baseLabel} → ${goal.toUpperCase()} ${_E('目標：','goal: ')}</strong>${totalLearned} / ${totalTarget}（${_E('還要背','to go')} ${scopeRemaining} ${_E('個','')}）</div>`;
      }
    }
    const perDaySug = days && days > 0 && scopeRemaining !== null && scopeRemaining > 0
      ? Math.ceil(scopeRemaining / days)
      : (days && days > 0 && lvTotal - lvLearned > 0 ? Math.ceil((lvTotal - lvLearned) / days) : null);

    // 本輪評分明細 + 下次複習時間
    const breakdown = [];
    if (score.known) breakdown.push(`<div><span style="color:var(--correct-bd);font-weight:600"><i data-ic=check></i> 記得 ${score.known} 個</span>　<span style="color:var(--tx2)">${gradeLabel('known')}再複習</span></div>`);
    if (score.soso) breakdown.push(`<div><span style="color:var(--ac);font-weight:600">◯ 不熟 ${score.soso} 個</span>　<span style="color:var(--tx2)">${gradeLabel('soso')}再複習</span></div>`);
    if (score.unknown) breakdown.push(`<div><span style="color:var(--wrong-bd);font-weight:600"><i data-ic=x></i> 不會 ${score.unknown} 個</span>　<span style="color:var(--tx2)">${gradeLabel('unknown')}再複習</span></div>`);

    document.getElementById('quizBox').innerHTML = `
      <h3>本輪結束</h3>
      <div class="qscore ${pct>=80?'good':pct>=60?'ok':'bad'}">${score.known} / ${total}（${pct}%）</div>
      <div style="background:var(--bg3);border:1px solid var(--bd);border-radius:10px;padding:12px 14px;margin:10px 0;font-size:13px;line-height:1.9;color:var(--tx)">
        ${breakdown.join('') || '<div style="color:var(--tx2)">（尚未作答）</div>'}
      </div>
      <div style="background:var(--bg3);border:1px solid var(--bd);border-radius:10px;padding:14px;margin:10px 0 14px;font-size:13px;line-height:1.9;color:var(--tx)">
        <div><strong>${level.toUpperCase()} 進度：</strong>${lvLearned} / ${lvTotal}（已學 ${Math.round(lvLearned/lvTotal*100)}%）</div>
        ${scopeHtml}
        ${days !== null ? `<div><strong>考試倒數：</strong>${days >= 0 ? days + ' 天' : '已過 ' + (-days) + ' 天'}</div>` : ''}
        ${perDaySug ? `<div style="color:var(--ac);font-weight:600;margin-top:4px"><i data-ic=bulb></i> 建議每天背 ${perDaySug} 個才背得完</div>` : ''}
      </div>
      <div class="qactions">
        <button class="qstart" onclick="FlashCard.begin()">${_E('下一輪','Next round')}</button>
        <button class="qclose" onclick="FlashCard.close()">${_E('返回','Back')}</button>
      </div>${window.StayTWCard ? StayTWCard.completionHtml('flashcard') : ''}`;
  }

  function close() {
    clearInterval(timerId); closePrev();
    document.getElementById('quizBg').classList.remove('show');
  }

  // 快速背「今日批次」：吃 index.html 的 dailyMode 當前批次 (currentLevel + DAILY_NEW + getDailyProgress)
  function beginToday() {
    ensureStyles();
    const lv = typeof currentLevel !== 'undefined' ? currentLevel : 'n5';
    const data = getData(lv);
    if (!data || !data.length) { _alert(_E('此級別無單字資料','No vocabulary for this level')); return; }
    if (typeof getDailyProgress !== 'function' || typeof DAILY_NEW === 'undefined') {
      _alert('今日批次功能未就緒'); return;
    }
    const prog = getDailyProgress(lv);
    const start = prog.totalOffset || 0;
    const end = Math.min(start + DAILY_NEW, data.length);
    const batch = data.slice(start, end);
    if (!batch.length) { _alert('今日批次無單字'); return; }
    level = lv;
    queue = [...batch].sort(() => Math.random() - 0.5);
    cur = 0;
    score = { known: 0, soso: 0, unknown: 0 };
    reappearCount = {}; hist = []; prevAt = -1;
    document.getElementById('quizBg').classList.add('show');
    try { if (window.Path && Path.fullOn) Path.fullOn(); } catch (e) {}   // 2026-11-29 跟複習卡同一套整頁面板(之前只有這裡還是小彈窗)
    renderCard();
  }

  return { start, begin, beginToday, flip, answer, close, prev, closePrev, getExamDate, setExamDate, daysUntilExam, setTypeMode, checkTyped, giveUp };
})();
if (typeof window !== "undefined") window.FlashCard = FlashCard;
