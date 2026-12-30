// hub-guide.js — 引導版首頁「今天的三步」(2026-11-29 demo,Mia:功能太多太複雜,照 BirdSpeak 引導版的做法)
// 開關:面板模式 ui_hub='guide'(app.html _hubMode);網址 ?ui=2 開、?ui=1 換回原本的面板。demo 階段沒有任何人預設看到。
// 首頁只留一條路:① 今天的關卡 → ② 複習到期的字 → ③ 刷 5 題 JLPT;三步做完才亮「加碼」。
// 其他功能全部搬到「探索」(底部第二顆),每個功能一句話說它幹嘛;探索最下面可以換回舊版面板、重看改版說明。
// 完成判定全部讀既有資料,不另外記進度:
//   複習 = 到期數 0,或今天在流程裡複習完一輪(hg_flow.rv);關卡 = Path.todayCount ≥ 1;刷題 = jd_rec 裡 last=今天 的題數 ≥ 5。
// 接回流程:srs.js showDone、path.js finish 會呼叫 HubGuide.afterHtml();刷題頁用 hub-guide-pill.js。
const HubGuide = (() => {
  const JD_N = 5;
  const L = (zh, en) => (typeof enOr === 'function' ? enOr(typeof cvt === 'function' ? cvt(zh) : zh, en) : zh);
  const ls = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const lsJson = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
  const today = () => (window.DayKey ? DayKey.today() : new Date().toISOString().slice(0, 10));
  const tk = (ev, p) => { try { track(ev, p || {}); } catch (e) {} };
  const escH = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let view = 'today';
  let sigLast = '';

  function on() { try { return typeof _hubMode === 'function' && _hubMode() === 'guide'; } catch (e) { return false; } }
  function flow() { const f = lsJson('hg_flow', {}); return f && f.d === today() ? f : { d: today() }; }
  function flowSet(patch) { const f = Object.assign(flow(), patch); lsSet('hg_flow', JSON.stringify(f)); return f; }
  function flowOn() { return on() && !!flow().on; }

  // ── 三步 ──
  // 首頁精簡版(2026-12-20 Mia 看過截圖定案「首頁換成這版」):三步收進主卡、加角色聊天入口。
  // 網址帶 ?home=2 可以看回舊版(出問題時對照用)
  function v3() { try { return !/[?&]home=2\b/.test(location.search); } catch (e) { return true; } }
  // 首頁的角色聊天入口:[代號, 名字, 標籤, EN]。人設本體在 chat-chars.js,這裡只放卡片要顯示的字
  const CH3 = () => [['koharu', '小春', L('新手推薦', 'Beginner')], ['aoi', '葵', L('日常聊天', 'Casual')], ['ren', '蓮', L('職場敬語', 'Polite')]];
  const CH3_NEW_UNTIL = '2027-01-20';
  function chHtml() {
    const nw = Date.now() < new Date(CH3_NEW_UNTIL + 'T00:00:00+08:00').getTime();
    return '<div class="hg-sec hg3-sec">' + L('跟角色聊日文', 'Chat with a character') + (nw ? '<em class="hg3-new">NEW</em>' : '') + '<small>' + L('選一個人，邊聊邊完成小目標', 'Pick someone and chat') + '</small></div>'
      + '<div class="hg3-ch">' + CH3().map((c) => '<button type="button" onclick="HubGuide.chat(\'' + c[0] + '\')"><img src="images/chars/' + c[0] + '-bg.webp" alt="" loading="lazy"><span><b>' + c[1] + '</b><small>' + c[2] + '</small></span></button>').join('') + '</div>';
  }
  function chat(k) { tk('guide_char', { k: k }); location.href = 'speak-chat.html?ch=' + encodeURIComponent(k); }
  function jdToday() {
    // 刷題頁寫的 last 是「2026/12/30」(斜線、不補零),這裡的 today() 是「2026-12-30」→ 兩種都認(回饋 2026-12-30:刷了 60 題還是 0 / 5)
    const rec = lsJson('jd_rec', {}), d = today(), x = new Date(), d2 = x.getFullYear() + '/' + (x.getMonth() + 1) + '/' + x.getDate(); let n = 0;
    for (const k in rec) if (rec[k] && (rec[k].last === d || rec[k].last === d2)) n++;
    return n;
  }
  function zero() { try { return !ls('hg_skip_zero') && typeof _hubShowZero === 'function' && _hubShowZero(); } catch (e) { return false; } }
  function steps() {
    const f = flow();
    let due = 0, dueTotal = 0, ns = null;
    try { const p = StudyPlan.plan(); due = p.due.length; dueTotal = p.dueTotal; ns = StudyPlan.nextStep(); } catch (e) {}
    const catchup = !!(ns && ns.kind === 'catchup');
    const rvDone = due === 0 || f.rv === 1;
    const rv = {
      k: 'review', ic: 'refresh', img: 'tanuki-p07', min: 2, done: rvDone,
      t: L('複習到期的字', 'Review due words'),
      s: rvDone ? (f.rv === 1 ? L('今天複習過了', 'Reviewed today') : L('今天沒有到期的字，這步直接過', 'Nothing due today — skip'))
        : catchup ? L('好幾天沒來了，先補最重要的 ' + Math.min(20, due) + ' 張就好', 'Been away — just the top ' + Math.min(20, due))
        : L(due + ' 張快忘了，現在複習最省力', due + ' cards are about to slip — review now'),
      catchup,
    };
    let lv = 'n5', cur = 0, total = 0, tc = 0, u = null;
    try { lv = Path.level(); const us = Path.units(lv); total = us.length; cur = Path.currentIndex(lv); u = us[cur]; tc = Path.todayCount ? Path.todayCount(lv) : 0; } catch (e) {}
    const cleared = total > 0 && cur >= total;
    const pt = {
      k: 'path', ic: 'flag', img: 'tanuki-p09', min: 6, done: tc >= 1 || cleared, cur, lv,
      t: cleared ? L(lv.toUpperCase() + ' 全部通關', lv.toUpperCase() + ' complete')
        : tc >= 1 ? L('今天的關卡', 'Today’s level')
        : L('今天的關卡：第 ' + (cur + 1) + ' 關', 'Today’s level: ' + (cur + 1)),
      s: cleared ? L('這一級都過了，到探索的闖關地圖換下一級', 'All cleared — pick the next level in the path map')
        : tc >= 1 ? L('今天過了 ' + tc + ' 關，想多做可以再點', tc + ' cleared today — tap for one more')
        : (u && u.boss) ? L('小考：複習前面 5 關', 'Checkpoint: the last 5 levels')
        : L('小劇場 → 10 個單字 → 1 個文法 → 小測驗', 'Skit → 10 words → 1 grammar → quiz') + (u && u.title ? '・' + u.title : ''),
      cleared,
    };
    const jn = jdToday();
    const jd = {
      k: 'jlpt', ic: 'target', img: 'tanuki-p02', min: 3, done: jn >= JD_N,
      t: L('刷 ' + JD_N + ' 題 JLPT', JD_N + ' JLPT questions'),
      s: jn >= JD_N ? L('今天刷了 ' + jn + ' 題', jn + ' done today')
        : jn > 0 ? L('做了 ' + jn + ' / ' + JD_N + ' 題，再幾題就好', jn + ' / ' + JD_N + ' — a few more')
        : L('照真題出的題目，每題都有詳解', 'Real-format questions with explanations'),
    };
    return [pt, rv, jd];   // 2026-11-30 Mia:闖關放最上面(最多人用的主線),複習排第二
  }
  function go(k) {
    flowSet({ on: 1 });
    tk('guide_step', { k: k });
    const st = steps().find((x) => x.k === k);
    if (k === 'review') {
      if (!st || st.done) { if (window.SRS) SRS.start(null, { reviewOnly: true }); return; }
      if (st.catchup) StudyPlan.go('catchup'); else SRS.start(null, { reviewOnly: true });
    } else if (k === 'path') {
      if (st && st.cleared) Path.openMap(); else Path.startUnit(st ? st.cur : 0);
    } else if (k === 'jlpt') {
      location.href = 'jlpt-drill.html';
    }
  }
  function next() { const s = steps().find((x) => !x.done); if (s) go(s.k); }
  // 複習完成／闖關結果頁:從三步進來的,給一顆接回流程的主按鈕(沒有就回空字串,原本的按鈕照舊)
  function afterHtml(k) {
    if (!flowOn()) return '';
    if (k === 'review') flowSet({ rv: 1 });
    const nx = steps().find((x) => !x.done);
    return '<button type="button" class="hg-after" onclick="HubGuide.after()">'
      + (nx ? L('完成！下一步：', 'Done! Next: ') + escH(nx.t) + ' →' : L('今天的三步完成了，回首頁 →', 'All three done — back home →')) + '</button>';
  }
  function after() {
    const nx = steps().find((x) => !x.done);
    try { const bg = document.getElementById('quizBg'); if (bg) bg.classList.remove('show', 'pt-full'); } catch (e) {}
    try { if (window.Path && Path.close) Path.close(); } catch (e) {}
    if (nx) setTimeout(() => go(nx.k), 80); else { view = 'today'; if (typeof goHub === 'function') goHub(); }
  }

  // ── 今天 ──
  function weekHtml(done, GOAL) { try { return _hubWeekHtml(L, GOAL, done); } catch (e) { return ''; } }
  function todayHtml(ctx) {
    const z = zero(), N3 = v3();
    const st = z ? [] : steps();
    const n = st.filter((x) => x.done).length, all = !z && n === st.length;
    const cur = st.findIndex((x) => !x.done), now = st[cur] || st[0];
    const min = st.filter((x) => !x.done).reduce((a, x) => a + x.min, 0);
    let hero;
    if (z) {
      let js = null; try { js = Journey.stats(); } catch (e) {}
      hero = '<div class="hg-hero hg-s0">'
        + '<div class="hg-hero-tx"><small>' + L('第一站', 'First stop') + '</small><b>' + L('先從五十音開始', 'Start with kana') + '</b>'
        + '<span>' + L('五十音 → 開口說 → N5，一步一步帶你走', 'Kana → first words → N5, step by step') + (js && js.done ? '・' + js.done + ' / ' + js.tot : '') + '</span></div>'
        + '<img class="hg-hero-img" src="images/mascot/tanuki-p08.png" alt="">'
        + '<button type="button" class="hg-go" onclick="Journey.open()"><i data-ic=play></i> ' + L(js && js.done ? '繼續' : '開始', js && js.done ? 'Continue' : 'Start') + '</button>'
        + '</div>'
        + '<button type="button" class="hg-link" onclick="HubGuide.skipZero()">' + L('我已經會五十音了，直接開始每天三步', 'I already know kana — go to the daily three') + '</button>';
    } else {
      hero = '<div class="hg-hero hg-s' + (all ? 'd' : cur + 1) + '">'
        + '<div class="hg-hero-tx"><small>' + (N3 && !all ? L('今天做這個', 'Do this today') : all ? L('今天的三步・全部完成', 'Today’s three · all done') : L('今天的三步・第 ' + (cur + 1) + ' 步', 'Today’s three · step ' + (cur + 1))) + '</small>'
        + '<b>' + (all ? L('今天完成了！', 'Done for today!') : escH(now.t)) + '</b>'
        + '<span>' + (all ? (ctx.streak > 0 ? L('連續 ' + ctx.streak + ' 天，明天見', ctx.streak + '-day streak — see you tomorrow') : L('明天再來三步', 'Same three tomorrow')) : escH(now.s)) + '</span></div>'
        + '<img class="hg-hero-img" src="images/mascot/' + (all ? 'tanuki-p06' : now.img) + '.png" alt="">'
        + (N3 ? '<ol class="hg3-steps">' + st.map((x, i) => (i === cur && !all) ? '' : '<li><button type="button" class="' + (x.done ? 'ok' : i === cur ? 'cur' : '') + '" onclick="HubGuide.go(\'' + x.k + '\')"><em>' + (x.done ? '✓' : (i + 1)) + '</em><b>' + escH(x.t) + '</b><small>' + (x.done ? L('完成', 'Done') : L(x.min + ' 分', x.min + ' min')) + '</small></button></li>').join('') + '</ol>'
          : '<div class="hg-dots">' + st.map((x, i) => '<i class="' + (x.done ? 'ok' : i === cur ? 'cur' : '') + '"></i>').join('') + '</div>')
        + (all ? '<button type="button" class="hg-go" onclick="HubGuide.explore()"><i data-ic=sparkle></i> ' + L('還有時間？去探索加碼', 'Got time? Explore more') + '</button>'
          : '<button type="button" class="hg-go" onclick="HubGuide.next()"><i data-ic=play></i> ' + (n === 0 ? L('開始', 'Start') : L('繼續', 'Continue')) + '<small>' + L('剩約 ' + min + ' 分鐘', '~' + min + ' min left') + '</small></button>')
        + '</div>';
    }
    const route = (z || N3) ? '' : '<div class="hg-sec">' + L('今天的路線', 'Today’s route') + '</div>'
      + '<ol class="hg-route">' + st.map((x, i) =>
        '<li><button type="button" class="hg-rt hg-rt-' + x.k + (x.done ? ' ok' : '') + (i === cur ? ' cur' : '') + '" onclick="HubGuide.go(\'' + x.k + '\')">'
        + '<span class="hg-rt-ic"><i data-ic=' + x.ic + '></i>' + (x.done ? '<em>✓</em>' : '') + '</span>'
        + '<span class="hg-rt-tx"><b>' + escH(x.t) + '</b><small>' + escH(x.s) + '</small></span>'
        + '<span class="hg-rt-min">' + (x.done ? L('完成', 'Done') : i === cur ? L('現在', 'Now') : L(x.min + ' 分', x.min + ' min')) + '</span>'
        + '</button></li>').join('') + '</ol>';
    const xt = (oc, ic, t, d) => '<button type="button" onclick="' + oc + '"><span class="hg-x-ic"><i data-ic=' + ic + '></i></span><span class="hg-x-tx"><b>' + t + '</b><small>' + d + '</small></span></button>';
    const extra = (z || N3) ? '' : '<div class="hg-sec">' + (all ? L('還有時間？挑一個加碼', 'Got time? Pick one') : L('三步做完再來加碼', 'Extras after the three steps')) + '</div>'
      + '<div class="hg-extra' + (all ? ' lit' : '') + '">'
      // 2026-12-18 Mia:「面板不應該是來讀一本繪本,應該是點進去讀文章,文章比較有用」→ 不分級別都導去文章(繪本還在「探索」和更多選單裡)
      + xt('Articles.open()', 'news', L('讀一篇文章', 'Read an article'), L('分級文章，點字就能查', 'Graded, tap any word'))
      + xt("location.href='speak.html'", 'mic', L('開口跟讀', 'Shadowing'), L('跟著念，AI 幫你評分', 'Repeat and get scored'))
      + '</div>';
    return '<div class="hub hg">'
      + '<div class="hg-top"><h2>' + ctx.greet + '</h2>'
        + '<button type="button" class="hg-streak" onclick="Stats.openProfile()"><i data-ic=fire></i> ' + L(ctx.streak + ' 天', ctx.streak + ' d') + '</button></div>'
      + hero
      + ((window.WhatsNew && WhatsNew.card) ? WhatsNew.card() : '')   // 新功能上線提示(whatsnew.js)
      + ((window.Starter5 && Starter5.hubHtml) ? Starter5.hubHtml() : '')
      + route
      + ((N3 && !z) ? chHtml() : '')
      + ((!z && window.ExamPlan && ExamPlan.hubHtml) ? ExamPlan.hubHtml() : '')   // 考試計畫卡(exam-plan.js):倒數 + 今日任務;還在五十音階段的人先不放
      + '<div class="hg-week"><div class="hg-week-h"><b>' + L('本週', 'This week') + '</b><small>' + L('今天 ' + ctx.done + ' / ' + ctx.GOAL, 'Today ' + ctx.done + ' / ' + ctx.GOAL) + '</small></div>' + weekHtml(ctx.done, ctx.GOAL)
        + '<div class="hg-week-say"><img src="images/mascot/tanuki-cheer.png" alt=""><span>' + (ctx.done >= ctx.GOAL ? L('今天的目標達成了，火點起來了！', 'Goal reached today!') : ctx.done > 0 ? L('再 ' + (ctx.GOAL - ctx.done) + ' 個就達標，今天的火就點起來了', (ctx.GOAL - ctx.done) + ' more to hit today’s goal') : L('做完第一步，今天的火就會亮起來', 'Finish step one to light today’s flame')) + '</span></div></div>'
      + extra
      + (z ? '' : '<div class="hg-lv"><span><i data-ic=flag></i> ' + L('目前闖關：', 'Path: ') + '<b>' + ((st.find((x) => x.k === 'path') || {}).lv || 'n5').toUpperCase() + '</b></span><button type="button" onclick="Path.openMap()">' + L('看地圖・換級數', 'Map · change level') + '</button></div>')
      + (N3 ? '' : '<div class="hg-sec">' + L('大家常用', 'Most used') + '</div><div class="hg-pop">'
        + POP.map((x) => '<button type="button" onclick="HubGuide.pop(\'' + x[0] + '\')"><span><i data-ic=' + x[2] + '></i></span><b>' + L(x[3], x[4]) + '</b></button>').join('')
      + '</div>')
      + '<button type="button" class="hg-explore" onclick="HubGuide.explore()"><img src="images/mascot/tanuki-p12.png" alt=""><span><b>' + L('探索全部功能', 'Explore everything') + '</b><small>' + L('AI 跟讀、AI 聊聊、YouTube 跟讀、文章…都搬到這了', 'Vocab, grammar, AI chat, YouTube… all here') + '</small></span><em>›</em></button>'
      + '</div>';
  }

  // ── 首頁「大家常用」:[key, 動作, 圖示, 名稱, EN] ──
  const POP = [
    ['vocab', "switchMode('vocab')", 'book', '單字', 'Vocab'],
    ['grammar', "switchMode('grammar')", 'edit', '文法', 'Grammar'],
    ['verbs', "location.href='verbs.html'", 'refresh', '動詞變化', 'Verb forms'],
    ['phrases', "location.href='phrases.html'", 'chat', '生活會話', 'Phrases'],
  ];
  function pop(k) {
    const x = POP.find((y) => y[0] === k); if (!x) return;
    tk('guide_pop', { k });
    try { (new Function(x[1]))(); } catch (e) {}
  }

  // ── 探索:全部功能,一句話說它幹嘛 ──
  // [動作, 圖示, 名稱, 名稱EN, 一句話, 一句話EN];動作字串要跟 app.html _HUB_FEATS 的比對對得上,點擊才會被記進 hub_use
  const GROUPS = [
    ['主線', 'Main track', [
      ['Path.openMap()', 'flag', '闖關地圖', 'Path map', '照順序一關一關學，最省力', 'Level by level, in order'],
      ['SRS.start()', 'refresh', '複習', 'Review', '學過的字快忘的時候再看一次', 'Words you learned, right before you forget'],
      ["location.href='jlpt-drill.html'", 'target', 'JLPT 刷題特區', 'JLPT Drills', '2,800+ 題照真題、模擬試験、錯題本', '2,800+ real-format questions, mock exams'],
      ['Journey.open()', 'grid', '0 基礎從頭學', 'Zero basics', '五十音 → 開口說 → N5', 'Kana → first words → N5'],
      ["location.href='essentials.html'", 'book', '必學基礎', 'Essentials', '數字、時間、打招呼…先會這些', 'Numbers, time, greetings first'],
    ]],
    ['單字與文法', 'Words & grammar', [
      ["switchMode('vocab')", 'book', '單字', 'Vocabulary', 'N5–N1 全部單字，照程度背', 'All words, N5–N1'],
      ["switchMode('grammar')", 'edit', '文法', 'Grammar', '每個文法點都有例句和老師詳解', 'Every point with examples'],
      ['MyVocab.open()', 'bookmark', '我的單字本', 'My words', '收藏的字、自己加的字', 'Starred and added words'],
      ['Quiz.start()', 'clipboard', '測驗', 'Quiz', '四選一，答錯進錯題紀錄', 'Multiple choice'],
      ['FlashCard.start()', 'bolt', '快速背單字', 'Flashcards', '一張張翻，適合零碎時間', 'Flip through quickly'],
      ['VocabListen.open()', 'headphones', '用聽的背', 'Listen', '通勤、做家事也能背', 'Learn by ear'],
      ["location.href='typing.html'", 'edit', '打字練習', 'Typing', '用鍵盤把單字打出來', 'Type to remember'],
      ['Kana.open()', 'grid', '五十音表', 'Kana chart', '查、聽、練筆順', 'Look up, listen, strokes'],
      ["location.href='verbs.html'", 'refresh', '動詞變化規則', 'Verb forms', 'て形、ない形…一張表看懂怎麼變', 'Te-form, nai-form… in one table'],
      ["location.href='conjunctions.html'", 'edit', '接続詞整理', 'Conjunctions', 'だから、でも、それに…用法比較', 'Compare common connectors'],
      ["location.href='wordguess.html'", 'search', '看日文猜單字', 'Word guess', '讀簡單的日文解釋，猜是哪個字', 'Read a clue, guess the word'],
    ]],
    ['開口說', 'Speaking', [
      ["location.href='phrases.html'", 'chat', '生活會話', 'Everyday phrases', '點餐、購物、問路馬上用得到的句子', 'Phrases for ordering, shopping, directions'],
      ["location.href='speak.html'", 'mic', 'AI 跟讀', 'AI Shadowing', '跟著念，馬上知道哪裡念不準', 'Repeat and get scored'],
      ["location.href='speak-chat.html'", 'speak', 'AI 聊聊', 'AI Chat', '點餐、問路…挑個情境直接聊', 'Role-play real situations'],
      ["location.href='yt-shadow.html'", 'play', 'YouTube 跟讀', 'YouTube', '跟著真人影片一句一句念', 'Shadow real videos'],
    ]],
    ['讀與看', 'Read & watch', [
      ['Articles.open()', 'news', '文章閱讀', 'Reading', '三種難度，每週更新', 'Three levels, weekly'],
      ["Articles.filter('ehon')", 'book', '繪本故事', 'Picture books', '短短的故事，初學也讀得完', 'Short stories for beginners'],
      ["location.href='skits.html'", 'play', '小狸短劇', 'Skits', '看狸太郎的日本生活學日文', 'Learn from short skits'],
    ]],
    ['其他', 'More', [
      ["location.href='buddy.html'", 'user', '讀書小屋', 'Study Room', '找朋友一起讀', 'Study with friends'],
      ['Omikuji.open()', 'sparkle', '今日運勢', 'Fortune', '抽一支籤，順便學一句', 'Draw a fortune'],
    ]],
  ];
  function exploreHtml() {
    return '<div class="hub hg hg-ex">'
      + '<div class="hg-ex-hero"><span><b>' + L('探索', 'Explore') + '</b><small>' + L('想練什麼就點什麼。不知道從哪開始，回「今天」照三步走就好。', 'Tap whatever you want to practise. Not sure? Go back to Today.') + '</small></span><img src="images/mascot/tanuki-p05.png" alt=""></div>'
      + GROUPS.map((g, gi) => '<div class="hg-sec">' + L(g[0], g[1]) + '</div><div class="hg-grid hg-g' + gi + '">'
        + g[2].map((x) => '<button type="button" class="hg-it" onclick="' + x[0] + '"><span class="hg-it-ic"><i data-ic=' + x[1] + '></i></span><span class="hg-it-tx"><b>' + L(x[2], x[3]) + '</b><small>' + L(x[4], x[5]) + '</small></span></button>').join('')
        + '</div>').join('')
      + '<div class="hg-foot">'
        + '<button type="button" onclick="HubGuide.intro(true)"><i data-ic=bulb></i> ' + L('新首頁怎麼用', 'How the new home works') + '</button>'
        + '<button type="button" onclick="HubGuide.off()">' + L('換回舊版面板', 'Switch back to the old home') + '</button>'
      + '</div></div>';
  }

  // ── 改版說明(第一次進引導版自動跳一次;探索最下面可以重看)──
  function intro(force) {
    if (!force && ls('hg_intro')) return;
    if (!force && window.__obStarting) return;   // 剛從新手引導按「開始今天的 N 個」進來:先讓他上第一課,回到首頁再說明
    if (document.getElementById('hgIntro')) return;
    if (!window.IntroSheet) return;   // intro-sheet.js 還沒到:這次先不出,下次進首頁再說(hg_intro 沒寫)
    const old = Object.keys(lsJson('study_log', {})).some((k) => k < today());
    const D = IntroSheet.demo;
    const pages = [
      { demo: D.hello('tanuki-p08'),
        h: old ? L('首頁改版了', 'The home screen has changed') : L('不知道從哪開始？照三步走', 'Not sure where to start? Three steps'),
        b: old ? L('以前一打開有十幾個功能，很多人說不知道該點哪個。現在首頁只留一條路，其他功能一個都沒少。', 'There used to be a dozen things on the home screen. Now there is one path — nothing was removed.')
          : L('每天打開照著做就好，大約 10 分鐘，零碎時間也做得完。', 'Just follow along each day — about 10 minutes.') },
      { demo: D.steps([['flag', L('今天的關卡', 'Today’s level')], ['refresh', L('複習到期的字', 'Review')], ['target', L('刷 5 題 JLPT', '5 JLPT questions')]], L('開始', 'Start')),
        h: L('每天三步，照著按就好', 'Three steps a day'),
        b: L('今天的關卡 → 複習到期的字 → 刷 5 題 JLPT。按最上面那顆「開始」，做完會自己接下一步。', 'Today’s level → review → 5 JLPT questions. Tap Start and it moves you along.') },
      { demo: D.explore([['book', L('單字', 'Vocab')], ['edit', L('文法', 'Grammar')], ['chat', L('AI 聊聊', 'AI chat')], ['play', 'YouTube'], ['news', L('文章', 'Reading')], ['mic', L('跟讀', 'Shadowing')]]),
        h: L('其他功能都在「探索」', 'Everything else is in Explore'),
        b: L('單字、文法、AI 聊聊、YouTube 跟讀、文章…在底部第二顆「探索」，每個都寫了它是做什麼的。', 'Vocab, grammar, AI chat, YouTube, reading… second tab at the bottom.') },
    ];
    // 最後一頁是寫給改版前就在用的人看的;新用戶沒有「以前」,不顯示
    if (old) pages.push({ demo: D.keep([L('學過的字', 'Words'), L('闖關進度', 'Levels'), L('單字本', 'Notebook'), L('連續天數', 'Streak')]),
      h: L('進度、收藏都沒動', 'Your progress is untouched'),
      b: L('學過的字、闖關進度、單字本、連續天數全部照舊。不習慣的話，到「探索」最下面按「換回舊版面板」就能換回去。', 'Words, levels, notebook and streak are all the same. To go back: bottom of Explore → “Switch back to the old home”.') });
    const ok = IntroSheet.open({
      id: 'hgIntro', title: L('怎麼用', 'How it works'), pages: pages,
      next: L('下一步', 'Next'), done: L('知道了，開始今天的三步', 'Got it'), close: L('關閉', 'Close'),
      onClose: () => lsSet('hg_intro', '1'),
    });
    if (ok) tk('guide_intro', { force: force ? 1 : 0 });
  }
  function introClose() { lsSet('hg_intro', '1'); if (window.IntroSheet && document.getElementById('hgIntro')) IntroSheet.close('x'); }

  // ── 底部導覽:面板→今天、測驗→探索(測驗搬進探索);換回舊版時還原 ──
  let navOrig = null;
  const IC_COMPASS = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>';
  function syncNav() {
    const bs = document.querySelectorAll('#ftb .ftb-btn'); if (bs.length < 2) return;
    if (on()) {
      if (!navOrig) navOrig = [bs[0].innerHTML, bs[1].innerHTML, bs[1].getAttribute('onclick')];
      if (!bs[1].dataset.hg) {
        const sp = bs[0].querySelector('span'); if (sp) { sp.removeAttribute('data-i18n'); sp.textContent = L('今天', 'Today'); }
        bs[1].innerHTML = IC_COMPASS + '<span>' + L('探索', 'Explore') + '</span>';
        bs[1].setAttribute('onclick', 'HubGuide.explore()');
        bs[1].dataset.hg = '1';
      }
      const inH = typeof hubIsOpen === 'function' ? hubIsOpen() : true;
      bs.forEach((b, i) => b.classList.toggle('on', inH && i === (view === 'explore' ? 1 : 0)));
    } else if (navOrig && bs[1].dataset.hg) {
      bs[0].innerHTML = navOrig[0]; bs[1].innerHTML = navOrig[1]; bs[1].setAttribute('onclick', navOrig[2]);
      delete bs[1].dataset.hg;
    }
  }

  // ── 進出 ──
  // 這支現在比 path.js / study-plan.js 早載入(免得首頁先閃一下舊面板再換)。
  // 那兩支還沒到之前步驟算不出來 → 先畫同一個版面的佔位,到齊馬上換成真的。
  let waitT = 0;
  function ready() { return !!(window.Path && window.StudyPlan); }
  function skeleton(mn, ctx) {
    mn._hubHtml = ''; sigLast = '';
    if (!mn.querySelector('.hg-skel')) mn.innerHTML = '<div class="hub hg"><div class="hg-top"><h2>' + ctx.greet + '</h2></div>'
      + '<div class="hg-skel hg-skel-hero"></div><div class="hg-skel"></div><div class="hg-skel"></div><div class="hg-skel"></div></div>';
    clearInterval(waitT);
    let n = 0;
    waitT = setInterval(() => { if (ready() || ++n > 100) { clearInterval(waitT); try { if (typeof inHub === 'undefined' || inHub) renderHub(); } catch (e) {} } }, 100);
  }
  function render(mn, ctx) {
    ensureCss();
    syncNav();
    if (!ready()) { skeleton(mn, ctx); return; }
    const sig = [view, today(), ctx.streak, ctx.done, ctx.GOAL, ctx.greet, zero() ? 'z' : JSON.stringify(steps().map((x) => [x.done, x.t, x.s])),
      (window.Starter5 && Starter5.sig) ? Starter5.sig() : '', (window.ExamPlan && ExamPlan.sig) ? ExamPlan.sig() : '', (window.WhatsNew && WhatsNew.sig) ? WhatsNew.sig() : '', (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : ''].join('|');
    syncNav();
    if (sig === sigLast && mn.querySelector('.hg')) return;
    sigLast = sig;
    mn._hubHtml = '';
    mn.innerHTML = view === 'explore' ? exploreHtml() : todayHtml(ctx);
    try { if (window.Icons && Icons.hydrate) Icons.hydrate(); } catch (e) {}
    if (view === 'today') {
      setTimeout(() => intro(false), 400);
      // 三步全做完:當天第一次看到放一次彩帶
      if (!zero() && steps().every((x) => x.done) && flow().on && !flow().party) {
        flowSet({ party: 1 }); tk('guide_all_done');
        try { if (typeof hubConfetti === 'function') setTimeout(hubConfetti, 350); } catch (e) {}
      }
    }
  }
  function show(v) {
    view = v; sigLast = '';
    if (typeof goHub === 'function') goHub();
    try { window.scrollTo(0, 0); } catch (e) {}
  }
  function explore() { tk('guide_explore'); show('explore'); }
  function home() { view = 'today'; sigLast = ''; }   // goHub() 先叫這個:按「今天」一律回三步
  function skipZero() { lsSet('hg_skip_zero', '1'); sigLast = ''; show('today'); }
  function off() {
    tk('guide_off');
    const prev = ls('hg_prev_mode') || 'full';
    view = 'today'; sigLast = '';
    if (typeof hubSetMode === 'function') hubSetMode(prev === 'guide' ? 'full' : prev);
    syncNav();
  }

  let cssDone = false;
  function ensureCss() {
    if (cssDone) return; cssDone = true;
    const s = document.createElement('style');
    s.textContent = `
.hub.hg { display: block; max-width: 560px; margin: 0 auto; padding: 6px 0 28px; --hg1: 38,150,140; --hg2: var(--ac-rgb); --hg3: 92,107,192; --hgd: 76,160,96; }
.hg-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 4px 2px 14px; }
.hg-top h2 { margin: 0; font-size: 22px; }
.hg-streak { display: inline-flex; align-items: center; gap: 5px; padding: 7px 13px; border-radius: 99px; border: 1px solid var(--bd); background: var(--bg2); color: var(--ac); font: inherit; font-size: 13.5px; font-weight: 800; cursor: pointer; }
.hg-hero { --c: var(--hg2); position: relative; overflow: hidden; display: grid; grid-template-columns: 1fr 104px; gap: 6px 10px; align-items: center; padding: 20px 18px 18px; border-radius: 24px; color: #fff;
  background: linear-gradient(140deg, rgba(var(--c),1), rgba(var(--c),.78)); box-shadow: 0 10px 26px rgba(var(--c),.28); }
.hg-hero::before { content: ""; position: absolute; right: -40px; top: -50px; width: 190px; height: 190px; border-radius: 50%; background: rgba(255,255,255,.13); }
.hg-hero.hg-s2 { --c: var(--hg1); } .hg-hero.hg-s3 { --c: var(--hg3); } .hg-hero.hg-sd { --c: var(--hgd); } .hg-hero.hg-s0 { --c: var(--hg2); }
.hg-hero-tx { position: relative; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.hg-hero-tx small { font-size: 12.5px; font-weight: 700; opacity: .92; letter-spacing: .02em; }
.hg-hero-tx b { font-size: 23px; line-height: 1.3; }
.hg-hero-tx span { font-size: 13.5px; line-height: 1.55; opacity: .95; }
.hg-hero-img { position: relative; width: 104px; height: 104px; object-fit: contain; background: rgba(255,255,255,.92); border-radius: 50%; padding: 8px; box-sizing: border-box; }
.hg-dots { grid-column: 1 / -1; display: flex; gap: 6px; margin-top: 8px; }
.hg-dots i { flex: 1; height: 5px; border-radius: 9px; background: rgba(255,255,255,.3); }
.hg-dots i.ok { background: rgba(255,255,255,.62); } .hg-dots i.cur { background: #fff; box-shadow: 0 0 0 2px rgba(255,255,255,.28); }
.hg-sd .hg-dots i.ok { background: #fff; }   /* 現在這步最亮、做完的次亮;全部做完才全白(複習沒到期會先算完成,以前看起來像亮錯格) */
.hg-go { grid-column: 1 / -1; position: relative; display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 10px; padding: 15px 16px; border: 0; border-radius: 16px; background: #fff; color: rgb(var(--c)); font: inherit; font-size: 17px; font-weight: 900; cursor: pointer; box-shadow: 0 4px 0 rgba(0,0,0,.12); }
.hg-go:active { transform: translateY(2px); box-shadow: 0 2px 0 rgba(0,0,0,.12); }
.hg-go small { font-size: 12.5px; font-weight: 700; opacity: .75; margin-left: 4px; }
.hg-link { display: block; width: 100%; margin: 12px 0 0; padding: 10px; background: none; border: 0; color: var(--tx2); font: inherit; font-size: 13.5px; text-decoration: underline; cursor: pointer; }
.hg .s5-card, .hg > .hg-hero + div:not(.hg-sec) { margin-top: 14px; }
.hg-sec { margin: 24px 4px 10px; font-size: 13.5px; font-weight: 800; color: var(--tx2); }
.hg-route { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.hg-rt { --c: var(--hg2); width: 100%; display: flex; align-items: center; gap: 13px; text-align: left; padding: 14px 15px; border-radius: 18px; border: 1.5px solid var(--bd); background: var(--bg2); color: var(--tx); font: inherit; cursor: pointer; }
.hg-rt-review { --c: var(--hg1); } .hg-rt-jlpt { --c: var(--hg3); }
.hg-rt.cur { border-color: rgba(var(--c),.75); box-shadow: 0 0 0 4px rgba(var(--c),.12); }
.hg-rt-ic { position: relative; flex: none; width: 46px; height: 46px; border-radius: 14px; display: flex; align-items: center; justify-content: center; background: rgba(var(--c),.14); color: rgb(var(--c)); font-size: 20px; }
.hg-rt-ic em { position: absolute; right: -5px; bottom: -5px; width: 20px; height: 20px; border-radius: 50%; background: rgb(var(--hgd)); color: #fff; font-size: 12px; font-style: normal; font-weight: 900; display: flex; align-items: center; justify-content: center; border: 2px solid var(--bg2); }
.hg-rt-tx { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.hg-rt-tx b { font-size: 15.5px; }
.hg-rt-tx small { font-size: 12.5px; color: var(--tx2); line-height: 1.5; }
.hg-rt.ok .hg-rt-tx b { color: var(--tx2); }
.hg-rt-min { flex: none; font-size: 12px; font-weight: 800; padding: 5px 10px; border-radius: 99px; background: var(--bg3); color: var(--tx2); }
.hg-rt.cur .hg-rt-min { background: rgb(var(--c)); color: #fff; }
.hg-rt.ok .hg-rt-min { background: rgba(var(--hgd),.16); color: rgb(var(--hgd)); }
.hg-week { margin-top: 24px; padding: 15px 16px 14px; border-radius: 18px; border: 1px solid var(--bd); background: var(--bg2); }
.hg-week-h { display: flex; align-items: baseline; justify-content: space-between; }
.hg-week-h b { font-size: 14.5px; } .hg-week-h small { font-size: 12.5px; color: var(--tx2); }
.hg-week .hh-week { border-top: 0; padding-top: 0; margin-top: 12px; }
.hg-extra { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
@media (max-width: 420px) { .hg-extra { grid-template-columns: 1fr; } }
.hg-extra button { display: flex; align-items: center; gap: 12px; text-align: left; padding: 13px 14px; border-radius: 16px; border: 1px solid var(--bd); background: var(--bg2); color: var(--tx); font: inherit; cursor: pointer; min-width: 0; }
.hg-x-ic { width: 36px; height: 36px; border-radius: 11px; display: flex; align-items: center; justify-content: center; background: rgba(var(--ac-rgb),.12); color: var(--ac); font-size: 17px; flex: none; }
.hg-x-tx { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.hg-week-say { display: flex; align-items: center; gap: 12px; margin-top: 14px; padding: 10px 13px; border-radius: 14px; background: rgba(var(--ac-rgb),.07); font-size: 13px; font-weight: 700; color: var(--tx); line-height: 1.5; }
.hg-week-say img { flex: none; width: 44px; height: 44px; object-fit: contain; }
.hg-rt, .hg-week, .hg-extra button, .hg-pop button { box-shadow: 0 3px 0 var(--bd); }
.hg-rt:active, .hg-extra button:active, .hg-pop button:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--bd); }
.hg-extra b { font-size: 14.5px; } .hg-extra small { font-size: 12px; color: var(--tx2); line-height: 1.45; }
.hg-lv { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 22px; padding: 12px 15px; border-radius: 14px; background: var(--bg3); font-size: 13.5px; color: var(--tx2); }
.hg-lv b { color: var(--tx); }
.hg-lv button { flex: none; padding: 7px 12px; border-radius: 99px; border: 1px solid var(--bd); background: var(--bg2); color: var(--tx); font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; }
.hg3-steps { grid-column: 1 / -1; position: relative; list-style: none; margin: 10px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.hg3-steps button { width: 100%; display: flex; align-items: center; gap: 11px; padding: 11px 13px; border: 0; border-radius: 13px; background: rgba(255,255,255,.15); color: #fff; font: inherit; text-align: left; cursor: pointer; }
.hg3-steps button.cur { background: rgba(255,255,255,.3); }
.hg3-steps button.ok { opacity: .72; }
.hg3-steps em { flex: none; width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: rgba(255,255,255,.26); font-size: 12.5px; font-style: normal; font-weight: 900; }
.hg3-steps button.cur em { background: #fff; color: rgb(var(--c)); }
.hg3-steps b { flex: 1; min-width: 0; font-size: 14.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hg3-steps button.ok b { text-decoration: line-through; }
.hg3-steps small { flex: none; font-size: 12px; font-weight: 700; opacity: .9; }
.hg3-sec { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.hg3-sec small { flex-basis: 100%; font-size: 12.5px; font-weight: 500; }
.hg3-new { font-size: 10px; font-style: normal; font-weight: 800; letter-spacing: .04em; color: #fff; background: var(--ac); border-radius: 99px; padding: 2px 8px; }
.hg3-ch { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.hg3-ch button { position: relative; aspect-ratio: 3 / 4.1; padding: 0; border: 0; border-radius: 18px; overflow: hidden; background: var(--bg3); color: #fff; font: inherit; text-align: left; cursor: pointer; box-shadow: 0 3px 0 var(--bd); }
.hg3-ch button:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--bd); }
.hg3-ch img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 14%; }
.hg3-ch button::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,0) 48%, rgba(0,0,0,.78) 100%); }
.hg3-ch span { position: absolute; z-index: 1; left: 10px; right: 8px; bottom: 9px; display: flex; flex-direction: column; gap: 2px; }
.hg3-ch b { font-size: 17px; } .hg3-ch small { font-size: 11.5px; opacity: .92; }
.hg-skel { height: 76px; margin-top: 12px; border-radius: 18px; background: var(--bg3); opacity: .7; animation: hgSk 1.1s ease-in-out infinite alternate; }
.hg-skel-hero { height: 214px; border-radius: 24px; margin-top: 0; }
@keyframes hgSk { from { opacity: .45; } to { opacity: .8; } }
.hg-pop { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.hg-pop button { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 14px 4px 13px; border-radius: 16px; border: 1px solid var(--bd); background: var(--bg2); color: var(--tx); font: inherit; cursor: pointer; min-width: 0; }
.hg-pop span { width: 40px; height: 40px; border-radius: 12px; display: flex; align-items: center; justify-content: center; background: rgba(var(--ac-rgb),.12); color: var(--ac); font-size: 18px; }
.hg-pop b { font-size: 13px; font-weight: 700; white-space: nowrap; }
.hg-explore { width: 100%; display: flex; align-items: center; gap: 13px; margin-top: 14px; padding: 14px 15px; text-align: left; border-radius: 18px; border: 1.5px dashed rgba(var(--ac-rgb),.5); background: rgba(var(--ac-rgb),.05); color: var(--tx); font: inherit; cursor: pointer; }
.hg-explore img { flex: none; width: 50px; height: 50px; object-fit: contain; }
.hg-explore span { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.hg-explore b { font-size: 15px; } .hg-explore small { font-size: 12.5px; color: var(--tx2); line-height: 1.45; }
.hg-explore em { font-style: normal; font-size: 22px; color: var(--tx3); }
.hg-ex-hero { display: flex; align-items: center; gap: 12px; padding: 16px 18px; border-radius: 20px; border: 1px solid var(--bd); background: linear-gradient(160deg, rgba(var(--ac-rgb),.10), var(--bg2)); }
.hg-ex-hero span { flex: 1; display: flex; flex-direction: column; gap: 6px; }
.hg-ex-hero b { font-size: 21px; } .hg-ex-hero small { font-size: 13px; color: var(--tx2); line-height: 1.55; }
.hg-ex-hero img { flex: none; width: 76px; height: 76px; object-fit: contain; }
.hg-grid { --c: var(--hg2); display: grid; grid-template-columns: 1fr; gap: 0; border-radius: 18px; border: 1px solid var(--bd); background: var(--bg2); overflow: hidden; }
.hg-g1 { --c: var(--hg1); } .hg-g2 { --c: 214,120,60; } .hg-g3 { --c: var(--hg3); } .hg-g4 { --c: 130,130,140; }
.hg-it { display: flex; align-items: center; gap: 13px; text-align: left; padding: 13px 15px; border: 0; border-bottom: 1px solid var(--bd); background: none; color: var(--tx); font: inherit; cursor: pointer; }
.hg-it:last-child { border-bottom: 0; }
.hg-it-ic { flex: none; width: 40px; height: 40px; border-radius: 12px; display: flex; align-items: center; justify-content: center; background: rgba(var(--c),.13); color: rgb(var(--c)); font-size: 18px; }
.hg-it-tx { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.hg-it-tx b { font-size: 15px; } .hg-it-tx small { font-size: 12.5px; color: var(--tx2); line-height: 1.45; }
.hg-foot { display: flex; flex-direction: column; align-items: center; gap: 12px; margin-top: 26px; }
.hg-foot button { background: none; border: 0; color: var(--tx2); font: inherit; font-size: 13.5px; text-decoration: underline; cursor: pointer; padding: 8px 12px; }
.hg-after { display: block; width: 100%; margin: 14px 0 10px; padding: 15px 16px; border: 0; border-radius: 16px; background: var(--ac); color: #fff; font: inherit; font-size: 16px; font-weight: 900; cursor: pointer; }
@media (min-width: 600px) { .hg-grid { grid-template-columns: 1fr 1fr; } .hg-it { border-right: 1px solid var(--bd); } }
`;
    document.head.appendChild(s);
  }

  return { on, render, steps, go, next, chat, afterHtml, after, pop, explore, home, skipZero, off, intro, introClose, syncNav, flowOn, jdToday, JD_N };
})();
if (typeof window !== 'undefined') window.HubGuide = HubGuide;
// 開關要在首頁第一次畫之前就定好(所以放這裡,不放頁尾):
//   ?ui=2 開、?ui=1 換回原本的面板;中文/英文介面每個瀏覽器自動換成引導版一次(2026-11-30 正式上線),
//   之後自己換回舊版就不再動。韓/越/印/泰的新字串還沒翻譯,先維持原本的面板。
(function () {
  try {
    var g = function (k) { return localStorage.getItem(k); };
    var cur = function () { var v = g('ui_hub'); if (v) return v; if (g('ui_simple') === '1') return 'simple'; return g('hub_default') || ''; };
    var toGuide = function () { if (cur() !== 'guide') { var c = cur(); if (c) localStorage.setItem('hg_prev_mode', c); localStorage.setItem('ui_hub', 'guide'); } };
    var m = new URLSearchParams(location.search).get('ui');
    if (m === '2') toGuide();
    else if (m === '1') { if (cur() === 'guide') localStorage.setItem('ui_hub', g('hg_prev_mode') || 'full'); }
    else if (!g('hg_def')) {
      var lg = (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : (g('ui_lang') || 'zh-TW');
      if (/^(zh|en)/i.test(lg)) {
        toGuide(); localStorage.setItem('hg_def', '1');
        setTimeout(function () { try { track('guide_default', { from: g('hg_prev_mode') || '' }); } catch (e) {} }, 3000);
      }
    }
  } catch (e) {}
})();
