// ========== 新手功能導覽(spotlight) ==========
// 使用者回饋:內容多、常找不到功能;舊引導是文字牆看完就忘 → 改成「實地帶看」:
// 遮罩挖洞高亮真實元素+一句話說明,一步步走。錨點只用穩定元素(頂部列/主推卡/底部 nav)。
// 觸發:新手選完程度後;重看:更多選單「🧭 功能導覽」、? 快速上手裡的按鈕。
(function () {
  if (window.Tour) return;
  // 外語(en/ko/vi/id/th)→ I18n.pick(zh,en);中文 → cvt(繁/簡)
  function _en(zh, en) { try { var fg = (typeof I18n !== 'undefined' && I18n.isForeign) ? I18n.isForeign() : ['en', 'ko', 'vi', 'id', 'th'].indexOf(localStorage.getItem('ui_lang')) >= 0; if (fg) return (typeof I18n !== 'undefined' && I18n.pick) ? I18n.pick(zh, en) : en; return (typeof cvt === 'function') ? cvt(zh) : zh; } catch (e) { return zh; } }
  var DONE_KEY = 'tour_done_v1';
  // 舊面板(簡易/完整/自訂)的導覽
  function stepsClassic() { return [
    { sel: '#hdBar',      t: _en('切級別・切內容','Level & content'), d: _en('這裡選 N5–N1 程度,切換「文法 / 單字」。點 ★ 只看收藏。','Pick your N5–N1 level and switch between Grammar / Vocabulary. Tap ★ to see favorites only.'), pos: 'below' },
    { sel: '.flag-row',   t: _en('主打功能','Flagship features'), d: _en('JLPT 刷題特區、AI 跟讀、AI 聊聊都在這,點卡片直接進。','JLPT Drills, AI Shadowing and AI Chat all live here — tap a card to jump in.'), pos: 'below' },
    { sel: '.art-entry',  t: _en('每天讀一篇','Daily reading'), d: _en('精選日文短文:點字查意思、逐句真人朗讀、讀完有測驗。','Curated short articles: tap any word for its meaning, listen sentence by sentence, then take a quiz.'), pos: 'below' },
    { sel: '#ftb .ftb-btn:nth-child(2)', t: _en('測驗','Quiz'), d: _en('單字測驗在這;寫錯會有詳解卡,答完自動唸給你聽。','Vocabulary quizzes live here; wrong answers get an explanation card and are read aloud.'), pos: 'above' },
    { sel: '#ftb .ftb-btn:nth-child(3)', t: _en('複習(最重要!)','Review (the key!)'), d: _en('每天回來清「複習」:系統照記憶曲線排程,背起來全靠這個。','Come back daily to clear your reviews — spaced repetition is how words actually stick.'), pos: 'above' },
    { sel: '#ftb .ftb-btn:last-child',   t: _en('更多工具','More tools'), d: _en('模擬考、五十音、動詞變化、生活會話、聽力讀解…全收在「更多」。','Mock exams, kana, verb conjugation, daily phrases, listening & reading — all under "More".'), pos: 'above' },
    { sel: '#ftb .ftb-btn:nth-child(4)', t: _en('設定都在「我的」','Settings live in "Me"'), d: _en('字體大小、朗讀語速、深色模式、程度目標、每日提醒——全在「我的 → 設定」一次調好。','Text size, playback speed, dark mode, your level & goal, daily reminders — all in "Me → Settings".'), pos: 'above' },
  ]; }
  // 引導版首頁(今天的三步)的導覽:底部第二顆是「探索」不是「測驗」,首頁也沒有舊面板那幾塊
  function stepsGuide() { return [
    { sel: '.hg-hero',    t: _en('每天從這顆開始','Start here every day'), d: _en('按「開始」就會帶你做今天的三步，做完一步會自己接下一步。','Tap Start and it walks you through today’s three steps, one after another.'), pos: 'below' },
    { sel: '.hg-route',   t: _en('今天的路線','Today’s route'), d: _en('闖關 → 複習 → 刷 5 題 JLPT。想先做哪一步，直接點那一列也可以。','Level → review → 5 JLPT questions. You can also tap any row to jump to it.'), pos: 'below' },
    { sel: '#ftb .ftb-btn:nth-child(2)', t: _en('其他功能都在「探索」','Everything else is in Explore'), d: _en('單字、文法、AI 聊聊、YouTube 跟讀、文章…都在這，每個都寫了它是做什麼的。','Vocab, grammar, AI chat, YouTube, reading — each with a one-line description.'), pos: 'above' },
    { sel: '#ftb .ftb-btn:nth-child(3)', t: _en('複習(最重要!)','Review (the key!)'), d: _en('每天回來清「複習」:系統照記憶曲線排程,背起來全靠這個。','Come back daily to clear your reviews — spaced repetition is how words actually stick.'), pos: 'above' },
    { sel: '#ftb .ftb-btn:nth-child(4)', t: _en('設定都在「我的」','Settings live in "Me"'), d: _en('字體大小、朗讀語速、深色模式、程度目標、每日提醒——全在「我的 → 設定」一次調好。','Text size, playback speed, dark mode, your level & goal, daily reminders — all in "Me → Settings".'), pos: 'above' },
  ]; }
  var steps = [];
  var idx = 0, box = null, tip = null, blk = null, seq = 0;

  function ensure() {
    if (box) return;
    if (!document.getElementById('tourCss')) {
      var st = document.createElement('style'); st.id = 'tourCss';
      st.textContent =
        '#tourBlock{position:fixed;inset:0;z-index:99989}' +   // 導覽中不讓人誤點到底下的東西
        '#tourHole{position:fixed;z-index:99990;border-radius:16px;pointer-events:none;' +
          'box-shadow:0 0 0 9999px rgba(20,16,12,.62);transition:left .42s cubic-bezier(.32,.72,0,1),top .42s cubic-bezier(.32,.72,0,1),width .42s cubic-bezier(.32,.72,0,1),height .42s cubic-bezier(.32,.72,0,1),opacity .3s ease;opacity:0}' +
        '#tourHole.in{opacity:1}' +
        '#tourHole::after{content:"";position:absolute;inset:-3px;border-radius:19px;border:2.5px solid var(--ac,#d4654a);animation:tourRing 1.7s ease-out infinite}' +
        '#tourTip{position:fixed;z-index:99991;max-width:340px;width:calc(100% - 32px);box-sizing:border-box;background:var(--bg2,#fff);color:var(--tx,#222);' +
          'border-radius:20px;padding:16px 16px 14px;box-shadow:0 18px 50px rgba(0,0,0,.35);opacity:0;transform:translate3d(0,10px,0) scale(.96);' +
          'transition:opacity .28s ease,transform .42s cubic-bezier(.22,1,.36,1),top .42s cubic-bezier(.32,.72,0,1),left .42s cubic-bezier(.32,.72,0,1)}' +
        '#tourTip.in{opacity:1;transform:none}' +
        '#tourTip .tar{position:absolute;width:14px;height:14px;background:var(--bg2,#fff);transform:rotate(45deg);border-radius:3px}' +
        '#tourTip .th{display:flex;align-items:center;gap:11px}' +
        '#tourTip .th img{flex:none;width:46px;height:46px;object-fit:contain;animation:tourBob 2.6s ease-in-out infinite}' +
        '#tourTip .tt{font-weight:900;font-size:16.5px;line-height:1.4;min-width:0;overflow-wrap:anywhere}' +
        '#tourTip .td{margin-top:9px;font-size:14px;color:var(--tx2,#666);line-height:1.7;overflow-wrap:anywhere}' +
        '#tourTip .tr{display:flex;align-items:center;gap:8px;margin-top:14px}' +
        '#tourTip .tn{flex:1;display:flex;gap:5px;min-width:0}' +
        '#tourTip .tn i{display:block;width:6px;height:6px;border-radius:3px;background:var(--bd,#ddd);transition:width .35s cubic-bezier(.22,1,.36,1),background .3s ease}' +
        '#tourTip .tn i.on{width:18px;background:var(--ac,#d4654a)}' +
        '#tourTip button{font:inherit;cursor:pointer}' +
        '#tourTip .tskip{background:none;border:none;color:var(--tx3,#999);font-size:13.5px;min-height:44px;padding:6px 10px}' +
        '#tourTip .tnext{background:var(--ac,#d4654a);color:#fff;border:none;border-radius:22px;min-height:44px;padding:8px 20px;font-weight:900;font-size:14.5px;white-space:nowrap;box-shadow:0 8px 18px -8px rgba(var(--ac-rgb,212,101,74),.9);transition:transform .18s cubic-bezier(.3,1.4,.6,1)}' +
        '#tourTip .tnext:active{transform:scale(.95)}' +
        '@keyframes tourRing{0%{transform:scale(1);opacity:.9}100%{transform:scale(1.08);opacity:0}}' +
        '@keyframes tourBob{0%,100%{transform:translate3d(0,0,0) rotate(-3deg)}50%{transform:translate3d(0,-4px,0) rotate(3deg)}}' +
        '@media(prefers-reduced-motion:reduce){#tourHole::after,#tourTip .th img{animation:none}}';
      document.head.appendChild(st);
    }
    blk = document.createElement('div'); blk.id = 'tourBlock';
    box = document.createElement('div'); box.id = 'tourHole';
    tip = document.createElement('div'); tip.id = 'tourTip'; tip.setAttribute('role', 'dialog');
    document.body.appendChild(blk); document.body.appendChild(box); document.body.appendChild(tip);
  }
  function visible(el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4; }
  function place(resize) {
    var s = steps[idx], el = s && document.querySelector(s.sel);
    if (!el || !visible(el)) { next(); return; }   // 元素不在(例:登入後才有)→ 跳過這步
    var my = ++seq;
    if (!resize) tip.classList.remove('in');       // 換步:說明卡先淡出,洞滑到新位置,再淡入
    el.scrollIntoView({ block: s.pos === 'above' ? 'end' : 'center', behavior: 'auto' });
    // 等 scroll 定位後再量
    setTimeout(function () {
      if (my !== seq || !box) return;
      var r = el.getBoundingClientRect(), pad = 6, vw = window.innerWidth, vh = window.innerHeight;
      // 目標比畫面高(例:很長的卡片)→ 洞只框看得到的那段
      var top = Math.max(8, r.top - pad), bot = Math.min(vh - 8, r.bottom + pad);
      box.style.left = Math.max(4, r.left - pad) + 'px'; box.style.top = top + 'px';
      box.style.width = Math.min(vw - 8, r.width + pad * 2) + 'px'; box.style.height = Math.max(20, bot - top) + 'px';
      box.classList.add('in');
      var last = idx === steps.length - 1;
      tip.innerHTML = '<span class="tar"></span>' +
        '<div class="th"><img src="images/mascot/tanuki-p05.png" alt=""><div class="tt">' + s.t + '</div></div>' +
        '<div class="td">' + s.d + '</div>' +
        '<div class="tr"><span class="tn">' + steps.map(function (_, i) { return '<i' + (i === idx ? ' class="on"' : '') + '></i>'; }).join('') + '</span>' +
        (last ? '' : '<button class="tskip" onclick="Tour.stop()">' + _en('跳過','Skip') + '</button>') +
        '<button class="tnext" onclick="Tour.next()">' + (last ? _en('完成','Done') : _en('下一步','Next')) + '</button></div>';
      var th = tip.offsetHeight || 170, tw = tip.offsetWidth || 320;
      var above = s.pos === 'above';
      if (!above && bot + 16 + th > vh - 8 && top - 16 - th >= 8) above = true;      // 下面放不下就放上面
      var ty = above ? (top - th - 16) : (bot + 16);
      ty = Math.max(12, Math.min(ty, vh - th - 12));
      var tx = Math.max(16, Math.min(r.left + r.width / 2 - tw / 2, vw - tw - 16));
      tip.style.top = ty + 'px'; tip.style.left = tx + 'px';
      var ar = tip.querySelector('.tar');
      ar.style.left = Math.max(22, Math.min(r.left + r.width / 2 - tx - 7, tw - 36)) + 'px';
      if (above) ar.style.bottom = '-6px'; else ar.style.top = '-6px';
      tip.classList.add('in');
    }, resize ? 0 : 160);
  }
  function next() {
    idx++;
    if (idx >= steps.length) { stop(); return; }
    place();
  }
  function stop() {
    try { localStorage.setItem(DONE_KEY, '1'); } catch (e) {}
    seq++;
    var b = box, t = tip, k = blk; box = tip = blk = null;
    if (t) t.classList.remove('in');
    if (b) b.classList.remove('in');
    setTimeout(function () { [b, t, k].forEach(function (x) { if (x) x.remove(); }); }, 300);
  }
  function start(force) {
    try { if (!force && localStorage.getItem(DONE_KEY)) return; } catch (e) {}
    if (box) return;
    var guide = false; try { guide = !!(window.HubGuide && HubGuide.on && HubGuide.on()); } catch (e) {}
    if (guide) { try { HubGuide.home(); if (typeof goHub === 'function') goHub(); } catch (e) {} }   // 引導版的錨點在「今天」那頁
    steps = guide ? stepsGuide() : stepsClassic();
    ensure(); idx = 0; place();
  }
  window.addEventListener('resize', function () { if (box) place(true); });
  window.Tour = { start: start, next: next, stop: stop };
})();
