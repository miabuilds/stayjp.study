// ========== GRAMMAR DRILL ==========
// Flashcard-style grammar review with spaced repetition
const GrammarDrill = (() => {
  const _E = (zh, en) => (typeof enOr === 'function' ? enOr(zh, en) : zh);   // EN 介面用(用戶回饋:英文模式測驗頁跳回中文)
  const GKEY = 'grammar_srs';
  let queue = [], cur = 0, lvl = 'n5';

  function getData(lv) {
    if (lv === 'n5') return typeof N5 !== 'undefined' ? N5 : [];
    if (lv === 'n4') return typeof N4 !== 'undefined' ? N4 : [];
    if (lv === 'n3') return typeof N3 !== 'undefined' ? N3 : [];
    if (lv === 'n2') return typeof N2 !== 'undefined' ? N2 : [];
    if (lv === 'n1') return typeof N1 !== 'undefined' ? N1 : [];   // 2026-09-16 用戶回饋:N1 單元測驗「沒有符合條件的文法點」= 這裡漏了 N1
    return [];
  }

  function getSRS() { try { return JSON.parse(localStorage.getItem(GKEY)) || {}; } catch(e) { return {}; } }
  function saveSRS(d) { localStorage.setItem(GKEY, JSON.stringify(d)); if (typeof saveAllCloud === 'function') saveAllCloud(); }
  function today() { return DayKey.today(); }   // 本地日曆日(day-key.js):nextReview 以本地午夜翻日,之前 UTC 版在台日早上 9 點就「到期」

  function record(id, correct) {
    const d = getSRS();
    const e = d[id] || { interval: 0, ease: 2.5, nextReview: today(), reviews: 0, correct: 0 };
    e.reviews++;
    if (correct) {
      e.correct++;
      if (e.interval === 0) e.interval = 1;
      else if (e.interval === 1) e.interval = 3;
      else e.interval = Math.round(e.interval * e.ease);
      e.ease = Math.max(1.3, e.ease + 0.1);
    } else {
      e.interval = 1;
      e.ease = Math.max(1.3, e.ease - 0.2);
    }
    const nd = new Date(); nd.setDate(nd.getDate() + e.interval);
    e.nextReview = DayKey.of(nd);
    e.lastReview = today();
    d[id] = e;
    saveSRS(d);
  }

  function start() {
    const box = document.getElementById('quizBox');
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h3 style="margin:0">${t('gd_title')}</h3><button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="GrammarDrill.close()">✕</button></div>
      <div class="qf"><label>${t('gd_mode')}</label><div class="qo" id="gdMode">
        <button class="on" data-v="flash">${t('gd_flip_mode')}</button>
        <button data-v="quiz">${t('gd_quiz_mode')}</button>
      </div></div>
      <div class="qf"><label>${t('quiz_level')}</label><div class="qo" id="gdLevel">
        <button class="on" data-v="n5">N5</button><button data-v="n4">N4</button>
        <button data-v="n3">N3</button><button data-v="n2">N2</button><button data-v="n1">N1</button>
      </div></div>
      <div class="qf"><label>${t('gd_range')}</label><div class="qo" id="gdRange">
        <button data-v="today" class="on"><i data-ic=book></i> ${t('gd_range_today')}</button>
        <button data-v="due">${t('gd_range_due')}</button>
        <button data-v="new">${t('gd_range_new')}</button>
        <button data-v="all">${t('gd_range_all')}</button>
      </div></div>
      <button class="qstart" onclick="GrammarDrill.begin()">${t('gd_start')}</button>
      <button class="qclose" onclick="GrammarDrill.close()">${t('gd_cancel')}</button>`;
    box.querySelectorAll('.qo').forEach(g => {
      g.querySelectorAll('button').forEach(b => {
        b.onclick = () => { g.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); };
      });
    });
    if (typeof cvtStaticUI === 'function') cvtStaticUI(box);   // 簡中:轉設定框寫死的繁體字(無日文,安全)
    document.getElementById('quizBg').classList.add('show');
  }

  let quizMode = 'flash';
  // 單元測驗(用戶回饋:學完一個單元做測試):當前級別該分類的文法,直接出選擇題
  function startUnit(catName) {
    const data = getData(typeof currentLevel !== 'undefined' ? currentLevel : lvl);
    const items = (data || []).filter(d => d.cat === catName);
    if (!items.length) { (window.AppUI ? AppUI.alert : alert)(t('gd_no_match')); return; }
    if (window.ToolQuota && ToolQuota.canUse && !ToolQuota.canUse('grammar_drill')) { if (ToolQuota.showPaywall) ToolQuota.showPaywall('grammar_drill'); return; }
    if (typeof currentLevel !== 'undefined') lvl = currentLevel;
    quizMode = 'quiz'; _again = () => startUnit(catName);
    // 使用者回饋:單元測驗做過好幾輪,總進度條還是灌不滿——以前每輪從單元裡「隨機抽 15 題」,
    // 大單元(N5 助詞 26 個)總有幾個一直抽不到,而進度條算的是「每個文法點有沒有練過」。
    // 改成:沒練過的先出 → 到期該複習的 → 其他(最久沒碰的優先);每輪仍最多 15 題,多做幾輪必掃完整個單元。
    // 誤答選項本來就取自整級文法,所以只有 2–3 個文法點的小單元也能考(原本 <4 直接擋掉,那幾個永遠算不到)。
    const srs = getSRS(), td = today(), S = a => (typeof shuf === 'function' ? shuf(a) : a);
    const fresh = S(items.filter(d => !srs[d.id]));
    const due   = S(items.filter(d => srs[d.id] && srs[d.id].nextReview <= td));
    const rest  = items.filter(d => srs[d.id] && srs[d.id].nextReview > td)
                       .sort((a, b) => ((srs[a.id].lastReview || '') < (srs[b.id].lastReview || '')) ? -1 : 1);
    queue = fresh.concat(due, rest).slice(0, 15);
    cur = 0; gqScore = 0; gqResults = [];
    document.getElementById('quizBg').classList.add('show');
    renderQuizQ();
  }

  // 單一文法練習(2026-12-05 用戶回饋:「每個文法後面加一個針對該文法的練習」):
  // 這個文法的每一句例句各出一題(最多 6 題),例句順序打亂;做完一樣看得到錯題回顧。
  let _again = null;   // 結果頁「再一次」要回到同一種測驗(單元/單一文法),不是跳去一般設定
  function again() { _again ? _again() : begin(); }
  function startOne(id, lv) {
    const L = lv || (typeof currentLevel !== 'undefined' ? currentLevel : lvl);
    const g = (getData(L) || []).find(d => d.id === id);
    if (!g) return;
    if (window.ToolQuota && ToolQuota.canUse && !ToolQuota.canUse('grammar_drill')) { if (ToolQuota.showPaywall) ToolQuota.showPaywall('grammar_drill'); return; }
    lvl = L; quizMode = 'quiz'; _again = () => startOne(id, L);
    const S = a => (typeof shuf === 'function' ? shuf(a.slice()) : a);
    const usable = (g.eg || []).filter(e => e && /<em>[^<]+<\/em>/.test(e.j) && !/[→＝=／\/：]/.test(String(e.j).replace(/<[^>]+>/g, '')));
    const egs = S(usable).slice(0, 6);
    queue = egs.length ? egs.map(e => Object.assign({}, g, { _eg: e })) : [g];
    cur = 0; gqScore = 0; gqResults = []; gqWrong = [];
    document.getElementById('quizBg').classList.add('show');
    renderQuizQ();
  }

  function begin() {
    const modeEl = document.querySelector('#gdMode .on');
    quizMode = modeEl ? modeEl.dataset.v : quizMode; _again = null;
    const lvEl = document.querySelector('#gdLevel .on');
    if (lvEl) lvl = lvEl.dataset.v;
    const rangeEl = document.querySelector('#gdRange .on');
    const range = rangeEl ? rangeEl.dataset.v : 'all';
    const data = getData(lvl);
    if (!data || !data.length) { (window.AppUI?AppUI.alert:alert)(t('gd_no_data')); return; }
    const srs = getSRS();
    const todayStr = today();

    if (range === 'today') {
      // 「今日學習」= 文法每日批次（offset ~ offset+GRAMMAR_DAILY_NEW），對齊單字測驗的同名範圍
      if (typeof getGrammarDailyProgress !== 'function' || typeof GRAMMAR_DAILY_NEW === 'undefined') {
        (window.AppUI?AppUI.alert:alert)(t('gd_today_empty')); return;
      }
      const prog = getGrammarDailyProgress(lvl);
      queue = data.slice(prog.totalOffset, prog.totalOffset + GRAMMAR_DAILY_NEW);
      if (!queue.length) { (window.AppUI?AppUI.alert:alert)(t('gd_today_empty')); return; }
    } else if (range === 'due') {
      // 只出真正到期的複習項；沒有就明確告知（不再偷塞新項，避免和「新的」混淆）
      queue = data.filter(d => { const e = srs[d.id]; return e && e.nextReview <= todayStr; });
      if (!queue.length) { (window.AppUI?AppUI.alert:alert)(t('gd_due_empty')); return; }
    } else if (range === 'new') {
      const learned = new Set(Object.keys(srs));
      queue = data.filter(d => !learned.has(d.id)).slice(0, 15);
    } else {
      queue = (typeof shuf === 'function' ? shuf(data) : [...data]).slice(0, 20);
    }

    if (!queue.length) { (window.AppUI?AppUI.alert:alert)(t('gd_no_match')); return; }
    cur = 0;
    gqScore = 0; gqResults = [];
    gqWrong = [];
    if (quizMode === 'quiz') { renderQuizQ(); return; }
    renderCard();
  }

  function renderCard() {
    const g = queue[cur];
    const srs = getSRS();
    const e = srs[g.id];
    const isNew = !e;
    document.getElementById('quizBox').innerHTML = `
      <div class="qhd"><span>${t('grammar')} ${cur+1} / ${queue.length}</span><span>${isNew?t('gd_new'):t('gd_review')}</span><button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="GrammarDrill.close()"><i data-ic=x></i></button></div>
      <div class="srs-card" onclick="GrammarDrill.flip()">
        <div class="srs-front" id="gdFront">
          <div class="qmain" style="font-size:26px">${g.t}</div>
          <div class="srs-hint">${t('gd_flip_hint')}</div>
        </div>
        <div class="srs-back" id="gdBack" style="display:none">
          <div style="font-size:18px;font-weight:700;margin-bottom:8px">${g.t}</div>
          <div style="background:#FEF3C7;border-radius:7px;padding:8px 12px;font-size:14px;font-weight:600;color:#92400E;border-left:3px solid #D97706;margin:8px 0">${window.linkGrammarTerms?window.linkGrammarTerms(g.p):g.p}</div>
          <div style="font-size:14px;color:var(--tx);margin:8px 0;line-height:1.7">${(function(){var s=typeof cvt==='function'?cvt(g.ex):g.ex;return window.linkGrammarTerms?window.linkGrammarTerms(s):s;})()}</div>
          <div style="margin:8px 0;font-size:13px">${g.eg.map(e=>{
            const pureJ = e.j.replace(/<[^>]+>/g,'').replace(/'/g,"\\'");
            const spk = `<svg class="spk-inline" style="width:16px;height:16px;cursor:pointer;vertical-align:middle;margin-left:4px;stroke:#2563EB;fill:none;stroke-width:2;opacity:.7" onclick="event.stopPropagation();speak('${pureJ}')" viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 010 7.07M19.07 4.93a10 10 0 010 14.14"/></svg>`;
            const z = typeof cvt==='function' ? cvt(e.z) : e.z;
            return '<div style="padding:3px 0"><span style="color:#2563EB">'+(window.furiganaHTMLRich?window.furiganaHTMLRich(e.j):e.j)+'</span>'+spk+'<br><span style="color:var(--tx2);font-size:12px">'+z+'</span></div>';
          }).join('')}</div>
          <div class="srs-btns">
            <button class="srs-btn srs-hard" onclick="event.stopPropagation();GrammarDrill.rate(false)">${t('gd_hard')}</button>
            <button class="srs-btn srs-ok" onclick="event.stopPropagation();GrammarDrill.rate(true)">${t('gd_ok')}</button>
          </div>
        </div>
      </div>`;
    try { if (window.Path && Path.fullOn) Path.fullOn(); } catch (e) {}   // 2026-11-28 翻卡統一用整頁面板
  }

  function flip() {
    document.getElementById('gdFront').style.display = 'none';
    document.getElementById('gdBack').style.display = '';
  }

  function rate(correct) {
    const g = queue[cur];
    record(g.id, correct);
    if (typeof Calendar !== 'undefined') Calendar.logActivity('grammar');
    cur++;
    if (cur >= queue.length) showDone(); else renderCard();
  }

  function showDone() {
    document.getElementById('quizBox').innerHTML = `
      <h3>${t('gd_done')}</h3>
      <div class="srs-done-stats">
        <div>${t('gd_today', { n: queue.length })}</div>
        <div>${t('gd_motivate')}</div>
      </div>
      <div class="qactions"><button class="qstart" onclick="GrammarDrill.begin()">${t('gd_retry')}</button><button class="qclose" onclick="GrammarDrill.close()">${t('gd_back')}</button></div>`;
  }

  // ── Grammar Quiz Mode (fill-in-blank) ──
  // 正確做法：給例句挖空，選項是 4 個「真的可以填空的日文表達」，不是文法點名稱。
  // 正解取自當題文法例句的 <em>…</em>；誤答從同級別其他文法的 <em>…</em> 抽 3 個。
  let gqScore = 0, gqResults = [], gqWrong = [];
  let _curEg = null;   // 這題用的例句(題目、詳解、喇叭共用)
  // ── 誤答怎麼挑(2026-11-30 付費用戶回饋:「選項有時候靠漢字就能猜到答案,沒真的考到文法」)──
  // 以前:誤答 = 同級別別的文法例句裡隨便抽三段。答案是「寒いです」時,另外三個是「行きました／弟の／から」,
  //       看翻譯對漢字就選得出來。
  // 現在:①答案帶實詞(N5/N4 的變化題)→ 用下面這張手寫表:同一個字、不同變化(時態/肯定否定/接續/敬語方向),
  //         漢字四個選項都一樣,只能靠文法判斷。只收「放進這句一定錯」的:
  //         中文翻譯看不出時態的句子不放只差時態的選項;は/が、に/へ 這種兩個都通的不互相當誤答。
  //       ②其他(純文法片段)→ 從同級別挑「長得像」的:有沒有漢字一樣、長度相近、敬體/常體一樣、開頭一樣;
  //         意思幾乎通用的(ようです/みたいです、ので/から…)不互相當誤答,免得一題兩個答案都對。
  const GQ_ALT = {
    // N5
    '医者です': ['医者でした', '医者じゃありません', '医者じゃありませんでした'],
    '出張します': ['出張しました', '出張しません', '出張しませんでした'],
    '飲みません': ['飲みます', '飲みました', '飲みましょう'],
    '静かです': ['静かじゃありません', '静かくないです', '静かいです'],
    '親切じゃありません': ['親切です', '親切くないです', '親切いじゃありません'],
    '寒いです': ['寒くないです', '寒いでした', '寒じゃありません'],
    '面白くないです': ['面白いです', '面白いじゃありません', '面白ではありません'],
    '祝日でした': ['祝日です', '祝日じゃありませんでした', '祝日かったです'],
    '行きました': ['行きます', '行きません', '行きませんでした'],
    '食べませんでした': ['食べません', '食べました', '食べます'],
    '大変でした': ['大変かったです', '大変くないです', '大変じゃありませんでした'],
    '暑かったです': ['暑いでした', '暑くなかったです', '暑でした'],
    '行きませんか': ['行きましたか', '行きませんでした', '行きました'],
    '飲みませんか': ['飲みましたか', '飲みませんでした', '飲みました'],
    '涼しくなりました': ['涼しいなりました', '涼しになりました', '涼しくしました'],
    '上手になりました': ['上手なりました', '上手くになりました', '上手だなりました'],
    '短くします': ['短いします', '短にします', '短くなります'],
    '入りましょう': ['入りました', '入りません', '入りませんでした'],
    '待ちましょう': ['待ちました', '待ちません', '待ちませんでした'],
    '伊藤さんは': ['伊藤さんを', '伊藤さんに', '伊藤さんで'],
    'そのケーキは': ['そのケーキに', 'そのケーキで', 'そのケーキへ'],
    '弟の': ['弟を', '弟に', '弟で'],
    '数学の': ['数学を', '数学に', '数学で'],
    '朝6時に': ['朝6時を', '朝6時で', '朝6時が'],
    '金曜日に': ['金曜日を', '金曜日で', '金曜日へ'],
    '来ます': ['来ました', '来ません', '来ませんでした'],
    '来て': ['来る', '来た', '来ない'],
    '小さい': ['小さく', '小さいな', '小さいの'],
    '静かな': ['静かい', '静かの', '静かだ'],
    '静かに': ['静かな', '静かく', '静かの'],
    '上手に': ['上手な', '上手の', '上手だ'],
    '借りた': ['借りて', '借りたの', '借りるの'],
    '通っている': ['通っていて', '通っているの', '通っていますの'],
    'が欲しいです': ['がたいです', 'に欲しいです', 'で欲しいです'],
    '入りたいです': ['入るたいです', '入ってたいです', '入りが欲しいです'],
    '何も': ['何か', '何が', '何に'],
    '5枚': ['5本', '5冊', '5台'],
    'にぎやかじゃありませんでした': ['にぎやかくなかったです', 'にぎやかくありませんでした', 'にぎやかいじゃありませんでした'],
    'よかったです': ['いかったです', 'いいでした', 'よいかったです'],
    'きれいにします': ['きれくします', 'きれいくします', 'きれいします'],
    'あげます': ['くれます', 'もらいます', 'いただきます'],
    'くれました': ['あげました', 'もらいました', 'さしあげました'],
    'もらいました': ['あげました', 'くれました', 'さしあげました'],
    'どこか': ['どこも', 'どこが', 'どこを'],
    'これ': ['この', 'ここ', 'こう'],
    'あちら': ['あの', 'あんな', 'ああ'],
    'とても': ['あまり', 'ぜんぜん', 'まだ'],
    'あまり': ['とても', 'たくさん', 'すこし'],
    // N4
    '書きやすい': ['書きにくい', '書くやすい', '書いてやすい'],
    '覚えにくい': ['覚えやすい', '覚えるにくい', '覚えてにくい'],
    '書き方': ['書く方', '書いて方', '書きの方'],
    '使い方': ['使う方', '使って方', '使いの方'],
    '濃すぎます': ['濃いすぎます', '濃くすぎます', '濃すぎです'],
    '続けました': ['始めました', '出しました', 'にくかったです'],
    '欲しがっています': ['欲しいです', '欲したいです', '欲しがりたいです'],
    '洗いなさい': ['洗うなさい', '洗ってなさい', '洗わなさい'],
    '試そう': ['試しよう', '試すよう', '試さよう'],
    '乾杯しよう': ['乾杯そう', '乾杯するよう', '乾杯しろう'],
    '起きよう': ['起きろう', '起こう', '起きるよう'],
    '来よう': ['来ろう', '来おう', '来るよう'],
    '書けます': ['書きられます', '書かせます', '書くれます'],
    '食べられます': ['食べさせます', '食べえます', '食べらます'],
    '走れ': ['走ろ', '走りろ', '走るな'],
    '起きろ': ['起きれ', '起きるろ', '起きるな'],
    '返事しろ': ['返事すれ', '返事しれ', '返事するな'],
    '来い': ['来ろ', '来れ', '来るな'],
    '起きれば': ['起きらば', '起けば', '起きなら'],
    '来れば': ['来らば', '来えば', '来なら'],
    '認められました': ['認めました', '認めさせました', '認めれました'],
    '注意されました': ['注意しました', '注意させました', '注意さられました'],
    '来られて': ['来させて', '来て', '来らせて'],
    '食べさせます': ['食べられます', '食べます', '食べさします'],
    '暗記させます': ['暗記されます', '暗記します', '暗記さします'],
    '来させました': ['来られました', '来ました', '来さしました'],
    '来させられました': ['来させました', '来られさせました', '来さられました'],
    'お戻りになりますか': ['お戻りしますか', '戻られになりますか', 'お戻りにしますか'],
    'お預かりします': ['お預かりになります', 'お預かりなさいます', '預かっていらっしゃいます'],
    '参ります': ['いらっしゃいます', 'おいでになります', '来られます'],
    '取らせていただきます': ['取られていただきます', '取っていただきます', '取らせてくださいます'],
    '配布させていただきます': ['配布されていただきます', '配布していただきます', '配布させてくださいます'],
    '見てる': ['見でる', '見って', '見てら'],
    '深さ': ['深い', '深く', '深め'],
    '寒さ': ['寒い', '寒く', '寒め'],
    '出発されました': ['出発いたしました', '出発させました', '出発しれました'],
    '注文されますか': ['注文いたしますか', '注文させますか', '注文しれますか'],
    '読まれます': ['お読みします', '読ませます', '読みられます'],
    '出られました': ['出させました', '出りました', '出れられました'],
    'てあげました': ['てくれました', 'てもらいました', 'てくださいました'],
    'てもらいました': ['てあげました', 'てくれました', 'てさしあげました'],
    'でくれました': ['であげました', 'でもらいました', 'でさしあげました'],
    'どこでも': ['どこか', 'どこが', 'どこを'],
    'いつでも': ['いつか', 'いつも', 'いつが']
  };
  // 同一句裡有兩種讀法的答案(同字不同題),用「文法 id|答案」指定
  const GQ_ALT_ID = {
    'n4-52|来られます': ['来えます', '来させます', '来らます'],          // 可能形
    'n4-74|来られます': ['参ります', '来させます', '伺います']            // 尊敬形
  };
  // ── 答錯詳解:每個誤答各自錯在哪(2026-12-05 用戶回饋:「詳解要解釋這個單字的原形和第幾類,以達糾正效果」)──
  // 以前變化題答錯只有一句制式的「變化不對:時態、肯定否定、接續方式或敬語方向跟這句對不上」。
  // 現在:GQ_WHY[正解] = [原形, 詞類, 這題的變化規則, [三個誤答各自的說明(順序跟 GQ_ALT 一樣)]]
  // 詞類:1/2/3=第一/二/三類動詞, 'i'=い形容詞, 'na'=な形容詞, 'n'=名詞, ''=不適用(助詞、授受、副詞…)
  // GQ_ALT 加新題時這裡要一起補;沒補的會退回舊的制式說明(scripts/check-gq-why.mjs 會列出缺的)。
  const GQ_WHY = {
    // N5
    '医者です': ['医者', 'n', '名詞＋です＝現在肯定', ['這是過去式（以前是醫生）。', '這是否定（不是醫生）。', '這是過去否定（以前不是醫生）。']],
    '出張します': ['出張する', 3, 'する動詞的ます形：する→します（現在／未來）', ['這是過去式，句子講的是下週。', '這是否定（不出差）。', '這是過去否定（沒出差）。']],
    '飲みません': ['飲む', 1, 'ます形的否定：〜ます→〜ません', ['這是肯定（喝），句子是「不喝」。', '這是過去肯定（喝了）。', '〜ましょう是「一起喝吧」的提議。']],
    '静かです': ['静か', 'na', 'な形容詞＋です', ['這是否定（不安靜）。', '〜くないです是い形容詞的否定；静か是な形容詞，否定要說 静かじゃありません。', '静か不是い形容詞，後面不能加い。']],
    '親切じゃありません': ['親切', 'na', 'な形容詞的否定：〜じゃありません', ['這是肯定（親切），句子是「不親切」。', '〜くないです是い形容詞的否定；親切是な形容詞。', '親切是な形容詞，後面不能加い。']],
    '寒いです': ['寒い', 'i', 'い形容詞＋です', ['這是否定（不冷）。', 'い形容詞的過去式是 寒かったです，沒有「〜いでした」。', '〜じゃありません是な形容詞和名詞的否定；寒い的否定是 寒くないです。']],
    '面白くないです': ['面白い', 'i', 'い形容詞的否定：去掉い＋くないです', ['這是肯定（好看），句子是「不好看」。', '〜じゃありません是な形容詞和名詞的否定，い形容詞不能這樣接。', '〜ではありません也是な形容詞和名詞的否定；い形容詞要用 〜くないです。']],
    '祝日でした': ['祝日', 'n', '名詞的過去式：〜です→〜でした', ['這是現在式，句子講的是上週。', '這是過去否定（那天不是假日）。', '〜かったです是い形容詞的過去式；名詞用 〜でした。']],
    '行きました': ['行く', 1, 'ます形的過去式：〜ます→〜ました', ['這是現在／未來式，句子講的是上個月。', '這是否定（不去）。', '這是過去否定（沒去）。']],
    '食べませんでした': ['食べる', 2, 'ます形的過去否定：〜ませんでした', ['這是現在的否定（不吃），句子講的是昨晚。', '這是過去肯定（吃了）。', '這是現在／未來肯定（要吃）。']],
    '大変でした': ['大変', 'na', 'な形容詞的過去式：〜です→〜でした', ['〜かったです是い形容詞的過去式；大変是な形容詞。', '〜くないです是い形容詞的否定；大変是な形容詞。', '這是過去否定（不辛苦）。']],
    '暑かったです': ['暑い', 'i', 'い形容詞的過去式：去掉い＋かったです', ['い形容詞沒有「〜いでした」，要變成 〜かったです。', '這是過去否定（不熱）。', '〜でした是な形容詞和名詞的過去式；暑い是い形容詞。']],
    '行きませんか': ['行く', 1, '〜ませんか＝邀約「要不要一起～」', ['這是問「去了嗎」，不是邀約。', '這是過去否定（沒去）。', '這是過去肯定（去了）。']],
    '飲みませんか': ['飲む', 1, '〜ませんか＝邀約「要不要一起～」', ['這是問「喝了嗎」，不是邀約。', '這是過去否定（沒喝）。', '這是過去肯定（喝了）。']],
    '涼しくなりました': ['涼しい', 'i', 'い形容詞＋なる：去掉い＋く＋なります', ['い形容詞接なる，要先把い改成く。', '〜になる是な形容詞和名詞的接法；い形容詞用 〜くなる。', '〜くする是「（有人）把它弄涼」；這句是天氣自己變涼，用なる。']],
    '上手になりました': ['上手', 'na', 'な形容詞＋なる：〜に＋なります', ['少了に。な形容詞接なる要加に。', 'く是い形容詞用的；な形容詞只加に。', '接なる的時候不留だ，要換成に。']],
    '短くします': ['短い', 'i', 'い形容詞＋する：去掉い＋く＋します', ['い形容詞接する，要先把い改成く。', '〜にする是な形容詞和名詞的接法；い形容詞用 〜くする。', '〜くなる是「自己變短」；這句是有人把頭髮剪短，用する。']],
    '入りましょう': ['入る', 1, '〜ましょう＝提議「～吧」', ['這是過去式（進去了）。', '這是否定（不進去）。', '這是過去否定（沒進去）。']],
    '待ちましょう': ['待つ', 1, '〜ましょう＝提議「～吧」', ['這是過去式（等了）。', '這是否定（不等）。', '這是過去否定（沒等）。']],
    '伊藤さんは': ['', '', '助詞「は」：提出這句話的主題（伊藤先生是～）', ['を是標示動作對象的助詞，這句沒有動作。', 'に是標示對象、目的地或時間點的助詞。', 'で是標示場所或手段的助詞。']],
    'そのケーキは': ['', '', '助詞「は」：提出這句話的主題（那個蛋糕是～）', ['に是標示對象、目的地或時間點的助詞。', 'で是標示場所或手段的助詞。', 'へ是標示移動方向的助詞。']],
    '弟の': ['', '', '助詞「の」：連接兩個名詞（弟弟的車）', ['を是標示動作對象的助詞，不能連接兩個名詞。', 'に是標示對象、目的地或時間點的助詞。', 'で是標示場所或手段的助詞。']],
    '数学の': ['', '', '助詞「の」：連接兩個名詞（數學的課本）', ['を是標示動作對象的助詞，不能連接兩個名詞。', 'に是標示對象、目的地或時間點的助詞。', 'で是標示場所或手段的助詞。']],
    '朝6時に': ['', '', '助詞「に」：動作發生的時間點', ['を是標示動作對象的助詞，時間點不用を。', 'で是標示場所或手段的助詞，動作發生的時間點用に。', 'が是標示主語的助詞。']],
    '金曜日に': ['', '', '助詞「に」：動作發生的時間點', ['を是標示動作對象的助詞，時間點不用を。', 'で是標示場所或手段的助詞，動作發生的時間點用に。', 'へ是標示移動方向的助詞。']],
    '来ます': ['来る', 3, '来る的ます形：来ます（きます）', ['這是過去式，句子講的是明天。', '這是否定（不來）。', '這是過去否定（沒來）。']],
    '来て': ['来る', 3, '来る的て形：来て（きて）', ['這是原形。後面還有動作要接下去，要用て形。', '這是た形（過去），不能用來接下一個動作。', '這是ない形（否定）。']],
    '小さい': ['小さい', 'i', 'い形容詞直接放在名詞前面', ['〜く是接動詞用的（小さく切る）；後面是名詞，維持〜い。', 'い形容詞接名詞不加な，な是な形容詞用的。', 'い形容詞接名詞不加の。']],
    '静かな': ['静か', 'na', 'な形容詞＋な＋名詞', ['静か不是い形容詞，不能加い。', 'な形容詞接名詞用な，不是の。', '〜だ是句尾用的；放在名詞前面要改成な。']],
    '静かに': ['静か', 'na', 'な形容詞＋に＋動詞（副詞用法）', ['〜な是接名詞用的；後面是動詞，要用に。', '〜く是い形容詞接動詞的形；静か是な形容詞，用に。', 'の不能用來接動詞。']],
    '上手に': ['上手', 'na', 'な形容詞＋に＋動詞（副詞用法）', ['〜な是接名詞用的；後面是動詞，要用に。', 'の不能用來接動詞。', '〜だ是句尾用的；接動詞要改成に。']],
    '借りた': ['借りる', 2, '動詞常體（た形）直接放在名詞前面', ['て形不能直接修飾名詞。', '動詞修飾名詞不加の。', '動詞修飾名詞不加の；而且是「上週借的」，要用過去的た形。']],
    '通っている': ['通う', 1, '動詞常體（ている）直接放在名詞前面', ['〜ていて是接下一句用的，不能直接修飾名詞。', '動詞修飾名詞不加の。', '修飾名詞要用常體，不用ます；也不加の。']],
    'が欲しいです': ['', '', '名詞＋が欲しいです＝想要（東西）', ['〜たいです前面要接動詞ます形（去掉ます），不能直接接在名詞和が後面。', '想要的東西用が標示，不是に。', '想要的東西用が標示，不是で。']],
    '入りたいです': ['入る', 1, '動詞ます形去掉ます＋たいです＝想做～', ['〜たい不接原形，要接ます形去掉ます：入ります→入りたい。', '〜たい不接て形。', '欲しい前面接名詞（想要東西）；想做某個動作用 〜たい。']],
    '何も': ['', '', '何も＋否定＝什麼都沒～', ['何か是「某個東西」，用在肯定句或問句。', '何が是問「什麼（是主語）」的疑問句用的。', '何に是問「對什麼、變成什麼」的疑問句用的。']],
    '5枚': ['', '', '〜枚：數薄薄平平的東西（郵票、紙、盤子）', ['〜本是數細長的東西（筆、瓶子）。', '〜冊是數書和本子。', '〜台是數機器和車子。']],
    'にぎやかじゃありませんでした': ['にぎやか', 'na', 'な形容詞的過去否定：〜じゃありませんでした', ['〜くなかったです是い形容詞的過去否定；にぎやか是な形容詞。', '〜くありませんでした也是い形容詞的過去否定。', 'にぎやか是な形容詞，後面不能加い。']],
    'よかったです': ['いい', 'i', 'いい的變化要用「よい」：よい→よかったです', ['いい變化時要換成よ：よかったです，沒有「いかった」。', 'い形容詞沒有「〜いでした」，要變成 〜かったです。', 'よい的過去式要去掉い：よかったです。']],
    'きれいにします': ['きれい', 'na', 'な形容詞＋する：〜に＋します', ['きれい雖然是い結尾，但它是な形容詞，不能變成〜く。', 'きれい是な形容詞，接する用に，不用く。', '少了に。な形容詞接する要加に。']],
    'あげます': ['', '', 'あげます＝我（或別人）給別人', ['くれます是「別人給我」，方向相反。', 'もらいます是「收到」；這句的「同僚に」是給的對象。', 'いただきます是「收到」的謙讓說法，方向相反。']],
    'くれました': ['', '', 'くれました＝別人給我（主語是給的人）', ['あげました是「給別人」；這句是姐姐給我。', 'もらいました的主語是收到的人；這句主語是姐姐（給的人）。', 'さしあげました是「我給長輩」的謙讓說法，方向相反。']],
    'もらいました': ['', '', 'もらいました＝收到（〜に＝從誰那裡）', ['あげました是「給朋友」，意思相反。', 'くれました的主語要是給的人（友達が）；這句是「友達に」，用もらいました。', 'さしあげました是「我給長輩」的謙讓說法，意思相反。']],
    'どこか': ['', '', 'どこか＝某個地方', ['どこも是「到處都～／哪裡都不～」。', 'どこが是問「哪裡（是主語）」的疑問句用的。', 'どこを是問「哪裡（是對象）」的疑問句用的。']],
    'これ': ['', '', 'これ＝這個（可以單獨當主語的代名詞）', ['この後面一定要接名詞（この傘），不能直接接は。', 'ここ是「這裡」，指場所。', 'こう是「這樣」，是副詞。']],
    'あちら': ['', '', 'あちら＝那邊（方向、場所的禮貌說法）', ['あの後面一定要接名詞，不能直接接です。', 'あんな是「那樣的」，後面要接名詞。', 'ああ是「那樣」，是副詞。']],
    'とても': ['', '', 'とても＋肯定＝非常', ['あまり要搭配否定（あまり〜ません）。', 'ぜんぜん要搭配否定（ぜんぜん〜ません）。', 'まだ是「還（沒）」，不是程度。']],
    'あまり': ['', '', 'あまり＋否定＝不太～', ['とても用在肯定句（非常～）。', 'たくさん是「很多」，用在肯定句。', 'すこし是「一點點」，用在肯定句。']],
    // N4
    '書きやすい': ['書く', 1, '動詞ます形去掉ます＋やすい＝容易～', ['〜にくい是「很難～」，意思相反。', '〜やすい不接原形，要接ます形去掉ます：書きます→書きやすい。', '〜やすい不接て形。']],
    '覚えにくい': ['覚える', 2, '動詞ます形去掉ます＋にくい＝很難～', ['〜やすい是「容易～」，意思相反。', '〜にくい不接原形，要接ます形去掉ます：覚えます→覚えにくい。', '〜にくい不接て形。']],
    '書き方': ['書く', 1, '動詞ます形去掉ます＋方＝～的方法', ['〜方不接原形，要接ます形去掉ます：書きます→書き方。', '〜方不接て形。', '中間不加の。']],
    '使い方': ['使う', 1, '動詞ます形去掉ます＋方＝～的方法', ['〜方不接原形，要接ます形去掉ます：使います→使い方。', '〜方不接て形。', '中間不加の。']],
    '濃すぎます': ['濃い', 'i', 'い形容詞去掉い＋すぎます＝太～', ['接すぎます要去掉い。', '接すぎます是去掉い，不是改成く。', '〜すぎる是動詞，禮貌形是 すぎます，不是 すぎです。']],
    '続けました': ['', '', '動詞ます形去掉ます＋続けます＝持續做', ['〜始めました是「開始～」；這句是「一路不停地跑」。', '〜出しました是「突然～起來」。', '〜にくかったです是「很難～」。']],
    '欲しがっています': ['欲しい', 'i', '講別人想要：欲しい去掉い＋がっています', ['欲しいです只能講自己的心情；講弟弟想要，要用 〜がっています。', '沒有「欲したい」這個說法。', '〜がる後面不再加たい。']],
    '洗いなさい': ['洗う', 1, '動詞ます形去掉ます＋なさい＝命令、指示', ['〜なさい不接原形，要接ます形去掉ます：洗います→洗いなさい。', '〜なさい不接て形。', '〜なさい不接ない形的「洗わ」，要接ます形的「洗い」。']],
    '試そう': ['試す', 1, '第一類的意向形：字尾う段→お段＋う（す→そう）', ['〜よう是第二類的變法；試す是第一類。', '原形直接加よう不是意向形（「〜ように」是別的文法）。', '用了ない形的「試さ」；意向形是把字尾改成お段：試そう。']],
    '乾杯しよう': ['乾杯する', 3, '第三類（する）的意向形：する→しよう', ['少了し。する的意向形是 しよう。', '原形直接加よう不是意向形。', '「しろ」是命令形；意向形是 しよう。']],
    '起きよう': ['起きる', 2, '第二類的意向形：去掉る＋よう', ['「起きろ」是命令形，後面不能加う；第二類的意向形是去掉る加よう。', '把它當成第一類來變了（字尾改お段＋う）。起きる是第二類，去掉る加よう就好。', '原形直接加よう不是意向形，要先去掉る。']],
    '来よう': ['来る', 3, '第三類（来る）的意向形：来よう（こよう）', ['沒有「来ろう」這個形。来る是不規則動詞，意向形是 来よう（こよう）。', '把它當成第一類來變了。来る是不規則動詞，意向形是 来よう（こよう）。', '原形直接加よう不是意向形。']],
    '書けます': ['書く', 1, '第一類的可能形：字尾う段→え段＋ます（く→けます）', ['〜られます是第二類的變法；書く是第一類，改成え段：書けます。', '這是使役形（讓人寫）。', '沒有這個形。第一類是把く改成け：書けます。']],
    '食べられます': ['食べる', 2, '第二類的可能形：去掉る＋られます', ['這是使役形（讓人吃）。', '把它當成第一類來變了。食べる是第二類，去掉る加られます。', '少了れ。第二類是去掉る加「られます」。']],
    '走れ': ['走る', 1, '第一類的命令形：字尾う段→え段（る→れ）', ['〜ろ是第二類的命令形；走る雖然是る結尾，但它是第一類。', '沒有這個形。第一類的命令形是把字尾改成え段：走れ。', '這是禁止形（不准跑），意思相反。']],
    '起きろ': ['起きる', 2, '第二類的命令形：去掉る＋ろ', ['把它當成第一類來變了。起きる是第二類，去掉る加ろ。', '要先去掉る再加ろ。', '這是禁止形（不准起來），意思相反。']],
    '返事しろ': ['返事する', 3, '第三類（する）的命令形：する→しろ', ['把する當成第一類來變了。する的命令形是 しろ。', '沒有這個形。する的命令形是 しろ。', '這是禁止形（不准回），意思相反。']],
    '来い': ['来る', 3, '第三類（来る）的命令形：来い（こい）', ['把它當成第二類來變了。来る是不規則動詞，命令形是 来い（こい）。', '把它當成第一類來變了。来る是不規則動詞，命令形是 来い（こい）。', '這是禁止形（不准來），意思相反。']],
    '起きれば': ['起きる', 2, '第二類的ば形：去掉る＋れば', ['沒有這個形。ば形是去掉る加れば。', '把它當成第一類來變了。起きる是第二類：起きれば。', 'なら要接原形（起きるなら），不能接「起き」。']],
    '来れば': ['来る', 3, '第三類（来る）的ば形：来れば（くれば）', ['沒有這個形。来る的ば形是 来れば（くれば）。', '沒有這個形。来る的ば形是 来れば（くれば）。', 'なら要接原形（来るなら），不能接「来」。']],
    '認められました': ['認める', 2, '第二類的受身形（被動）：去掉る＋られます', ['這是主動（自己認可了）；這句是「被課長認可」。', '這是使役形（讓人認可）。', '少了ら。第二類是去掉る加「られます」。']],
    '注意されました': ['注意する', 3, '第三類（する）的受身形：する→されます', ['這是主動（提醒了別人）；這句是「被老師提醒」。', '這是使役形（讓人注意）。', '沒有這個形。する的受身形是 されます。']],
    '来られて': ['来る', 3, '第三類（来る）的受身形：来られる（こられる）', ['這是使役形（叫人來）。', '這是一般的て形，沒有「被～造成困擾」的意思。', '沒有這個形。来る的受身形是 来られる。']],
    '食べさせます': ['食べる', 2, '第二類的使役形：去掉る＋させます', ['這是受身形／可能形（被吃、能吃）。', '這是一般的ます形（自己吃），沒有「讓」的意思。', '少了せ。第二類是去掉る加「させます」。']],
    '暗記させます': ['暗記する', 3, '第三類（する）的使役形：する→させます', ['這是受身形（被背）。', '這是一般的ます形（自己背），沒有「讓」的意思。', '沒有這個形。する的使役形是 させます。']],
    '来させました': ['来る', 3, '第三類（来る）的使役形：来させる（こさせる）', ['這是受身形／尊敬形（被來、蒞臨）。', '這是一般的過去式（自己來了），沒有「讓」的意思。', '沒有這個形。来る的使役形是 来させる。']],
    '来させられました': ['来る', 3, '第三類（来る）的使役受身形：来させられる（こさせられる）', ['這只是使役（讓人來）；這句是「被要求來」，要再加受身。', '順序反了。先使役再受身：来させ＋られる。', '沒有這個形。来る的使役受身形是 来させられる。']],
    'お戻りになりますか': ['戻る', 1, '尊敬語：お＋ます形去掉ます＋になります（講對方或上司的動作）', ['お〜します是謙讓語，講的是自己的動作；部長的動作要用尊敬語。', '〜られる 和 お〜になる 是兩種尊敬說法，不能疊在一起。', 'に後面要接なります，不是します。']],
    'お預かりします': ['預かる', 1, '謙讓語：お＋ます形去掉ます＋します（講自己的動作）', ['お〜になります是尊敬語，講的是對方的動作；這句是自己保管。', 'お〜なさいます也是尊敬語，不能用在自己身上。', '〜ていらっしゃいます是尊敬語，不能用在自己身上。']],
    '参ります': ['行く・来る', '', '謙讓語：行きます／来ます→参ります（講自己的動作）', ['いらっしゃいます是尊敬語，講的是對方；這句是自己去。', 'おいでになります是尊敬語，不能用在自己身上。', '来られます是尊敬語，不能用在自己身上。']],
    '取らせていただきます': ['取る', 1, '使役形的て形＋いただきます：取る→取らせて＋いただきます', ['用成受身形了。這個句型要用使役形：取らせて。', '〜ていただきます是「請對方幫我做」；自己要做的事用 〜させていただきます。', '〜させてくださいます的主語是對方（對方允許我）；講自己要做，用 いただきます。']],
    '配布させていただきます': ['配布する', 3, '使役形的て形＋いただきます：する→させて＋いただきます', ['用成受身形了。這個句型要用使役形：させて。', '〜ていただきます是「請對方幫我做」；自己要做的事用 〜させていただきます。', '〜させてくださいます的主語是對方（對方允許我）；講自己要做，用 いただきます。']],
    '見てる': ['見る', 2, '口語縮約：〜ている→〜てる（見ている→見てる）', ['見る的て形是 見て，不會濁音變成で。', '見る是第二類，て形沒有促音っ。', '沒有這個形。〜ている省略い變成 〜てる。']],
    '深さ': ['深い', 'i', 'い形容詞去掉い＋さ＝變成名詞（深度）', ['這是形容詞原形；後面接は，這裡要放名詞。', '〜く是接動詞用的副詞形，不是名詞。', '〜め是「稍微偏～」（深め＝偏深），不是「深度」。']],
    '寒さ': ['寒い', 'i', 'い形容詞去掉い＋さ＝變成名詞（寒冷的程度）', ['這是形容詞原形；後面接が，這裡要放名詞。', '〜く是接動詞用的副詞形，不是名詞。', '〜め是「稍微偏～」，不是名詞「寒冷」。']],
    '出発されました': ['出発する', 3, '尊敬形：する→されます（講上司或對方的動作）', ['いたしました是謙讓語，講的是自己；社長的動作要用尊敬語。', '這是使役形（讓人出發）。', '沒有這個形。する的尊敬形是 されます。']],
    '注文されますか': ['注文する', 3, '尊敬形：する→されます（講上司或對方的動作）', ['いたしますか是謙讓語，講的是自己；課長的動作要用尊敬語。', '這是使役形（讓人點）。', '沒有這個形。する的尊敬形是 されます。']],
    '読まれます': ['読む', 1, '第一類的尊敬形：字尾う段→あ段＋れます（む→まれます）', ['お〜します是謙讓語，講的是自己；老師的動作要用尊敬語。', '這是使役形（讓人讀）。', '〜られます是第二類的變法；読む是第一類：読まれます。']],
    '出られました': ['出る', 2, '第二類的尊敬形：去掉る＋られます', ['這是使役形（讓人出去）。', '把它當成第一類來變了，而且沒有尊敬的意思。出る是第二類。', '沒有這個形。第二類是去掉る加「られます」。']],
    'てあげました': ['', '', '〜てあげます＝我幫別人做', ['〜てくれました是「別人幫我做」，方向相反。', '〜てもらいました是「請別人幫我做」；這句是我給後輩建議。', '〜てくださいました是「長輩幫我做」，方向相反。']],
    'てもらいました': ['', '', '〜てもらいます＝請別人幫我做（〜に＝請誰）', ['〜てあげました是「我幫同事做」，意思相反。', '〜てくれました的主語要是幫忙的人（同僚が）；這句是「同僚に」，用 もらいました。', '〜てさしあげました是「我幫長輩做」，意思相反。']],
    'でくれました': ['', '', '〜てくれます＝別人幫我做（主語是幫忙的人）', ['〜であげました是「幫別人做」；這句是姐姐幫我織。', '〜でもらいました的主語是受幫忙的人；這句主語是姐姐（幫忙的人）。', '〜でさしあげました是「我幫長輩做」，方向相反。']],
    'どこでも': ['', '', '疑問詞＋でも＝不管哪裡都～', ['どこか是「某個地方」。', 'どこが是問「哪裡（是主語）」的疑問句用的。', 'どこを是問「哪裡（是對象）」的疑問句用的。']],
    'いつでも': ['', '', '疑問詞＋でも＝不管什麼時候都～（隨時）', ['いつか是「總有一天、改天」。', 'いつも是「總是」，講習慣，不是「隨時都可以」。', 'いつが是問「什麼時候（是主語）」的疑問句用的。']]
  };
  // N5 助詞題(GQ_ALT_S)答錯時:說明你選的助詞平常是做什麼用的
  const GQ_PARTICLE = {
    'は': '提出主題', 'が': '標示主語，或「喜歡、會、有」的對象', 'を': '標示動作的對象（受詞）、經過或離開的地方',
    'に': '標示時間點、目的地、存在的地方、給的對象', 'へ': '標示移動的方向', 'で': '標示動作發生的場所、手段、材料',
    'と': '「和誰一起」，或並列名詞（Ａ和Ｂ）', 'も': '「也」', 'や': '舉幾個例子並列（Ａ啦Ｂ啦）', 'の': '連接兩個名詞（～的）',
    'から': '起點（從～），或原因（因為～）', 'まで': '終點（到～為止）', 'だけ': '「只有」（接肯定）', 'しか': '「只有」（一定要接否定）',
    'か': '疑問，或「Ａ或Ｂ」', 'て': '動詞て形：接下一個動作', 'た': '動詞た形：過去', 'ない': '動詞ない形：否定'
  };
  const GQ_CLS = { 1: ['第一類動詞（五段動詞）', 'Group 1 (godan) verb'], 2: ['第二類動詞（一段動詞）', 'Group 2 (ichidan) verb'], 3: ['第三類動詞（不規則動詞）', 'Group 3 (irregular) verb'],
    i: ['い形容詞', 'i-adjective'], na: ['な形容詞', 'na-adjective'], n: ['名詞', 'noun'] };
  // N5 助詞題:答案只有一個假名,以前配到「たり／とき／た」一眼就刪掉。改成助詞對助詞,一句一句挑過——
  // は・も 幾乎哪裡都放得進去、が 常常也通,所以只放「放進這句文法就錯」的(棚の中で食器があります、窓が閉めます 這種經典錯法優先)。
  // key = 去掉標記的整句
  const GQ_ALT_S = {
    '林さんも弁護士です。': ['を', 'に', 'で'],
    'それは何ですか。': ['を', 'で', 'も'], '小林さんは医者ですか。': ['を', 'で', 'も'],
    '沖縄へ旅行します。': ['が', 'と', 'や'], '国へ帰ります。': ['が', 'を', 'と'],
    '新幹線で仙台に行きます。': ['を', 'へ', 'や'], 'タクシーで来ました。': ['を', 'へ', 'や'],
    '同僚と昼食を食べます。': ['を', 'へ', 'で'], '誰と行きますか。': ['を', 'で', 'や'],
    '洗濯物を干します。': ['に', 'へ', 'と'], 'フランス語を習っています。': ['に', 'へ', 'と'],
    'カフェで仕事をします。': ['に', 'を', 'と'], '海で写真を撮りました。': ['に', 'を', 'へ'],
    '10時から18時まで営業します。': ['を', 'が', 'と'], '福岡から札幌まで飛行機で2時間半。': ['を', 'が', 'で'],
    '夕方5時まで会議します。': ['を', 'が', 'と'], 'コンビニまで歩きます。': ['が', 'や', 'の'],
    '鍵と財布を持ってきました。': ['を', 'に', 'で'], 'パンと牛乳を買いました。': ['を', 'に', 'へ'],
    'カラオケやボウリングを楽しみます。': ['を', 'に', 'へ'],
    'スプーンでスープを飲みます。': ['を', 'に', 'へ'], '英語でメールを送ります。': ['を', 'に', 'へ'],
    '母に花をあげます。': ['を', 'で', 'や'], '友達に電話します。': ['を', 'で', 'や'],
    '熱がありますから、早退します。': ['まで', 'しか', 'や'], '雨が降っていますから、出かけません。': ['まで', 'しか', 'や'],
    '韓国語がわかります。': ['を', 'に', 'へ'], 'チョコレートが好きです。': ['を', 'に', 'へ'],
    '棚の中に食器があります。': ['で', 'を', 'と'], '公園に子供がいます。': ['で', 'を', 'と'],
    '誰がこの絵を描きましたか。': ['は', 'を', 'へ'], '雪が降っています。': ['を', 'に', 'で'],
    'このカメラは高いですが、画質がいいです。': ['まで', 'だけ', 'や'], '参加したいですが、都合が悪いです。': ['まで', 'だけ', 'や'],
    '小さいけど、使いやすいです。': ['まで', 'しか', 'や'], 'お願いしたいんですけど…': ['まで', 'しか', 'や'],
    'お土産を買いに行きます。': ['を', 'で', 'へ'], '書類を届けに来ました。': ['を', 'で', 'へ'],
    'サラダだけ注文します。': ['しか', 'へ', 'に'], '10分しか残っていません。': ['だけ', 'を', 'に'],
    '高校を卒業します。': ['に', 'へ', 'と'], '1か月に2回映画館へ行きます。': ['を', 'が', 'と'],
    'チームでいちばん若い。': ['に', 'を', 'へ'], '寿司は好きですが、刺身は苦手です。': ['を', 'に', 'へ'],
    'コーヒーか紅茶、どちらにしますか。': ['を', 'に', 'へ'],
    '写真を撮るのは楽しいです。': ['が', 'を', 'に'], '小説を読むのが好きです。': ['を', 'に', 'と'],
    '窓が閉まります。（自動）': ['を', 'に', 'へ'], '窓を閉めます。（他動）': ['が', 'に', 'へ'],
    'テレビを見て、笑いました。': ['で', 'た', 'ない'], '宿題をして、寝ます。': ['で', 'た', 'ない'],
    'ニュースを聞いて、びっくりしました。': ['で', 'た', 'ない']
  };
  // 意思幾乎通用、放在同一題會變成兩個答案都對的組合 → 不互相當誤答
  const GQ_NEAR = [
    ['ようです', 'みたいです', 'らしいです', 'そうです', 'ようだ', 'みたいだ', 'らしい', 'そうだ', 'でしょう', 'だろう', 'かもしれません', 'かもしれない', 'はずです', 'はずだ', 'はず', 'と思います', 'と思っています'],
    ['ので', 'から', 'からです', 'ために', 'おかげで', 'せいで', 'せいか', 'ものだから', 'もので', 'ことから', 'によって', 'による'],
    ['たら', 'ば', 'なら', 'と', 'すれば', 'としたら', 'とすれば', '場合', 'さえすれば'],
    ['のに', 'けど', 'ても', 'でも', 'が'],
    ['について', 'についての', 'に関して', 'に関する', 'に対して'],
    ['において', 'における', 'で', 'に'],
    ['くらい', 'ぐらい', 'ほど', 'ばかり'],
    ['は', 'が', 'も'], ['に', 'へ', 'まで'], ['ね', 'よ'], ['や', 'と', 'とか', 'など'],
    ['てください', 'てみてください', 'ておいてください'],
    ['ようにしている', 'ようにしています', 'ようにする', 'ことにした', 'ことにしました'],
    ['ようになった', 'ようになりました', 'ことになった', 'ことになりました'],
    ['べきだ', 'すべきだ', 'ものだ', 'ことだ', 'なければなりません', 'たほうがいいです', 'ほうがいいです'],
    ['てたまらない', 'てしかたがない', 'ならない'],
    ['わけがない', 'はずがない', 'はずがありません'], ['わけではない', 'わけではありません', 'ないことはない', 'ないこともない'],
    ['を通じて', 'を通して', 'によって'], ['とともに', 'につれて', 'にしたがって', 'に伴って', 'に応じて'],
    ['うちに', '間に', '最中に', 'ところだ', 'ところです'],
    ['です', 'だ'], ['ます', 'る'], ['ません', 'ない', 'ないです', 'ありません']
  ];
  const GQ_SKIP = ['やりすぎました', 'すられました', 'おっしゃっていましたか', 'ゆっくり', 'ご', 'ございます', 'できます', 'はじめました', 'と言いました', '忘れっぽく', '子供っぽい', '飽きっぽい', '来られます', '来られる', '来させる', '来る', '来ない', '歌う', '起きる', '電話する'];
  let _curForm = false;   // 這題的誤答是「同字不同變化」→ 答錯時的說明要換一句
  function pickWrong(g, answer, ems, plain) {
    const alt = (plain && GQ_ALT_S[plain]) || GQ_ALT_ID[g.id + '|' + answer] || GQ_ALT[answer];
    if (alt && alt.length >= 3) { _curForm = true; return alt.slice(0, 3); }
    _curForm = false;
    const hasK = x => /[㐀-鿿々]/.test(x);
    const polite = x => /(です|ます|ません|ました|でした|ましょう|ですか|ますか|ください)$/.test(x);
    const near = new Set();
    GQ_NEAR.forEach(grp => { if (grp.indexOf(answer) >= 0) grp.forEach(x => near.add(x)); });
    const seen = new Set(), pool = [];
    getData(lvl).forEach(x => {
      if (x.id === g.id) return;
      (x.eg || []).forEach(e => {
        (String(e.j).match(/<em>.*?<\/em>/g) || []).forEach(raw => {
          const s2 = raw.replace(/<[^>]+>/g, '');
          if (!s2 || s2 === answer || ems.indexOf(s2) >= 0 || seen.has(s2) || near.has(s2)) return;
          if (s2.indexOf(answer) >= 0 || answer.indexOf(s2) >= 0) return;   // はず／はずだ 這種互相包含的,可能兩個都對
          if (GQ_ALT[s2] || GQ_SKIP.indexOf(s2) >= 0) return;              // 帶實詞的片段(食べませんでした)放到別句一看就不對 → 不拿來當誤答
          seen.add(s2);
          const d = Math.abs(s2.length - answer.length);
          let sc = Math.random() * 2;
          if (hasK(s2) === hasK(answer)) sc += 3;
          sc += d <= 1 ? 3 : d <= 2 ? 2 : d <= 4 ? 1 : 0;
          if (polite(s2) === polite(answer)) sc += 2;
          if (s2[0] === answer[0]) sc += 2;
          pool.push({ s: s2, id: x.id, sc: sc });
        });
      });
    });
    pool.sort((a, b) => b.sc - a.sc);
    const out = [], ids = new Set();
    for (const c of pool) {
      if (ids.has(c.id)) continue;                                          // 同一個文法只出一個(について／についての)
      if (out.some(o => o.indexOf(c.s) >= 0 || c.s.indexOf(o) >= 0)) continue;
      const grp = GQ_NEAR.find(gr => gr.indexOf(c.s) >= 0);
      if (grp && out.some(o => grp.indexOf(o) >= 0)) continue;              // 誤答彼此也不要是通用組
      out.push(c.s); ids.add(c.id);
      if (out.length >= 3) break;
    }
    return out;
  }
  function extractEm(j) {
    const m = j.match(/<em>(.*?)<\/em>/);
    return m ? m[1] : null;
  }
  function renderQuizQ() {
    const g = queue[cur];
    // 挑第一個有 <em> 標記的例句;都沒有(目前只有 n4-75)就改考「這句用了哪個文法」——
    // 以前直接跳過不出題,那個文法點就永遠記不到 SRS、進度條差一格灌不滿。
    // 2026-11-12 用戶回報「好幾次沒有答案可以選」:例句有兩段 <em>(〜ば〜ほど、〜から〜にかけて)時,
    //   舊寫法只留第一段前後 → 題目句被截斷(「練習すれ＿＿する」後面整個不見),正解又只取第一段,怎麼選都怪。
    //   現在:①優先挑「只有一段挖空、而且是真句子」的例句 ②多段的:每段都一樣(〜し〜し)就全挖、
    //   不一樣就只挖最後一段(關鍵詞),前面幾段照原文顯示 ③只有變化表(話す→話して)可用就改考文法名。
    const plainOf = e => String(e.j).replace(/<[^>]+>/g, '');
    const emsOf = e => (String(e.j).match(/<em>.*?<\/em>/g) || []).map(x => x.replace(/<[^>]+>/g, ''));
    const isTable = e => /[→＝=／\/：]/.test(plainOf(e));   // 變化對照表,不是句子
    const cands = (g.eg || []).filter(e => e && /<em>/.test(e.j) && emsOf(e).every(x => x));
    // 2026-11-30:同一個文法以前永遠出第一句例句 → 做過一次就背起來了;改成在「單段挖空的真句子」裡隨機挑一句
    const singles = cands.filter(e => emsOf(e).length === 1 && !isTable(e));
    const eg = (g._eg && cands.indexOf(g._eg) >= 0 ? g._eg : null)   // 單一文法練習:指定這一題用哪句
      || (singles.length ? singles[Math.floor(Math.random() * singles.length)] : null)
      || cands.find(e => !isTable(e))
      || cands.find(e => emsOf(e).length === 1)
      || null;
    if (!eg) return renderTitleQ(g, (g.eg && g.eg[0]) || null);
    const ems = emsOf(eg);
    const allSame = ems.every(x => x === ems[0]);
    const answer = allSame ? ems[0] : ems[ems.length - 1];
    const wrong = pickWrong(g, answer, ems, plainOf(eg));
    const options = (typeof shuf === 'function' ? shuf([answer, ...wrong]) : [answer, ...wrong]);
    const correctIdx = options.indexOf(answer);
    // 題目句加振假名(使用者回饋:想知道ゲーム機怎麼唸);挖空前後分開轉,挖空本身不給讀音
    const FR = x => (window.furiganaHTMLRich ? window.furiganaHTMLRich(x) : x);
    let emSeen = 0;
    const blanked = String(eg.j).split(/(<em>.*?<\/em>)/).map(seg => {
      const txt = seg.replace(/<[^>]+>/g, '');
      if (!/^<em>/.test(seg)) return txt ? FR(txt) : '';
      emSeen++;
      return (allSame || emSeen === ems.length) ? '＿＿＿＿' : FR(txt);
    }).join('');
    // 喇叭:作答前不能聽(會洩漏答案)→ 灰掉;答完 answerQuiz 會改成唸完整例句。
    // 以前唸的是挖空後的句子(含＿＿＿＿),不會有預錄音檔 → 答完也一直沒聲音
    _curEg = eg;
    const spk = `<svg id="gqSpk" class="spk-inline" style="width:18px;height:18px;vertical-align:middle;margin-left:6px;stroke:var(--ac2);fill:none;stroke-width:2;opacity:.3;cursor:not-allowed" viewBox="0 0 24 24"><title>${_E('答完才能聽', 'Answer first to listen')}</title><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 010 7.07M19.07 4.93a10 10 0 010 14.14"/></svg>`;
    document.getElementById('quizBox').innerHTML = `
      <div class="qhd"><span>${t('gd_quiz_mode')} ${cur+1} / ${queue.length}</span><span>${t('quiz_score', { n: gqScore })}</span><button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="GrammarDrill.close()"><i data-ic=x></i></button></div>
      <div class="qprompt"><div style="font-size:16px;line-height:1.8;color:var(--tx)">${blanked}${spk}</div><div style="font-size:12px;color:var(--tx2);margin-top:4px">${typeof cvt==='function'?cvt(eg.z):eg.z}</div></div>
      <div class="qopts">${options.map((o, i) => '<button class="qopt" data-a="'+String(o).replace(/"/g,'&quot;')+'" onclick="PickSubmit.pick(this,function(){GrammarDrill.answerQuiz('+i+','+correctIdx+')})">'+FR(o)+'</button>').join('')}</div>${PickSubmit.btnHtml()}`;
  }
  // 備援題型:例句沒有 <em> 可挖空時,改問「這句用了哪個文法」,選項是同級其他文法名
  function renderTitleQ(g, eg) {
    const others = getData(lvl).filter(x => x.id !== g.id && x.t && x.t !== g.t).map(x => x.t);
    const wrong = others.sort(() => Math.random() - 0.5).slice(0, 3);
    const options = (typeof shuf === 'function' ? shuf([g.t, ...wrong]) : [g.t, ...wrong]);
    const correctIdx = options.indexOf(g.t);
    const sent = eg ? String(eg.j).replace(/<[^>]+>/g, '') : '';
    const C = x => (typeof cvt === 'function' ? cvt(x) : x);
    _curEg = eg; _curForm = false;
    document.getElementById('quizBox').innerHTML = `
      <div class="qhd"><span>${t('gd_quiz_mode')} ${cur+1} / ${queue.length}</span><span>${t('quiz_score', { n: gqScore })}</span><button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="GrammarDrill.close()"><i data-ic=x></i></button></div>
      <div class="qprompt"><div style="font-size:13px;color:var(--tx2);margin-bottom:6px">${typeof enOr === 'function' ? enOr(C('這句用了哪個文法?'), 'Which grammar point does this sentence use?') : '這句用了哪個文法?'}</div>
        ${sent ? '<div style="font-size:16px;line-height:1.8;color:var(--tx)">' + (window.furiganaHTMLRich ? window.furiganaHTMLRich(sent) : sent) + '</div>' : ''}
        ${eg && eg.z ? '<div style="font-size:12px;color:var(--tx2);margin-top:4px">' + C(eg.z) + '</div>' : ''}
        ${!sent && g.ex ? '<div style="font-size:14px;color:var(--tx)">' + C(g.ex) + '</div>' : ''}</div>
      <div class="qopts">${options.map((o, i) => '<button class="qopt" data-a="'+String(o).replace(/"/g,'&quot;')+'" onclick="PickSubmit.pick(this,function(){GrammarDrill.answerQuiz('+i+','+correctIdx+')})">'+o+'</button>').join('')}</div>${PickSubmit.btnHtml()}`;
  }
  // 詳解卡:答完顯示「為什麼是這個答案」(文法名+接續+語感+完整例句),不自動跳題——
  // 使用者回饋:測驗只變色就跳掉,看不到解說。
  // egOverride/wi:結果頁「錯題回顧」用。以前回顧每一題都拿 _curEg(=最後一題的例句),
  // 所以錯三題就三張卡都顯示同一句不相干的例句(2026-11-13 兩位用戶回報「例句不對/題目句裡沒有該文法」)。
  function explainHtml(g, myAnswer, correctAns, egOverride, wi) {
    const E = x => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const C = x => (typeof cvt === 'function' ? cvt(x) : x);
    const eg = egOverride || (egOverride === undefined ? _curEg : null) || (g.eg && g.eg[0]);   // 跟題目同一句(以前固定拿第一句,題目挑的是有挖空的那句,會對不上)
    const FR = x => (window.furiganaHTMLRich ? window.furiganaHTMLRich(x) : E(x));
    const full = eg ? String(eg.j).split(/(<em>.*?<\/em>)/).map(x => /^<em>/.test(x) ? '<b style="color:var(--ac)">' + FR(x.replace(/<[^>]+>/g, '')) + '</b>' : FR(x.replace(/<[^>]+>/g, ''))).join('')
      + '<button type="button" onclick="GrammarDrill.sayEg(' + (wi == null ? '' : wi) + ')" style="border:none;background:none;cursor:pointer;position:relative;padding:11px;margin:-11px -11px -11px -5px;vertical-align:middle;color:var(--ac2)" aria-label="' + _E('播放例句', 'Play') + '"><i data-ic=volume></i></button>' : '';
    let h = '<div style="background:var(--bg3);border-radius:12px;padding:12px 14px;margin-top:12px;font-size:13.5px;line-height:1.9;text-align:left">';
    h += '<div style="font-weight:800;font-size:15px">' + E(g.t) + '</div>';
    if (g.p) h += '<div style="color:var(--ac);font-size:12.5px;margin-top:2px">' + E(g.p) + '</div>';
    if (g.ex) h += '<div style="color:var(--tx2);margin-top:4px">' + C(E(g.ex)) + '</div>';
    if (full) h += '<div style="margin-top:8px;font-size:15px;line-height:1.9">' + full + '</div>';
    if (eg && eg.z) h += '<div style="color:var(--tx2);font-size:12.5px">' + C(E(eg.z)) + '</div>';
    if (myAnswer != null && myAnswer !== correctAns) {
      const isForm = (wi != null && gqWrong[wi] ? gqWrong[wi].form : _curForm);
      // 變化題:講清楚「你選的那個錯在哪」+「這個字的原形、第幾類、這題怎麼變」(2026-12-05 用戶回饋)
      const W = isForm ? GQ_WHY[correctAns] : null, alts = GQ_ALT[correctAns] || [];
      const wIdx = W ? alts.indexOf(myAnswer) : -1;
      const plainS = eg ? String(eg.j).replace(/<[^>]+>/g, '') : '';
      const isPart = isForm && !W && GQ_ALT_S[plainS];
      let why = '', base = '';
      if (W && wIdx >= 0 && W[3][wIdx]) why = W[3][wIdx];
      else if (isPart && correctAns === 'て' && myAnswer === 'で') why = '這個動詞的て形不會濁音變成で。';
      else if (isPart && GQ_PARTICLE[myAnswer]) why = '「' + myAnswer + '」是用來' + GQ_PARTICLE[myAnswer] + '，放在這句不合。';
      if (W) {
        const cl = GQ_CLS[W[1]];
        base = (W[0] ? _E('原形「', 'Dictionary form: 「') + E(W[0]) + '」' + (cl ? _E('是' + cl[0] + '。', ' (' + cl[1] + '). ') : _E('。', '. ')) : '')
          + _E(C(W[2]) + ' → ', 'Correct form: ') + '<b style="color:var(--ac)">' + E(correctAns) + '</b>';
      } else if (isPart && GQ_PARTICLE[correctAns]) {
        base = _E('這裡要用「' + E(correctAns) + '」：' + C(GQ_PARTICLE[correctAns]) + '。', '');
      }
      h += '<div style="color:var(--tx2);font-size:13px;line-height:1.75;margin-top:10px;padding-top:10px;border-top:1px solid var(--bd)">'
        + '<div>' + _E('你選的「', 'You picked 「') + E(myAnswer)
        + (why ? _E('」不對：' + C(why), '」, which is the wrong form here (tense, negation, conjugation or politeness direction).')
          : isForm
          ? _E('」變化不對:時態、肯定否定、接續方式或敬語方向跟這句對不上。', '」, which is the wrong form here (tense, negation, conjugation or politeness direction).')
          : _E('」是別的文法的用法,套在這句接不上。', '」, which is a different grammar point and does not fit this sentence.')) + '</div>'
        + (base ? '<div style="margin-top:6px;color:var(--tx)">' + base + '</div>' : '') + '</div>';
    }
    // 「這題有誤?回報」:用戶 2026-11 回饋做題時遇到怪題卻沒地方回報(原本只有刷題特區有)
    try {
      if (window.stayjpReportHref) {
        const rep = window.stayjpReportHref('文法測驗 ' + (g.id || ''), g.id || '', '文法：' + g.t + '\n題目句：' + (eg ? String(eg.j).replace(/<[^>]+>/g, '') : '') + '\n正解：' + (correctAns || '') + (myAnswer != null ? '\n我選的：' + myAnswer : ''));
        h += '<a href="' + rep + '" target="_blank" rel="noopener" style="display:block;text-align:right;margin-top:6px;padding:8px 0;font-size:12px;color:var(--tx3);text-decoration:none"><i data-ic=flag></i> ' + _E('這題有誤?回報', 'Report this question') + '</a>';
      }
    } catch (e) {}
    h += '</div>';
    return h;
  }
  function answerQuiz(idx, correctIdx) {
    const g = queue[cur];
    const correct = idx === correctIdx;
    if (correct) gqScore++;
    record(g.id, correct);
    if (typeof Calendar !== 'undefined') Calendar.logActivity('grammar');
    const opts = document.querySelectorAll('.qopt');
    const ans = b => b ? (b.getAttribute('data-a') || b.textContent) : null;   // 選項有振假名,textContent 會混進讀音
    const myAns = ans(opts[idx]);
    const okAns = ans(opts[correctIdx]);
    const sp = document.getElementById('gqSpk');   // 答完 → 題目喇叭解鎖,唸完整例句
    if (sp) { sp.style.opacity = '.85'; sp.style.cursor = 'pointer'; sp.onclick = sayEg; const tt = sp.querySelector('title'); if (tt) tt.textContent = _E('播放例句', 'Play'); }
    opts.forEach((b, i) => { b.disabled = true; if (i === correctIdx) b.classList.add('qcorrect'); if (i === idx && !correct) b.classList.add('qwrong'); });
    if (!correct) gqWrong.push({ g: g, mine: myAns, ans: okAns, eg: _curEg || null, form: _curForm });
    // 詳解 + 手動前進(不再 0.5 秒跳掉)
    const box = document.getElementById('quizBox');
    const wrap = document.createElement('div');
    const last = cur + 1 >= queue.length;
    wrap.innerHTML = '<div style="font-weight:800;color:' + (correct ? 'var(--correct-tx,#2E7D57)' : 'var(--ac)') + ';margin-top:12px">'
      + (correct ? _E('答對了!', 'Correct!') : _E('正解:', 'Answer: ') + String(okAns == null ? '' : okAns)) + '</div>'
      + explainHtml(g, myAns, okAns)
      + '<button class="qstart" style="margin-top:12px" onclick="GrammarDrill.nextQuiz()">'
      + (last ? _E('看結果 →', 'Results →') : (typeof t === 'function' ? t('rd_next') : _E('下一題', 'Next')) + ' →') + '</button>';
    box.appendChild(wrap);
    try { if (window.Icons && Icons.hydrate) Icons.hydrate(wrap); } catch (e) {}
    wrap.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  // 唸這題的完整例句(預錄音檔 key = 去掉標記的原句)
  function sayEg(wi) { try { const e = (wi != null && gqWrong[wi]) ? (gqWrong[wi].eg || (gqWrong[wi].g.eg && gqWrong[wi].g.eg[0])) : _curEg; if (e && typeof speak === 'function') speak(String(e.j).replace(/<[^>]+>/g, '')); } catch (e2) {} }
  function nextQuiz() { cur++; cur >= queue.length ? showQuizResults() : renderQuizQ(); }
  function showQuizResults() {
    const pct = Math.round(gqScore / queue.length * 100);
    let review = '';
    if (gqWrong.length) {
      review = '<details style="margin:14px 0;border:1px solid var(--bd);border-radius:10px;padding:10px 14px;text-align:left">'
        + '<summary style="cursor:pointer;font-size:13.5px;font-weight:700">' + _E('錯題回顧(', 'Missed questions (') + gqWrong.length + ')</summary>'
        + gqWrong.map((w, i) => explainHtml(w.g, w.mine, w.ans, w.eg || null, i)).join('')
        + '</details>';
    }
    document.getElementById('quizBox').innerHTML = `
      <h3>${t('gd_result')}</h3>
      <div class="qscore ${pct>=80?'good':pct>=60?'ok':'bad'}">${gqScore} / ${queue.length}（${pct}%）</div>
      ${review}
      <div class="qactions"><button class="qstart" onclick="GrammarDrill.again()">${t('quiz_retry')}</button><button class="qclose" onclick="GrammarDrill.close()">${t('quiz_back')}</button></div>`;
  }

  function close() { document.getElementById('quizBg').classList.remove('show'); }

  return { start, begin, flip, rate, answerQuiz, nextQuiz, close, startUnit, startOne, again, sayEg, _pickWrong: function (lv, g, answer, ems, plain) { lvl = lv; return pickWrong(g, answer, ems, plain); } };
})();
