// ========== LEARNING STATS ==========
const Stats = (() => {
  // 通用 toast(全站原本沒有實作 → showToast 呼叫全落空)。中央下方浮現、1.6 秒淡出。
  if (!window.showToast) window.showToast = function (msg) {
    try {
      var el = document.getElementById('_gToast');
      if (!el) { el = document.createElement('div'); el.id = '_gToast';
        el.style.cssText = 'position:fixed;left:50%;bottom:88px;transform:translateX(-50%) translateY(8px);z-index:100002;background:rgba(0,0,0,.82);color:#fff;padding:10px 18px;border-radius:22px;font-size:14px;font-weight:600;font-family:-apple-system,"PingFang TC",sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.28);opacity:0;transition:opacity .2s,transform .2s;pointer-events:none;max-width:80vw;text-align:center';
        document.body.appendChild(el); }
      el.textContent = msg;
      clearTimeout(el._t);
      requestAnimationFrame(function () { el.style.opacity = '1'; el.style.transform = 'translateX(-50%) translateY(0)'; });
      el._t = setTimeout(function () { el.style.opacity = '0'; el.style.transform = 'translateX(-50%) translateY(8px)'; }, 1600);
    } catch (e) {}
  };
  function getHistory() {
    try { return JSON.parse(localStorage.getItem('quiz_history')) || []; } catch(e) { return []; }
  }
  function getSRS() {
    try { return JSON.parse(localStorage.getItem('srs_data')) || {}; } catch(e) { return {}; }
  }

  function open() {
    const box = document.getElementById('quizBox');
    box.innerHTML = buildHTML(true);
    document.getElementById('quizBg').classList.add('show');
  }

  // 內嵌頁面版（用於底部「我的」tab） — 直接灌進 #mn 主內容區、無 modal
  function openProfile() {
    const mn = document.getElementById('mn');
    if (!mn) return;
    document.body.classList.add('profile-view');   // 隱藏左側單字/文法清單(在「我的」無作用)
    document.querySelectorAll('.ftb-btn').forEach(b => b.classList.remove('on'));
    const btns = document.querySelectorAll('.ftb-btn');
    if (btns[3]) btns[3].classList.add('on'); // 「我的」 is index 3
    mn.innerHTML = '<div class="pf2" style="padding:12px 12px 24px;max-width:720px;margin:0 auto">' + buildHTML(false) + '</div>';
    document.getElementById('quizBg').classList.remove('show');
    // 回頂部:從捲到下面的「學習」頁切過來時,舊 scrollY 會被夾到這頁的底 → 看起來像「跳到頁尾」
    try { window.scrollTo(0, 0); } catch (e) {}
  }

  function close() {
    document.getElementById('quizBg').classList.remove('show');
  }

  function buildProfileHero() {
    const _e = (zh, en) => (typeof enOr === 'function' ? enOr((typeof cvt==='function'?cvt(zh):zh), en) : zh);
    // 身分:登入顯示名/頭像;未登入給狸貓+登入引導
    let name = _e('日語學習者', 'Japanese learner'), photo = '', loggedIn = false, email = '';
    try {
      const u = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null;
      if (u) { loggedIn = true; name = u.displayName || (u.email || '').split('@')[0] || name; photo = u.photoURL || ''; email = u.email || ''; }
    } catch (e) {}
    // 統計:連續天數(取 streak/日曆較大者)、學習天數、今日動作
    let days = 0, daysLearned = 0, todayN = 0;
    try { if (typeof Streak !== 'undefined' && Streak.effectiveDays) days = Streak.effectiveDays(); } catch (e) {}
    try {
      if (typeof Calendar !== 'undefined' && Calendar.getLog) {
        const log = Calendar.getLog();
        Object.keys(log).forEach(k => { const d = log[k]; if ((d.vocab||0)+(d.grammar||0)+(d.quiz||0) > 0) daysLearned++; });
      }
      if (typeof Calendar !== 'undefined' && Calendar.getTodaySummary) todayN = Calendar.getTodaySummary().total || 0;
    } catch (e) {}
    // 等級與 Premium
    let lv = ''; try { lv = (localStorage.getItem('goal_level') || localStorage.getItem('lastLevel') || '').toUpperCase(); } catch (e) {}
    let prem = false;
    try { prem = !!((window.ToolQuota && ToolQuota.isPremium && ToolQuota.isPremium()) || (window.STAYJP_NATIVE && STAYJP_NATIVE.isPremium)); } catch (e) {}
    const avatar = photo
      ? `<img class="pf-ava" src="${photo}" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML='<img class=\'pf-ava\' src=\'images/mascot/tanuki-p07.png\' alt=\'\'>'">`
      : `<img class="pf-ava pf-ava-tk" src="images/mascot/tanuki-p07.png" alt="">`;
    const badges =
      (lv ? `<span class="pf-badge">${lv}</span>` : '') +
      (prem ? `<span class="pf-badge pf-prem">Premium</span>` : '') +
      (!loggedIn ? `<button class="pf-login" onclick="event.stopPropagation();handleAuth&&handleAuth()">${_e('登入同步進度', 'Sign in to sync')}</button>` : '');
    return `<style>
    .pf-hero{position:relative;overflow:hidden;display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center;padding:18px 18px 16px;margin-bottom:16px;border-radius:22px;color:#fff;cursor:pointer;
      background:linear-gradient(135deg,var(--ac),color-mix(in srgb,var(--ac) 72%,#7a2e1c));box-shadow:0 10px 26px color-mix(in srgb,var(--ac) 28%,transparent)}
    .pf-hero::before{content:"";position:absolute;right:-56px;top:-64px;width:210px;height:210px;border-radius:50%;background:rgba(255,255,255,.12)}
    .pf-hero>*{position:relative}
    .pf-ava{width:68px;height:68px;border-radius:50%;object-fit:cover;flex-shrink:0;border:3px solid rgba(255,255,255,.85);background:#fff;box-sizing:border-box}
    .pf-ava-tk{object-fit:contain;padding:6px}
    .pf-id{min-width:0}
    .pf-name{font-size:19px;font-weight:800;line-height:1.3;display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
    .pf-badge{font-size:11px;font-weight:800;color:#fff;border:1.5px solid rgba(255,255,255,.75);border-radius:999px;padding:1px 9px}
    .pf-prem{color:#5b4300;border-color:#F3D27A;background:#F3D27A}
    .pf-login{font:inherit;font-size:12.5px;font-weight:800;color:var(--ac);background:#fff;border:0;border-radius:999px;padding:5px 13px;cursor:pointer;box-shadow:0 2px 0 rgba(0,0,0,.14)}
    .pf-sub{font-size:12.5px;opacity:.9;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .pf-stats{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:4px}
    .pf-stats>div{text-align:center;padding:11px 4px 10px;border-radius:14px;background:rgba(255,255,255,.17)}
    .pf-stats b{display:flex;align-items:center;justify-content:center;gap:5px;font-size:22px;font-weight:800;line-height:1.2}
    .pf-stats span{display:block;font-size:11.5px;opacity:.92;margin-top:3px}
    </style>
    <div class="pf-hero" onclick="if(window.Streak&&Streak.showInfo)Streak.showInfo()" title="${_e('點擊看學習熱力圖','Tap for study heatmap')}">
      ${avatar}
      <div class="pf-id">
        <div class="pf-name"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${(name||'').replace(/</g,'&lt;')}</span>${badges}</div>
        ${email ? `<div class="pf-sub">${email.replace(/</g,'&lt;')}</div>` : `<div class="pf-sub">${_e('和狸太郎一起,今天也前進一點','One step forward with Tanutaro today')}</div>`}
      </div>
      <div class="pf-stats">
        <div><b><i data-ic=fire></i> ${days}</b><span>${_e('連續天數','Streak')}</span></div>
        <div><b>${daysLearned}</b><span>${_e('學習天數','Days studied')}</span></div>
        <div><b>${todayN}</b><span>${_e('今日動作','Today')}</span></div>
      </div>
    </div>`;
  }

  function buildHTML(showCloseBtn) {
    const closeBtn = showCloseBtn ? `<button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="Stats.close()"><i data-ic=x></i></button>` : '';
    // 「我的」整頁版不放標題(hero 卡已代表頁面,多一行「我的」很多餘——用戶回饋);彈窗版保留標題+關閉鈕
    let h = showCloseBtn ? `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px"><h3 style="margin:0">${t('stats_title')}</h3>${closeBtn}</div>` : '';
    // ── 個人 hero 卡(只在「我的」整頁版):狸貓頭像+名字+等級+Premium 標+三格統計 ──
    if (!showCloseBtn) h += buildProfileHero();
    // 3 個 sub-tab：學習統計（總覽+考試紀錄）/ 我的詞庫（生詞本+不熟+錯題）/ 設定
    const wqCnt = getWrongQuestions().length;
    const nbCnt = getNotebook().length;
    // 滿版分段分頁:原本是無樣式預設按鈕放橫向捲動列(連選中態都看不出、字放大更亂)。
    // 改成 flex:1 三等分填滿整列 + 選中態(對齊 JLPT 刷題 .lvtab 樣式);字級放大時
    // white-space:normal 讓文字自動換行不破版,不再擠成一團或出現橫向捲軸。
    h += `<style>
    .stat-tabs{display:flex;gap:8px;margin-bottom:16px}
    .stat-tab{flex:1;min-width:0;text-align:center;font:inherit;font-size:14px;font-weight:700;line-height:1.25;
      border:1px solid var(--bd);background:var(--bg2);color:var(--tx2);
      border-radius:999px;padding:10px 2px;cursor:pointer;white-space:normal;overflow-wrap:anywhere;box-shadow:0 3px 0 var(--bd);display:flex;align-items:center;justify-content:center;gap:5px}
    .stat-tab>i,.stat-tab em{flex:none}
    /* 2026-12-03:外語或大字時藥丸形被撐成三行很醜 → 改圓角方塊、圖示在上、字最多兩行 */
    html:not([lang^=zh]):not([lang=ja]) .stat-tab,html[data-fs=large] .stat-tab,html[data-fs=xlarge] .stat-tab{
      flex-direction:column;gap:4px;border-radius:14px;padding:9px 6px;font-size:13px;line-height:1.2;overflow-wrap:normal;word-break:normal;hyphens:auto}
    html:not([lang^=zh]):not([lang=ja]) .stat-tab>i,html[data-fs=large] .stat-tab>i,html[data-fs=xlarge] .stat-tab>i{display:block;width:18px;height:18px}
    .stat-tab em{font-style:normal;font-size:11px;font-weight:800;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--ac);color:#fff;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box}
    .stat-tab.on em{background:#fff;color:var(--ac)}
    @media (max-width:360px){.stat-tab{font-size:13px}.stat-tab>i{display:none}}
    .stat-tab.on{background:var(--ac);color:#fff;border-color:var(--ac);box-shadow:0 3px 0 color-mix(in srgb,var(--ac) 70%,#000)}
    .stat-tab:active{transform:translateY(2px);box-shadow:0 1px 0 var(--bd)}
    .pf2 .st-section{border:1px solid var(--bd);border-radius:18px;padding:16px 16px 14px;margin-bottom:14px;box-shadow:0 3px 0 var(--bd)}
    .pf2 .st-title{display:flex;align-items:center;flex-wrap:wrap;gap:9px;font-size:15.5px;font-weight:800;margin-bottom:12px}
    .pf2 .st-title>i:first-child{flex:none;width:32px;height:32px;border-radius:10px;display:inline-flex!important;align-items:center;justify-content:center;background:color-mix(in srgb,var(--ac) 12%,transparent);color:var(--ac);font-size:16px}
    .pf2 .st-title>i:first-child svg{vertical-align:0;display:block}
    .pf2 .st-empty{font-size:14px;line-height:1.7;padding:6px 0 4px}
    .pf2 .st-prog:last-child{margin-bottom:2px}
    .st-more{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;font:inherit;font-size:13.5px;font-weight:700;color:var(--tx2);background:var(--bg3);border:0;border-radius:12px;padding:11px;cursor:pointer}
    .st-more span{font-size:11px;opacity:.7}
    .st-list{margin-top:12px}
    .st-list .st-weak-item{padding:10px 0;gap:8px}
    .st-list .st-weak-item:last-child{border-bottom:0}
    .pf2 .pf-set{border:1px solid var(--bd);box-shadow:0 3px 0 var(--bd)}
    </style>`;
    h += '<div class="stat-tabs">';
    h += `<button class="stat-tab on" data-tab="stats" onclick="Stats.switchTab('stats')"><i data-ic=chart></i> 學習統計</button>`;
    h += `<button class="stat-tab" data-tab="collection" onclick="Stats.switchTab('collection')"><i data-ic=book></i> 我的詞庫</button>`;
    h += `<button class="stat-tab" data-tab="settings" onclick="Stats.switchTab('settings')"><i data-ic=settings></i> 設定</button>`;
    h += '</div>';
    h += '<div id="statContent">';
    h += buildStatsCombined();
    h += '</div>';
    if (!showCloseBtn && window.StayTWCard) h += StayTWCard.profileHtml();   // 「我的」頁底部:推薦 StayTW 給日本朋友(可略過)
    return h;
  }

  function switchTab(tab) {
    document.querySelectorAll('.stat-tab').forEach(b => {
      b.classList.toggle('on', b.dataset.tab === tab);
    });
    const c = document.getElementById('statContent');
    if (!c) return;
    if (tab === 'stats') c.innerHTML = buildStatsCombined();
    else if (tab === 'collection') c.innerHTML = buildCollectionCombined();
    else if (tab === 'settings') { c.innerHTML = buildSettings(); if (typeof window.renderSisterApps === 'function') window.renderSisterApps(); }
    try { window.scrollTo(0, 0); } catch (e) {}   // 換子分頁也回頂部,不停在上一個分頁的捲動位置
  }

  // 場次錯題回顧:點紀錄列展開(單字測驗;有跡可循,不只看分數)
  function _toggleQh(i) {
    const box = document.getElementById('qhDetail' + i);
    if (!box) return;
    if (box.style.display !== 'none') { box.style.display = 'none'; return; }
    const r = getHistory().slice(-50).reverse()[i];
    if (!r || !r.wrong || !r.wrong.length) return;
    box.innerHTML = r.wrong.map(x =>
      '<div style="display:flex;align-items:center;gap:10px;background:var(--bg2);border:1px solid var(--bd);border-radius:10px;padding:9px 12px;margin:5px 0;font-size:13px">'
      + '<button onclick="event.stopPropagation();if(typeof speak===\'function\')speak(\'' + String((window.wordSpeakKey ? wordSpeakKey(x) : '') || x.r || x.w).replace(/'/g,'') + '\')" style="border:0;background:none;cursor:pointer;font-size:15px"><i data-ic=volume></i></button>'
      + '<span><b style="font-size:15px">' + x.w + '</b>' + (x.r && x.r !== x.w ? '<span style="color:var(--ac2);margin-left:6px">' + x.r + '</span>' : '') + '<span style="color:var(--tx2);margin-left:8px">' + (typeof cvt === 'function' ? cvt(x.m || '') : (x.m || '')) + '</span></span>'
      + (x.ch ? '<span style="margin-left:auto;color:var(--wrong,#dc2626);font-size:12px">' + _en2('你答:', 'You: ') + x.ch + '</span>' : '')
      + '</div>').join('');
    box.style.display = 'block';
  }

  // 學習統計 = 總覽（成績圖 + 學習進度） + 新功能紀錄（刷題/AI 跟讀·聊聊） + 考試紀錄
  function buildStatsCombined() {
    return buildScoreChart() + buildProgress() + buildNewFeatures() + buildHistory();
  }

  // ── 新功能紀錄:JLPT 刷題 + AI 跟讀·聊聊(之前「我的」完全看不到這些,像沒在用) ──
  function _en2(zh, en) { try { return (typeof enOr === 'function') ? enOr(zh, en) : zh; } catch (e) { return zh; } }
  function buildNewFeatures() {
    let h = '';
    // JLPT 刷題/模擬考(localStorage jd_hist,同網域共享)
    try {
      const jh = JSON.parse(localStorage.getItem('jd_hist')) || [];
      if (!jh.length) {
        h += `<div class="st-section"><div class="st-title"><i data-ic=target></i> ${_en2('JLPT 刷題', 'JLPT Drills')}</div>
          <div class="st-empty">${_en2('還沒刷過題——1,668 題等你來', 'No drills yet — 1,668 questions are waiting')} <a href="jlpt-drill.html" style="color:var(--ac);font-weight:700">${_en2('去刷題 →', 'Start →')}</a></div></div>`;
      } else {
        const done = jh.reduce((a, x) => a + (x.tot || 0), 0);
        const right = jh.reduce((a, x) => a + (x.s || 0), 0);
        const acc = done ? Math.round(right / done * 100) : 0;
        const rows = jh.slice(0, 5).map(x =>
          `<div style="display:flex;justify-content:space-between;font-size:13px;padding:4px 0;border-bottom:1px solid var(--bd)">
            <span>${x.d}・${String(x.lv).toUpperCase()}・${x.t || ''}</span><span style="font-weight:700">${x.s}/${x.tot}</span></div>`).join('');
        h += `<div class="st-section"><div class="st-title"><i data-ic=target></i> ${_en2('JLPT 刷題', 'JLPT Drills')}
            <a href="jlpt-drill.html" style="float:right;font-size:12.5px;color:var(--ac);font-weight:700">${_en2('繼續刷 →', 'Continue →')}</a></div>
          <div style="font-size:13.5px;margin-bottom:6px">${_en2('累計 ' + done + ' 題・正答率 ' + acc + '%', done + ' questions · ' + acc + '% correct')}</div>
          ${rows}</div>`;
      }
    } catch (e) {}
    // AI 跟讀·聊聊(ai_usage 讀自己的;登入才有)
    h += `<div class="st-section"><div class="st-title"><i data-ic=mic></i> ${_en2('AI 跟讀 / 聊聊', 'AI Shadowing / Chat')}</div>
      <div id="stAiUsage" class="st-empty">${_en2('載入中…', 'Loading…')}</div></div>`;
    setTimeout(fillAiUsage, 50);
    return h;
  }
  function fillAiUsage() {
    const el = document.getElementById('stAiUsage');
    if (!el) return;
    try {
      const u0 = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null;
      if (!u0) { el.innerHTML = _en2('登入後可看 AI 對話/評分使用紀錄。', 'Sign in to see your AI chat & scoring records.') + ' <a href="speak-chat.html" style="color:var(--ac);font-weight:700">' + _en2('去試 AI 對話 →', 'Try AI chat →') + '</a>'; return; }
      firebase.firestore().doc('ai_usage/' + u0.uid).get().then(snap => {
        const u = snap.data() || {};
        const d = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
        const chatToday = (u.chatDay && u.chatDay.d === d) ? u.chatDay.n : 0;
        const evalToday = (u.evalDay && u.evalDay.d === d) ? u.evalDay.n : 0;
        // 累計以 Life 欄位為準(2026-08-21 起後端每次使用都 +1;admin 也記)。舊資料退回 Total 估。
        const chatAll = u.chatLife != null ? u.chatLife : ((u.chatTotal || 0) + chatToday);
        const evalAll = u.evalLife != null ? u.evalLife : ((u.evalTotal || 0) + evalToday);
        if (!chatAll && !evalAll) {
          el.innerHTML = _en2('還沒用過——AI 陪你練跟讀和對話,每句都給回饋。', 'Not yet — practice speaking with instant AI feedback.') + ' <a href="speak-chat.html" style="color:var(--ac);font-weight:700">' + _en2('去試 AI 對話 →', 'Try AI chat →') + '</a>';
          return;
        }
        el.classList.remove('st-empty');
        el.innerHTML = '<div style="font-size:13.5px;line-height:2">'
          + '<i data-ic=speak></i> ' + _en2('對話:累計 ' + chatAll + ' 場・今天 ' + chatToday, 'Chat: ' + chatAll + ' total · ' + chatToday + ' today') + '<br><i data-ic=mic></i> ' + _en2('評分:累計 ' + evalAll + ' 次・今天 ' + evalToday, 'Scoring: ' + evalAll + ' total · ' + evalToday + ' today')
          + ' <a href="speak-chat.html" style="color:var(--ac);font-weight:700;margin-left:6px">' + _en2('繼續練 →', 'Keep going →') + '</a></div>';
      }).catch(() => { el.textContent = _en2('紀錄載入失敗', 'Could not load records'); });
    } catch (e) {}
  }
  // 我的詞庫 = 生詞本 + 不熟單字 + 錯題回顧
  // 2026-11-30 Mia:詞庫不要一進來就把字全攤開(又長又亂、框裡面還要再滑一層)→ 三區預設收起,點「看全部」才展開;
  // 展開後不再用固定高度的內捲框,直接跟著整頁滑。開合只記在記憶體。
  const _colOpen = { nb: false, weak: false, wq: false };
  function _reCol() {
    const c = document.getElementById('statContent'); if (!c) return;
    const y = window.scrollY;
    c.innerHTML = buildCollectionCombined();
    try { window.scrollTo({ top: y, behavior: 'instant' }); } catch (e) { try { window.scrollTo(0, y); } catch (e2) {} }
  }
  function toggleCol(k) { _colOpen[k] = !_colOpen[k]; _reCol(); }
  function _colBtn(k, n) {
    const open = _colOpen[k];
    return `<button type="button" class="st-more" onclick="Stats.toggleCol('${k}')">${open ? _en2('收起', 'Hide') : _en2('看全部 ' + n + ' 個', 'Show all ' + n)}<span>${open ? '▴' : '▾'}</span></button>`;
  }
  function buildCollectionCombined() {
    return buildNotebook() + buildWeakWords() + buildWrongQuestions();
  }

  function buildOverview() {
    return buildScoreChart() + buildProgress();
  }

  // ── 考試紀錄 ──
  function buildHistory() {
    const hist = getHistory();
    if (!hist.length) return `<div class="st-section"><div class="st-title"><i data-ic=clipboard></i> ${t('tab_history')}</div><div class="st-empty">${t('history_empty')}</div></div>`;
    // 精簡(用戶回饋:紀錄一大串沒意義):只列最近 8 筆,上方一行彙總(總次數/平均/最佳)
    const pctsAll = hist.map(x => Math.round(x.score / x.total * 100));
    const avgAll = Math.round(pctsAll.reduce((a,b)=>a+b,0) / pctsAll.length);
    const bestAll = Math.max(...pctsAll);
    let h = `<div class="st-section"><div class="st-title"><i data-ic=clipboard></i> ${t('history_title').replace(/\s*[（(].*[）)]\s*/,'')}</div>`;
    h += `<div style="font-size:12.5px;color:var(--tx2);margin-bottom:8px">${_en2('共 '+hist.length+' 次 · 平均 '+avgAll+'% · 最佳 '+bestAll+'%','Total '+hist.length+' · avg '+avgAll+'% · best '+bestAll+'%')} <span style="color:var(--tx3)">${_en2('(只顯示最近 8 筆)','(latest 8 shown)')}</span></div>`;
    h += '<div>';
    const recent = hist.slice(-8).reverse();
    recent.forEach((r, i) => {
      const pct = Math.round(r.score / r.total * 100);
      const color = pct >= 80 ? 'var(--correct,#16a34a)' : pct >= 60 ? 'var(--ok-tx,#ca8a04)' : 'var(--wrong,#dc2626)';
      const date = new Date(r.date).toLocaleDateString('zh-TW', {month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'});
      const typeMap = {word2meaning: t('type_ja_zh'), meaning2word: t('type_zh_ja'), reading: t('type_reading'), typing: t('type_typing'), listen: _en2('聽音選意思','Listen → meaning'), cloze: _en2('例句填空','Fill in the sentence')};
      const hasW = r.wrong && r.wrong.length;
      h += '<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--bd);font-size:13px'+(hasW?';cursor:pointer':'')+'"'+(hasW?' onclick="Stats._toggleQh('+i+')"':'')+'>';
      h += '<span style="min-width:35px;font-weight:700;color:'+color+'">'+pct+'%</span>';
      h += '<span style="min-width:28px;font-size:11px;color:var(--ac2);font-weight:600">'+String(r.level||'').toUpperCase()+'</span>';
      h += '<span style="flex:1;color:var(--tx2);font-size:12px">'+(typeMap[r.type]||r.type||'')+'</span>';
      h += '<span style="font-size:11px;color:var(--tx3)">'+r.score+'/'+r.total+'</span>';
      h += '<span style="font-size:10px;color:var(--tx3)">'+date+'</span>';
      if (hasW) h += '<span style="font-size:11px;color:var(--ac)">▾'+_en2('看錯題','review')+'</span>';
      h += '</div>';
      if (hasW) h += '<div id="qhDetail'+i+'" style="display:none;padding:4px 0 10px"></div>';
    });
    h += '</div></div>';
    // 錯題重考按鈕
    h += `<button class="qstart" style="margin-top:12px" onclick="Stats.retryWrong()">${t('retry_wrong')}</button>`;
    return h;
  }

  // 錯題重考 — 從 SRS 中找答錯最多的
  // 「看字選意思」干擾項:同等級字庫 + VocabDistract(同詞性/長度相近/排除近義)。
  // 以前從 N5~N1 全部字純隨機抽 → N5 名詞配 N1 動詞的意思,一眼就刪掉(2026-10-21 用戶回饋「答案太明顯」)
  function wrongMeanings(vocab, lv, allVocab) {
    const same = (lv && typeof getVocabData === 'function') ? (getVocabData(lv) || []) : [];
    const pool = same.length >= 20 ? same : allVocab;
    if (window.VocabDistract) {
      const hit = !vocab.c && pool.find(d => d.w === vocab.w);   // 單字本的字沒帶詞性 → 從字庫補,才吃得到「同詞性」
      const r = VocabDistract.meanings(hit ? Object.assign({}, vocab, { c: hit.c }) : vocab, pool, 3); if (r.length === 3) return r;
    }
    return pool.filter(d => d.m !== vocab.m).sort(() => Math.random() - 0.5).slice(0, 3);
  }
  function retryWrong() {
    const srs = getSRS();
    const wrong = [];
    Object.entries(srs).forEach(([key, val]) => {
      if (val.reviews > 0 && val.correct < val.reviews) {
        const parts = key.split(':');
        const lv = parts[0];
        const word = parts.slice(1).join(':');
        const vocab = getVocabData(lv).find(v => v.w === word);
        if (vocab) wrong.push({ vocab, lv, wrongCount: val.reviews - val.correct });
      }
    });
    if (!wrong.length) { AppUI.alert(t('no_wrong')); return; }
    wrong.sort((a, b) => b.wrongCount - a.wrongCount);
    const picked = wrong.slice(0, 20);
    const allVocab = [...getVocabData('n5'), ...getVocabData('n4'), ...getVocabData('n3'), ...getVocabData('n2'), ...getVocabData('n1')];
    const qs = picked.map(({ vocab, lv }) => {
      const pool = wrongMeanings(vocab, lv, allVocab);
      const options = [vocab, ...pool].sort(() => Math.random() - 0.5);
      return { word: vocab, options, correctIdx: options.indexOf(vocab), level: lv };
    });
    Stats._wqState = { questions: qs, cur: 0, score: 0, results: [] };
    _renderWQ();
  }

  // ── 生詞本 ──
  function getNotebook() {
    try { return JSON.parse(localStorage.getItem('word_notebook')) || []; } catch(e) { return []; }
  }
  function saveNotebook(nb) { localStorage.setItem('word_notebook', JSON.stringify(nb)); if (typeof saveAllCloud === 'function') saveAllCloud(); }

  function addToNotebook(w, r, m, lv, silent) {
    const nb = getNotebook();
    if (nb.find(x => x.w === w && x.lv === lv)) return false; // already exists
    nb.push({ w, r, m, lv, added: new Date().toISOString() });
    saveNotebook(nb);
    if (!silent) AppUI.alert(t('added_to_notebook', { w }));   // silent=true → 由呼叫端自行用 toast 提示
    return true;
  }

  function removeFromNotebook(w, lv) {
    let nb = getNotebook();
    nb = nb.filter(x => !(x.w === w && x.lv === lv));
    saveNotebook(nb);
    _reCol();
  }

  function buildNotebook() {
    const nb = getNotebook();
    let h = `<div class="st-section"><div class="st-title"><i data-ic=bookmark></i> ${t('notebook_title')} <span style="font-weight:400;font-size:12px;color:var(--tx2)">${t('notebook_count', { n: nb.length })}</span></div>`;
    if (!nb.length) {
      h += `<div class="st-empty">${t('notebook_empty').replace(/\n/g, '<br>')}</div>`;
    } else {
      h += '<div style="display:flex;gap:8px;margin-bottom:12px">';
      h += `<button class="qstart" style="flex:1;margin-top:0" onclick="Stats.quizNotebook()">${t('notebook_quiz')}</button>`;
      h += `<button class="qclose" style="flex:1;margin-top:0" onclick="Stats.reviewNotebook()">${t('notebook_review')}</button>`;
      h += '</div>';
      h += _colBtn('nb', nb.length);
      if (_colOpen.nb) {
      h += '<div class="st-list">';
      nb.forEach(w => {
        h += '<div class="st-weak-item">';
        h += '<span class="st-weak-word">' + w.w + '</span>';
        h += '<span class="st-weak-reading">' + (w.w !== w.r ? w.r : '') + '</span>';
        h += '<span class="st-weak-meaning">' + (typeof cvt==='function'?cvt(w.m):w.m) + '</span>';
        h += '<span class="st-weak-lv">' + w.lv.toUpperCase() + '</span>';
        h += '<button style="background:none;border:none;color:var(--wrong,#dc2626);cursor:pointer;font-size:12px;padding:2px 4px" onclick="Stats.removeFromNotebook(\'' + w.w.replace(/'/g, "\\'") + '\',\'' + w.lv + '\')"><i data-ic=x></i></button>';
        h += '</div>';
      });
      h += '</div>';
      }
    }
    h += '</div>';
    return h;
  }

  function quizNotebook() {
    const nb = getNotebook();
    if (nb.length < 4) { AppUI.alert(t('notebook_min')); return; }
    const allVocab = [...getVocabData('n5'), ...getVocabData('n4'), ...getVocabData('n3'), ...getVocabData('n2'), ...getVocabData('n1')];
    const picked = [...nb].sort(() => Math.random() - 0.5).slice(0, 20);
    const qs = picked.map(item => {
      const vocab = { w: item.w, r: item.r, m: item.m, c: '' };
      const pool = wrongMeanings(vocab, item.lv, allVocab);
      const options = [vocab, ...pool].sort(() => Math.random() - 0.5);
      return { word: vocab, options, correctIdx: options.indexOf(vocab), level: item.lv };
    });
    Stats._wqState = { questions: qs, cur: 0, score: 0, results: [] };
    _renderWQ();
  }

  function reviewNotebook() {
    const nb = getNotebook();
    if (!nb.length) { (window.AppUI ? AppUI.alert : alert)(t('notebook_empty_alert')); return; }
    document.getElementById('quizBg').classList.add('show');   // 我的頁 inline → 須開 overlay 才看得到逐一複習卡
    let cur = 0;
    function renderCard() {
      const item = nb[cur];
      document.getElementById('quizBox').innerHTML = `
        <div class="qhd"><span>${t('nb_progress', { cur: cur+1, total: nb.length })}</span><button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="Stats.close()"><i data-ic=x></i></button></div>
        <div class="srs-card" onclick="this.querySelector('#nbBack').style.display='';this.querySelector('#nbFront').style.display='none'">
          <div class="srs-front" id="nbFront"><div class="qmain">${item.w}</div>${item.w!==item.r?'<div class="qsub">'+item.r+'</div>':''}<div class="srs-hint">${t('flip_hint')}</div></div>
          <div class="srs-back" id="nbBack" style="display:none"><div class="qmain">${item.w}</div>${item.w!==item.r?'<div class="qsub">'+item.r+'</div>':''}<div class="srs-meaning">${typeof cvt==='function'?cvt(item.m):item.m}</div>
            <div class="srs-btns">
              <button class="srs-btn srs-hard" onclick="event.stopPropagation();Stats._nbNext()">${t('nb_next')}</button>
              <button class="srs-btn srs-ok" onclick="event.stopPropagation();Stats.removeFromNotebook('${item.w.replace(/'/g,"\\'")}','${item.lv}');Stats._nbNext()">${t('nb_remove')}</button>
            </div>
          </div>
        </div>`;
      try { if (window.Path && Path.fullOn) Path.fullOn(); } catch (e) {}   // 2026-11-28 翻卡統一用整頁面板
    }
    Stats._nbNext = function() { cur++; if (cur >= nb.length) { open(); } else { renderCard(); } };
    renderCard();
  }

  // ── 測驗成績走勢 ──
  // 綜合成績:單字測驗 + JLPT 刷題 + 快速小考 三源合併(用戶回饋:舊圖只吃單字測驗,新功能沒進來)
  function getAllScores() {
    const out = [];
    try { (getHistory()||[]).forEach(x => { if (x.total) out.push({ date: x.date, score: x.score, total: x.total, kind: _en2('單字測驗','Vocab quiz') }); }); } catch(e){}
    try { (JSON.parse(localStorage.getItem('jd_hist'))||[]).forEach(x => { if (x.tot) out.push({ date: x.d, score: x.s, total: x.tot, kind: _en2('JLPT 刷題','Drills') + (x.lv ? ' '+String(x.lv).toUpperCase() : '') }); }); } catch(e){}
    try { (JSON.parse(localStorage.getItem('mock_exam_history'))||[]).forEach(x => { if (x.totalQuestions) out.push({ date: x.date, score: x.totalScore, total: x.totalQuestions, kind: _en2('快速小考','Quick test') + (x.level ? ' '+String(x.level).toUpperCase() : '') }); }); } catch(e){}
    out.sort((a,b) => new Date(a.date||0) - new Date(b.date||0));
    return out;
  }
  function buildScoreChart() {
    const hist = getAllScores();
    if (!hist.length) return `<div class="st-section"><div class="st-title"><i data-ic=chart></i> ${t('score_title')}</div><div class="st-empty">${t('score_empty')}</div></div>`;

    const last20 = hist.slice(-20);
    const pcts = last20.map(h => Math.round(h.score / h.total * 100));
    const avg = Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length);
    const max = Math.max(...pcts);
    const recent = pcts[pcts.length - 1];

    // SVG 折線圖 — 用 HTML 包 SVG，避免 viewBox 拉伸時字體變超大
    const minPct = Math.min(...pcts);
    const maxPct = Math.max(...pcts);
    const baseline = Math.max(0, minPct - 5);
    const top = Math.min(100, maxPct + 2);
    const range = Math.max(top - baseline, 1);
    const lastP = pcts[pcts.length - 1];
    const lineColor = lastP >= 80 ? '#16a34a' : lastP >= 60 ? '#ca8a04' : '#dc2626';
    // SVG line in non-uniform stretch space
    const W = 100, H = 100;
    const n = pcts.length;
    const xStep = n > 1 ? W / (n - 1) : 0;
    const pts = pcts.map((p, i) => {
      const x = i * xStep;
      const y = H - ((p - baseline) / range) * H;
      return { x, y, p, item: last20[i] };
    });
    const pointsStr = pts.map(o => `${o.x.toFixed(2)},${o.y.toFixed(2)}`).join(' ');
    // 面積填色路徑：折線 + 底部閉合
    const areaPath = `M0,${H} L${pointsStr.split(' ').join(' L')} L${W},${H} Z`;
    // SVG 只畫線跟面積。圓點改用 HTML div 絕對定位、避免 SVG 拉伸變橢圓
    const dotsHtml = pts.map(o => {
      const color = o.p >= 80 ? '#16a34a' : o.p >= 60 ? '#ca8a04' : '#dc2626';
      const date = new Date(o.item.date).toLocaleDateString('zh-TW', {month:'numeric',day:'numeric'});
      return `<div style="position:absolute;left:${o.x}%;top:${o.y}%;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:#fff;border:1.5px solid ${color};box-sizing:border-box" title="${date} ${o.item.kind||''} ${o.p}%"></div>`;
    }).join('');
    const bars = `
      <div style="position:relative;height:130px;margin:8px 0 4px;padding-right:36px">
        <div style="position:absolute;left:0;right:36px;top:0;bottom:0">
          <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;height:100%;display:block">
            <defs><linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${lineColor}" stop-opacity="0.18"/>
              <stop offset="100%" stop-color="${lineColor}" stop-opacity="0"/>
            </linearGradient></defs>
            <line x1="0" y1="0" x2="${W}" y2="0" stroke="var(--bd)" stroke-width="0.4" vector-effect="non-scaling-stroke"/>
            <line x1="0" y1="${H/2}" x2="${W}" y2="${H/2}" stroke="var(--bd)" stroke-width="0.4" vector-effect="non-scaling-stroke"/>
            <line x1="0" y1="${H}" x2="${W}" y2="${H}" stroke="var(--bd)" stroke-width="0.4" vector-effect="non-scaling-stroke"/>
            <path d="${areaPath}" fill="url(#scoreGrad)"/>
            <polyline points="${pointsStr}" fill="none" stroke="${lineColor}" stroke-width="1.4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
          </svg>
          ${dotsHtml}
        </div>
        <div style="position:absolute;right:0;top:-6px;font-size:11px;color:var(--tx3);line-height:1">${top}%</div>
        <div style="position:absolute;right:0;top:calc(50% - 6px);font-size:11px;color:var(--tx3);line-height:1">${Math.round((top+baseline)/2)}%</div>
        <div style="position:absolute;right:0;bottom:-6px;font-size:11px;color:var(--tx3);line-height:1">${baseline}%</div>
      </div>`;

    return `<div class="st-section"><div class="st-title"><i data-ic=chart></i> ${t('score_title')}</div>${bars}` +
      `<div class="st-row"><span>${t('score_recent', { n: recent })}</span><span>${t('score_avg', { n: avg })}</span><span>${t('score_high', { n: max })}</span><span>${t('score_total', { n: hist.length })}</span></div></div>`;
  }

  // ── 學習進度 ──
  function buildProgress() {
    const srs = getSRS();
    const levels = ['n5', 'n4', 'n3', 'n2', 'n1'];
    let h = `<div class="st-section"><div class="st-title"><i data-ic=flag></i> ${t('progress_title')}</div>`;

    levels.forEach(lv => {
      const total = getVocabData(lv).length;
      if (!total) return;
      const entries = Object.entries(srs).filter(([k]) => k.startsWith(lv + ':'));
      const learned = entries.length;
      const mastered = entries.filter(([, v]) => v.interval >= 21).length;
      const learning = entries.filter(([, v]) => v.interval > 0 && v.interval < 21).length;
      const pct = total ? Math.round(learned / total * 100) : 0;
      const masteredPct = total ? Math.round(mastered / total * 100) : 0;

      h += '<div class="st-prog">' +
        '<div class="st-prog-hd"><span class="st-prog-lv">' + lv.toUpperCase() + '</span>' +
        '<span class="st-prog-num">' + learned + ' / ' + total + '</span></div>' +
        '<div class="st-prog-bar"><div class="st-prog-fill st-prog-mastered" style="width:' + masteredPct + '%"></div>' +
        '<div class="st-prog-fill st-prog-learning" style="width:' + (pct - masteredPct) + '%"></div></div>' +
        '<div class="st-prog-legend">' +
        `<span class="st-leg"><span class="st-dot st-dot-mastered"></span>${t('mastered', { n: mastered })}</span>` +
        `<span class="st-leg"><span class="st-dot st-dot-learning"></span>${t('learning', { n: learning })}</span>` +
        `<span class="st-leg"><span class="st-dot st-dot-new"></span>${t('unlearned', { n: total - learned })}</span>` +
        '</div></div>';
    });

    if (h.indexOf('st-prog') < 0) {
      h += '<div class="st-empty">' + _en2('載入中…', 'Loading…') + '</div>';
      if (!buildProgress._t) buildProgress._t = setTimeout(function () {
        buildProgress._t = 0;
        var on = document.querySelector('.stat-tab.on');
        if (on && on.dataset.tab === 'stats' && document.getElementById('statContent')) switchTab('stats');
      }, 1500);
    }
    h += '</div>';
    return h;
  }

  // ── 弱點單字 ──
  function buildWeakWords() {
    const srs = getSRS();
    const weak = [];

    Object.entries(srs).forEach(([key, val]) => {
      if (val.reviews >= 2) {
        const rate = Math.round(val.correct / val.reviews * 100);
        if (rate < 70) {
          const parts = key.split(':');
          const lv = parts[0];
          const word = parts.slice(1).join(':');
          const vocab = getVocabData(lv).find(v => v.w === word);
          if (vocab) weak.push({ ...vocab, level: lv, rate, reviews: val.reviews });
        }
      }
    });

    weak.sort((a, b) => a.rate - b.rate);
    const top20 = weak.slice(0, 20);

    if (!top20.length) {
      return `<div class="st-section"><div class="st-title"><i data-ic=bolt></i> ${t('weak_title')}</div>` +
        `<div class="st-empty">${t('weak_empty')}</div></div>`;
    }

    let h = `<div class="st-section"><div class="st-title"><i data-ic=bolt></i> ${t('weak_title')} <span style="font-weight:400;font-size:12px;color:#64748B">${t('weak_subtitle')}</span></div>`;
    if (weak.length > 0) {
      h += `<button class="qstart" style="margin:0 0 12px" onclick="Stats.quizWeak()">${t('weak_quiz', { n: Math.min(weak.length, 20) })}</button>`;
    }
    h += _colBtn('weak', top20.length);
    if (_colOpen.weak) {
    h += '<div class="st-list">';
    top20.forEach(w => {
      const rateColor = w.rate < 40 ? '#dc2626' : '#ca8a04';
      h += '<div class="st-weak-item">' +
        '<span class="st-weak-word">' + w.w + '</span>' +
        '<span class="st-weak-reading">' + (w.w !== w.r ? w.r : '') + '</span>' +
        '<span class="st-weak-meaning">' + (typeof cvt==='function'?cvt(w.m):w.m) + '</span>' +
        '<span class="st-weak-rate" style="color:' + rateColor + '">' + w.rate + '%</span>' +
        '<span class="st-weak-lv">' + w.level.toUpperCase() + '</span></div>';
    });
    h += '</div>';
    }
    h += '</div>';
    return h;
  }

  // 弱點測驗
  function quizWeak() {
    const srs = getSRS();
    const weak = [];
    Object.entries(srs).forEach(([key, val]) => {
      if (val.reviews >= 1) {
        const rate = val.reviews > 0 ? val.correct / val.reviews : 0;
        if (rate < 0.7) {
          const parts = key.split(':');
          const lv = parts[0];
          const word = parts.slice(1).join(':');
          const vocab = getVocabData(lv).find(v => v.w === word);
          if (vocab) weak.push({ vocab, lv });
        }
      }
    });
    if (!weak.length) { AppUI.alert(t('weak_none')); return; }

    close();
    const count = Math.min(weak.length, 20);
    const picked = weak.sort(() => Math.random() - 0.5).slice(0, count);
    const allVocab = [...getVocabData('n5'), ...getVocabData('n4'), ...getVocabData('n3'), ...getVocabData('n2'), ...getVocabData('n1')];
    const qs = picked.map(({ vocab, lv }) => {
      const pool = wrongMeanings(vocab, lv, allVocab);
      const options = [vocab, ...pool].sort(() => Math.random() - 0.5);
      return { word: vocab, options, correctIdx: options.indexOf(vocab), level: lv };
    });

    Stats._wqState = { questions: qs, cur: 0, score: 0, results: [] };
    document.getElementById('quizBg').classList.add('show');
    _renderWQ();
  }

  // 做題規則(Mia):點選項只是選取 → 按「送出」才判 → 顯示詳解(含你選的那個是什麼)→ 自己按「下一題」。
  // 2026-11-30 以前這裡答完 0.5～1 秒就自動跳下一題,答錯根本來不及看(Mia:錯了要停在原本畫面)。
  // 錯題重考、生詞本測驗、弱點測驗共用這一組。
  function _selCss() {
    if (document.getElementById('qSelCssStats')) return;
    const st = document.createElement('style'); st.id = 'qSelCssStats';
    st.textContent = '.qopt.qsel{border-color:var(--ac);background:var(--soft,var(--bg3));box-shadow:0 0 0 2px var(--ac) inset;font-weight:700}'
      + '#qSubmit{margin-top:14px}#qSubmit:disabled{opacity:.4!important;cursor:default}'
      + '.q-why{margin-top:12px;padding:11px 14px;border-radius:10px;border:1px solid var(--wrong-bd);background:var(--wrong-bg);color:var(--wrong-tx);font-size:13.5px;line-height:1.7;text-align:left}';
    document.head.appendChild(st);
  }
  function _renderWQ() {
    // 我的頁是 inline 渲染(會隱藏 quizBg),這裡務必把測驗 overlay 打開,否則寫進 quizBox 卻看不到 = 沒反應
    document.getElementById('quizBg').classList.add('show');
    _selCss();
    const s = Stats._wqState;
    s.pick = null; s.judged = false;
    const q = s.questions[s.cur];
    document.getElementById('quizBox').innerHTML = `
      <div class="qhd"><span>${t('weak_progress', { cur: s.cur+1, total: s.questions.length })}</span><span>${t('quiz_score', { n: s.score })}</span><button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="document.getElementById('quizBg').classList.remove('show')"><i data-ic=x></i></button></div>
      <div class="qprompt"><div class="qmain">${q.word.r || q.word.w}</div></div>
      <div id="qDunno" hidden></div>
      <div class="qopts">${q.options.map((o, i) => '<button class="qopt" onclick="Stats._pickWeak(' + i + ')">' + (typeof cvt==='function'?cvt(o.m):o.m) + '</button>').join('')}</div>
      <button class="qstart" id="qSubmit" disabled onclick="Stats._answerWeak()">${t('ty_submit')}</button>
      <div id="wkAfter"></div>`;
    try { if (window.Path && Path.fullOn) Path.fullOn(); } catch (e) {}
  }
  function _pickWeak(i) {
    const s = Stats._wqState; if (!s || s.judged) return;
    s.pick = i;
    document.querySelectorAll('#quizBox .qopt').forEach((b, k) => b.classList.toggle('qsel', k === i));
    const sb = document.getElementById('qSubmit'); if (sb) sb.disabled = false;
  }

  function _answerWeak() {
    const s = Stats._wqState;
    if (!s || s.judged || s.pick == null) return;
    const idx = s.pick; s.judged = true;
    const q = s.questions[s.cur];
    try { if (q.word && typeof speak === 'function') speak(q.word.w); } catch (e) {}   // 答題即唸,字+聲同時加深
    const correct = idx === q.correctIdx;
    if (correct) s.score++;
    s.results.push({ word: q.word, correct, chosenIdx: idx, correctIdx: q.correctIdx, options: q.options });
    if (typeof SRS !== 'undefined' && SRS.record) SRS.record(q.level, q.word.w, correct);
    if (!correct) { try { addToNotebook(q.word.w, q.word.r, q.word.m, q.level, true); } catch (e) {} }   // 答錯進生詞本(不跳視窗)

    const opts = document.querySelectorAll('#quizBox .qopt');
    opts.forEach((b, i) => { b.disabled = true; b.classList.remove('qsel'); if (i === q.correctIdx) b.classList.add('qcorrect'); if (i === idx && !correct) b.classList.add('qwrong'); });
    const sb = document.getElementById('qSubmit'); if (sb) sb.remove();

    const cv = x => (typeof cvt === 'function' ? cvt(x || '') : (x || ''));
    const full = w => w.w + (w.r && w.r !== w.w ? '（' + w.r + '）' : '');
    const ch = q.options[idx] || {};
    const why = correct ? '' : `<div class="q-why"><i data-ic=x></i> ${_en2('你選的「' + cv(ch.m) + '」是「' + full(ch) + '」的意思。', 'You chose the meaning of ' + full(ch) + '.')}</div>`;
    const ex = q.word.ex && q.word.ex.j ? `<div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--bd);font-size:14px;line-height:1.7">${q.word.ex.j}${q.word.ex.z ? `<div style="font-size:12px;color:var(--tx2);margin-top:3px">${cv(q.word.ex.z)}</div>` : ''}</div>` : '';
    const last = s.cur + 1 >= s.questions.length;
    const after = document.getElementById('wkAfter');
    after.innerHTML = why
      + `<div style="margin-top:12px;padding:12px 14px;background:var(--bg3);border-radius:10px;border:1px solid var(--bd);text-align:left">
          <div style="font-size:15px;font-weight:700;color:var(--tx)">${full(q.word)}</div>
          <div style="font-size:13px;color:var(--tx2);margin-top:3px">${cv(q.word.m)}</div>${ex}</div>`
      + `<button class="qstart" id="wkNext" style="margin-top:12px">${last ? _en2('看結果 →', 'Results →') : _en2('下一題 →', 'Next →')}</button>`;
    // 送出那一下別順勢按到剛出現的「下一題」
    const nb = document.getElementById('wkNext');
    setTimeout(() => { if (nb) nb.onclick = _nextWeak; }, 350);
    try { after.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
  }
  function _nextWeak() {
    const s = Stats._wqState; if (!s) return;
      s.cur++;
      if (s.cur >= s.questions.length) {
        const pct = Math.round(s.score / s.questions.length * 100);
        document.getElementById('quizBox').innerHTML = `
          <h3>${t('weak_result')}</h3>
          <div class="qscore ${pct>=80?'good':pct>=60?'ok':'bad'}">${s.score} / ${s.questions.length}（${pct}%）</div>
          <div class="qresults">${s.results.map(r => r.correct
            ? '<div class="qr ok"><span class="qrc"><i data-ic=check></i></span> '+r.word.w+' — '+r.word.m+'</div>'
            : `<div class="qr ng"><span class="qrc"><i data-ic=x></i></span> ${r.word.w} — ${t('quiz_you_chose', { chose: r.options[r.chosenIdx].m, correct: r.word.m })}</div>`
          ).join('')}</div>
          <div class="qactions"><button class="qstart" onclick="Stats.quizWeak()">${t('try_again')}</button><button class="qclose" onclick="Stats.open()">${t('back_to_stats')}</button></div>`;
      } else {
        _renderWQ();
      }
  }

  // ── 設定 tab（統一設定中心：字級/主題/語速/程度目標/提醒 全集中此處，原位置也保留）──
  function _lsGet(k, d){ try { return localStorage.getItem(k) || d; } catch(e){ return d; } }
  function buildSettings() {
    const curSpeed = (typeof getTtsSpeed === 'function' ? getTtsSpeed() : 1).toFixed(2).replace(/\.?0+$/, '');
    const speedVal = typeof getTtsSpeed === 'function' ? getTtsSpeed() : 1;
    const fs = _lsGet('fontSize','normal');
    const isDark = (typeof document!=='undefined') && document.documentElement.getAttribute('data-theme')==='dark';
    const base = _lsGet('base_level','none'), goal = _lsGet('goal_level','');
    const exam = _lsGet('exam_date','');
    const isApp = !!(window.STAYJP_NATIVE && window.STAYJP_NATIVE.isNativeApp);
    const rmOn = _lsGet('reminder_time_pref','');
    const fab = _lsGet('fab_mode','all');   // 右下角浮動按鈕:all / top(只留回頂端)/ none
    const box = 'background:var(--bg2);border:1px solid var(--bd);box-shadow:0 3px 0 var(--bd);border-radius:18px;padding:16px;margin-bottom:14px';
    const seg = 'display:flex;gap:6px;flex-wrap:wrap';
    // 2026-11-30 Mia 截圖「破版了」:五顆級數在手機上排成 4+1(最後一顆自己佔一整排),日期四顆擠一排字頂到邊框。
    // 固定欄數的格子:五顆級數一排五等分;日期兩欄(2×2),字不換行。
    const seg5 = 'display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px';
    const seg3 = 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px';   // 三顆固定一排三等分,字長就在格子裡換行(不會 2+1 落單)
    const chip3 = (on)=>chip(on).replace('flex:1 1 auto;min-width:72px;','min-width:0;min-height:40px;').replace('padding:9px 10px','padding:8px 4px');
    const seg2 = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px';
    const chipG = (on)=>chip(on).replace('flex:1 1 auto;min-width:72px;max-width:100%;overflow-wrap:anywhere;line-height:1.3;','min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:40px;').replace('padding:9px 10px','padding:9px 4px');
    window.__repDraw = () => { const b = document.getElementById('ttsRepBox'); if (b && window.TtsRepeat) { b.innerHTML = _repRow(seg5, chipG); try { if (window.Icons && Icons.apply) Icons.apply(b); } catch (e) {} } };
    const chip = (on)=>'flex:1 1 auto;min-width:72px;max-width:100%;overflow-wrap:anywhere;line-height:1.3;text-align:center;padding:9px 10px;border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;border:1px solid '+(on?'var(--ac)':'var(--bd)')+';background:'+(on?'var(--ac)':'transparent')+';color:'+(on?'#fff':'var(--tx)');
    const LVN=['none','n5','n4','n3','n2'], LVL={none:'零基礎',n5:'N5',n4:'N4',n3:'N3',n2:'N2'};
    const GLN=['n5','n4','n3','n2','n1'];
    return `
      <div style="${box}">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px"><span style="font-size:16px"><i data-ic=book></i></span><span style="font-weight:600;color:var(--tx)">文字大小</span></div>
        <div style="${seg}">
          ${FS_OPTS.map(o=>`<button style="${chip(fs===o.k).replace('min-width:72px;','min-width:0;flex-basis:0;white-space:nowrap;').replace('padding:9px 10px','padding:9px 0').replace('font-size:13px','font-size:12.5px;letter-spacing:-.3px')}" onclick="Stats._setFont('${o.k}',this)">${o.n}</button>`).join('')}
        </div>
      </div>
      <div style="${box}">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px"><span style="font-size:16px"><i data-ic=moon></i></span><span style="font-weight:600;color:var(--tx)">主題</span></div>
        <div style="${seg}">
          <button style="${chip(!isDark)}" onclick="Stats._setTheme('light',this)"><i data-ic=sun></i> 淺色</button>
          <button style="${chip(isDark)}" onclick="Stats._setTheme('dark',this)"><i data-ic=moon></i> 深色</button>
        </div>
      </div>
      <div style="${box}">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><span style="font-size:16px"><i data-ic=chat></i></span><span style="font-weight:600;color:var(--tx)">右下角浮動按鈕</span></div>
        <div style="font-size:12px;color:var(--tx2);margin-bottom:10px">擋到畫面的話可以收起來。收起後，點單字或例句旁的「問小狸」、「更多」選單一樣能找到小狸助教。</div>
        <div style="${seg3}">
          <button style="${chip3(fab==='all')}" onclick="Stats._setFab('all',this)">全部顯示</button>
          <button style="${chip3(fab==='top')}" onclick="Stats._setFab('top',this)">只留回頂端</button>
          <button style="${chip3(fab==='none')}" onclick="Stats._setFab('none',this)">全部收起</button>
        </div>
      </div>
      ${(window.StudyPlan && StudyPlan.voiceRows) ? `<div style="${box}">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><span style="font-size:16px"><i data-ic=headphones></i></span><span style="font-weight:600;color:var(--tx)">朗讀聲音</span></div>
        <div style="font-size:12px;color:var(--tx2);margin-bottom:10px">單字、例句、聽力、文章全站一起換。Premium 可用自然語音；免費版每天可試聽 ${window.TTS_G_FREE_PER_DAY || 20} 句。</div>
        ${StudyPlan.voiceRows()}
      </div>` : ''}
      <div style="${box}">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">
          <span style="font-size:16px"><i data-ic=volume></i></span><span style="font-weight:600;color:var(--tx)">語速</span>
          <span style="margin-left:auto;font-variant-numeric:tabular-nums;color:var(--ac);font-weight:600" id="ttsSpeedLabel">${curSpeed}x</span>
        </div>
        <input type="range" id="ttsSpeedSlider" min="0.5" max="1.5" step="0.05" value="${speedVal}" style="width:100%;display:block" oninput="setTtsSpeed(this.value)">
        <div style="display:flex;justify-content:space-between;font-size:10px;color:var(--tx3);margin-top:4px"><span>0.5x 慢</span><span>1.0x 標準</span><span>1.5x 快</span></div>
      </div>
      ${window.TtsRepeat ? `<div style="${box}" id="ttsRepBox" data-nolang>${_repRow(seg5, chipG)}</div>` : ''}
      <div style="${box}">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><span style="font-size:16px"><i data-ic=target></i></span><span style="font-weight:600;color:var(--tx)">我的程度</span></div>
        <div style="font-size:12px;color:var(--tx2);margin-bottom:10px">背單字會跳過你已學完的級數 · <button type="button" style="font:inherit;font-size:12px;font-weight:700;color:var(--ac);background:none;border:0;padding:5px 0;margin:-5px 0;cursor:pointer;text-decoration:underline" onclick="if(window.Placement)Placement.start()">不確定?3 分鐘測一下</button></div>
        <div style="${seg5.replace('repeat(5,','repeat(4,')}">${LVN.map(k=>`<button style="${chipG(base===k)}${k==='none'?';grid-column:1/-1':''}" onclick="Stats._setLevel('base','${k}',this)">${LVL[k]}</button>`).join('')}</div>
        <div style="display:flex;align-items:center;gap:8px;margin:14px 0 10px"><span style="font-size:16px"><i data-ic=flag></i></span><span style="font-weight:600;color:var(--tx)">目標考級</span></div>
        <div style="${seg5}">${GLN.map(k=>`<button style="${chipG(goal===k)}" onclick="Stats._setLevel('goal','${k}',this)">${k.toUpperCase()}</button>`).join('')}</div>
        <div style="display:flex;align-items:center;gap:8px;margin:16px 0 6px"><span style="font-size:16px"><i data-ic=calendar></i></span><span style="font-weight:600;color:var(--tx)">JLPT 考試日</span></div>
        <div id="setExamInfo" style="font-size:13px;color:var(--tx2);margin-bottom:10px">${_examInfoHtml()}</div>
        <div style="${seg2}">${_examOpts().map(o=>`<button style="${chipG(exam===o.iso)}" onclick="Stats._setExam('${o.iso}',this)">${o.label}</button>`).join('')}<button style="${chipG(!exam)}" onclick="Stats._setExam('',this)">不設定</button></div>
        <div style="display:flex;align-items:center;gap:10px;margin-top:12px;font-size:13px;color:var(--tx2)"><span>自訂日期</span><input type="date" id="setExamCustom" value="${exam}" onchange="Stats._setExam(this.value,null)" style="flex:1;min-width:0;padding:8px 10px;border-radius:10px;border:1px solid var(--bd);background:var(--bg);color:var(--tx);font:inherit"></div>
        ${_wtOK() ? `<button type="button" data-nolang onclick="Stats._wtHow()" style="display:flex;align-items:center;gap:8px;width:100%;margin-top:12px;padding:11px 13px;border-radius:10px;border:1px dashed var(--ac);background:transparent;color:var(--ac);font:inherit;font-size:13px;font-weight:700;text-align:left;cursor:pointer"><i data-ic=calendar></i><span style="flex:1">${_esc(_wt('examCta'))}</span><span>›</span></button>` : ''}
      </div>
      ${isApp ? `<div style="${box}">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><span style="font-size:16px"><i data-ic=clock></i></span><span style="font-weight:600;color:var(--tx)">每日提醒</span>${rmOn?`<span style="margin-left:auto;font-size:12px;color:var(--ac);font-weight:600">已開 ${rmOn}</span>`:''}</div>
        <div style="display:flex;align-items:center;gap:10px">
          <input type="time" id="setRmTime" value="${rmOn||'20:00'}" style="font-size:17px;padding:7px 10px;border:1px solid var(--bd);border-radius:10px;background:var(--bg);color:var(--tx)">
          <button style="flex:1;padding:9px;border-radius:10px;border:none;background:var(--ac);color:#fff;font-weight:700;cursor:pointer" onclick="Stats._setReminder()">${rmOn?'更新提醒':'開啟提醒'}</button>
          ${rmOn?`<button style="padding:9px 12px;border-radius:10px;border:1px solid var(--bd);background:transparent;color:var(--tx2);cursor:pointer" onclick="Stats._clearReminder()">關閉</button>`:''}
        </div>
      </div>` : ''}
      ${_wtOK() ? `<div id="setWidgetSec" data-nolang style="${box}">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><span style="font-size:16px"><i data-ic=grid></i></span><span style="font-weight:600;color:var(--tx)">${_esc(_wt('title'))}</span></div>
        <div style="font-size:12.5px;color:var(--tx2);line-height:1.6;margin-bottom:12px">${_esc(_wt('sub'))}</div>
        ${_wtLvOK() ? _wtLvHtml() : ''}
        <button type="button" onclick="Stats._wtHow()" style="width:100%;padding:10px;border-radius:10px;border:none;background:var(--ac);color:#fff;font:inherit;font-weight:700;cursor:pointer">${_esc(_wt('btn'))}</button>
      </div>` : ''}
      <a href="account.html" style="display:flex;align-items:center;gap:12px;padding:14px 16px;background:var(--bg2);border:1px solid var(--bd);box-shadow:0 3px 0 var(--bd);border-radius:16px;color:var(--tx);text-decoration:none;margin-bottom:12px">
        <span style="font-size:20px"><i data-ic=user></i></span><div style="flex:1"><div style="font-weight:600">我的帳號</div><div style="font-size:12px;color:var(--tx2);margin-top:2px">訂閱・登入・推薦碼</div></div><span style="color:var(--tx3)">›</span>
      </a>
      <div id="sisterSet" class="sis-set" hidden></div>
      ${_OLD_SETTINGS_TAIL}
      <a href="howto.html" style="display:flex;align-items:center;gap:12px;padding:14px 16px;background:var(--bg2);border:1px solid var(--bd);box-shadow:0 3px 0 var(--bd);border-radius:16px;color:var(--tx);text-decoration:none;margin-top:12px">
        <span style="font-size:20px"><i data-ic=book></i></span>
        <div style="flex:1"><div style="font-weight:600">使用教學</div><div style="font-size:12px;color:var(--tx2);margin-top:2px">全部功能怎麼用，一頁看完</div></div><span style="color:var(--tx3)">›</span>
      </a>
      <button type="button" onclick="if(window.resetAllProgress)resetAllProgress()" style="display:flex;align-items:center;gap:12px;width:100%;text-align:left;font:inherit;padding:14px 16px;background:var(--bg2);border:1px solid var(--bd);box-shadow:0 3px 0 var(--bd);border-radius:16px;color:var(--tx);cursor:pointer;margin-top:12px">
        <span style="font-size:20px;color:var(--wrong,#dc2626)"><i data-ic=refresh></i></span>
        <div style="flex:1"><div style="font-weight:600;color:var(--wrong,#dc2626)">清除學習紀錄</div><div style="font-size:12px;color:var(--tx2);margin-top:2px">進度全部歸零、從頭開始（設定與訂閱會保留）</div></div><span style="color:var(--tx3)">›</span>
      </button>`;
  }
  const FS_OPTS = [{k:'normal',n:'標準 A'},{k:'large',n:'大 A+'},{k:'xlarge',n:'特大 A++'}];
  const _OLD_SETTINGS_TAIL = `
      <a href="contact.html" style="display:flex;align-items:center;gap:12px;padding:14px 16px;background:var(--bg2);border:1px solid var(--bd);box-shadow:0 3px 0 var(--bd);border-radius:16px;color:var(--tx);text-decoration:none">
        <span style="font-size:20px"><i data-ic=chat></i></span>
        <div style="flex:1"><div style="font-weight:600">意見回饋 / 回報錯誤</div><div style="font-size:12px;color:var(--tx2);margin-top:2px">內容有誤或想提建議都歡迎</div></div><span style="color:var(--tx3)">›</span>
      </a>`
  // 設定中心的 setter：呼叫既有全域函數(維持與 header/原位置同一套狀態),改完就地重畫設定 tab
  // 就地把選取樣式套到這顆、同組其他顆還原(不整頁重畫→不跳走、不丟捲動位置,可連續設定多項)
  function _markChip(el){ if(!el||!el.parentNode)return; [...el.parentNode.children].forEach(b=>{ b.style.border='1px solid var(--bd)'; b.style.background='transparent'; b.style.color='var(--tx)'; }); el.style.border='1px solid var(--ac)'; el.style.background='var(--ac)'; el.style.color='#fff'; }
  function _setFont(k,el){ try{ localStorage.setItem('fontSize',k); }catch(e){} if(typeof applyFontSize==='function')applyFontSize(); _markChip(el); if(typeof showToast==='function')showToast('文字大小已更新'); }
  // 按喇叭重複播放(文字用 app.html 的 TtsRepeat.tx,七語自帶,所以整塊 data-nolang 不進自動翻譯)
  function _repRow(seg5, chipG){
    const R = window.TtsRepeat, n = R.get();
    return `<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><span style="font-size:16px"><i data-ic=refresh></i></span><span style="font-weight:600;color:var(--tx)">${_esc(R.tx('label'))}</span></div>
        <div style="${seg5.replace('repeat(5,','repeat(3,')}">${R.opts.map(v=>`<button style="${chipG(n===v)}" onclick="TtsRepeat.set(${v})">${_esc(v ? R.tx('t').replace('{n}', v) : R.tx('inf'))}</button>`).join('')}</div>
        <div style="font-size:12px;color:var(--tx2);line-height:1.6;margin-top:10px">${_esc(R.tx('note'))}</div>`;
  }
  function _setFab(k,el){ try{ localStorage.setItem('fab_mode',k); }catch(e){} if(typeof applyFabMode==='function')applyFabMode(); _markChip(el); if(typeof showToast==='function')showToast('已更新'); }
  function _setTheme(mode,el){ const isDark=document.documentElement.getAttribute('data-theme')==='dark'; if((mode==='dark')!==isDark && typeof toggleTheme==='function') toggleTheme(); _markChip(el); if(typeof showToast==='function')showToast('主題已切換'); }
  function _setLevel(kind,v,el){ try{ localStorage.setItem(kind==='base'?'base_level':'goal_level', v); }catch(e){} if(typeof saveAllCloud==='function')saveAllCloud(); _markChip(el); if(typeof showToast==='function')showToast(kind==='base'?'程度已更新':'目標考級已更新'); }
  // ── JLPT 考試日(2026-11-25):以前只有新手引導能填,之後沒地方改。這裡設定後 iOS 桌面小工具「JLPT 倒數」也讀這個值。
  // JLPT 每年 7 月、12 月的第一個星期日;日期用本地年月日組字串(toISOString 在台灣會退一天)。
  function _examOpts(){
    const iso = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    const today = new Date(); today.setHours(0,0,0,0);
    const out = []; let y = today.getFullYear();
    while (out.length < 3) {
      [7, 12].forEach(m => { if (out.length >= 3) return; let d = null; for (let day = 1; day <= 7; day++) { const t = new Date(y, m-1, day); if (t.getDay() === 0) { d = t; break; } } if (d && d >= today) out.push({ iso: iso(d), label: iso(d).replace(/-/g,'/') }); });
      y++;
    }
    return out;
  }
  function _examDays(){
    const v = _lsGet('exam_date',''); if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
    const p = v.split('-').map(Number); const d = new Date(p[0], p[1]-1, p[2]); const t = new Date(); t.setHours(0,0,0,0);
    return Math.round((d - t) / 86400000);
  }
  function _examInfoHtml(){
    const n = _examDays();
    if (n === null) return '<span>還沒設定考試日</span>';
    if (n < 0) return '<span>考試日已過,選下一場吧</span>';
    if (n === 0) return '<span>就是今天,加油</span>';
    return '<span>距離考試還有</span> <b style="color:var(--ac);font-size:17px">'+n+'</b> <span>天</span>';
  }
  function _setExam(v, el){
    v = /^\d{4}-\d{2}-\d{2}$/.test(v||'') ? v : '';
    try{ if (v) localStorage.setItem('exam_date', v); else localStorage.removeItem('exam_date'); }catch(e){}
    if(typeof saveAllCloud==='function')saveAllCloud();
    const info = document.getElementById('setExamInfo'); if (info) info.innerHTML = _examInfoHtml();
    const inp = document.getElementById('setExamCustom');
    if (el) { _markChip(el); if (inp) inp.value = v; }
    else if (inp && inp.parentNode && inp.parentNode.previousElementSibling) {   // 自訂日期:把上面那排選項的選取樣式對回去
      [...inp.parentNode.previousElementSibling.children].forEach(b => { const on = (b.getAttribute('onclick')||'').indexOf("'"+v+"'") >= 0 && !!v; b.style.border='1px solid '+(on?'var(--ac)':'var(--bd)'); b.style.background=on?'var(--ac)':'transparent'; b.style.color=on?'#fff':'var(--tx)'; });
    }
    try{ if(window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({type:'EXAM_DATE',payload:{exam:v,goal:_lsGet('goal_level','')}})); }catch(e){}   // App:馬上更新桌面小工具
    if(typeof showToast==='function')showToast(v?'考試日已更新':'已取消考試日');
  }
  // ── 桌面小工具教學(2026-11-27,照 StayTW/StayKR):只有新版 iOS App(STAYJP_NATIVE.widgets)才出現。
  // 小工具只能從手機桌面加,App 裡加不了 → 把步驟講清楚。文字自帶七語、整塊 data-nolang(不給翻譯層再翻一次)。
  // 首頁正在做新舊版對照(12/8 看數字),所以不在首頁放卡片,只放設定頁 + 考試日旁邊。
  const _WT = {
    'zh-TW': { title:'桌面小工具', lvTitle:'每日一字的級別', lvAuto:'跟著我的程度', sub:'把「每日一字」「連續學習」「JLPT 倒數」放到手機桌面，不用開 App 也看得到。', btn:'看怎麼加到桌面', examCta:'把考試倒數放到手機桌面', how:'怎麼加到桌面',
      steps:['回到手機桌面，長按空白的地方，直到圖示開始晃動','點左上角的「編輯」→「加入小工具」（舊版 iOS 是左上角的「＋」）','往下找到「日本再留計劃」（或在搜尋欄輸入「日本再留」）並點進去','左右滑動選款式和大小，按「加入小工具」，再按右上角的「完成」'],
      note:'有三款：每日一字（每天半夜自動換字）、連續學習（連續天數和今天的進度）、JLPT 倒數（照上面設的考試日，每天自動少一天）。找不到的話，先把 App 打開一次再回桌面找。', ok:'知道了' },
    'zh-CN': { title:'桌面小组件', lvTitle:'每日一词的级别', lvAuto:'跟着我的程度', sub:'把“每日一词”“连续学习”“JLPT 倒数”放到手机桌面，不用打开 App 也看得到。', btn:'看怎么添加到桌面', examCta:'把考试倒数放到手机桌面', how:'怎么添加到桌面',
      steps:['回到手机桌面，长按空白的地方，直到图标开始晃动','点左上角的“编辑”→“添加小组件”（旧版 iOS 是左上角的“＋”）','往下找到“日本再留計劃”（或在搜索栏输入“日本再留”）并点进去','左右滑动选择样式和大小，点“添加小组件”，再点右上角的“完成”'],
      note:'共有三款：每日一词（每天半夜自动换词）、连续学习（连续天数和今天的进度）、JLPT 倒数（按上面设置的考试日，每天自动少一天）。找不到的话，先打开一次 App 再回桌面找。', ok:'知道了' },
    en: { title:'Home Screen widgets', lvTitle:'Word of the day level', lvAuto:'Match my level', sub:'Put Word of the day, your Streak and a JLPT countdown on your Home Screen — no need to open the app.', btn:'See how to add', examCta:'Put the exam countdown on your Home Screen', how:'How to add a widget',
      steps:['Go to the Home Screen and touch and hold an empty area until the icons jiggle','Tap Edit at the top left, then Add Widget (on older iOS, tap the + button)','Scroll down to 日本再留計劃 (StayJP), or type 日本再留 in the search field, and tap it','Swipe to pick a style and size, tap Add Widget, then tap Done'],
      note:'There are three: Word of the day (changes at midnight), Streak (your streak and today\'s progress) and JLPT countdown (counts down to the exam date you set above). If the app doesn\'t show up, open it once and look again.', ok:'Got it' },
    ko: { title:'홈 화면 위젯', lvTitle:'오늘의 단어 레벨', lvAuto:'내 레벨에 맞추기', sub:'"오늘의 단어", "연속 학습", "JLPT 디데이"를 홈 화면에 두면 앱을 열지 않아도 볼 수 있어요.', btn:'추가하는 방법 보기', examCta:'시험 디데이를 홈 화면에 두기', how:'홈 화면에 추가하는 방법',
      steps:['홈 화면으로 돌아가 빈 곳을 아이콘이 흔들릴 때까지 길게 누르세요','왼쪽 위 "편집" → "위젯 추가"를 누르세요 (이전 iOS는 왼쪽 위 "+")','목록에서 "日本再留計劃"(StayJP)을 찾아 누르세요 (검색창에 日本再留 입력도 가능)','좌우로 넘겨 모양과 크기를 고르고 "위젯 추가", 그다음 오른쪽 위 "완료"를 누르세요'],
      note:'세 가지가 있어요: 오늘의 단어(매일 자정에 바뀜), 연속 학습(연속 일수와 오늘 진도), JLPT 디데이(위에서 정한 시험일까지 매일 하루씩 줄어요). 안 보이면 앱을 한 번 연 뒤 다시 찾아보세요.', ok:'알겠어요' },
    vi: { title:'Tiện ích màn hình chính', lvTitle:'Cấp độ Từ vựng hôm nay', lvAuto:'Theo trình độ của tôi', sub:'Đặt "Từ vựng hôm nay", "Chuỗi ngày học" và "Đếm ngược JLPT" lên màn hình chính, không cần mở app vẫn xem được.', btn:'Xem cách thêm', examCta:'Đặt đếm ngược kỳ thi lên màn hình chính', how:'Cách thêm tiện ích',
      steps:['Về màn hình chính, chạm và giữ chỗ trống cho đến khi các biểu tượng rung','Chạm "Sửa" ở góc trên bên trái → "Thêm tiện ích" (iOS cũ: nút "+")','Kéo xuống tìm 日本再留計劃 (StayJP), hoặc gõ 日本再留 vào ô tìm kiếm, rồi chạm vào','Vuốt để chọn kiểu và kích thước, chạm "Thêm tiện ích", rồi chạm "Xong"'],
      note:'Có ba loại: Từ vựng hôm nay (đổi lúc nửa đêm), Chuỗi ngày học (số ngày liên tiếp và tiến độ hôm nay), Đếm ngược JLPT (đếm đến ngày thi bạn đặt ở trên). Nếu không thấy, hãy mở app một lần rồi tìm lại.', ok:'Đã hiểu' },
    id: { title:'Widget layar utama', lvTitle:'Level Kata hari ini', lvAuto:'Ikuti level saya', sub:'Taruh "Kata hari ini", "Runtun belajar", dan "Hitung mundur JLPT" di layar utama, bisa dilihat tanpa membuka app.', btn:'Lihat cara menambah', examCta:'Taruh hitung mundur ujian di layar utama', how:'Cara menambah widget',
      steps:['Kembali ke layar utama, sentuh dan tahan area kosong sampai ikon bergoyang','Ketuk "Edit" di kiri atas → "Tambah Widget" (iOS lama: tombol "+")','Gulir dan cari 日本再留計劃 (StayJP), atau ketik 日本再留 di kolom cari, lalu ketuk','Geser untuk memilih gaya dan ukuran, ketuk "Tambah Widget", lalu "Selesai"'],
      note:'Ada tiga: Kata hari ini (berganti tengah malam), Runtun belajar (jumlah hari beruntun dan progres hari ini), Hitung mundur JLPT (menghitung ke tanggal ujian yang kamu atur di atas). Kalau tidak muncul, buka app sekali lalu cari lagi.', ok:'Mengerti' },
    th: { title:'วิดเจ็ตหน้าโฮม', lvTitle:'ระดับคำศัพท์วันนี้', lvAuto:'ตามระดับของฉัน', sub:'วาง "คำศัพท์วันนี้" "เรียนต่อเนื่อง" และ "นับถอยหลัง JLPT" ไว้บนหน้าโฮม ดูได้โดยไม่ต้องเปิดแอป', btn:'ดูวิธีเพิ่ม', examCta:'วางนับถอยหลังวันสอบไว้บนหน้าโฮม', how:'วิธีเพิ่มวิดเจ็ต',
      steps:['กลับไปที่หน้าโฮม แตะค้างที่พื้นที่ว่างจนไอคอนเริ่มสั่น','แตะ "แก้ไข" มุมซ้ายบน → "เพิ่มวิดเจ็ต" (iOS รุ่นเก่า: ปุ่ม "+")','เลื่อนหา 日本再留計劃 (StayJP) หรือพิมพ์ 日本再留 ในช่องค้นหา แล้วแตะเข้าไป','ปัดเลือกแบบและขนาด แตะ "เพิ่มวิดเจ็ต" แล้วแตะ "เสร็จสิ้น"'],
      note:'มีสามแบบ: คำศัพท์วันนี้ (เปลี่ยนตอนเที่ยงคืน) เรียนต่อเนื่อง (จำนวนวันต่อเนื่องและความคืบหน้าวันนี้) นับถอยหลัง JLPT (นับถึงวันสอบที่ตั้งไว้ด้านบน) ถ้าหาไม่เจอ ให้เปิดแอปหนึ่งครั้งแล้วลองหาใหม่', ok:'เข้าใจแล้ว' },
  };
  function _esc(x){ return String(x == null ? '' : x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function _wt(k){ let l = 'zh-TW'; try { l = (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : (localStorage.getItem('ui_lang') || 'zh-TW'); } catch(e){} return (_WT[l] || _WT['zh-TW'])[k]; }
  // 小工具「每日一字」級別(2026-12-19,照 StayTW stw_widget_level / StayKR skr_widget_level):
  // 存 localStorage widget_wod_level(空 = 跟著學習級別,App 的 WIDGET_PREFS_JS 會往下找 wod_lv/lastLevel/goal_level)。
  // 只在 App 回報 widgetLevels(小工具 N5~N1 都有字的版本)時顯示。改完馬上送 WIDGET_PREFS 給 App 寫進 App Group。
  function _wtLvOK(){ const n = window.STAYJP_NATIVE; return _wtOK() && !!(n && n.widgetLevels); }
  function _wtLvHtml(){
    const cur = (_lsGet('widget_wod_level','')||'').toLowerCase();
    const chip = (v, label) => { const on = cur === v; return `<button type="button" onclick="Stats._setWtLv('${v}',this)" style="padding:7px 11px;border-radius:999px;border:1px solid ${on?'var(--ac)':'var(--bd)'};background:${on?'var(--ac)':'transparent'};color:${on?'#fff':'var(--tx)'};font:inherit;font-size:13px;cursor:pointer">${_esc(label)}</button>`; };
    return `<div style="font-size:13px;font-weight:600;color:var(--tx);margin-bottom:8px">${_esc(_wt('lvTitle'))}</div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px">${chip('', _wt('lvAuto'))}${['n5','n4','n3','n2','n1'].map(v => chip(v, v.toUpperCase())).join('')}</div>`;
  }
  function _setWtLv(v, el){
    v = /^n[1-5]$/.test(v||'') ? v : '';
    try { if (v) localStorage.setItem('widget_wod_level', v); else localStorage.removeItem('widget_wod_level'); } catch(e){}
    _markChip(el);
    try {
      if (window.ReactNativeWebView) {
        const L = ['n5','n4','n3','n2','n1']; let lv = '';
        for (const k of ['widget_wod_level','wod_lv','lastLevel','goal_level','base_level']) { const x = (_lsGet(k,'')||'').toLowerCase(); if (L.indexOf(x) >= 0) { lv = x; break; } }
        let lang = ''; try { lang = (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : (localStorage.getItem('ui_lang') || ''); } catch(e){}
        window.ReactNativeWebView.postMessage(JSON.stringify({ type:'WIDGET_PREFS', payload:{ lang: lang || '', level: lv, exam: _lsGet('exam_date',''), goal: _lsGet('goal_level','') } }));
      }
    } catch(e){}
    if (typeof showToast === 'function') showToast('✓');
  }
  function _wtOK(){ const n = window.STAYJP_NATIVE; return !!(n && n.isNativeApp && n.platform === 'ios' && n.widgets); }
  function _wtClose(){ const m = document.getElementById('sjWtHow'); if (m) m.remove(); document.removeEventListener('keydown', _wtKey); }
  function _wtKey(e){ if (e.key === 'Escape') _wtClose(); }
  function _wtHow(){
    _wtClose();
    const m = document.createElement('div'); m.id = 'sjWtHow'; m.setAttribute('data-nolang', '1');
    m.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px';
    m.innerHTML = `<div role="dialog" aria-modal="true" style="background:var(--bg);color:var(--tx);border-radius:16px;padding:20px 18px 16px;width:100%;max-width:420px;max-height:calc(100vh - 32px);overflow:auto;box-shadow:0 12px 40px rgba(0,0,0,.25)">
      <h3 style="margin:0 0 14px;font-size:17px">${_esc(_wt('how'))}</h3>
      <ol style="margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:12px">${_wt('steps').map((x,i)=>`<li style="display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.6"><b style="flex:none;width:24px;height:24px;border-radius:50%;background:var(--ac);color:#fff;display:flex;align-items:center;justify-content:center;font-size:12.5px;margin-top:1px">${i+1}</b><span>${_esc(x)}</span></li>`).join('')}</ol>
      <div style="font-size:12.5px;margin:16px 0 0;padding:12px 13px;background:var(--bg2);border-radius:10px;line-height:1.65;color:var(--tx2)">${_esc(_wt('note'))}</div>
      <button type="button" onclick="Stats._wtClose()" style="display:block;width:100%;margin-top:16px;padding:11px;border-radius:10px;border:none;background:var(--ac);color:#fff;font:inherit;font-weight:700;cursor:pointer">${_esc(_wt('ok'))}</button>
    </div>`;
    m.addEventListener('click', (e) => { if (e.target === m) _wtClose(); });
    document.body.appendChild(m); document.addEventListener('keydown', _wtKey);
  }
  // 從「JLPT 倒數」小工具點進來(App 注入呼叫):開「我的 → 設定」,捲到 JLPT 考試日並閃一下
  function openExam(){
    try { openProfile(); switchTab('settings'); } catch(e) { return; }
    setTimeout(() => {
      const el = document.getElementById('setExamInfo'); if (!el) return;
      const card = el.parentNode || el;
      try { card.scrollIntoView({ behavior:'smooth', block:'center' }); } catch(e) { card.scrollIntoView(); }
      const old = card.style.boxShadow; card.style.transition = 'box-shadow .3s'; card.style.boxShadow = '0 0 0 2px var(--ac)';
      setTimeout(() => { card.style.boxShadow = old; }, 1800);
    }, 120);
  }
  function _setReminder(){ const t=document.getElementById('setRmTime'); if(!t)return; if(typeof enableDailyReminder==='function')enableDailyReminder(t.value); else { try{ localStorage.setItem('reminder_time_pref',t.value); }catch(e){} } if(typeof showToast==='function')showToast('提醒已設 '+t.value); }
  function _clearReminder(){ try{ localStorage.removeItem('reminder_time_pref'); }catch(e){}
    try{ if(window.STAYJP_NATIVE && window.STAYJP_NATIVE.isNativeApp && window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({type:'SET_REMINDER',payload:{time:'',cancel:true}})); }catch(e){}
    switchTab('settings'); if(typeof showToast==='function')showToast('提醒已關閉'); }

  // ── 錯題回顧（聽力 / 閱讀 / 模考） ──
  function getWrongQuestions() {
    try { return JSON.parse(localStorage.getItem('wrong_questions')) || []; } catch(e) { return []; }
  }
  function saveWrongQuestions(arr) {
    localStorage.setItem('wrong_questions', JSON.stringify(arr));
    if (typeof saveAllCloud === 'function') saveAllCloud();
  }
  function addWrongQuestion(entry) {
    if (!entry || !entry.mode || !entry.id) return;
    const arr = getWrongQuestions();
    const i = arr.findIndex(x => x.mode === entry.mode && x.id === entry.id);
    const rec = { ts: Date.now(), ...entry };
    if (i > -1) arr[i] = { ...arr[i], ...rec }; else arr.push(rec);
    saveWrongQuestions(arr);
  }
  function removeWrongQuestion(mode, id) {
    const arr = getWrongQuestions().filter(x => !(x.mode === mode && x.id === id));
    saveWrongQuestions(arr);
    _reCol();
  }

  // 錯題回顧可依題型篩選(用戶 2026-11-15:錯題複習可以選題型嗎?)。清單跟重考都只看選中的題型
  let _wqFilter = 'all';
  function setWrongFilter(m) { _wqFilter = m || 'all'; _reCol(); }
  function _wqFiltered(all) { return _wqFilter === 'all' ? all : all.filter(x => x.mode === _wqFilter); }
  function buildWrongQuestions() {
    const all = getWrongQuestions().slice().sort((a,b) => (b.ts||0) - (a.ts||0));
    if (_wqFilter !== 'all' && !all.some(x => x.mode === _wqFilter)) _wqFilter = 'all';   // 那個題型清空了 → 回全部
    const arr = _wqFiltered(all);
    let h = `<div class="st-section"><div class="st-title"><i data-ic=refresh></i> 錯題回顧 <span style="font-weight:400;font-size:12px;color:var(--tx2)">（${all.length} 題）</span></div>`;
    const _cnt = {}; all.forEach(x => { _cnt[x.mode] = (_cnt[x.mode] || 0) + 1; });
    const _modes = ['listening', 'reading', 'mock', 'basics'].filter(m => _cnt[m]);
    if (_modes.length > 1) {
      const _fl = { listening: '聽力', reading: '閱讀', mock: '模考', basics: '基礎詞' };
      h += '<div class="qo" style="margin:0 0 12px;flex-wrap:wrap">'
        + `<button class="${_wqFilter === 'all' ? 'on' : ''}" onclick="Stats.setWrongFilter('all')">全部 ${all.length}</button>`
        + _modes.map(m => `<button class="${_wqFilter === m ? 'on' : ''}" onclick="Stats.setWrongFilter('${m}')">${_fl[m]} ${_cnt[m]}</button>`).join('')
        + '</div>';
    }
    if (!all.length) {
      h += `<div class="st-empty">還沒有錯題。<br>聽力、閱讀、模考答錯時會自動收進這裡。</div>`;
    } else {
      const modeLbl = { listening: '<i data-ic=headphones></i> 聽力', reading: '<i data-ic=book></i> 閱讀', mock: '<i data-ic=edit></i> 模考', basics: '<i data-ic=grid></i> 基礎詞' };
      const modeColor = { listening: '#2563EB', reading: '#16a34a', mock: '#9333EA' };
      h += `<div style="display:flex;gap:8px;margin-bottom:12px">
        <button class="qstart" style="flex:1;margin-top:0" onclick="Stats.quizWrongQuestions()"><i data-ic=refresh></i> ${_wqFilter === 'all' ? '重考全部' : '重考這類'} (${arr.length})</button>
      </div>`;
      h += _colBtn('wq', arr.length);
      if (_colOpen.wq) {
      h += '<div style="display:flex;flex-direction:column;gap:10px;margin-top:12px">';
      arr.forEach(w => {
        const lbl = modeLbl[w.mode] || w.mode;
        const col = modeColor[w.mode] || 'var(--ac)';
        const lv = (w.level||'').toUpperCase();
        const opts = (w.options || []).map((o, i) => {
          const isCorrect = i === w.correctIdx;
          const isUser = i === w.userIdx;
          let style = 'padding:4px 8px;border-radius:6px;font-size:12px;margin:2px 0;';
          if (isCorrect) style += 'background:rgba(22,163,74,.15);color:var(--correct,#16a34a);font-weight:600;';
          else if (isUser) style += 'background:rgba(220,38,38,.12);color:var(--wrong,#dc2626);text-decoration:line-through;';
          else style += 'color:var(--tx2);';
          const mark = isCorrect ? '<i data-ic=check></i> ' : (isUser ? '<i data-ic=x></i> ' : '　');
          return `<div style="${style}">${mark}${o}</div>`;
        }).join('');
        h += `<div style="border:1px solid var(--bd);border-radius:8px;padding:10px;background:var(--bg2)">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
            <span style="font-size:11px;font-weight:700;color:${col}">${lbl}</span>
            ${lv?`<span style="font-size:11px;font-weight:600;color:var(--ac2)">${lv}</span>`:''}
            <span style="flex:1"></span>
            <button style="background:none;border:none;color:var(--wrong,#dc2626);cursor:pointer;font-size:12px;padding:2px 4px" onclick="Stats.removeWrongQuestion('${w.mode}','${(w.id+'').replace(/'/g,"\\'")}')"><i data-ic=x></i></button>
          </div>
          ${w.text ? `<div style="font-size:13px;color:var(--tx2);line-height:1.6;margin-bottom:6px;white-space:pre-wrap;max-height:120px;overflow:auto">${w.text}</div>` : ''}
          <div style="font-size:13px;font-weight:600;color:var(--tx);margin-bottom:4px">${w.q || ''}</div>
          ${opts}
        </div>`;
      });
      h += '</div>';
      }
      h += `<div style="margin-top:12px;font-size:11px;color:var(--tx3)">提示：聽力/閱讀/模考/基礎詞小課非單字題答錯會自動加入這裡。單字答錯仍會進「生詞本」。</div>`;
    }
    h += '</div>';
    return h;
  }

  // ── 錯題重考 ──
  let _wq = null;  // {arr, cur, correct}
  function quizWrongQuestions() {
    const arr = _wqFiltered(getWrongQuestions()).slice().sort(() => Math.random() - 0.5);
    if (!arr.length) { if (window.AppUI && AppUI.alert) AppUI.alert('沒有錯題可考'); return; }
    _wq = { arr, cur: 0, correct: 0 };
    document.getElementById('quizBg').classList.add('show');
    _renderWrongQ();
  }
  function _renderWrongQ() {
    const w = _wq.arr[_wq.cur];
    const modeLbl = { listening: '<i data-ic=headphones></i> 聽力', reading: '<i data-ic=book></i> 閱讀', mock: '<i data-ic=edit></i> 模考', basics: '<i data-ic=grid></i> 基礎詞' };
    document.getElementById('quizBox').innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <span style="font-size:12px;color:var(--tx2)">${modeLbl[w.mode]||w.mode} · ${(w.level||'').toUpperCase()} · ${_wq.cur+1}/${_wq.arr.length}</span>
        <button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="Stats.open()"><i data-ic=x></i></button>
      </div>
      ${w.text?`<div style="font-size:13px;color:var(--tx2);line-height:1.6;margin-bottom:10px;white-space:pre-wrap;max-height:180px;overflow:auto;background:var(--bg2);padding:10px;border-radius:8px">${w.text}</div>`:''}
      <div style="font-size:15px;font-weight:600;margin:10px 0">${w.q||''}</div>
      <div class="qopts" id="wqOpts">${(w.options||[]).map((o,i)=>`<button class="qopt" onclick="Stats._wqPick(${i})">${o}</button>`).join('')}</div>
      <div id="wqNav" style="margin-top:12px"><button class="qstart" id="qSubmit" disabled onclick="Stats._wqAnswer()">${t('ty_submit')}</button></div>`;
    _selCss(); _wq.pick = null; _wq.judged = false;
  }
  function _wqPick(i) {
    if (!_wq || _wq.judged) return;
    _wq.pick = i;
    document.querySelectorAll('#wqOpts .qopt').forEach((b, k) => b.classList.toggle('qsel', k === i));
    const sb = document.getElementById('qSubmit'); if (sb) sb.disabled = false;
  }
  function _wqAnswer() {
    if (!_wq || _wq.judged || _wq.pick == null) return;
    const i = _wq.pick; _wq.judged = true;
    const w = _wq.arr[_wq.cur];
    try { if (typeof speak === 'function') speak(w.w || w.word); } catch (e) {}   // 答題即唸
    const ok = i === w.correctIdx;
    if (ok) _wq.correct++;
    document.querySelectorAll('#wqOpts .qopt').forEach((b, idx) => {
      b.disabled = true; b.classList.remove('qsel');
      if (idx === w.correctIdx) b.classList.add('qcorrect');
      if (idx === i && !ok) b.classList.add('qwrong');
    });
    const last = _wq.cur >= _wq.arr.length - 1;
    const rmBtn = ok
      ? `<button class="qclose" style="margin-right:8px" onclick="Stats._wqRemoveAndNext()"><i data-ic=check></i> 移出錯題本</button>`
      : '';
    document.getElementById('wqNav').innerHTML = rmBtn +
      `<button class="qstart" onclick="Stats._wqNext()">${last?'看結果':'下一題'}</button>`;
  }
  function _wqRemoveAndNext() {
    const w = _wq.arr[_wq.cur];
    const cur = getWrongQuestions().filter(x => !(x.mode === w.mode && x.id === w.id));
    saveWrongQuestions(cur);
    _wqNext();
  }
  function _wqNext() {
    if (_wq.cur >= _wq.arr.length - 1) {
      const pct = Math.round(_wq.correct / _wq.arr.length * 100);
      const col = pct >= 80 ? '#16a34a' : pct >= 60 ? '#ca8a04' : '#dc2626';
      document.getElementById('quizBox').innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><span style="font-size:14px;font-weight:600">錯題重考結果</span><button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="Stats.open()">✕</button></div>
        <div style="text-align:center;padding:24px 0"><div style="font-size:48px;font-weight:700;color:${col}">${pct}%</div><div style="color:var(--tx2);margin-top:4px">${_wq.correct} / ${_wq.arr.length}</div></div>
        <div style="display:flex;gap:8px">
          <button class="qstart" style="flex:1" onclick="Stats.quizWrongQuestions()"><i data-ic=refresh></i> 再考一次</button>
          <button class="qclose" style="flex:1" onclick="Stats.open();Stats.switchTab('collection')">回錯題回顧</button>
        </div>`;
      return;
    }
    _wq.cur++;
    _renderWrongQ();
  }

  // ── 收藏聽力測驗（shadow_favs 句 + word_notebook 單字） ──
  let _fl = null;  // {items, pool, cur, correct}
  function quizFavListening() {
    const pool = [];
    try {
      const d = JSON.parse(localStorage.getItem('shadow_favs')) || {};
      Object.values(d).forEach(f => { if (f && f.j) pool.push({ j: f.j, z: f.z || f.j }); });
    } catch(e) {}
    try {
      const nb = JSON.parse(localStorage.getItem('word_notebook')) || [];
      nb.forEach(x => {
        if (!x || !x.w) return;
        const j = x.r || x.w;
        let z = '';
        if (x.w !== j && x.m) z = x.w + ' · ' + x.m;
        else if (x.w !== j) z = x.w;
        else if (x.m) z = x.m;
        else z = j;
        pool.push({ j, z });
      });
    } catch(e) {}
    if (pool.length < 4) { AppUI.alert('收藏少於 4 個，沒法出聽力題。先去單字或跟讀加幾個再來。'); return; }
    const items = pool.slice().sort(() => Math.random() - 0.5).slice(0, 20);
    _fl = { items, pool, cur: 0, correct: 0 };
    document.getElementById('quizBg').classList.add('show');
    _renderFL();
  }
  function _renderFL() {
    const item = _fl.items[_fl.cur];
    const others = _fl.pool.filter(p => p.j !== item.j && p.z && p.z !== item.z);
    const distractors = others.slice().sort(() => Math.random() - 0.5).slice(0, 3);
    const opts = [item, ...distractors].sort(() => Math.random() - 0.5);
    const correctIdx = opts.indexOf(item);
    _fl._opts = opts; _fl._correctIdx = correctIdx;
    document.getElementById('quizBox').innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <span style="font-size:12px;color:var(--tx2)"><i data-ic=headphones></i> 收藏聽力 ${_fl.cur+1}/${_fl.items.length}</span>
        <button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="Stats.close()"><i data-ic=x></i></button>
      </div>
      <div style="text-align:center;margin:24px 0">
        <button class="qstart" style="border-radius:50%;width:88px;height:88px;font-size:32px;padding:0;cursor:pointer" onclick="Stats._flReplay()"><i data-ic=volume></i></button>
        <div style="font-size:11px;color:var(--tx3);margin-top:8px">點擊重播</div>
      </div>
      <div class="qopts" id="flOpts">${opts.map((o,i)=>`<button class="qopt" onclick="Stats._flAnswer(${i})">${o.z}</button>`).join('')}</div>
      <div id="flNav" style="margin-top:12px"></div>`;
    setTimeout(() => { if (typeof speak === 'function') speak(item.j); }, 250);
  }
  function _flReplay() {
    const item = _fl.items[_fl.cur];
    if (typeof speak === 'function') speak(item.j);
  }
  function _flAnswer(i) {
    const ok = i === _fl._correctIdx;
    if (ok) _fl.correct++;
    document.querySelectorAll('#flOpts .qopt').forEach((b, idx) => {
      b.disabled = true;
      if (idx === _fl._correctIdx) b.classList.add('qcorrect');
      if (idx === i && !ok) b.classList.add('qwrong');
    });
    const item = _fl.items[_fl.cur];
    const last = _fl.cur >= _fl.items.length - 1;
    document.getElementById('flNav').innerHTML = `
      <div style="color:var(--tx2);font-size:13px;margin-bottom:8px;padding:8px;background:var(--bg2);border-radius:6px">原文：<b style="color:var(--tx)">${item.j}</b>　・　${item.z}</div>
      <button class="qstart" style="width:100%" onclick="Stats._flNext()">${last?'看結果':'下一題'}</button>`;
  }
  function _flNext() {
    if (_fl.cur >= _fl.items.length - 1) {
      const pct = Math.round(_fl.correct / _fl.items.length * 100);
      const col = pct >= 80 ? '#16a34a' : pct >= 60 ? '#ca8a04' : '#dc2626';
      document.getElementById('quizBox').innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><span style="font-size:14px;font-weight:600">收藏聽力測驗結果</span><button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="Stats.close()">✕</button></div>
        <div style="text-align:center;padding:24px 0"><div style="font-size:48px;font-weight:700;color:${col}">${pct}%</div><div style="color:var(--tx2);margin-top:4px">${_fl.correct} / ${_fl.items.length}</div></div>
        <div style="display:flex;gap:8px">
          <button class="qstart" style="flex:1" onclick="Stats.quizFavListening()"><i data-ic=refresh></i> 再考一次</button>
          <button class="qclose" style="flex:1" onclick="Stats.close()">關閉</button>
        </div>`;
      return;
    }
    _fl.cur++;
    _renderFL();
  }

  return { toggleCol, open, openProfile, openExam, _wtHow, _wtClose, _setWtLv, close, switchTab, _setFont, _setFab, _setTheme, _setLevel, _setExam, _setReminder, _clearReminder, _toggleQh, quizWeak, retryWrong, _answerWeak, _pickWeak, addToNotebook, removeFromNotebook, quizNotebook, reviewNotebook, addWrongQuestion, getWrongQuestions, removeWrongQuestion, setWrongFilter, quizWrongQuestions, _wqAnswer, _wqPick, _wqNext, _wqRemoveAndNext, quizFavListening, _flReplay, _flAnswer, _flNext };
})();
try { window.Stats = Stats; } catch (e) {}