// path-skit.js — 闖關課前短劇(2026-11-27 試作第 1 集,Mia:參考 StayKR,有一點背景音樂、偏可愛)。
// 一關開頭先演一段 30 秒內的小劇場:台詞只用「這一關要背的字 + 這一關的文法」,看完再背字,字和文法就接在一起了。
// 不是影片檔:場景、角色都是圖層,動作用 CSS 演(走進場、呼吸、講話彈跳、情緒符號)。
// 資料 PATH_SKITS:key = 等級:第幾個一般關(同 path-eg.js);角色 t=小狸、k=狐狸コン。
//   劇本正本在 scripts/pathskit/<等級>.json,不要直接改 path-skit-<等級>.js。
//   lines[].j 只放 <em>(標這關文法);au = audio/pathskit/ 的預錄音檔(VOICEVOX,不走即時 TTS,發音固定);
//   pose = 這句說話時 [小狸, コン] 的姿勢(images/mascot/<名>.png);emo = 頭上冒的符號。
// 用法:PathSkit.has(lv, i) / PathSkit.play(box, lv, i, { no, words, onDone })
// 配音:VOICEVOX:ずんだもん(小狸)、VOICEVOX:猫使アル(コン)—— 規約要標註,結尾卡有列。
(function (root) {
  const IMG = 'images/mascot/skit/', IMG_EXT = '.webp', AU = 'audio/pathskit/', BG = 'images/scenes/bg/';
  const L = (zh, en) => { try { return (typeof enOr === 'function') ? enOr((typeof cvt === 'function' ? cvt(zh) : zh), en) : zh; } catch (e) { return zh; } };
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  // 劇本資料按等級、每 25 關分一檔(path-skit-n5-0.js…,scripts/pathskit/build.py 產),進那一關才載入那一檔。
  // 有做的等級和版本號寫在 LEVELS;改了資料檔要把版本 +1。
  const LEVELS = { n5: 4, n4: 4, n3: 5, n2: 4, n1: 3 };   // 2026-11-28 日文優先全面重寫
  const CHUNK = 25;
  const SKITS = root.PATH_SKITS = root.PATH_SKITS || {};
  const loading = {};
  function ensure(lv, i) {
    if (!LEVELS[lv]) return Promise.resolve(false);
    const c = Math.floor((i || 0) / CHUNK), key = lv + '-' + c;
    if (!loading[key]) loading[key] = new Promise(function (res) {
      const sc = document.createElement('script'); sc.src = 'path-skit-' + key + '.js?v=' + LEVELS[lv];
      sc.onload = function () { res(true); }; sc.onerror = function () { loading[key] = null; res(false); };
      document.head.appendChild(sc);
    });
    return loading[key];
  }
  // 內容的語言:[繁中, 英文, 韓文]。韓文介面看韓文、中文介面看中文(簡體走 cvt)、其他外語看英文。
  function tr(a) {
    if (!a) return '';
    let lg = 'zh-TW'; try { if (typeof I18n !== 'undefined' && I18n.getLang) lg = I18n.getLang() || lg; } catch (e) {}   // I18n 是頂層 const,不在 window 上,不能用 root.I18n 判斷
    if (lg === 'ko' && a[2]) return a[2];
    if (lg.indexOf('zh') === 0) { try { return (typeof cvt === 'function') ? cvt(a[0]) : a[0]; } catch (e) { return a[0]; } }
    return a[1] || a[0];
  }
  const FLIP = ['fox-point'];   // 原圖朝右的姿勢:コン站右邊,要左右翻面才會對著狸太郎

  // 2026-12-01 Mia:「右上角那顆按了沒反應,那是關聲音嗎?」
  // 以前那顆(耳機圖示)只管背景音樂,而且是把 volume 設 0——iPhone 會無視 volume,所以在 iPhone 上按了完全沒差;
  // 背景音樂本來就很小聲,就算有效也聽不太出來。使用者看到的就是「一顆按了沒反應的聲音鈕」。
  // 現在:這顆就是「聲音開關」,台詞和背景音樂一起關(用 muted,iPhone 有效),圖示換成喇叭/喇叭加斜線,按了會跳一下「聲音:開/關」。
  const sndOn = () => { try { return localStorage.getItem('pathskit_snd') !== '0'; } catch (e) { return true; } };
  const bgmOn = () => true;   // 背景音樂不再單獨開關(跟著聲音開關走)
  const SND_IC = on => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/>' + (on ? '<path d="M15.54 8.46a5 5 0 010 7.07M19.07 4.93a10 10 0 010 14.14"/>' : '<path d="M22 9l-6 6M16 9l6 6"/>') + '</svg>';
  function applySnd() { try { if (S && S.bgm) S.bgm.muted = !sndOn(); if (S && S.voice && !S.unlocking) S.voice.muted = !sndOn(); if (S && S.waGain) S.waGain.gain.value = sndOn() ? 1 : 0; } catch (e) {} }
  let S = null;   // 目前這一場

  // 2026-12-19 晚 Mia:「播幾秒就一直自己暫停」。早上那版把「這句被 iPhone 擋掉」從靜音跳過改成停下來等點擊,
  // 結果她的手機是每一句都被擋 → 每句停一次。備援:被擋的那句改用 Web Audio 播
  // (AudioContext 在按「看這一集」那一下開好,之後每句不用再各自取得授權);連這條也不行才停下來等點擊。
  let WA = null;
  function waUnlock() {
    try {
      const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
      if (!WA) WA = new AC();
      if (WA.state !== 'running' && WA.resume) { const p = WA.resume(); if (p && p.catch) p.catch(() => {}); }
      const s = WA.createBufferSource(); s.buffer = WA.createBuffer(1, 1, 22050); s.connect(WA.destination); s.start(0);
    } catch (e) {}
  }
  // iPhone/iPad(含 App 內):台詞一律先走 Web Audio。<audio> 在她手機上第一句常常沒聲音、後面每句被擋(12/19 三次回報),
  // 而且「靜音試播再取消靜音」失敗時不一定會丟錯誤,接不到就救不了。Android、電腦維持原本的 <audio>。
  const IOS = (() => { try { const n = root.navigator || {}; return /iP(hone|ad|od)/.test(n.userAgent || '') || (n.platform === 'MacIntel' && n.maxTouchPoints > 1) || document.documentElement.classList.contains('ios-app'); } catch (e) { return false; } })();
  const waFirst = () => IOS && WA && WA.state === 'running';
  function waBuf(au) {
    const tk = S; if (!tk || !WA || !root.fetch) return Promise.reject(new Error('nowa'));
    tk.bufs = tk.bufs || {};
    if (!tk.bufs[au]) tk.bufs[au] = fetch(AU + au + '.mp3?v=2').then(r => { if (!r.ok) throw new Error('http'); return r.arrayBuffer(); })
      .then(ab => new Promise((res, rej) => { try { const p = WA.decodeAudioData(ab, res, rej); if (p && p.catch) p.catch(rej); } catch (e) { rej(e); } }));
    tk.bufs[au].catch(() => { if (tk.bufs) tk.bufs[au] = null; });
    return tk.bufs[au];
  }
  function waStop(tk) { try { if (tk && tk.wa) { tk.wa.onended = null; tk.wa.stop(); } } catch (e) {} if (tk) tk.wa = null; }
  function waPlay(au, onEnd, onFail) {
    const tk = S;
    const alive = () => S === tk && tk && !tk.dead && tk.state === 'playing';
    if (!WA || !root.fetch) { onFail(); return; }
    waBuf(au).then(buf => {
        if (!alive()) return;
        if (WA.state !== 'running' && !tk.paused) { onFail(); return; }   // 沒開成功(沒有手勢授權)
        waStop(tk);
        const src = WA.createBufferSource(), g = WA.createGain();
        src.buffer = buf; g.gain.value = sndOn() ? 1 : 0; src.connect(g); g.connect(WA.destination);
        src.onended = () => { if (tk.wa !== src) return; tk.wa = null; if (alive()) onEnd(); };
        tk.wa = src; tk.waGain = g; tk.waOk = true; src.start(0);
      }).catch(() => { if (alive()) onFail(); });
  }

  function has(lv, i) { return !!SKITS[lv + ':' + i]; }
  function ruby(j) {
    let h = j;
    try { if (root.furiganaHTMLRich) h = root.furiganaHTMLRich(j); } catch (e) {}
    return h.replace(/<em>/g, '<b>').replace(/<\/em>/g, '</b>');
  }
  function later(ms, fn) { const tk = S; const id = setTimeout(() => { if (S === tk && tk && !tk.dead) fn(); }, ms); if (S) S.timers.push(id); }
  function setPose(p) {
    if (!S || !p) return;
    ['t', 'k'].forEach((w, n) => { const im = S.el[w].querySelector('img'); const src = IMG + p[n] + IMG_EXT; if (im.getAttribute('src') !== src) im.setAttribute('src', src); S.el[w].querySelector('.ps-fl').classList.toggle('on', FLIP.indexOf(p[n]) >= 0); });
  }
  function emote(emo) {
    ['t', 'k'].forEach(w => {
      const e = S.el[w].querySelector('.ps-emo'); const v = emo && emo[w];
      e.textContent = v || ''; e.classList.remove('on'); if (v) { void e.offsetWidth; e.classList.add('on'); }
    });
  }
  function bgmVol(mode) {
    if (!S || !S.bgm) return;
    const v = !bgmOn() ? 0 : mode === 'duck' ? 0.4 : mode === 'off' ? 0 : 0.8;   // bgm.mp3 v2 檔案本身已壓到約 -37 LUFS(台詞約 -24);iOS 會無視 volume,所以靠檔案本身夠小
    S.bgm.volume = v;
  }

  // 還沒進小劇場前先把標題畫面要用的三張圖抓好(背景+兩個角色),點進去才不會先看到空框
  function prewarm(lv, i) {
    const sk = SKITS[lv + ':' + i]; if (!sk) return;
    [BG + sk.bg, IMG + sk.start[0] + IMG_EXT, IMG + sk.start[1] + IMG_EXT].forEach(u => { const im = new Image(); im.src = u; });
  }
  function play(box, lv, i, opt) {
    stop();
    const sk = SKITS[lv + ':' + i]; if (!sk) { opt.onDone(); return; }
    ensureCss();
    S = { sk, opt, i: -1, state: 'title', paused: false, timers: [], dead: false };
    box.innerHTML = '<div class="ps">'
      + '<div class="qhd"><span>' + L('第 ' + (opt.no || sk.no) + ' 關 · 小劇場', 'Level ' + (opt.no || sk.no) + ' · Skit') + '</span>'
      + '<button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="PathSkit.quit()"><i data-ic=x></i></button></div>'
      + '<div class="ps-stage" id="psStage">'
      + '<img class="ps-bg" src="' + BG + sk.bg + '" alt="" draggable="false">'
      + '<div class="ps-ch ps-t off" data-w="t"><span class="ps-emo"></span><span class="ps-fl"><img src="' + IMG + sk.start[0] + IMG_EXT + '" alt="" draggable="false"></span></div>'
      + '<div class="ps-ch ps-k" data-w="k"><span class="ps-emo"></span><span class="ps-fl"><img src="' + IMG + sk.start[1] + IMG_EXT + '" alt="" draggable="false"></span></div>'
      + '<span class="ps-ep">' + L('第 ' + (opt.no || sk.no) + ' 集', 'Ep. ' + (opt.no || sk.no)) + '</span>'   // 跟標題的關卡編號一致(每五課插一關小考,用短劇自己的序號會變成「第 7 關・第 6 集」,12/19 Mia 以為開錯集)
      + '<button type="button" class="ps-bgm' + (sndOn() ? '' : ' off') + '" id="psBgm" onclick="PathSkit.toggleBgm(event)" aria-label="' + L('聲音開關', 'Sound on/off') + '">' + SND_IC(sndOn()) + '</button><span class="ps-snd-tip" id="psSndTip"></span>'
      + '<div class="ps-pause" id="psPause"><i data-ic=play></i></div>'
      + '</div>'
      + '<div class="ps-dots" id="psDots">' + sk.lines.map(() => '<i></i>').join('') + '</div>'
      + '<div class="ps-sub" id="psSub"><div class="ps-title">' + esc(tr(sk.title)) + '</div><div class="ps-intro">' + esc(tr(sk.intro)) + '</div></div>'
      + '<div class="ps-act" id="psAct"><button type="button" class="pt-cta" onclick="PathSkit.start()"><i data-ic=play></i> ' + L('看這一集', 'Watch') + '</button>'
      + '<button type="button" class="ps-skip" onclick="PathSkit.skip()">' + L('跳過,直接背單字', 'Skip to the words') + '</button></div>'
      + '</div>';
    const st = document.getElementById('psStage');
    // 保險:輕量圖抓不到(新姿勢忘了轉檔)就退回原本的 png,不要出現破圖
    st.querySelectorAll('.ps-ch img').forEach(im => { im.onerror = () => { const u = im.getAttribute('src') || ''; if (u.indexOf('/skit/') >= 0) im.setAttribute('src', u.replace('/skit/', '/').replace(IMG_EXT, '.png')); }; });
    S.el = { t: st.querySelector('.ps-t'), k: st.querySelector('.ps-k') };
    st.addEventListener('click', e => { if (e.target.closest('.ps-bgm')) return; if (S && S.state === 'playing') togglePause(); });
    // 先把姿勢圖抓好,換姿勢才不會閃白
    const seen = {}; sk.lines.forEach(l => l.pose.forEach(p => { seen[p] = 1; })); sk.end.forEach(p => { seen[p] = 1; });
    // 一張接一張抓(照出場順序),不要一次全開:同時開二十幾條連線會把台詞音檔擠到後面 → 開頭卡(Mia 12/1)
    const order = Object.keys(seen); S.imgs = [];
    (function nextImg(n) { if (n >= order.length || !S || S.sk !== sk) return; const im = new Image(); S.imgs.push(im); const go = () => nextImg(n + 1); im.onload = () => { try { if (im.decode) im.decode().then(go, go); else go(); } catch (e) { go(); } }; im.onerror = go; im.src = IMG + order[n] + IMG_EXT; })(0);
    // 停在標題畫面時就先抓背景音樂和前兩句,按「看這一集」才不會等下載(2026-11-27 Mia:剛點開會卡一下)
    try { S.bgm = new Audio(); S.bgm.preload = 'auto'; S.bgm.loop = true; S.bgm.src = AU + 'bgm.mp3?v=2'; S.bgm.load(); } catch (e) {}
    S.warm = []; warm(0); warm(1);
    try { if (root.Icons && Icons.hydrate) Icons.hydrate(); } catch (e) {}
    try { if (typeof track === 'function') track('pathskit_open', { ep: sk.no }); } catch (e) {}
  }

  // 先把第 n 句音檔抓進快取(另開一個 Audio 只載不播)
  function warm(n) {
    try { const ln = S && S.sk.lines[n]; if (!ln) return; const a = new Audio(); a.preload = 'auto'; a.src = AU + ln.au + '.mp3?v=2'; a.load(); S.warm.push(a); if (S.warm.length > 3) S.warm.shift(); if (IOS && WA) waBuf(ln.au).catch(() => {}); } catch (e) {}
  }

  function start() {
    if (!S || S.state === 'playing') return;
    S.state = 'playing'; S.i = -1; S.paused = false;
    const tk = S;
    waUnlock();
    if (IOS && WA) { try { waBuf(S.sk.lines[0].au).catch(() => {}); if (S.sk.lines[1]) waBuf(S.sk.lines[1].au).catch(() => {}); } catch (e) {} }
    // 聲音要在這次點擊裡開:背景音樂直接播;台詞用同一個 <audio>,先靜音播一下把它解鎖(iOS)
    try {
      if (!S.bgm) { S.bgm = new Audio(AU + 'bgm.mp3?v=2'); S.bgm.loop = true; }
      S.bgm.currentTime = 0; S.bgm.muted = !sndOn(); bgmVol('full'); const p = S.bgm.play(); if (p && p.catch) p.catch(() => {});
    } catch (e) {}
    try {
      if (!S.voice) S.voice = new Audio();
      S.unlocking = true; S.voice.muted = true; S.voice.src = AU + S.sk.lines[0].au + '.mp3?v=2'; const p = S.voice.play();
      // 解鎖用的靜音試播:網路慢時它會比第一句晚結束 → 只有第一句還沒開始才收掉,不然會把正在講的台詞按暫停(之前卡住 9 秒的原因)
      const v = S.voice;
      const un = () => { tk.unlocking = false; v.muted = !sndOn(); };
      if (p && p.then) p.then(() => { if (S === tk && S.i < 0) { v.pause(); v.currentTime = 0; un(); } }).catch((e) => { if (S !== tk) return; if (S.i < 0) un(); else if (S.unlockFail) S.unlockFail(e); }); else un();   // 第一句已開始就不碰它(由 next 負責);試播被擋而第一句正靠它出聲 → 交給 next 的處理
    } catch (e) {}
    try { document.querySelector('.ps').classList.add('playing'); } catch (e) {}   // 播放中下方按鈕區只剩一行提示 → 空間讓給字幕框
    document.getElementById('psAct').innerHTML = '<div class="ps-hint">' + L('點畫面可以暫停', 'Tap the scene to pause') + '</div>';
    document.getElementById('psSub').innerHTML = '';
    setPose(S.sk.start); emote(null);
    S.el.t.classList.remove('off');   // 小狸走進來
    later(1300, next);
  }

  function next() {
    if (!S || S.state !== 'playing') return;
    if (S.paused) { S.pending = next; return; }
    S.i++;
    const sk = S.sk;
    if (S.i >= sk.lines.length) { finish(); return; }
    const ln = sk.lines[S.i];
    setPose(ln.pose); emote(ln.emo);
    ['t', 'k'].forEach(w => S.el[w].classList.toggle('talk', w === ln.who));
    document.querySelectorAll('#psDots i').forEach((d, n) => d.classList.toggle('on', n <= S.i));
    document.getElementById('psSub').innerHTML = '<div class="ps-who ' + (ln.who === 't' ? 'wt' : 'wk') + '">' + (ln.who === 't' ? L('狸太郎', 'Tanuki') : L('コン', 'Kon')) + '</div>'
      + '<div class="ps-j">' + ruby(ln.j) + '</div><div class="ps-z">' + esc(tr(ln.z)) + '</div>';
    fitSub();
    bgmVol('duck');
    warm(S.i + 1);   // 講這句時先抓下一句
    let done = false;
    // 第一句的實機診斷(12/19:Mia 兩次回報「第一句沒聲音、一下就跳掉」,桌機重現不了 → 把手機上實際發生的事記到 GA 事件 pathskit_au,不再用猜的)
    const first = S.i === 0, t0 = Date.now();
    // 結果寫在事件名稱裡(psau_…):自訂參數在 GA 報表讀不出來,名稱可以。順利的只記第一句,出狀況的每句都記。
    const dg = (k, all) => { if (!first && !all) return; try { if (typeof track === 'function') track('psau_' + k, { ms: Date.now() - t0, ep: sk.no, ln: S ? S.i : -1 }); } catch (e) {} };
    const after = (why) => { if (done) return; done = true; if (first && Date.now() - t0 < 1500) dg('early_' + (typeof why === 'string' ? why : 'timer')); if (!S || S.state !== 'playing') return; ['t', 'k'].forEach(w => S.el[w].classList.remove('talk')); bgmVol('full'); later(650, next); };
    try {
      // 順序很重要:先停、同一個檔就倒回開頭(不重新載入),最後才取消靜音。
      // 之前先取消靜音再換 src → 解鎖用的靜音試播被聽見幾個字,接著重新載入卡一秒、再從頭念(Mia 11/27 回報)
      const a = S.voice; a.onended = () => after('ended'); a.onerror = () => after('error');
      if (first) { try { a.addEventListener('playing', () => dg('playing_' + (a.muted ? 'muted' : 'sound')), { once: true }); } catch (e) {} }
      const same = (a.src || '').indexOf('/' + ln.au + '.mp3') >= 0;
      // 被系統擋下來(沒有手勢授權)時不要硬跳下一句:停在這句、顯示暫停圖示,使用者點一下畫面就從這句有聲音地繼續。
      // 以前任何播放失敗都是等 2.2 秒直接跳下一句 → 第一句「閃一下就過、沒聲音」(12/19 Mia 實機回報)。
      const hold = () => {
        if (done || !S || S.state !== 'playing') return; done = true;
        ['t', 'k'].forEach(w => S.el[w].classList.remove('talk'));
        S.i--; S.paused = true; S.pending = next;
        try { document.getElementById('psPause').classList.add('on'); } catch (e) {}
      };
      const viaWa = () => waPlay(ln.au, () => { dg('wa_ok'); after('ended'); }, () => { if (S) { S.waOk = false; S.waBad = true; } dg('wa_hold', 1); hold(); });
      const fail = (e) => { const n = e && e.name; if (n === 'AbortError') return; dg('fail_' + (n || 'unknown'), 1); if (n === 'NotAllowedError') viaWa(); else later(2200, after); };
      if (!S.waBad && (S.waOk || waFirst())) {
        // iPhone 一律走這條;其他裝置是這一場已經確定 <audio> 會被擋、Web Audio 播得出來才走。Web Audio 失敗過(waBad)就退回 <audio>+點擊
        try { a.pause(); } catch (e) {}
        S.unlocking = false; viaWa();
      } else if (S.unlocking && same) {
        // 點「看這一集」時的靜音試播還沒開始響(音檔還在下載):它是在點擊當下取得授權的,直接讓它當第一句。
        // 以前這裡先暫停再重播——重播那次已經不在點擊裡,iPhone 會擋掉。
        S.unlocking = false; S.unlockFail = fail; a.muted = !sndOn(); dg('reuse_trial');
      } else {
        try { a.pause(); } catch (e) {}
        if (!same) a.src = AU + ln.au + '.mp3?v=2'; else { try { a.currentTime = 0; } catch (e) {} }
        S.unlocking = false; a.muted = !sndOn();   // 聲音關掉時照樣「播」(靜音),字幕才會照原本的節奏走
        const p = a.play(); if (p && p.catch) p.catch(fail);
      }
      later(9000, after);   // 保險:音檔事件沒來也會往下走,不會卡住
    } catch (e) { later(2200, after); }
  }

  // 字幕框固定高(換句時畫面才不會跳);長台詞+振假名放不下時,逐步縮小字級,不讓講話者標籤或翻譯被切掉
  function fitSub() {
    const sub = document.getElementById('psSub'); if (!sub) return;
    const j = sub.querySelector('.ps-j'), z = sub.querySelector('.ps-z'); if (!j) return;
    sub.style.justifyContent = 'flex-start';   // 置中時上方溢出量不到,量的時候先靠上
    for (let fs = 18; fs >= 15 && sub.scrollHeight > sub.clientHeight + 1; fs--) {
      j.style.fontSize = fs + 'px'; j.style.lineHeight = fs >= 16 ? '1.9' : '1.75';
      if (z && fs <= 15) z.style.fontSize = '12.5px';
    }
    sub.style.justifyContent = '';
  }

  function togglePause() {
    if (!S || S.state !== 'playing') return;
    S.paused = !S.paused;
    document.getElementById('psPause').classList.toggle('on', S.paused);
    try {
      if (S.paused) { S.voice.pause(); S.bgm.pause(); try { if (WA && WA.suspend) WA.suspend(); } catch (e) {} }
      else {
        waUnlock();   // 這一下是點擊:順便把 Web Audio 開回來(暫停時收起來的,或一開始沒開成的)
        const pb = S.bgm.play(); if (pb && pb.catch) pb.catch(() => {});
        if (S.pending) { const f = S.pending; S.pending = null; f(); }
        else if (S.voice.src && !S.voice.ended && S.voice.currentTime > 0) { const pv = S.voice.play(); if (pv && pv.catch) pv.catch(() => {}); }
      }
    } catch (e) {}
  }

  function finish() {
    if (!S) return;
    S.state = 'end';
    try { document.querySelector('.ps').classList.remove('playing'); } catch (e) {}
    const sk = S.sk;
    setPose(sk.end); emote({ t: '♪', k: '♪' });
    ['t', 'k'].forEach(w => { S.el[w].classList.remove('talk'); S.el[w].classList.add('hop'); });
    try { S.bgm.volume = bgmOn() ? 0.6 : 0; } catch (e) {}
    const byW = {}; (S.opt.words || []).forEach(w => { byW[w.w] = w; });
    const chips = (sk.used || []).map(x => { const w = byW[x]; return '<span class="pt-eg-chip">' + esc(x) + (w && w.r && w.r !== x ? ' <small>' + esc(w.r) + '</small>' : '') + '</span>'; }).join('');
    document.getElementById('psSub').innerHTML = '<div class="ps-title">' + L('剛剛聽到的這些字,現在來背', 'Now learn the words you just heard') + '</div>'
      + (chips ? '<div class="ps-used">' + chips + '</div>' : '')
      + '<div class="ps-credit">VOICEVOX:ずんだもん / VOICEVOX:猫使アル</div>';
    document.getElementById('psAct').innerHTML = '<button type="button" class="pt-cta" onclick="PathSkit.done()">' + L('開始背單字 →', 'Start the words →') + '</button>'
      + '<button type="button" class="ps-skip" onclick="PathSkit.replay()">' + L('再看一次', 'Watch again') + '</button>';
    try { if (typeof track === 'function') track('pathskit_done', { ep: sk.no }); } catch (e) {}
  }
  function replay() { if (!S) return; ['t', 'k'].forEach(w => S.el[w].classList.remove('hop')); S.el.t.classList.add('off'); S.state = 'title'; void S.el.t.offsetWidth; start(); }
  function stop() {
    if (!S) return;
    S.dead = true; S.timers.forEach(clearTimeout);
    try { if (S.voice) { S.voice.onended = null; S.voice.onerror = null; S.voice.pause(); } } catch (e) {}
    try { if (S.bgm) S.bgm.pause(); } catch (e) {}
    waStop(S);
    S = null;
  }
  function done() { const o = S && S.opt; stop(); if (o && o.onDone) o.onDone(); }
  function skip() { try { if (typeof track === 'function') track('pathskit_skip', { ep: S && S.sk.no }); } catch (e) {} done(); }
  function quit() { const o = S && S.opt; stop(); if (o && o.onQuit) o.onQuit(); }
  function toggleBgm(e) {   // 名字沿用(onclick 已經綁這個),實際是整個聲音的開關
    if (e) e.stopPropagation();
    try { localStorage.setItem('pathskit_snd', sndOn() ? '0' : '1'); } catch (x) {}
    const on = sndOn();
    const b = document.getElementById('psBgm'); if (b) { b.classList.toggle('off', !on); b.innerHTML = SND_IC(on); }
    applySnd();
    const tip = document.getElementById('psSndTip');
    if (tip) { tip.textContent = on ? L('聲音：開', 'Sound on') : L('聲音：關', 'Sound off'); tip.classList.add('on'); clearTimeout(tip._t); tip._t = setTimeout(() => tip.classList.remove('on'), 1600); }
  }

  function ensureCss() {
    if (document.getElementById('psCss')) return;
    const st = document.createElement('style'); st.id = 'psCss';
    st.textContent = [
      '.ps-stage{position:relative;margin-top:14px;border-radius:20px;overflow:hidden;flex:1 1 auto;min-height:170px;max-height:62vh;background:var(--bg3);border:1px solid var(--bd);cursor:pointer;user-select:none;-webkit-user-select:none}',
      '.ps-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 70%}',
      '.ps-stage::after{content:"";position:absolute;left:0;right:0;bottom:0;height:34%;background:linear-gradient(to top,rgba(0,0,0,.22),transparent);pointer-events:none}',
      '.ps-ch{position:absolute;bottom:5%;width:40%;height:58%;z-index:2;transition:transform .9s cubic-bezier(.3,1.3,.5,1);transform-origin:50% 100%;will-change:transform}',
      // 腳下的影子用一塊漸層橢圓(原本是 drop-shadow 濾鏡:角色一直在動,濾鏡每一格都要重算,手機上會卡)
      '.ps-ch::after{content:"";position:absolute;left:14%;right:14%;bottom:-2%;height:9%;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.3),rgba(0,0,0,0));z-index:-1;pointer-events:none}',
      '.ps-fl{display:block;width:100%;height:100%}.ps-ch img{display:block;width:100%;height:100%;object-fit:contain;object-position:50% 100%;will-change:transform;backface-visibility:hidden;animation:psBreath 2.6s ease-in-out infinite;transform-origin:50% 100%}',
      '.ps-fl.on{transform:scaleX(-1)}',
      '.ps-t{left:6%}.ps-t.off{transform:translateX(-140%)}.ps-k{right:6%}.ps-k img{animation-delay:-1.1s}',
      '.ps-ch.talk img{animation:psTalk .42s ease-in-out infinite}',
      '.ps-ch.hop img{animation:psHop .7s ease-in-out infinite}.ps-k.hop img{animation-delay:-.35s}',
      '.ps-emo{position:absolute;top:-6%;left:50%;transform:translateX(-50%);font-size:26px;font-weight:900;color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.35),0 0 10px rgba(0,0,0,.25);opacity:0;z-index:3;pointer-events:none}',
      '.ps-emo.on{animation:psEmo 1.5s ease-out forwards}',
      '.ps-ep{position:absolute;top:12px;left:12px;z-index:4;font-size:12px;font-weight:800;color:#fff;background:rgba(0,0,0,.42);border-radius:999px;padding:4px 12px}',
      '.ps-bgm{position:absolute;top:8px;right:8px;z-index:6;width:42px;height:42px;border-radius:50%;border:0;background:rgba(0,0,0,.5);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;-webkit-tap-highlight-color:transparent;transition:transform .12s}.ps-bgm:active{transform:scale(.9)}',
      '.ps-snd-tip{position:absolute;top:16px;right:58px;z-index:6;font-size:12.5px;font-weight:800;color:#fff;background:rgba(0,0,0,.62);border-radius:999px;padding:5px 12px;opacity:0;transform:translateX(6px);transition:opacity .18s,transform .18s;pointer-events:none;white-space:nowrap}.ps-snd-tip.on{opacity:1;transform:none}',
      '.ps-bgm.off{background:rgba(0,0,0,.72)}',
      '.ps-pause{position:absolute;inset:0;z-index:5;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.35);color:#fff;font-size:34px}.ps-pause.on{display:flex}',
      '.ps-dots{flex:0 0 auto;display:flex;gap:6px;justify-content:center;margin:14px 0 14px}.ps-dots i{width:22px;height:5px;border-radius:3px;background:var(--bd);transition:background .3s}.ps-dots i.on{background:var(--ac)}',
      '.ps-sub{flex:0 0 auto;height:150px;overflow:hidden;display:flex;flex-direction:column;justify-content:center;background:var(--bg3);border-radius:14px;padding:14px 16px;margin-bottom:14px}',
      '.ps-who{display:inline-block;align-self:flex-start;font-size:12px;font-weight:800;border-radius:999px;padding:2px 10px;margin-bottom:8px;color:#fff}.ps-who.wt{background:#B9793A}.ps-who.wk{background:#4A7FB5}',
      '.ps-j{font-size:18px;line-height:1.9;font-weight:700}.ps-j b{color:var(--ac)}.ps-z{font-size:13.5px;color:var(--tx2);margin-top:4px}',
      '.ps-title{font-size:16px;font-weight:900;margin-bottom:6px}.ps-intro{font-size:13.5px;color:var(--tx2);line-height:1.6}',
      '.ps-used{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.ps-credit{font-size:10.5px;color:var(--tx3);margin-top:12px}',
      '.ps.playing .ps-sub{height:190px}.ps.playing .ps-act{min-height:36px}.ps-act{flex:0 0 auto;display:flex;flex-direction:column;gap:12px;min-height:104px;justify-content:flex-end}.ps-act .pt-cta{display:flex;align-items:center;justify-content:center;gap:6px}',
      '.ps-skip{background:none;border:0;color:var(--tx2);font:inherit;font-size:13.5px;padding:8px;cursor:pointer;text-decoration:underline;text-underline-offset:3px}',
      '.ps-hint{text-align:center;font-size:12.5px;color:var(--tx3);padding:8px 0}',
      '@keyframes psBreath{0%,100%{transform:scale(1,1)}50%{transform:scale(1.015,.985)}}',
      '@keyframes psTalk{0%,100%{transform:translateY(0) scale(1,1)}50%{transform:translateY(-5%) scale(.98,1.03)}}',
      '@keyframes psHop{0%,100%{transform:translateY(0)}50%{transform:translateY(-9%)}}',
      '@keyframes psEmo{0%{opacity:0;transform:translate(-50%,10px) scale(.5)}18%{opacity:1;transform:translate(-50%,-6px) scale(1.25)}30%{transform:translate(-50%,0) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-10px) scale(1)}}',
      '@media (prefers-reduced-motion:reduce){.ps-ch img,.ps-ch.talk img,.ps-ch.hop img{animation:none}}'
    ].join('');
    document.head.appendChild(st);
  }

  root.PathSkit = { ensure, prewarm, tr, has, play, start, skip, done, quit, replay, toggleBgm, stop };
})(window);
