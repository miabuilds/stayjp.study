// ========== QUIZ MODE ==========
const Quiz = (() => {
  let questions = [];
  let current = 0;
  let score = 0;
  let results = [];
  let quizType = 'word2meaning';
  let quizLevel = 'n5';
  let quizRange = 'all';  // 'all' 全部 | 'today' 今日學習
  let picked = null;     // 選擇題:目前選取的選項(按「送出」才判對錯)
  let judged = false;
  let showKanji = false; // word2meaning 題型：預設隱藏漢字（較難、測真實能力）

  function start() {
    const box = document.getElementById('quizBox');
    box.innerHTML = `
      <h3 class="qs-title">${t('quiz_title')}</h3>
      <div class="qf"><label>${t('quiz_level')}</label><div class="qo qseg" id="qLevel">
        <button class="on" data-v="n5">N5</button><button data-v="n4">N4</button>
        <button data-v="n3">N3</button><button data-v="n2">N2</button><button data-v="n1">N1</button>
      </div></div>
      <div class="qf"><label>${t('quiz_type')}</label><div class="qo qgrid" id="qType">
        <button class="on" data-v="word2meaning"><i data-ic=eye></i><span>${t('type_ja_zh')}</span></button>
        <button data-v="meaning2word"><i data-ic=globe></i><span>${t('type_zh_ja')}</span></button>
        <button data-v="reading"><i data-ic=speak></i><span>${t('type_reading')}</span></button>
        <button data-v="typing"><i data-ic=grid></i><span>${t('type_typing')}</span></button>
        <button data-v="listen"><i data-ic=headphones></i><span>${_pk('聽音選意思', 'Listen → meaning')}</span></button>
        <button data-v="cloze"><i data-ic=clipboard></i><span>${_pk('例句填空', 'Fill in the sentence')}</span></button>
        <button data-v="handwrite"><i data-ic=edit></i><span>${_pk('手寫', 'Handwriting')}</span></button>
      </div></div>
      <div class="qf"><label>範圍</label><div class="qo qseg" id="qRange">
        <button class="on" data-v="all">全部</button>
        <button data-v="today">今日學習</button>
        <button data-v="new">還沒學過</button>
      </div></div>
      <div class="qf"><label>${t('quiz_count')}</label><div class="qo qseg" id="qCount">
        <button data-v="10">10</button><button class="on" data-v="20">20</button><button data-v="50">50</button>
      </div></div>
      <button class="qstart" onclick="Quiz.begin()">${t('quiz_start')}</button>
      <button class="qclose" onclick="Quiz.close()">${t('quiz_cancel')}</button>`;
    _cssSet();
    box.querySelectorAll('.qo').forEach(g => {
      if (g.classList.contains('qseg')) g.insertAdjacentHTML('afterbegin', '<span class="qseg-ind" aria-hidden="true"></span>');
      g.querySelectorAll('button').forEach(b => {
        b.onclick = () => {
          if (b.classList.contains('on')) return;
          g.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on');
          _segMove(g, true);
        };
      });
    });
    // 等面板滑上來、字型排好後再量位置(不量的話指示塊會停在 0 寬)
    const _segAll = () => box.querySelectorAll('.qseg').forEach(g => _segMove(g, false));
    requestAnimationFrame(() => requestAnimationFrame(_segAll));
    setTimeout(_segAll, 350);
    if (!window.__qsegRz) { window.__qsegRz = 1; addEventListener('resize', () => document.querySelectorAll('#quizBox .qseg').forEach(g => _segMove(g, false))); }
    // 等級預設跟著目前在看的等級(以前固定停在 N5:在 N2 的人沒注意就會做到 N5 的題)
    try { const cb = typeof currentLevel !== 'undefined' && box.querySelector('#qLevel button[data-v="' + currentLevel + '"]'); if (cb) cb.click(); } catch (e) {}
    if (typeof cvtStaticUI === 'function') cvtStaticUI(box);   // 簡中:把寫死的 範圍/全部/今日學習 轉簡(設定框無日文,安全)
    document.getElementById('quizBg').classList.add('show');
    try { if (window.Path && Path.fullOn) Path.fullOn(); } catch (e) {}   // 2026-11-29 跟複習卡同一套整頁面板(之前只有這裡還是小彈窗)
  }

  // ===== 設定頁的按鈕(2026-12-29 Mia:「按鈕可以好看一點嗎 uiux 優化下 絲滑點」)=====
  // 級別／範圍／題數 = 分段切換:選中的白色滑塊會滑過去;題型 = 兩欄卡片(圖示＋字),選中有主色框＋淡底。
  function _segMove(g, anim) {
    const ind = g.querySelector('.qseg-ind'), on = g.querySelector('button.on');
    if (!ind || !on || !on.offsetWidth) return;
    if (!anim) ind.style.transition = 'none';
    ind.style.width = on.offsetWidth + 'px'; ind.style.height = on.offsetHeight + 'px';
    ind.style.transform = 'translate3d(' + on.offsetLeft + 'px,' + on.offsetTop + 'px,0)';
    ind.style.opacity = '1';
    if (!anim) { void ind.offsetWidth; ind.style.transition = ''; }
  }
  function _cssSet() {
    if (document.getElementById('qSetCss')) return;
    const st = document.createElement('style'); st.id = 'qSetCss';
    const E = 'cubic-bezier(.2,.8,.2,1)';
    st.textContent = '#quizBox .qs-title{margin:2px 0 6px;font-size:22px;font-weight:800;letter-spacing:.01em}'
      + '#quizBox .qf{margin:16px 0 0}#quizBox .qf>label{font-size:12.5px;font-weight:700;color:var(--tx3);letter-spacing:.06em;margin-bottom:8px}'
      + '#quizBox .qseg{position:relative;display:flex;flex-wrap:nowrap;gap:0;padding:4px;border-radius:14px;background:var(--bg3);isolation:isolate}'
      + '#quizBox .qseg .qseg-ind{position:absolute;left:0;top:0;z-index:0;border-radius:10px;background:var(--bg2);opacity:0;box-shadow:0 1px 2px rgba(0,0,0,.08),0 4px 12px rgba(0,0,0,.08);transition:transform .38s ' + E + ',width .38s ' + E + ',opacity .2s;pointer-events:none}'
      + '#quizBox .qseg button{position:relative;z-index:1;flex:1 1 0;min-width:0;min-height:42px!important;padding:6px 4px!important;border:0!important;border-radius:10px;background:transparent!important;color:var(--tx2)!important;font-size:15px!important;font-weight:600;box-shadow:none!important;transition:color .25s,transform .15s ' + E + '!important;white-space:normal;line-height:1.2;overflow-wrap:anywhere}'
      + '#quizBox .qseg button.on{color:var(--ac)!important;font-weight:800}'
      + '#quizBox .qseg button:active{transform:scale(.94)}'
      + '#quizBox .qgrid{display:grid;grid-template-columns:1fr 1fr;gap:8px}'
      + '#quizBox .qgrid button{display:flex;align-items:center;gap:10px;min-height:50px!important;padding:8px 12px!important;border:1.5px solid var(--bd)!important;border-radius:14px;background:var(--bg2)!important;color:var(--tx)!important;font-size:14.5px!important;font-weight:600;text-align:left;line-height:1.3;box-shadow:0 1px 2px rgba(0,0,0,.04)!important;transition:border-color .25s,background-color .25s,box-shadow .25s,transform .15s ' + E + '!important}'
      + '#quizBox .qgrid button i{flex:none;width:30px;height:30px;border-radius:9px;display:grid!important;place-items:center;background:var(--bg3);color:var(--tx2);transition:background-color .25s,color .25s,transform .35s ' + E + '}'
      + '#quizBox .qgrid button i svg{width:17px!important;height:17px!important;vertical-align:0!important;display:block}'
      + '#quizBox .qgrid button span{min-width:0;overflow-wrap:anywhere}'
      + '#quizBox .qgrid button.on{border-color:var(--ac)!important;background:color-mix(in srgb,var(--ac) 9%,var(--bg2))!important;box-shadow:0 4px 14px color-mix(in srgb,var(--ac) 18%,transparent)!important}'
      + '#quizBox .qgrid button.on i{background:var(--ac);color:#fff;transform:scale(1.06)}'
      + '#quizBox .qgrid button:active{transform:scale(.96)}'
      + '#quizBox:has(>.qf)>.qstart{border-radius:16px;min-height:54px;font-size:17px!important;font-weight:800;letter-spacing:.04em;box-shadow:0 8px 20px color-mix(in srgb,var(--ac) 30%,transparent);transition:transform .15s ' + E + ',box-shadow .2s!important}'
      + '#quizBox:has(>.qf)>.qstart:active{transform:scale(.97);box-shadow:0 3px 10px color-mix(in srgb,var(--ac) 25%,transparent)}'
      + '#quizBox .qf:has(+.qstart){margin-bottom:22px}'
      + '#quizBox:has(>.qf)>.qclose{border:0;background:transparent;color:var(--tx2)}'
      + 'html[data-fs=xlarge] #quizBox .qgrid{grid-template-columns:1fr}'
      + '@media(prefers-reduced-motion:reduce){#quizBox .qseg .qseg-ind,#quizBox .qgrid button,#quizBox .qgrid button i{transition:none!important}}';
    document.head.appendChild(st);
  }

  // 站內提示視窗(不用原生 alert);AppUI 沒載到才退 toast
  function _say(msg) {
    if (window.AppUI && AppUI.alert) AppUI.alert(msg);
    else if (typeof showToast === 'function') showToast(msg);
  }

  function begin() {
    const lvEl = document.querySelector('#qLevel .on');
    const tyEl = document.querySelector('#qType .on');
    const rgEl = document.querySelector('#qRange .on');
    const ctEl = document.querySelector('#qCount .on');
    if (lvEl) quizLevel = lvEl.dataset.v;
    if (tyEl) quizType = tyEl.dataset.v;
    if (rgEl) quizRange = rgEl.dataset.v;
    const count = ctEl ? parseInt(ctEl.dataset.v) : (questions.length || 20);
    const data = getVocabData(quizLevel);
    if (!data || !data.length) { _say(t('quiz_no_data')); return; }

    // 「今日學習」範圍 = daily-bar 顯示的當前批次（offset ~ offset+DAILY_NEW）
    let source = data;
    if (quizRange === 'today') {
      if (typeof getDailyProgress !== 'function' || typeof DAILY_NEW === 'undefined') {
        _say(_pk('找不到今日學習資料，請改用「全部」', 'Could not find today\'s words. Please use "All".')); return;
      }
      const prog = getDailyProgress(quizLevel);
      source = data.slice(prog.totalOffset, prog.totalOffset + DAILY_NEW);
      if (!source.length) {
        _say(_pk('今日還沒學任何單字，請先到單字模式開始學習，或選「全部」範圍。', 'You have not studied any words today. Start in Vocabulary mode first, or use "All".'));
        return;
      }
    }
    // 「還沒學過」= 這一級 SRS 裡還沒出現過的字 → 專門把總進度條補滿(用戶 2026-11-15:同一批刷再多次進度條也不動)
    if (quizRange === 'new') {
      let seen = {};
      try { seen = JSON.parse(localStorage.getItem('srs_data') || '{}') || {}; } catch (e) {}
      source = data.filter(d => !seen[quizLevel + ':' + d.w]);
      if (!source.length) {
        const msg = _pk('這一級的單字你都學過了，改用「全部」範圍複習吧。', 'You have already studied every word in this level. Use "All" to review.');
        _say(msg);
        return;
      }
    }
    // 「選讀音」只能考有漢字的字;範圍裡剩下的全是純假名時會出 0 題 → 以前直接壞掉、按鈕看起來沒反應
    // (用戶 2026-11-25:N5 還沒學過的 26 個字全是假名,選讀音按開始沒反應)
    if (quizType === 'reading' && !source.some(_hasKanji)) {
      _say(quizRange === 'new'
        ? _pk('這一級還沒學過的 ' + source.length + ' 個字都是純假名，沒有讀音可以考。題型改選「看日選中」或「看中選日」就能把它們學完。',
              'The ' + source.length + ' words you have not studied in this level are all kana-only, so there is no reading to test. Switch the type to JP→Meaning or Meaning→JP to finish them.')
        : _pk('這個範圍的字都是純假名，沒有讀音可以考，請換一個題型或範圍。',
              'The words in this range are all kana-only, so there is no reading to test. Please pick another type or range.'));
      return;
    }
    if (quizType === 'handwrite' && !source.some(_hwOk)) {
      _say(_pk('這個範圍沒有可以手寫的字，請換一個題型或範圍。', 'No words in this range can be used for handwriting. Please pick another type or range.'));
      return;
    }
    if (quizType === 'cloze' && !source.some(_clozeOk)) {
      _say(_pk('這個範圍的字沒有可以挖空的例句，請換一個題型或範圍。', 'No example sentences can be used for this range. Please pick another type or range.'));
      return;
    }
    // generate 用 source 當題目來源，但錯誤選項仍從 data（全 pool）抽 — 維持挑戰性
    const qs = generate(source, data, Math.min(count, source.length));
    if (!qs.length) { _say(_pk('這個範圍目前出不了題，請換一個題型或範圍。', 'No questions available for this selection. Please pick another type or range.')); return; }
    score = 0; current = 0; results = [];
    questions = qs;
    renderQ();
  }

  // ===== 讀音題「語音易混淆」干擾項生成（促音/長音/濁音 最小對立）=====
  const DAKU = {'か':'が','が':'か','き':'ぎ','ぎ':'き','く':'ぐ','ぐ':'く','け':'げ','げ':'け','こ':'ご','ご':'こ','さ':'ざ','ざ':'さ','し':'じ','じ':'し','す':'ず','ず':'す','せ':'ぜ','ぜ':'せ','そ':'ぞ','ぞ':'そ','た':'だ','だ':'た','ち':'ぢ','ぢ':'ち','つ':'づ','づ':'つ','て':'で','で':'て','と':'ど','ど':'と','は':'ば','ば':'ぱ','ぱ':'は','ひ':'び','び':'ぴ','ぴ':'ひ','ふ':'ぶ','ぶ':'ぷ','ぷ':'ふ','へ':'べ','べ':'ぺ','ぺ':'へ','ほ':'ぼ','ぼ':'ぽ','ぽ':'ほ'};
  const SOKU_BEFORE = 'かきくけこさしすせそたちつてとぱぴぷぺぽ';
  const OU_ROW = 'おこそとのほもよろごぞどぼぽうくすつぬふむゆるぐずづぶぷ';
  function lengthenShorten(s, set) {
    if (/[うい]$/.test(s) && s.length > 2) set.add(s.slice(0, -1));      // 去長音
    if (OU_ROW.includes(s[s.length - 1])) set.add(s + 'う');             // 加長音（限 o/u 段）
  }
  function genPhoneticConfusables(r) {
    const base = new Set(); const chars = [...r];
    chars.forEach((c, i) => { if (DAKU[c]) { const v = [...chars]; v[i] = DAKU[c]; base.add(v.join('')); } }); // 濁/半濁
    lengthenShorten(r, base);                                            // 長音 增減
    if (r.includes('っ')) base.add(r.replace('っ', ''));                  // 去促音
    else for (let i = 1; i < chars.length; i++) {                        // 加促音（避免接 ん/っ 後）
      if (SOKU_BEFORE.includes(chars[i]) && chars[i-1] !== 'ん' && chars[i-1] !== 'っ') {
        base.add(chars.slice(0, i).join('') + 'っ' + chars.slice(i).join('')); break;
      }
    }
    [...base].forEach(v => lengthenShorten(v, base));                    // 組合：濁音變體再做長音 → 補滿網格
    base.delete(r);
    return [...base].filter(s => s.length >= 2 && !/っっ|っ$|^っ|うう/.test(s));
  }

  // 「已經會的字」= SRS 裡 interval ≥ 3 天且最近一次答對(correct 累計 ≥ 2);讀不到 SRS 就回空集合(行為同以前)
  function _knownSet() {
    const set = new Set();
    try {
      const d = JSON.parse(localStorage.getItem('srs_data') || '{}');
      const pre = quizLevel + ':';
      for (const k of Object.keys(d)) {
        if (!k.startsWith(pre)) continue;
        const e = d[k]; if (!e) continue;
        if ((e.interval || 0) >= 3 && (e.correct || 0) >= 2) set.add(k.slice(pre.length));
      }
    } catch (e) {}
    return set;
  }

  // 讀音題只考有漢字的字(片假名字 フォーク 問「讀音」沒意義)
  function _hasKanji(d) { return d.w !== d.r && /[\u3400-\u9fff々]/.test(d.w); }
  // 2026-11-30 新題型(付費用戶回饋:單字測驗題型太少):
  //   listen 聽音選意思:只播聲音、不給字,選中文意思(考「聽到就懂」)
  //   cloze  例句填空:例句把這個字挖掉,附中文翻譯,選項只給假名(給漢字的話對著翻譯看字就猜到了)
  // 例句填空只出「例句裡原封不動出現這個字」的字(動詞在例句裡變了形的先不出,挖不乾淨)
  function _plainEx(d) { return d && d.ex && d.ex.j ? String(d.ex.j).replace(/<[^>]+>/g, '') : ''; }
  // 「他」類(招呼語、接續詞、なければならない 這種句型)不出填空:同類的字太雜,湊不出像樣的誤答,一眼就能選(2026-12-02 線上重驗時發現)
  function _clozeOk(d) { const p = _plainEx(d); return !!(p && d.w && d.c && d.c !== '他' && p.indexOf(d.w) >= 0 && p.length > String(d.w).length + 2); }
  // 這個題型的選項是「意思」還是「字」
  // 手寫:只出 1~5 個字、全是漢字/假名的字(有 〜・括號・英文的不出)
  function _hwOk(d) { return !!(d && d.w && /^[\u3040-\u30ff\u3400-\u9fff々ー]{1,5}$/.test(d.w)); }
  function _optIsMeaning() { return quizType === 'word2meaning' || quizType === 'listen'; }
  function generate(source, distractorPool, count) {
    // 兼容舊呼叫：如果只傳 1~2 個參數，補成同個 pool
    if (count === undefined) { count = distractorPool; distractorPool = source; }
    // 選讀音題型：排除純假名詞（w === r），否則題目和正解同形沒意義
    // 意思題:優先出「中文意思跟漢字不同字」的字(命題=命題 這種看字就知道答案,只有讀音題才考得到)
    const VD = window.VocabDistract;
    const filtered = quizType === 'reading' ? source.filter(_hasKanji)
      : quizType === 'cloze' ? source.filter(_clozeOk)
      : quizType === 'handwrite' ? source.filter(_hwOk)
      : quizType === 'listen' ? source          // 聽音題看不到字,不用避開「漢字=中文」的字
      : (VD ? VD.preferOpaque(source, Math.min(count, source.length)) : source);
    // 已經會的字少出:用 SRS 紀錄(每題答完 SRS.record 會寫)把「連續答對、間隔已拉長」的字排到後面,
    // 先出沒考過/答錯過/剛學的字;池子不夠才輪到會的字。(用戶 2026-10-07 回饋:答對的字在之後的測驗一直重複出現)
    const shuffled0 = (typeof shuf === 'function' ? shuf(filtered) : [...filtered]);
    const known = _knownSet();
    const shuffled = known.size ? shuffled0.filter(d => !known.has(d.w)).concat(shuffled0.filter(d => known.has(d.w))) : shuffled0;
    const picked = shuffled.slice(0, Math.min(count, shuffled.length));
    return picked.map(word => {
      let distractors;
      if (quizType === 'reading') {
        // 干擾項 = 語音易混淆最小對立；不足 3 個再用題庫真詞補
        distractors = genPhoneticConfusables(word.r).sort(() => Math.random() - 0.5)
          .slice(0, 3).map(s => ({ w: '', r: s, m: '' }));
        if (distractors.length < 3) {
          const seen = new Set([word.r, ...distractors.map(o => o.r)]);
          const extra = distractorPool.filter(d => !seen.has(d.r))
            .sort(() => Math.random() - 0.5).slice(0, 3 - distractors.length);
          distractors = distractors.concat(extra);
        }
      } else {
        // 調難度:干擾項優先挑「同詞性」的真詞(全是名詞/動詞 → 不能靠語感一眼刪),
        // 同詞性不足 3 個才用其他詞性補。比原本純隨機難、但仍是合理迷惑項。
        const diff = d => _optIsMeaning() ? d.m !== word.m : d.w !== word.w;
        const rnd = arr => arr.sort(() => Math.random() - 0.5);
        // 2026-10-21:改用 VocabDistract(同詞性+長度相近+形近字,排除近義);沒載到才走舊的同詞性隨機
        // 例句填空:這句話裡本來就有的字不能當誤答(選了也「對」),讀音一樣的也不行(選項只顯示假名)
        const sent = quizType === 'cloze' ? _plainEx(word) : '';
        const dp = quizType === 'cloze' ? distractorPool.filter(d => d.r !== word.r && sent.indexOf(d.w) < 0 && d.c && d.c !== '他') : distractorPool;
        let pool = VD ? (_optIsMeaning() ? VD.meanings(word, dp, 3) : VD.words(word, dp, 3)) : [];
        if (!pool.length) pool = rnd(dp.filter(d => diff(d) && d.c && d.c === word.c)).slice(0, 3);
        if (pool.length < 3 && quizType === 'cloze') {   // 填空:不夠先補同詞性的,真的沒有才放別的詞性
          const seen0 = new Set([word.w, ...pool.map(o => o.w)]);
          pool = pool.concat(rnd(dp.filter(d => diff(d) && !seen0.has(d.w) && d.c === word.c)).slice(0, 3 - pool.length));
        }
        if (pool.length < 3) {
          const seen = new Set([word.w, ...pool.map(o => o.w)]);
          pool = pool.concat(rnd(dp.filter(d => diff(d) && !seen.has(d.w))).slice(0, 3 - pool.length));
        }
        distractors = pool;
      }
      const options = (typeof shuf === 'function' ? shuf([word, ...distractors]) : [word, ...distractors]);
      return { word, options, correctIdx: options.indexOf(word) };
    });
  }

  function disp(item) {
    if (_optIsMeaning()) return typeof cvt==='function'?cvt(item.m):item.m;
    if (quizType === 'meaning2word' || quizType === 'handwrite') return item.w + (item.w !== item.r ? '（' + item.r + '）' : '');
    return item.r;
  }

  // ── 詳解卡：答錯 / 我不會 時顯示，讓使用者看懂而非只有對錯 ──
  const _POS = { '名': '名詞', '動': '動詞', 'い形': 'い形容詞', 'な形': 'な形容詞', '副': '副詞', '他': '其他' };
  function _uiLang() { try { return localStorage.getItem('ui_lang') || 'zh-TW'; } catch (e) { return 'zh-TW'; } }
  // 外語(en/ko/vi/id/th)→ I18n.pick(zh,en);中文原樣。例句翻譯(ex.e)是英文專有資料,仍用 _uiLang()==='en' 判斷;其他外語的 ex.z 已由 app.html 疊層覆蓋
  function _pk(zh, en) { try { return (typeof I18n !== 'undefined' && I18n.isForeign && I18n.isForeign()) ? I18n.pick(zh, en) : zh; } catch (e) { return zh; } }
  // 「這題有誤?回報」:用戶 2026-11 回饋測驗遇到怪題沒地方回報(原本只有刷題特區/單字卡有)
  function _repLink(word) {
    try {
      if (!window.stayjpReportHref) return '';
      const q = questions[current];
      const opts = (q && q.word === word && q.options) ? '\n選項：' + q.options.map(o => String(disp(o)).replace(/<[^>]+>/g, '')).join(' / ') : '';
      const rep = window.stayjpReportHref('單字測驗', word.w, '級別：' + quizLevel + '　題型：' + quizType + '\n單字：' + word.w + '\n讀音：' + word.r + '\n意思：' + word.m + opts);
      return `<a href="${rep}" target="_blank" rel="noopener" style="display:block;text-align:right;margin-top:6px;padding:8px 0;font-size:12px;color:var(--tx3);text-decoration:none"><i data-ic=flag></i> ${_pk('這題有誤?回報', 'Report this question')}</a>`;
    } catch (e) { return ''; }
  }
  function explainCardHtml(word) {
    const m = typeof cvt === 'function' ? cvt(word.m) : word.m;
    const wFull = word.w + (word.w !== word.r ? '（' + word.r + '）' : '');
    const pos = word.c ? `<span style="display:inline-block;padding:1px 9px;border-radius:999px;background:var(--bg2);color:var(--tx2);font-size:11px;margin-left:6px">${_POS[word.c] || word.c}</span>` : '';
    let exHtml = '';
    const ex = word.ex;
    if (ex && ex.j) {
      const tr = _uiLang() === 'en' ? (ex.e || '') : (typeof cvt === 'function' ? cvt(ex.z || '') : (ex.z || ''));
      exHtml = `<div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--bd)">
        <div style="font-size:14px;line-height:1.7;color:var(--tx)">${ex.j} <button onclick="Quiz.sayExample()" style="border:none;background:none;cursor:pointer;font-size:14px;padding:0" title="${_pk('播放', 'Play')}"></button></div>
        ${tr ? `<div style="font-size:12px;color:var(--tx2);margin-top:3px">${tr}</div>` : ''}</div>`;
    }
    return `<div style="margin-top:12px;padding:12px 14px;background:var(--bg3);border-radius:10px;border:1px solid var(--bd);text-align:left">
      <div style="font-size:15px;font-weight:700;color:var(--tx)">${wFull}${pos}</div>
      <div style="font-size:13px;color:var(--tx2);margin-top:3px">${m}</div>${exHtml}${_repLink(word)}</div>`;
  }
  // 把詳解卡 + 「下一題」注入題目框（不自動跳，讓使用者讀完再前進）
  function _injectExplainNext(word, whyHtml) {
    const box = document.getElementById('quizBox');
    if (!box) return;
    judged = true;
    const sb = document.getElementById('qSubmit'); if (sb) sb.remove();
    box.querySelectorAll('.qopt').forEach(b => b.classList.remove('qsel'));
    const d = document.getElementById('qDunno'); if (d) { d.disabled = true; d.style.opacity = '.5'; d.style.cursor = 'default'; }
    const wrap = document.createElement('div');
    const nextLabel = _pk('下一題 →', 'Next →');
    wrap.innerHTML = (whyHtml || '') + explainCardHtml(word) + `<button class="qstart" style="margin-top:10px">${nextLabel}</button>`;
    box.appendChild(wrap);
    // 防呆：作答那次 Enter/click 別順勢按到剛出現的按鈕（沿用 typing 的延遲綁定手法）
    const btn = wrap.querySelector('.qstart');
    btn.onclick = null;
    const advance = () => { current++; current >= questions.length ? showResults() : renderQ(); };
    setTimeout(() => { btn.onclick = advance; btn.focus(); }, 400);
  }
  // 播放目前這題的例句語音（用預錄 mp3；collect 已把 vocab ex.j 收進 manifest）
  function sayExample() {
    const q = questions[current];
    if (q && q.word && q.word.ex && q.word.ex.j && typeof speak === 'function') speak(q.word.ex.j);
  }

  // 濁音/半濁音 → 清音基底（用於「差在哪」判斷）
  const DAKU_BASE = {'が':'か','ぎ':'き','ぐ':'く','げ':'け','ご':'こ','ざ':'さ','じ':'し','ず':'す','ぜ':'せ','ぞ':'そ','だ':'た','ぢ':'ち','づ':'つ','で':'て','ど':'と','ば':'は','び':'ひ','ぶ':'ふ','べ':'へ','ぼ':'ほ','ぱ':'は','ぴ':'ひ','ぷ':'ふ','ぺ':'へ','ぽ':'ほ'};
  function typingDiffHint(a, b) {
    const stripDaku = s => [...s].map(c => DAKU_BASE[c] || c).join('');
    if (stripDaku(a) === stripDaku(b)) return t('ty_diff_daku');               // 只差濁/半濁
    if (a.replace(/っ/g, '') === b.replace(/っ/g, '')) return t('ty_diff_soku'); // 只差促音
    if (a.replace(/[ーう]/g, '') === b.replace(/[ーう]/g, '')) return t('ty_diff_long'); // 只差長音
    return t('ty_diff_other');
  }
  function renderTyping() {
    const q = questions[current];
    const main = typeof cvt === 'function' ? cvt(q.word.m) : q.word.m;
    // 詞性(資料內建、已校對的 c 欄位)→ 映射成清楚標籤,讓做題時知道要輸入名詞/動詞/形容詞
    const POS_LABEL = { '名': '名詞', '動': '動詞', 'い形': 'い形容詞', 'な形': 'な形容詞', '副': '副詞', '他': '其他' };
    const posBadge = q.word.c
      ? `<div style="margin-top:8px"><span style="display:inline-block;padding:2px 11px;border-radius:999px;background:var(--bg3);color:var(--tx2);font-size:12px;font-weight:600">${POS_LABEL[q.word.c] || q.word.c}</span></div>`
      : '';
    const box = document.getElementById('quizBox');
    box.innerHTML = `
      <div class="qhd"><span>${current+1} / ${questions.length}</span><span>${t('quiz_score', { n: score })}</span><button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="Quiz.close()"><i data-ic=x></i></button></div>
      <div class="qprompt"><div class="qmain">${main}</div>${posBadge}<div class="qsub">${t('ty_sub')}</div></div>
      ${dunnoBtnHtml()}
      <div class="qf"><input id="tyInput" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${t('ty_placeholder')}" style="width:100%;box-sizing:border-box;padding:12px 14px;font-size:20px;text-align:center;border:1px solid var(--bd);border-radius:10px;background:var(--bg2);color:var(--tx)"></div>
      <div id="tyFeedback" style="min-height:24px;text-align:center;font-size:14px;margin:8px 0"></div>
      <button class="qstart" onclick="Quiz.submitTyping()">${t('ty_submit')}</button>`;
    const inp = document.getElementById('tyInput');
    if (inp) { inp.focus(); inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) Quiz.submitTyping(); }; }
  }
  function submitTyping() {
    const q = questions[current];
    const inp = document.getElementById('tyInput');
    if (!inp || inp.disabled) return;
    const typed = inp.value.trim().replace(/\s+/g, '');
    if (!typed) return;
    // 打了「正確的漢字」但不是假名讀音 → 這題考的是讀音,不算作答、不扣分,提示後讓他重打假名。
    if (typed === q.word.w && typed !== q.word.r) {
      const fbh = document.getElementById('tyFeedback');
      if (fbh) fbh.innerHTML = `<span style="color:var(--tx2)"><i data-ic=edit></i> 要輸入「假名讀音」哦:<b style="color:var(--tx)">${q.word.r}</b></span>`;
      inp.value = '';
      inp.focus();
      return;
    }
    const ok = typed === q.word.r;   // 只認假名讀音
    if (ok) score++;
    _sayWord(q.word);
    results.push({ word: q.word, correct: ok, typed, typing: true });
    if (typeof SRS !== 'undefined' && SRS.record) SRS.record(quizLevel, q.word.w, ok);
    if (!ok && typeof Stats !== 'undefined' && Stats.addToNotebook) Stats.addToNotebook(q.word.w, q.word.r, q.word.m, quizLevel, true);
    inp.disabled = true;
    const fb = document.getElementById('tyFeedback');
    if (ok) {
      inp.style.borderColor = 'var(--ac)';
      if (fb) fb.innerHTML = `<span style="color:var(--ac)"><i data-ic=check></i> ${q.word.r}</span>`;
      if (fb) fb.insertAdjacentHTML('afterend', explainCardHtml(q.word));   // 答對也給詳解卡
    } else {
      inp.style.borderColor = '#EF4444';
      if (fb) fb.innerHTML = `<span style="color:#EF4444"><i data-ic=x></i> ${t('ty_correct_is')}：<b>${q.word.r}</b></span>　<span style="color:var(--tx2)">${typingDiffHint(typed, q.word.r)}</span>${_savedNote()}`;
      if (fb) fb.insertAdjacentHTML('afterend', explainCardHtml(q.word));   // 例句詳解卡
    }
    const advance = () => { current++; current >= questions.length ? showResults() : renderQ(); };
    {
      // 對錯都不自動跳,讓使用者看清正解(含假名讀音)後再前進。
      // 防呆:剛剛「送出」用的那次 Enter(尤其長按 auto-repeat)會順勢按下這顆剛聚焦的按鈕,
      // 害正解一閃即過(harry 回饋:enter 出現錯誤時間過短)。先把 onclick 設 null,延遲後才綁定
      // 前進 + 聚焦,讓那次按鍵先結束;之後再按 Enter / 點按鈕才會前進 → 與滑鼠操作一致。
      const btn = document.querySelector('#quizBox .qstart');
      if (btn) {
        btn.textContent = '下一題 →';
        btn.onclick = null;
        setTimeout(() => { btn.onclick = advance; btn.focus(); }, 450);
      }
    }
  }

  // 「我不會」按鈕：常駐在題目上，就算等一下用猜的猜對了，也能主動把這個字收進單字本。
  // （使用者回饋：很常「我不會但還是猜中」，答對就不會自動進單字本，需要手動標記。）
  function dunnoBtnHtml() {
    return `<div style="text-align:center;margin:2px 0 10px"><button type="button" id="qDunno" onclick="Quiz.markUnknown()" style="font-size:12px;padding:6px 14px;border:1px solid var(--bd);border-radius:20px;background:var(--bg2);color:var(--tx2);cursor:pointer"><i data-ic=bookmark></i> ${_pk('我不會，看答案', "I don't know, show the answer")}</button></div>`;
  }
  // 「我不會」= 直接當作不會：不逼使用者猜 → 加入單字本 + SRS 記為錯 + 顯示正解 + 自動跳下一題。
  function markUnknown() {
    const q = questions[current];
    if (!q || !q.word) return;
    _sayWord(q.word);
    if (typeof Stats !== 'undefined' && Stats.addToNotebook) Stats.addToNotebook(q.word.w, q.word.r, q.word.m, quizLevel, true);
    if (typeof SRS !== 'undefined' && SRS.record) SRS.record(quizLevel, q.word.w, false);   // 不會 → SRS 記錯，會再排複習
    results.push({ word: q.word, correct: false, dunno: true, options: q.options, correctIdx: q.correctIdx, typing: quizType === 'typing', hw: quizType === 'handwrite' });
    if (typeof showToast === 'function') showToast(_pk('已加入單字本：', 'Added to your word list: ') + q.word.w);
    const b = document.getElementById('qDunno');
    if (b) { b.disabled = true; b.style.opacity = '.6'; b.style.cursor = 'default'; }
    // 顯示正解 + 例句詳解卡（「我不會」也要能學到東西）
    if (quizType === 'handwrite') {
      _hwLock();
      const res = document.getElementById('hwRes'); if (res) res.innerHTML = _hwAnsHtml(q.word);
    } else if (quizType === 'typing') {
      const inp = document.getElementById('tyInput'); if (inp) inp.disabled = true;
      const fb = document.getElementById('tyFeedback');
      if (fb) fb.innerHTML = `<span style="color:var(--ac)">${t('ty_correct_is')}：<b>${q.word.r}</b></span>`;
      const submit = document.querySelector('#quizBox .qstart'); if (submit) submit.style.display = 'none';
    } else {
      document.querySelectorAll('.qopt').forEach((el, i) => { el.disabled = true; if (i === q.correctIdx) el.classList.add('qcorrect'); });
    }
    _injectExplainNext(q.word);
  }

  // ===== 手寫(2026-12-29,StayTW 用戶回饋 #69 同一個需求:看得懂、會唸,但寫不出來)=====
  // 看意思＋聽發音 → 在格子裡用手指寫日文的寫法(漢字＋送り仮名)→ 答え合わせ:正解並排 → 自己判斷寫對沒。
  // 日文寫法跟中文不同的字(気/氣、駅/驛、歩/步)最容易寫錯,這題型正好練到。不做筆順判定。
  let hwInk = false;
  function renderHandwrite() {
    const q = questions[current];
    const main = typeof cvt === 'function' ? cvt(q.word.m) : q.word.m;
    const chars = [...q.word.w], n = chars.length;
    const box = document.getElementById('quizBox');
    const avail = Math.min(box.clientWidth || 340, 520) - 24;
    const sz = Math.max(56, Math.min(n === 1 ? 190 : 140, Math.floor((avail - (n - 1) * 8) / n)));
    hwInk = false;
    box.innerHTML = `
      <div class="qhd"><span>${current+1} / ${questions.length}</span><span>${t('quiz_score', { n: score })}</span><button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="Quiz.close()"><i data-ic=x></i></button></div>
      <div class="qprompt"><div class="qmain">${main}</div>
        <div style="margin-top:10px"><button type="button" class="q-listen q-listen-sm" onclick="Quiz.sayNow()" aria-label="${_pk('再聽一次', 'Play again')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 010 7.07M19.07 4.93a10 10 0 010 14.14"/></svg></button></div>
        <div class="qsub">${_pk('用日文的寫法寫出來（漢字＋假名）', 'Write it the Japanese way (kanji + kana)')}</div></div>
      ${dunnoBtnHtml()}
      <div class="hw-grid">${chars.map(() => `<div class="hw-cell" style="width:${sz}px;height:${sz}px"><div class="hw-guide"></div><canvas></canvas></div>`).join('')}</div>
      <div class="hw-tools" id="hwTools">
        <button type="button" class="qstart hw-clear" onclick="Quiz.hwClear()">${_pk('清除', 'Clear')}</button>
        <button type="button" class="qstart" onclick="Quiz.hwCheck()">${_pk('對答案', 'Check')}</button>
      </div>
      <div id="hwRes"></div>`;
    picked = null; judged = false;
    _css();
    box.querySelectorAll('.hw-cell canvas').forEach(cv => _hwInit(cv, sz));
    sayNow();
  }
  function _hwInit(cv, sz) {
    const dpr = window.devicePixelRatio || 1;
    cv.width = sz * dpr; cv.height = sz * dpr;
    const g = cv.getContext('2d');
    g.scale(dpr, dpr); g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = getComputedStyle(document.body).getPropertyValue('--tx').trim() || '#222';
    g.lineWidth = Math.max(4, sz / 26);
    let down = false, lx = 0, ly = 0;
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * sz / r.width, (e.clientY - r.top) * sz / r.height]; };
    cv.addEventListener('pointerdown', e => {
      if (cv.dataset.lock) return;
      e.preventDefault(); down = true; hwInk = true; [lx, ly] = pos(e);
      try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      g.beginPath(); g.arc(lx, ly, g.lineWidth / 2, 0, Math.PI * 2); g.fillStyle = g.strokeStyle; g.fill();
    });
    cv.addEventListener('pointermove', e => {
      if (!down) return; e.preventDefault();
      const [x, y] = pos(e);
      g.beginPath(); g.moveTo(lx, ly); g.lineTo(x, y); g.stroke(); lx = x; ly = y;
    });
    const up = () => { down = false; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', up);
  }
  function _hwLock() { document.querySelectorAll('#quizBox .hw-cell canvas').forEach(cv => cv.dataset.lock = '1'); const tl = document.getElementById('hwTools'); if (tl) tl.remove(); }
  function hwClear() {
    document.querySelectorAll('#quizBox .hw-cell canvas').forEach(cv => { if (!cv.dataset.lock) cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); });
    hwInk = false;
  }
  function _hwAnsHtml(word) {
    const cell = document.querySelector('#quizBox .hw-cell'), sz = cell ? cell.offsetWidth : 110;
    return `<div class="hw-lab">${_pk('正確寫法', 'Answer')}</div>
      <div class="hw-ans" lang="ja">${[...word.w].map(c => `<span style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz * .72)}px">${c}</span>`).join('')}</div>
      ${word.w !== word.r ? `<div class="hw-read" lang="ja">${word.r}</div>` : ''}`;
  }
  function hwCheck() {
    const q = questions[current];
    if (judged || !q) return;
    if (!hwInk) { if (typeof showToast === 'function') showToast(_pk('先在格子裡寫寫看', 'Write in the boxes first')); return; }
    _hwLock();
    const d = document.getElementById('qDunno'); if (d) { d.disabled = true; d.style.opacity = '.5'; d.style.cursor = 'default'; }
    document.getElementById('hwRes').innerHTML = _hwAnsHtml(q.word) + `
      <div class="hw-ask">${_pk('跟自己寫的比比看，寫對了嗎？', 'Compare with your writing. Did you get it?')}</div>
      <div class="hw-self" id="hwSelf">
        <button type="button" class="qstart hw-no" onclick="Quiz.hwGrade(false)"><i data-ic=x></i> ${_pk('沒寫對', 'Not quite')}</button>
        <button type="button" class="qstart" onclick="Quiz.hwGrade(true)"><i data-ic=check></i> ${_pk('寫對了', 'Got it')}</button>
      </div>`;
    _sayWord(q.word);
    const r = document.getElementById('hwRes'); if (r && r.scrollIntoView) r.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function hwGrade(ok) {
    const q = questions[current];
    const self = document.getElementById('hwSelf');
    if (judged || !q || !self) return;
    self.remove();
    const ask = document.querySelector('#quizBox .hw-ask'); if (ask) ask.remove();
    if (ok) score++;
    results.push({ word: q.word, correct: ok, hw: true });
    if (typeof SRS !== 'undefined' && SRS.record) SRS.record(quizLevel, q.word.w, ok);
    if (!ok && typeof Stats !== 'undefined' && Stats.addToNotebook) Stats.addToNotebook(q.word.w, q.word.r, q.word.m, quizLevel, true);
    _injectExplainNext(q.word, ok ? '' : '<div class="q-why"><i data-ic=x></i> ' + _pk('沒關係，再看一次正確寫法，這個字會再排進複習。', 'No problem. Take another look at the answer; this word will come back in your reviews.') + _savedNote() + '</div>');
  }

  function renderQ() {
    if (quizType === 'typing') { renderTyping(); return; }
    if (quizType === 'handwrite') { renderHandwrite(); return; }
    const q = questions[current];
    const box = document.getElementById('quizBox');
    let main, sub;
    // 看日選中：可切換顯示/隱藏漢字（隱藏較難、避免華人用漢字字形直接猜中譯）
    if (quizType === 'word2meaning') {
      if (showKanji) { main = q.word.w; sub = q.word.w !== q.word.r ? q.word.r : ''; }
      else { main = q.word.r; sub = ''; }
    }
    else if (quizType === 'meaning2word') { main = typeof cvt==='function'?cvt(q.word.m):q.word.m; sub = ''; }
    else if (quizType === 'listen') {
      main = `<button type="button" class="q-listen" onclick="Quiz.sayNow()" aria-label="${_pk('再聽一次', 'Play again')}"><svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 010 7.07M19.07 4.93a10 10 0 010 14.14"/></svg></button>`;
      sub = _pk('聽聲音，選出意思（可以按喇叭再聽一次）', 'Listen and pick the meaning (tap the speaker to replay)');
    }
    else if (quizType === 'cloze') {
      // 字的前後分開標讀音,挖空本身不給
      const FR = x => (x ? (window.furiganaHTMLRich ? window.furiganaHTMLRich(x) : x) : '');
      const p = _plainEx(q.word), i = p.indexOf(q.word.w);
      const ex = q.word.ex || {};
      const tr = _uiLang() === 'en' ? (ex.e || '') : (typeof cvt === 'function' ? cvt(ex.z || '') : (ex.z || ''));
      main = `<span class="q-sent">${FR(p.slice(0, i))}<span class="q-blank">＿＿＿</span>${FR(p.slice(i + q.word.w.length))}</span>`;
      sub = tr;
    }
    else { main = q.word.w; sub = t('quiz_reading_sub'); }
    const kanjiToggle = quizType === 'word2meaning' ?
      `<button onclick="Quiz.toggleKanji()" style="margin-top:10px;font-size:12.5px;min-height:36px;padding:0 14px;border:1px solid var(--bd);border-radius:999px;background:var(--bg2);color:var(--tx2);cursor:pointer">${showKanji?'<i data-ic=eye></i> 隱藏漢字':'<i data-ic=eye></i> 顯示漢字'}</button>` : '';
    box.innerHTML = `
      <div class="qhd"><span>${current+1} / ${questions.length}</span><span>${t('quiz_score', { n: score })}</span><button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="Quiz.close()"><i data-ic=x></i></button></div>
      <div class="qprompt"><div class="qmain">${main}</div>${sub?'<div class="qsub">'+sub+'</div>':''}${kanjiToggle}</div>
      ${dunnoBtnHtml()}
      <div class="qopts">${q.options.map((o,i) => '<button class="qopt" onclick="Quiz.pick('+i+')">'+disp(o)+'</button>').join('')}</div>
      <button class="qstart" id="qSubmit" disabled onclick="Quiz.submit()">${t('ty_submit')}</button>`;
    picked = null; judged = false;
    _css();
    if (quizType === 'listen') sayNow();
  }
  // 聽音題:播這題的單字(進題自動播一次,按喇叭可重聽)
  function sayNow() { const q = questions[current]; if (q) _sayWord(q.word); }
  function _css() {
    if (document.getElementById('qSelCss')) return;
    const st = document.createElement('style'); st.id = 'qSelCss';
    st.textContent = '.qopt.qsel{border-color:var(--ac);background:var(--soft,var(--bg3));box-shadow:0 0 0 2px var(--ac) inset;font-weight:700}'
      + '#qSubmit{margin-top:14px}#qSubmit:disabled{opacity:.4!important;cursor:default}'
      + '.q-listen{width:88px;height:88px;border-radius:50%;border:0;background:var(--ac);color:#fff;cursor:pointer;display:inline-grid;place-items:center;box-shadow:0 6px 18px rgba(0,0,0,.14)}.q-listen{padding:0}.q-listen svg{width:40px;height:40px;display:block;margin:auto}.q-listen:active{transform:scale(.96)}'
      + '.qmain:has(.q-sent){font-size:19px !important;line-height:2.1 !important;font-weight:600;text-align:left}.q-blank{color:var(--ac);font-weight:800;letter-spacing:1px;margin:0 2px}'
      + '.q-listen-sm{width:52px;height:52px;box-shadow:0 4px 12px rgba(0,0,0,.12)}.q-listen-sm svg{width:24px;height:24px}'
      + '.quiz-box:has(#qDunno):has(.hw-grid)>.qprompt{flex:0 0 auto!important;padding:6px 0 4px!important;gap:8px!important}.quiz-box:has(#qDunno):has(.hw-grid) .qmain{font-size:clamp(26px,7.5vw,36px)!important}.quiz-box:has(.hw-grid) .qsub{margin-top:2px}'
      + '.hw-grid,.hw-ans{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin:4px auto 0}'
      + '.hw-cell{position:relative;border:2px solid var(--bd);border-radius:12px;background:var(--bg2);touch-action:none}'
      + '.hw-cell canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;border-radius:10px}'
      + '.hw-guide{position:absolute;inset:0;pointer-events:none;opacity:.55;background:linear-gradient(var(--bd),var(--bd)) center/100% 1px no-repeat,linear-gradient(var(--bd),var(--bd)) center/1px 100% no-repeat}'
      + '.hw-tools,.hw-self{display:flex;gap:12px;justify-content:center;margin-top:14px}.hw-tools .qstart,.hw-self .qstart{flex:1;max-width:180px;margin:0}'
      + '.hw-clear,.hw-no{background:var(--bg3)!important;color:var(--tx)!important}'
      + '.hw-lab{font-size:12px;color:var(--tx3);text-align:center;margin:16px 0 6px}'
      + '.hw-ans span{display:flex;align-items:center;justify-content:center;border:2px solid var(--ac);border-radius:12px;background:var(--bg);color:var(--tx);font-family:"YuKyokasho","UD Digi Kyokasho N-R","Klee","Hiragino Sans","Noto Sans JP",sans-serif}'
      + '.hw-read{text-align:center;font-size:15px;color:var(--tx2);margin-top:6px}.hw-ask{text-align:center;font-size:14px;color:var(--tx2);margin-top:12px}'
      + '.q-why{margin-top:12px;padding:11px 14px;border-radius:10px;border:1px solid var(--wrong-bd);background:var(--wrong-bg);color:var(--wrong-tx);font-size:13.5px;line-height:1.7;text-align:left}';
    document.head.appendChild(st);
  }
  // 點選項 = 只是選取,可以改;按「送出」才判
  function pick(idx) {
    if (judged) return;
    picked = idx;
    document.querySelectorAll('#quizBox .qopt').forEach((b, i) => b.classList.toggle('qsel', i === idx));
    const sb = document.getElementById('qSubmit'); if (sb) sb.disabled = false;
  }
  function submit() {
    if (judged || picked == null) return;
    answer(picked);
  }
  function _savedNote() { return '<div style="margin-top:4px;font-size:12px;opacity:.8"><i data-ic=bookmark></i> ' + _pk('這個字已經幫你收進單字本', 'Saved to your word list') + '</div>'; }
  // 「你選的為什麼錯」:把選到的那個選項本身是什麼講清楚
  function _whyWrong(q, idx) {
    const o = q.options[idx]; if (!o) return '';
    const cv = x => (typeof cvt === 'function' ? cvt(x || '') : (x || ''));
    // 句子裡夾著單字/讀音:先拿「# 佔位」的整句去查翻譯,再把字填回去(直接串字串的話外語對照表對不到 → 一直顯示中文)
    const F = (zh, en, ...a) => { let k = 0; return _pk(zh, en).replace(/#/g, () => (a[k++] == null ? '' : a[k - 1])); };
    let msg;
    if (quizType === 'reading') {
      msg = o.w
        ? F('你選的「#」是「#」（#）的讀音。', 'You chose "#", the reading of # (#).', o.r, o.w, cv(o.m))
        : F('你選的「#」跟正確讀音「#」#。', 'You chose "#". The correct reading is "#" (#).', o.r, q.word.r, typingDiffHint(o.r, q.word.r));
    } else {
      const wf = o.w + (o.w !== o.r ? '（' + o.r + '）' : '');
      msg = _optIsMeaning()
        ? F('你選的「#」是「#」的意思。', 'You chose "#", which is the meaning of #.', cv(o.m), wf)
        : F('你選的「#」意思是「#」。', 'You chose #, which means "#".', wf, cv(o.m));
    }
    return '<div class="q-why"><i data-ic=x></i> ' + msg + _savedNote() + '</div>';
  }

  // 答題後自動播單詞讀音(對錯都播):字+聲同時再加深一次印象
  function _sayWord(w) {
    try { if (w && typeof speak === 'function') speak(window.wordSpeakKey ? wordSpeakKey(w) : (w.r || w.w)); } catch (e) {}
  }
  function answer(idx) {
    const q = questions[current];
    if (judged || !q) return;
    const correct = idx === q.correctIdx;
    if (correct) score++;
    _sayWord(q.word);
    results.push({ word: q.word, correct, chosenIdx: idx, options: q.options, correctIdx: q.correctIdx });
    if (typeof SRS !== 'undefined' && SRS.record) SRS.record(quizLevel, q.word.w, correct);
    if (!correct && typeof Stats !== 'undefined' && Stats.addToNotebook) Stats.addToNotebook(q.word.w, q.word.r, q.word.m, quizLevel, true);   // silent:不跳視窗擋住詳解,改在詳解上面寫一行
    const opts = document.querySelectorAll('.qopt');
    opts.forEach((b, i) => { b.disabled = true; if (i === q.correctIdx) b.classList.add('qcorrect'); if (i === idx && !correct) b.classList.add('qwrong'); });
    // 對錯都顯示詳解卡(漢字、讀音、意思、例句),自己按「下一題」才前進,不自動跳
    // (用戶 2026-11-15:有時是碰巧答對,答對也想看讀音、漢字和意思)
    _injectExplainNext(q.word, correct ? '' : _whyWrong(q, idx));
  }

  function showResults() {
    const pct = Math.round(score / questions.length * 100);
    try { if (window.RatePrompt && pct >= 80) RatePrompt.moment('result_80'); } catch (e) {}   // 開心時刻 → 評分提醒(rate-prompt.js 自己延遲+判資格)
    const h = JSON.parse(localStorage.getItem('quiz_history') || '[]');
    // 錯題明細:單字/讀音/意思/你答的 → 「我的」頁可展開回顧(有跡可循,不是只有分數)
    const _wr = results.filter(r=>!r.correct).slice(0,15).map(r=>({
      w:r.word.w, r:r.word.r, m:(r.word.m||'').slice(0,40),
      ch: r.typed!=null ? String(r.typed).slice(0,30) : (r.options&&r.chosenIdx!=null ? String((r.options[r.chosenIdx]||{}).m||(r.options[r.chosenIdx]||{}).w||'').slice(0,30) : '')
    }));
    h.push({ date: new Date().toISOString(), level: quizLevel, type: quizType, score, total: questions.length, wrong:_wr });
    if (h.length > 200) h.splice(0, h.length - 200);
    localStorage.setItem('quiz_history', JSON.stringify(h));
    if (typeof Calendar !== 'undefined') Calendar.logActivity('quiz');
    if (typeof saveQuizCloud === 'function') saveQuizCloud();
    const box = document.getElementById('quizBox');
    // 新手前 3 次測驗:講 SRS 價值(為什麼明天要回來)——留存的關鍵一句
    const srsNote = h.length <= 3
      ? '<div style="background:var(--soft,#C6553B14);border-radius:10px;padding:10px 14px;margin:10px 0;font-size:13.5px;line-height:1.7">' + (typeof enOr==='function' ? enOr('<i data-ic=bulb></i> 剛剛做過的字,<b>明天會自動回來考你</b>——間隔重複就是背得起來的原因。明天記得回來清「複習」!','<i data-ic=bulb></i> The words you just practiced <b>will come back to test you tomorrow</b> — spaced repetition is why they stick. Come back tomorrow and clear your reviews!') : '<i data-ic=bulb></i> 剛剛做過的字,<b>明天會自動回來考你</b>——間隔重複就是背得起來的原因。明天記得回來清「複習」!') + '</div>'
      : '';
    box.innerHTML = `
      <h3>${t('quiz_result')}</h3>${srsNote}
      <div class="qscore ${pct>=80?'good':pct>=60?'ok':'bad'}">${score} / ${questions.length}（${pct}%）</div>
      <div class="qresults">${results.map(r => {
        // 一律顯示完整三要素：漢字（讀音）— 中譯，讓使用者看到全貌
        const m = typeof cvt==='function' ? cvt(r.word.m) : r.word.m;
        const wFull = r.word.w + (r.word.w !== r.word.r ? '（'+r.word.r+'）' : '');
        const summary = wFull + ' — ' + m;
        if (r.correct) return '<div class="qr ok"><span class="qrc"><i data-ic=check></i></span> '+summary+'</div>';
        // 錯題附例句(現成 vocab ex),讓結算頁不只有對錯
        const exLine = (() => {
          const ex = r.word.ex;
          if (!ex || !ex.j) return '';
          const tr = _uiLang() === 'en' ? (ex.e || '') : (typeof cvt === 'function' ? cvt(ex.z || '') : (ex.z || ''));
          return `<div style="font-size:12px;color:var(--tx2);margin:4px 0 2px 22px;line-height:1.6"><i data-ic=edit></i> ${ex.j}${tr ? '<br>' + tr : ''}</div>`;
        })();
        // 「我不會」：只顯示正解，不顯示「你選了什麼」
        if (r.dunno) {
          const ca = r.typing ? r.word.r : disp(r.word);
          return `<div class="qr ng"><span class="qrc"><i data-ic=bookmark></i></span> ${summary}　${t('ty_correct_is')}：${ca}${exLine}</div>`;
        }
        // 手寫題錯:沒有「選了什麼」,只列正確寫法
        if (r.hw) return `<div class="qr ng"><span class="qrc"><i data-ic=x></i></span> ${summary}${exLine}</div>`;
        // 打字題錯：顯示你打的 + 正解
        if (r.typing) {
          return `<div class="qr ng"><span class="qrc"><i data-ic=x></i></span> ${summary}　${t('ty_you_typed')}：${r.typed || '—'} → ${t('ty_correct_is')}：${r.word.r}${exLine}</div>`;
        }
        // 錯題：依題型顯示正確答案（讀音題→讀音、中選日→漢字、看日選中→中譯）
        const correctAnswer = disp(r.word);
        return `<div class="qr ng"><span class="qrc"><i data-ic=x></i></span> ${summary}　${t('quiz_you_chose', { chose: disp(r.options[r.chosenIdx]), correct: correctAnswer })}${exLine}</div>`;
      }).join('')}</div>
      <div class="qactions"><button class="qstart" onclick="Quiz.begin()">下一輪</button><button class="qstart" style="background:var(--bg3);color:var(--tx)" onclick="Quiz.retrySame()">再測同一批</button><button class="qclose" onclick="Quiz.close()">${t('quiz_back')}</button></div>${window.StayTWCard ? StayTWCard.completionHtml('quiz') : ''}`;
  }

  function close() { document.getElementById('quizBg').classList.remove('show'); }
  function toggleKanji() { showKanji = !showKanji; renderQ(); }
  // 再測同一批題目（不重新抽題）
  function retrySame() {
    if (!questions || !questions.length) return begin();
    score = 0; current = 0; results = [];
    renderQ();
  }

  return { start, begin, answer, pick, submit, close, toggleKanji, retrySame, submitTyping, genPhoneticConfusables, markUnknown, sayExample, sayNow, hwClear, hwCheck, hwGrade };
})();
window.Quiz = Quiz;   // const 不會上 window:path.js 用 root.Quiz.genPhoneticConfusables 拿讀音混淆項,以前一直拿不到
