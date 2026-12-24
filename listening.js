// ========== LISTENING PRACTICE ==========
const Listening = (() => {
  const SCORE_KEY = 'listening_scores';
  const DONE_KEY = 'listening_done';  // { [item.id]: timestamp } — 答過的題目不再出現
  let currentItem = null;
  let replaysLeft = 2;
  let score = 0;
  let total = 0;
  let queue = [];
  let answered = [];
  let practiceMode = false;
  // 日檢模式(2026-09-15 用戶回饋:題目選項中文會看關鍵字選答案):題目與選項用日文(qj/oj),答完才顯示中文。
  let jpMode = true; try { jpMode = localStorage.getItem('ls_jp') !== '0'; } catch (e) {}
  let speedOverride = null;
  let selectedLevel = 'n5';

  // ── item bank ──
  let items = window.LISTENING_ITEMS || [];
  // lang=en:題目/選項就地換英文(reading-listening-en.js;日文音檔腳本不動)
  // _rlEn:只有 en 才有 RL_EN(q_en/options_en)疊層;ko/vi/id/th 的 q/options 已由 app.html 在 setItems 前就地覆蓋
  function _rlEn() { try { return localStorage.getItem('ui_lang') === 'en'; } catch (e) { return false; } }
  // _fg:任一外語(en/ko/vi/id/th)→ 類型標籤走 I18n.pick、停用日文題幹模式
  function _fg() { try { return (typeof I18n !== 'undefined' && I18n.isForeign) ? I18n.isForeign() : ['en', 'ko', 'vi', 'id', 'th'].indexOf(localStorage.getItem('ui_lang')) >= 0; } catch (e) { return false; } }
  function _typeLabel(t) { try { return (_fg() && typeof I18n !== 'undefined' && I18n.pick) ? I18n.pick(t, _TYPE_EN[t] || t) : t; } catch (e) { return t; } }
  var _TYPE_EN = { '日常会話': 'Everyday conversation', 'お知らせ': 'Announcement', 'メール': 'Email', '説明文': 'Explanatory text', '新聞記事風': 'News-style article', 'エッセイ': 'Essay', '短い会話': 'Short conversation', '説明を聞く': 'Listen to an explanation', '単語聞き取り': 'Word listening' };
  function setItems(arr) {
    items = arr || [];
    if (_rlEn() && window.RL_EN && window.RL_EN.listening) {
      items.forEach(function (x) { if (_TYPE_EN[x.type]) x.type = _TYPE_EN[x.type]; var e = window.RL_EN.listening[x.id]; if (e) { x.q = e.q_en; x.options = e.options_en; } });
    }
  }

  // ── helpers ──
  function getScores() { try { return JSON.parse(localStorage.getItem(SCORE_KEY)) || {}; } catch(e) { return {}; } }
  function saveScores(d) { localStorage.setItem(SCORE_KEY, JSON.stringify(d)); }
  function getDone() { try { return JSON.parse(localStorage.getItem(DONE_KEY)) || {}; } catch(e) { return {}; } }
  function saveDone(d) {
    localStorage.setItem(DONE_KEY, JSON.stringify(d));
    if (typeof saveAllCloud === 'function') saveAllCloud();
  }
  function markDone(id) { const d = getDone(); d[id] = Date.now(); saveDone(d); }
  function resetDone(level) {
    if (!level) { localStorage.removeItem(DONE_KEY); if (typeof saveAllCloud === 'function') saveAllCloud(); return; }
    const d = getDone();
    // 只清掉該等級的 id（id 格式：l-n5-1, l-n4-3...）
    const prefix = 'l-' + level + '-';
    Object.keys(d).forEach(k => { if (k.startsWith(prefix)) delete d[k]; });
    saveDone(d);
  }
  function doneCountFor(level) {
    const d = getDone();
    const prefix = 'l-' + level + '-';
    return Object.keys(d).filter(k => k.startsWith(prefix)).length;
  }

  let __lsAudio = null;
  let __lsToken = 0;  // 每次呼叫 speakText 加 1，用來作廢「play() pending 中卻被新呼叫蓋掉」的舊音
  function stopAudio() {
    __lsToken++;
    if (window.speechSynthesis) speechSynthesis.cancel();
    if (__lsAudio) {
      try { __lsAudio.pause(); __lsAudio.src = ''; } catch (e) {}
      __lsAudio = null;
    }
  }
  function _en(zh, en) { try { return (typeof enOr === 'function') ? enOr(zh, en) : zh; } catch (e) { return zh; } }
  function _useJp(item) { return jpMode && !_fg() && item && item.qj && Array.isArray(item.oj) && item.oj.length === 4; }
  function _fr(t) { try { return (window.furiganaHTMLRich || window.furiganaHTML) ? (window.furiganaHTMLRich || window.furiganaHTML)(t) : t; } catch (e) { return t; } }
  function _qText(item) { return _useJp(item) ? _fr(item.qj) : item.q; }
  function _optList(item) { return _useJp(item) ? item.oj.map(_fr) : item.options; }
  function _hasAudio(t) { try { return !!(window.__TTS && window.__TTS[String(t || '').trim()]); } catch (e) { return false; } }
  function sayQuestion() { if (currentItem && currentItem.qj && _hasAudio(currentItem.qj)) speakText(currentItem.qj, speedOverride || currentItem.speed); }
  function speakText(text, rate, onEnd) {
    const t2 = (text || '').trim();
    if (!t2) return;
    stopAudio();
    const myToken = __lsToken;
    const hash = window.__TTS && window.__TTS[t2];
    if (hash) {
      const audio = new Audio(window.ttsUrl ? window.ttsUrl(hash) : 'audio/tts/' + hash + '.mp3');
      audio.playbackRate = rate || 0.85;
      if (onEnd) audio.onended = () => { if (__lsToken === myToken) { try { onEnd(); } catch (e) {} } };
      audio.play().then(() => {
        // 在 play() Promise resolve 之前若有更新的呼叫進來，這份音檔要作廢
        if (__lsToken !== myToken) { try { audio.pause(); audio.src=''; } catch(e){} return; }
        __lsAudio = audio;
      }).catch(() => {
        // 全站政策:絕不退瀏覽器機器音。真載入失敗給提示,不出戲。
        if (__lsToken === myToken && typeof showToast === 'function') showToast('音檔載入失敗,請檢查網路後再按一次 <i data-ic=volume></i>');
      });
      return;
    }
    // 沒預錄音檔=資料缺口(收集器已全量覆蓋,理論上不會走到);靜默並提示,不用機器音充數
    if (typeof showToast === 'function') showToast('這題音檔暫缺,已記錄,近期補上 ');
  }
  function speakBrowser(text, rate) {
    if (!window.speechSynthesis) { AppUI.alert(t('ls_no_tts')); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    u.rate = rate || 0.85;
    const voices = speechSynthesis.getVoices();
    const jaVoice = voices.find(v => v.lang.startsWith('ja'));
    if (jaVoice) u.voice = jaVoice;
    speechSynthesis.speak(u);
  }

  // ── UI ──
  function start() {
    const box = document.getElementById('quizBox');
    const scores = getScores();
    const levelStats = ['n5','n4','n3','n2','n1'].map(lv => {
      const s = scores[lv] || { correct: 0, total: 0 };
      const pct = s.total ? Math.round(s.correct / s.total * 100) : 0;
      const total = items.filter(i => i.level === lv).length;
      const done = doneCountFor(lv);
      return `<span style="font-size:11px;color:var(--tx2)">${lv.toUpperCase()}: ${done}/${total}題已答 · ${s.correct}/${s.total} 正確 (${pct}%)</span>`;
    }).join(' ');

    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3 style="margin:0">${t('ls_title')}</h3>
        <button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="Listening.close()"><i data-ic=x></i></button>
      </div>
      <p style="font-size:13px;color:var(--tx2);margin-bottom:6px">${t('ls_subtitle')}</p>
      <p style="font-size:11px;color:var(--tx3);margin-bottom:12px">${t('ls_hint')}</p>
      <div class="qf"><label>${t('quiz_level')}</label><div class="qo" id="lsLevel">
        <button class="on" data-v="n5">N5</button><button data-v="n4">N4</button>
        <button data-v="n3">N3</button><button data-v="n2">N2</button>
        <button data-v="n1">N1</button>
      </div></div>
      <div class="qf"><label>${t('quiz_count')}</label><div class="qo" id="lsCount">
        <button data-v="3">3</button><button class="on" data-v="5">5</button><button data-v="all">${t('ls_all')}</button>
      </div></div>
      <div class="qf"><label>${t('ls_mode')}</label><div class="qo" id="lsMode">
        <button class="on" data-v="test">${t('ls_mode_test')}</button>
        <button data-v="practice">${t('ls_mode_practice')}</button>
      </div></div>
      <div class="qf"><label>${_en('題目・選項', 'Question & options')}</label><div class="qo" id="lsLang">
        <button class="${jpMode ? 'on' : ''}" data-v="jp">${_en('日文(日檢模式)', 'Japanese (JLPT style)')}</button>
        <button class="${jpMode ? '' : 'on'}" data-v="zh">${_en('中文', 'Chinese/English')}</button>
      </div></div>
      <div style="margin:10px 0;display:flex;flex-direction:column;gap:3px">${levelStats}</div>
      <button class="qstart" onclick="Listening.begin()">${t('ls_start')}</button>
      <div style="display:flex;gap:8px;margin-top:8px">
        <button class="qclose" style="flex:1;margin:0" onclick="Listening.close()">${t('ls_cancel')}</button>
        <button class="qclose" style="flex:1;margin:0;color:var(--ac)" onclick="Listening.resetCurrent()" title="重置目前選擇等級的已答記錄">↺ 重置進度</button>
      </div>`;
    box.querySelectorAll('.qo').forEach(g => {
      g.querySelectorAll('button').forEach(b => {
        b.onclick = () => { g.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); };
      });
    });
    // 等級預設跟著目前在看的等級(以前固定停在 N5:在 N2 的人沒注意就會做到 N5 的題)
    try { const cb = typeof currentLevel !== 'undefined' && box.querySelector('#lsLevel button[data-v="' + currentLevel + '"]'); if (cb) cb.click(); } catch (e) {}
    if (typeof cvtStaticUI === 'function') cvtStaticUI(box);   // 簡中:轉設定框寫死的繁體字(無日文,安全)
    document.getElementById('quizBg').classList.add('show');

    // Warm up speech synthesis
    if (window.speechSynthesis) speechSynthesis.getVoices();
  }

  let lastCountVal = '5';
  let lastBatchIds = [];  // 上一輪用過的題目 id，下一輪優先排除
  async function begin() {
    // 從起始面板讀設定；若從結果頁呼叫則面板不存在，沿用上次（防止按鈕無反應）
    const lvEl = document.querySelector('#lsLevel .on');
    const ctEl = document.querySelector('#lsCount .on');
    const mdEl = document.querySelector('#lsMode .on');
    if (lvEl) { if (selectedLevel !== lvEl.dataset.v) lastBatchIds = []; selectedLevel = lvEl.dataset.v; }
    if (ctEl) lastCountVal = ctEl.dataset.v;
    if (mdEl) practiceMode = mdEl.dataset.v === 'practice';
    const lgEl = document.querySelector('#lsLang .on');
    if (lgEl) { jpMode = lgEl.dataset.v === 'jp'; try { localStorage.setItem('ls_jp', jpMode ? '1' : '0'); } catch (e) {} }

    const pool = items.filter(i => i.level === selectedLevel);
    if (!pool.length) { AppUI.alert(t('ls_no_data')); return; }

    // 排除已答過的題目 — 用完了才允許 fallback 到全 pool（重複舊題）
    const done = getDone();
    let available = pool.filter(i => !done[i.id]);
    let exhausted = false;
    if (available.length === 0) {
      // 全部題目都答過了 — 提示使用者並用全 pool（或返回讓使用者重置）
      if (!(await AppUI.confirm('你已完成這個等級的所有題目！\n按「確定」重置進度從頭再來，按「取消」回到設定頁。'))) return;
      resetDone(selectedLevel);
      available = pool.slice();
      exhausted = true;
    }

    const wantCount = lastCountVal === 'all' ? available.length : Math.min(parseInt(lastCountVal), available.length);
    const shuffled = [...available].sort(() => Math.random() - 0.5);
    queue = shuffled.slice(0, wantCount);
    lastBatchIds = queue.map(q => q.id);

    score = 0;
    total = queue.length;
    answered = [];
    speedOverride = null;

    renderItem(0);
  }
  // 再聽同一批（不重新抽）
  function retrySame() {
    if (!queue || !queue.length) return begin();
    score = 0;
    total = queue.length;
    answered = [];
    speedOverride = null;
    renderItem(0);
  }

  function renderItem(idx) {
    if (idx >= queue.length) { showResults(); return; }
    currentItem = queue[idx];
    // 渲染時保底 overlay 當前題(免受資料載入時機影響;冪等)
    if (currentItem && _rlEn() && window.RL_EN && window.RL_EN.listening) {
      if (_TYPE_EN[currentItem.type]) currentItem.type = _TYPE_EN[currentItem.type];
      var _e = window.RL_EN.listening[currentItem.id];
      if (_e) { currentItem.q = _e.q_en; currentItem.options = _e.options_en; }
    }
    replaysLeft = practiceMode ? 999 : 2;

    const box = document.getElementById('quizBox');
    const rateDisplay = speedOverride || currentItem.speed;

    box.innerHTML = `
      <div class="qhd">
        <span style="display:flex;align-items:center;gap:6px">
          <span class="cf-lv">${currentItem.level.toUpperCase()}</span>
          <span style="font-size:12px">${_typeLabel(currentItem.type)}</span>
          <span style="font-size:11px;color:var(--tx3)">${idx + 1} / ${queue.length}</span>
        </span>
        <span style="display:flex;align-items:center;gap:6px">
          <span style="font-size:12px;color:var(--tx2)">${t('quiz_score', { n: score })}</span>
          <button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="Listening.close()"><i data-ic=x></i></button>
        </span>
      </div>

      <div style="text-align:center;padding:24px 0">
        <button id="lsPlayBtn" onclick="Listening.play()" style="width:72px;height:72px;border-radius:50%;border:3px solid var(--ac2);background:var(--bg2);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:.2s">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="var(--ac2)" stroke="none"><polygon points="6,3 20,12 6,21"/></svg>
        </button>
        <div style="margin-top:8px;font-size:12px;color:var(--tx2)" id="lsReplayInfo">
          ${practiceMode ? t('ls_practice_info') : t('ls_plays_left', { n: replaysLeft })}
        </div>
      </div>

      ${practiceMode ? `
      <div style="display:flex;justify-content:center;gap:6px;margin-bottom:14px">
        <button onclick="Listening.setSpeed(0.7)" class="ls-speed-btn" style="font-size:11px;padding:4px 10px;border:1px solid var(--bd);border-radius:6px;background:${rateDisplay===0.7?'var(--ac2)':'var(--bg2)'};color:${rateDisplay===0.7?'#fff':'var(--tx2)'};cursor:pointer">0.7x</button>
        <button onclick="Listening.setSpeed(null)" class="ls-speed-btn" style="font-size:11px;padding:4px 10px;border:1px solid var(--bd);border-radius:6px;background:${!speedOverride?'var(--ac2)':'var(--bg2)'};color:${!speedOverride?'#fff':'var(--tx2)'};cursor:pointer">${t('ls_speed_normal')}</button>
        <button onclick="Listening.setSpeed(1.2)" class="ls-speed-btn" style="font-size:11px;padding:4px 10px;border:1px solid var(--bd);border-radius:6px;background:${rateDisplay===1.2?'var(--ac2)':'var(--bg2)'};color:${rateDisplay===1.2?'#fff':'var(--tx2)'};cursor:pointer">1.2x</button>
      </div>` : ''}

      <div style="font-size:15px;font-weight:600;margin-bottom:10px;color:var(--tx);display:flex;gap:8px;align-items:flex-start"><span style="flex:1">${_qText(currentItem)}</span>${(_useJp(currentItem) && _hasAudio(currentItem.qj)) ? '<button onclick="Listening.sayQuestion()" title="播放題目" style="flex:0 0 auto;background:var(--bg3);border:1px solid var(--bd);border-radius:8px;padding:2px 8px;cursor:pointer;color:var(--ac2)"><i data-ic=volume></i></button>' : ''}</div>
      <div class="qopts" id="lsOpts">
        ${_optList(currentItem).map((o, i) => '<button class="qopt" onclick="PickSubmit.pick(this,function(){Listening.answer(' + idx + ',' + i + ')})">' + o + '</button>').join('')}
      </div>${PickSubmit.btnHtml()}
      <div id="lsZh" style="display:none;margin-top:10px;font-size:13px;color:var(--tx2);line-height:1.7"></div>
      <div id="lsScript" style="display:none;margin-top:12px;padding:12px;background:var(--bg3);border-radius:8px;border:1px solid var(--bd)">
        <div style="font-size:11px;color:var(--tx2);margin-bottom:4px;font-weight:600">${t('ls_script')}</div>
        <div style="font-size:14px;line-height:2;color:var(--tx)">${currentItem.script.split('\n').map(l => { const f = window.furiganaHTMLRich || window.furiganaHTML; return f ? f(l) : l; }).join('<br>')}</div>
      </div>
      <div id="lsNav" style="margin-top:12px"></div>`;

    // Auto-play on render
    setTimeout(() => { play(); }, 300);
  }

  function play() {
    if (replaysLeft <= 0 && !practiceMode) return;
    const rate = speedOverride || currentItem.speed;
    // 日檢模式:原文播完接著唸日文題目(像真的聽解:先聽對話再聽問題)
    speakText(currentItem.script.replace(/\n/g, '。'), rate, (_useJp(currentItem) && _hasAudio(currentItem.qj)) ? () => setTimeout(() => { if (currentItem && currentItem.qj) speakText(currentItem.qj, rate); }, 500) : null);   // 題目音檔還沒生成時安靜略過
    if (!practiceMode) {
      replaysLeft--;
      const info = document.getElementById('lsReplayInfo');
      if (info) info.textContent = t('ls_plays_left', { n: replaysLeft });
    }
    const btn = document.getElementById('lsPlayBtn');
    if (btn) {
      if (replaysLeft <= 0 && !practiceMode) {
        btn.style.opacity = '0.3';
        btn.style.cursor = 'not-allowed';
      }
    }
  }

  function setSpeed(s) {
    speedOverride = s;
    // Re-render speed buttons only
    const btns = document.querySelectorAll('.ls-speed-btn');
    if (!btns.length) return;
    const rateDisplay = speedOverride || currentItem.speed;
    const speeds = [0.7, null, 1.2];
    btns.forEach((btn, i) => {
      const spd = speeds[i];
      const active = spd === speedOverride;
      btn.style.background = active ? 'var(--ac2)' : 'var(--bg2)';
      btn.style.color = active ? '#fff' : 'var(--tx2)';
    });
  }

  function answer(qIdx, optIdx) {
    const item = queue[qIdx];
    const correct = optIdx === item.correct;
    if (correct) score++;
    if (typeof Calendar !== 'undefined' && Calendar.logActivity) Calendar.logActivity('quiz');   // 聽解答題算進今日目標
    answered.push({ q: item.q, correct, type: item.type });
    markDone(item.id);  // 答過就標記，下輪不再抽到
    if (!correct && typeof Stats !== 'undefined' && Stats.addWrongQuestion) {
      Stats.addWrongQuestion({ mode:'listening', id:item.id, level:item.level, text:item.script, q:item.q, options:item.options, correctIdx:item.correct, userIdx:optIdx });
    }

    const opts = document.querySelectorAll('#lsOpts .qopt');
    opts.forEach((b, i) => {
      b.disabled = true;
      if (i === item.correct) b.classList.add('qcorrect');
      if (i === optIdx && !correct) b.classList.add('qwrong');
    });

    // Show script
    const scriptEl = document.getElementById('lsScript');
    if (scriptEl) scriptEl.style.display = 'block';
    // 日檢模式:答完才給中文題目與正解(學習用),不影響作答時的純日文
    const zhEl = document.getElementById('lsZh');
    if (zhEl && _useJp(item)) { zhEl.style.display = 'block'; zhEl.innerHTML = '<b>' + _en('中文：', 'Meaning: ') + '</b>' + item.q + '　→　' + item.options[item.correct]; }

    // Show nav
    const navDiv = document.getElementById('lsNav');
    if (qIdx < queue.length - 1) {
      navDiv.innerHTML = `<button class="qstart" onclick="Listening.renderItem(${qIdx + 1})">${t('rd_next')}</button>`;
    } else {
      navDiv.innerHTML = `<button class="qstart" onclick="Listening.showResults()">${t('rd_show_result')}</button>`;
    }

    // 答完該題就停掉還在播的音檔
    stopAudio();
  }

  function showResults() {
    const pct = total > 0 ? Math.round(score / total * 100) : 0;

    // Save scores
    const scores = getScores();
    if (!scores[selectedLevel]) scores[selectedLevel] = { correct: 0, total: 0 };
    scores[selectedLevel].correct += score;
    scores[selectedLevel].total += total;
    saveScores(scores);

    const cls = pct >= 80 ? 'good' : pct >= 50 ? 'ok' : 'bad';
    const box = document.getElementById('quizBox');
    box.innerHTML = `
      <h3>${t('ls_result')}</h3>
      <div class="qscore ${cls}">${score} / ${total} (${pct}%)</div>
      <div style="font-size:13px;color:var(--tx2);margin-bottom:8px">${selectedLevel.toUpperCase()} | ${practiceMode ? t('ls_mode_practice') : t('ls_mode_test')}</div>
      <div class="qresults">${answered.map(a =>
        '<div class="qr ' + (a.correct ? 'ok' : 'ng') + '"><span class="qrc">' + (a.correct ? '<i data-ic=check></i>' : '<i data-ic=x></i>') + '</span><span>' + a.q + '</span><span style="font-size:11px;color:var(--tx3);margin-left:auto">' + _typeLabel(a.type) + '</span></div>'
      ).join('')}</div>
      <div class="qactions">
        <button class="qstart" onclick="Listening.begin()">下一組</button>
        <button class="qstart" style="background:var(--bg3);color:var(--tx)" onclick="Listening.retrySame()">再聽同一組</button>
        <button class="qclose" onclick="Listening.close()">${t('ls_close')}</button>
      </div>`;
  }

  function close() {
    stopAudio();
    document.getElementById('quizBg').classList.remove('show');
  }

  async function resetCurrent() {
    const lvEl = document.querySelector('#lsLevel .on');
    const lv = lvEl ? lvEl.dataset.v : selectedLevel;
    const done = doneCountFor(lv);
    if (!done) { AppUI.alert(`${lv.toUpperCase()} 還沒答過任何題目，沒東西可以重置。`); return; }
    if (!(await AppUI.confirm(`確定要重置 ${lv.toUpperCase()} 的已答記錄嗎？\n（${done} 題會重新加入抽題池）`))) return;
    resetDone(lv);
    start();  // 重新渲染 start 畫面，更新計數
  }
  return { start, begin, retrySame, play, setSpeed, answer, renderItem, showResults, close, resetCurrent, setItems, sayQuestion };
})();
