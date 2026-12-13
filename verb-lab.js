// 動詞變化練習台（2026-12-13）：verbs.html 最上面那一塊。
// ① 點一個常用動詞 → 看它的整張變化表，每一列都能聽發音。
// ② 四選一練習：句子挖空、選→送出→詳解→自己按下一題，一輪 16 題，答錯的可以再練一輪。
// 動詞清單與變化用頁面裡現成的 DRILL_VERBS／Drill.forms（conjugate.js），不打 AI。
(function () {
  if (typeof window === 'undefined' || typeof DRILL_VERBS === 'undefined' || typeof Drill === 'undefined') return;
  var $ = function (id) { return document.getElementById(id); };
  if (!$('vlab')) return;
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M19.07 4.93a10 10 0 010 14.14M15.54 8.46a5 5 0 010 7.07"/></svg>';
  var ROUND = 16;
  var GROUP = { godan: '五段動詞（第一類）', ichidan: '一段動詞（第二類）', suru: 'サ変動詞（する）', kuru: 'カ変動詞（来る）', aru: '特殊（ある）' };
  // 變化表的列：[代號, 名稱]
  var ROWS = [['dict', '辭書形'], ['masu', 'ます形'], ['masen', 'ます形否定'], ['mashita', 'ます形過去'], ['te', 'て形'], ['ta', 'た形'], ['nai', 'ない形'], ['nakatta', 'ない形過去'],
    ['tai', 'たい形'], ['potential', '可能形'], ['volitional', '意向形'], ['passive', '受身形'], ['causative', '使役形'], ['imperative', '命令形'], ['conditional', '条件形（ば形）'], ['prohibitive', '禁止形']];
  var NAME = {}; ROWS.forEach(function (r) { NAME[r[0]] = r[1]; });
  // 練習可選的形（跟下面「句中填空」同一套句型模板）
  var QFORMS = ['masu', 'te', 'ta', 'nai', 'potential', 'volitional', 'passive', 'causative', 'imperative', 'conditional', 'prohibitive'];
  var BASIC = ['masu', 'te', 'ta', 'nai'];
  var TPL = {
    masu: [['毎日[まいにち]＿＿。', '每天{zh}。'], ['明日[あした]、友達[ともだち]と＿＿。', '明天要和朋友{zh}。'], ['週末[しゅうまつ]はよく＿＿。', '週末常常{zh}。']],
    te: [['ここで＿＿ください。', '請在這裡{zh}。'], ['＿＿から、帰[かえ]ります。', '{zh}之後再回家。'], ['今[いま]＿＿います。', '現在正在{zh}。']],
    nai: [['今日[きょう]は＿＿。', '今天不{zh}。'], ['一人[ひとり]では＿＿でください。', '請不要一個人{zh}。'], ['もう＿＿つもりです。', '打算不再{zh}了。']],
    ta: [['昨日[きのう]＿＿。', '昨天{zh}了。'], ['もう＿＿？', '已經{zh}了嗎？'], ['去年[きょねん]、初[はじ]めて＿＿。', '去年第一次{zh}。']],
    volitional: [['一緒[いっしょ]に＿＿。', '一起{zh}吧。'], ['明日[あした]から＿＿と思[おも]います。', '我想從明天開始{zh}。']],
    potential: [['私[わたし]は＿＿。', '我會{zh}。'], ['ここでは＿＿？', '這裡可以{zh}嗎？'], ['子[こ]どもでも＿＿。', '連小孩也能{zh}。']],
    passive: [['先生[せんせい]に＿＿。', '被老師{zh}。'], ['みんなに＿＿。', '被大家{zh}。']],
    causative: [['母[はは]は私[わたし]に＿＿。', '媽媽讓我{zh}。'], ['先生[せんせい]は学生[がくせい]に＿＿。', '老師讓學生{zh}。']],
    imperative: [['早[はや]く＿＿！', '快{zh}！'], ['ちゃんと＿＿！', '好好{zh}！']],
    conditional: [['＿＿、どうなりますか。', '如果{zh}的話，會怎麼樣？'], ['もし＿＿、教[おし]えてください。', '如果{zh}的話，請告訴我。']],
    prohibitive: [['ここで＿＿！', '別在這裡{zh}！'], ['絶対[ぜったい]に＿＿！', '絕對不要{zh}！']],
  };
  var rubyTpl = function (s) { return esc(s).replace(/([一-龯々]+)\[([ぁ-ん]+)\]/g, '<ruby>$1<rt>$2</rt></ruby>'); };

  // ── 一個動詞的所有形（假名）──
  var cache = {};
  function formsOf(d) {
    if (cache[d.w]) return cache[d.w];
    var f = Drill.forms(d), o = { group: f.group, dict: d.r };
    QFORMS.forEach(function (k) { if (f[k] && f[k] !== '—') o[k] = f[k]; });
    if (o.masu) { var st = o.masu.slice(0, -2); o.masen = st + 'ません'; o.mashita = st + 'ました'; o.tai = st + 'たい'; }
    if (o.nai) o.nakatta = o.nai.slice(0, -1) + 'かった';
    if (f.group === 'aru') { delete o.potential; delete o.imperative; delete o.prohibitive; delete o.tai; }
    return (cache[d.w] = o);
  }
  function split(d) { var k = 0; while (k < d.w.length && k < d.r.length && d.w[d.w.length - 1 - k] === d.r[d.r.length - 1 - k]) k++; return { stem: d.w.slice(0, d.w.length - k), stemR: d.r.slice(0, d.r.length - k) }; }
  function kanji(d, kana) { var s = split(d); return (s.stem && kana.indexOf(s.stemR) === 0) ? s.stem + kana.slice(s.stemR.length) : kana; }
  // 漢字上面標假名；chg=true 時把「變化的部分」上色
  function ruby(d, kana, chg) {
    var s = split(d), tail, head;
    if (s.stem && kana.indexOf(s.stemR) === 0) { head = '<ruby>' + esc(s.stem) + '<rt>' + esc(s.stemR) + '</rt></ruby>'; tail = kana.slice(s.stemR.length); }
    else { head = ''; tail = kana; }
    return head + (chg ? '<span class="vlab-chg">' + esc(tail) + '</span>' : esc(tail));
  }

  // ── 規則說明（答完顯示）──
  var TE_RULE = { う: 'う・つ・る結尾 → って', つ: 'う・つ・る結尾 → って', る: 'う・つ・る結尾 → って', ぬ: 'ぬ・ぶ・む結尾 → んで', ぶ: 'ぬ・ぶ・む結尾 → んで', む: 'ぬ・ぶ・む結尾 → んで', く: 'く結尾 → いて', ぐ: 'ぐ結尾 → いで', す: 'す結尾 → して' };
  var ICHI = { masu: 'ます', te: 'て', ta: 'た', nai: 'ない', potential: 'られる', volitional: 'よう', passive: 'られる', causative: 'させる', imperative: 'ろ', conditional: 'れば' };
  var GODAN = { masu: '字尾改成い段，加ます', nai: '字尾改成あ段，加ない（う結尾改成わ）', potential: '字尾改成え段，加る', volitional: '字尾改成お段，加う', passive: '字尾改成あ段，加れる', causative: '字尾改成あ段，加せる', imperative: '字尾改成え段', conditional: '字尾改成え段，加ば' };
  function rule(d, form) {
    var g = formsOf(d).group, end = d.r.slice(-1);
    if (form === 'prohibitive') return '辭書形後面直接加な。';
    if (g === 'suru' || g === 'kuru' || g === 'aru') return '這是不規則動詞，變化要直接記起來。';
    if (g === 'ichidan') return '一段動詞：去掉る，加' + ICHI[form] + '。';
    if (form === 'te' || form === 'ta') {
      if (d.w === '行く') return '五段動詞く結尾本來是いて，只有「行く」例外，變成行って／行った。';
      return '五段動詞：' + TE_RULE[end] + (form === 'ta' ? '（た形把て換成た、で換成だ）' : '') + '。';
    }
    return '五段動詞：' + GODAN[form] + '。';
  }

  // ── 出題 ──
  // 錯誤選項：同一個動詞的其他形＋一個「套錯規則」的假形（一段當五段變、五段當一段變）
  function fake(d, form) {
    var f = formsOf(d), r = d.r, base = r.slice(0, -1);
    if (f.group === 'ichidan') return { te: base + 'って', ta: base + 'った', masu: base + 'ります', nai: base + 'らない', volitional: base + 'ろう' }[form];   // 可能形不放假形：「食べれる」口語真的有人用，不能說它不存在
    if (f.group === 'godan' && f.masu) { var ms = f.masu.slice(0, -2); return { te: ms + 'て', ta: ms + 'た', masu: r + 'ます', nai: r + 'ない', potential: r + 'られる', volitional: r + 'よう' }[form]; }
    return null;
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function makeQ(d, form) {
    var f = formsOf(d), ans = f[form]; if (!ans) return null;
    var real = {}; Object.keys(f).forEach(function (k) { if (k !== 'group') real[f[k]] = k; });
    var opts = [{ kana: ans, form: form, ok: true }], used = {}; used[ans] = 1;
    var fk = fake(d, form);
    if (fk && !real[fk]) { opts.push({ kana: fk, fake: true }); used[fk] = 1; }
    var pool = shuffle(['masu', 'te', 'ta', 'nai', 'tai', 'dict', 'potential', 'volitional', 'conditional'].filter(function (k) { return k !== form && f[k]; }));
    for (var i = 0; i < pool.length && opts.length < 4; i++) { var k = f[pool[i]]; if (!used[k]) { used[k] = 1; opts.push({ kana: k, form: pool[i] }); } }
    if (opts.length < 4) return null;
    var tp = TPL[form][Math.floor(Math.random() * TPL[form].length)];
    return { verb: d, form: form, kana: ans, opts: shuffle(opts), tpl: tp };
  }

  // ── 狀態 ──
  var LS = 'vlab_v1';
  var save = { lv: 'n5', w: '', c: 0, t: 0 };
  try { var s0 = JSON.parse(localStorage.getItem(LS) || '{}'); if (s0 && typeof s0 === 'object') { ['lv', 'w', 'c', 't'].forEach(function (k) { if (s0[k] != null) save[k] = s0[k]; }); } } catch (e) {}
  function persist() { try { localStorage.setItem(LS, JSON.stringify(save)); } catch (e) {} }
  function list() { return DRILL_VERBS.filter(function (d) { return d.lv === save.lv; }); }
  function curVerb() { var l = list(); for (var i = 0; i < l.length; i++) if (l[i].w === save.w) return l[i]; return l[0]; }
  var quiz = null;   // { qs:[], i, picked, answered, correct, wrong:[] }

  // ── 畫面：選動詞＋變化表 ──
  function renderChips() {
    var cur = curVerb();
    $('vlabChips').innerHTML = list().map(function (d) {
      return '<button type="button" class="vlab-chip' + (d.w === cur.w ? ' on' : '') + '" data-w="' + esc(d.w) + '"><b>' + esc(d.w) + '</b><small>' + esc(d.r) + '</small></button>';
    }).join('');
    var on = $('vlabChips').querySelector('.on'); if (on && on.scrollIntoView) { try { $('vlabChips').scrollLeft = Math.max(0, on.offsetLeft - 60); } catch (e) {} }
  }
  function renderTable() {
    var d = curVerb(), f = formsOf(d);
    $('vlabHead').innerHTML = '<span class="vlab-word">' + ruby(d, d.r) + '</span><span class="vlab-mean vlab-zh" data-nolang>' + esc(d.m) + '</span><span class="vlab-tag">' + esc(GROUP[f.group] || '') + '</span>';
    $('vlabTable').innerHTML = ROWS.filter(function (r) { return f[r[0]]; }).map(function (r) {
      var kana = f[r[0]], kj = kanji(d, kana);
      return '<div class="vlab-tr"><span class="vlab-fn">' + esc(r[1]) + '</span><span class="vlab-fv" data-nolang>' + ruby(d, kana, r[0] !== 'dict') + '</span>' +
        '<button type="button" class="spk" data-say="' + esc(kj) + '" aria-label="發音">' + SPK + '</button></div>';
    }).join('');
    $('vlabOne').textContent = '只練這個動詞';
  }
  function renderStat() { $('vlabStat').innerHTML = save.t ? '<span>累計答對</span> <span data-nolang>' + save.c + ' / ' + save.t + '</span>' : '還沒練過'; }
  function showBrowse() { quiz = null; $('vlabBrowse').style.display = ''; $('vlabQuiz').style.display = 'none'; renderChips(); renderTable(); renderStat(); }

  // ── 畫面：練習 ──
  function startQuiz(verbs, redo) {
    var qs = [];
    if (redo) qs = redo.map(function (x) { return makeQ(x.verb, x.form); }).filter(Boolean);
    else {
      var sel = $('vlabForm').value, forms = sel === 'basic' ? BASIC : sel === 'all' ? QFORMS : [sel];
      var guard = 0, vs = shuffle(verbs.slice()), seen = {};
      while (qs.length < ROUND && guard++ < 400) {
        var d = vs[guard % vs.length], fm = forms[Math.floor(Math.random() * forms.length)], key = d.w + '|' + fm;
        if (seen[key]) continue; var q = makeQ(d, fm); if (!q) continue; seen[key] = 1; qs.push(q);
      }
    }
    if (!qs.length) { $('vlabMsg').textContent = '這個條件沒有可以出的題目，換一個變化形試試。'; return; }
    $('vlabMsg').textContent = '';
    quiz = { qs: qs, i: 0, picked: -1, answered: false, correct: 0, wrong: [] };
    $('vlabBrowse').style.display = 'none'; $('vlabQuiz').style.display = '';
    renderQ();
    try { $('vlab').scrollIntoView({ block: 'start' }); } catch (e) {}
  }
  function renderQ() {
    var q = quiz.qs[quiz.i], n = quiz.qs.length;
    var jp = rubyTpl(q.tpl[0]).replace('＿＿', '<span class="vlab-blank" id="vlabBlank"></span>');
    $('vlabQuiz').innerHTML =
      '<div class="vlab-qtop"><button type="button" class="vlab-x" id="vlabQuit" aria-label="結束練習">✕</button>' +
      '<div class="vlab-bar"><i style="width:' + Math.round(quiz.i / n * 100) + '%"></i></div><span class="vlab-cnt">' + quiz.i + '/' + n + '</span></div>' +
      '<div class="vlab-qform">' + esc(NAME[q.form]) + '</div>' +
      '<div class="vlab-qcard"><div class="vlab-qzh vlab-zh" data-nolang>' + esc(q.tpl[1].replace(/\{zh\}/g, q.verb.m)) + '</div><div class="vlab-qjp" data-nolang>' + jp + '</div>' +
      '<div class="vlab-qhint"><span>辭書形</span><b data-nolang>' + ruby(q.verb, q.verb.r) + '</b><span class="vlab-zh" data-nolang>' + esc(q.verb.m) + '</span></div></div>' +
      '<div class="vlab-opts" id="vlabOpts">' + q.opts.map(function (o, i) {
        return '<button type="button" class="vlab-opt" data-i="' + i + '" data-nolang>' + ruby(q.verb, o.kana) + '</button>';
      }).join('') + '</div>' +
      '<div class="vlab-exp" id="vlabExp"></div>' +
      '<button type="button" class="vlab-go" id="vlabSubmit" disabled>送出</button>';
  }
  function pick(i) {
    if (!quiz || quiz.answered) return;
    quiz.picked = i;
    Array.prototype.forEach.call($('vlabOpts').children, function (b, k) { b.classList.toggle('sel', k === i); });
    $('vlabSubmit').disabled = false;
  }
  function submit() {
    if (!quiz) return;
    if (quiz.answered) { next(); return; }
    if (quiz.picked < 0) return;
    var q = quiz.qs[quiz.i], o = q.opts[quiz.picked], ok = !!o.ok;
    quiz.answered = true; save.t++; if (ok) { quiz.correct++; save.c++; } else quiz.wrong.push({ verb: q.verb, form: q.form });
    persist();
    try { StayDaily.log('grammar'); } catch (e) {}
    Array.prototype.forEach.call($('vlabOpts').children, function (b, k) { b.disabled = true; if (q.opts[k].ok) b.classList.add('ok'); else if (k === quiz.picked) b.classList.add('ng'); });
    var blank = $('vlabBlank'); if (blank) { blank.innerHTML = ruby(q.verb, q.kana); blank.classList.add('done'); }
    var why = '';
    // 每個文字節點都是一句完整的固定字串（外語介面靠整句對照表翻譯，不能把句子切成碎片）
    if (!ok) why = '<p><span>你選的</span><span data-nolang>：' + esc(kanji(q.verb, o.kana)) + '　</span>' + (o.fake ? '<span>這是套錯規則的寫法，沒有這個形。</span>' : '<span>' + esc(NAME[o.form]) + '</span>') + '</p>';
    $('vlabExp').className = 'vlab-exp show ' + (ok ? 'ok' : 'ng');
    $('vlabExp').innerHTML = '<div class="vlab-res">' + (ok ? '答對了' : '答錯了') +
      '<button type="button" class="spk" data-say="' + esc(q.tpl[0].replace(/\[[ぁ-ん]+\]/g, '').replace('＿＿', kanji(q.verb, q.kana))) + '" aria-label="聽整句">' + SPK + '</button></div>' +
      '<p><span data-nolang>' + ruby(q.verb, q.verb.r) + '　</span><span>' + esc(GROUP[formsOf(q.verb).group] || '') + '</span></p>' +
      '<p><span>' + esc(NAME[q.form]) + '</span><span data-nolang>：</span><b data-nolang>' + ruby(q.verb, q.kana) + '</b></p>' +
      '<p>' + esc(rule(q.verb, q.form)) + '</p>' + why;
    var b = $('vlabSubmit'); b.textContent = quiz.i + 1 >= quiz.qs.length ? '看結果' : '下一題'; b.disabled = false;
  }
  function next() {
    quiz.i++; quiz.picked = -1; quiz.answered = false;
    if (quiz.i >= quiz.qs.length) { finish(); return; }
    renderQ(); try { $('vlab').scrollIntoView({ block: 'start' }); } catch (e) {}
  }
  function finish() {
    var n = quiz.qs.length, w = quiz.wrong;
    $('vlabQuiz').innerHTML = '<div class="vlab-done"><h3><span>這一輪答對</span> <span data-nolang>' + quiz.correct + ' / ' + n + '</span></h3>' +
      (w.length ? '<p>答錯的這幾個再看一次：</p><div class="vlab-wlist">' + w.map(function (x) {
        var k = formsOf(x.verb)[x.form];
        return '<div class="vlab-tr"><span class="vlab-fn"><span data-nolang>' + esc(x.verb.w) + '　</span><span>' + esc(NAME[x.form]) + '</span></span><span class="vlab-fv" data-nolang>' + ruby(x.verb, k, true) + '</span><button type="button" class="spk" data-say="' + esc(kanji(x.verb, k)) + '" aria-label="發音">' + SPK + '</button></div>';
      }).join('') + '</div>' : '<p>全部答對，這一輪沒有要補的。</p>') +
      '<div class="vlab-acts">' + (w.length ? '<button type="button" class="vlab-go" id="vlabRedo">只練答錯的題目</button>' : '') +
      '<button type="button" class="vlab-go' + (w.length ? ' ghost' : '') + '" id="vlabAgain">再來一輪</button><button type="button" class="vlab-go ghost" id="vlabBack">回變化表</button></div></div>';
    quiz.done = true;
  }

  // ── 事件 ──
  var lastScope = null;
  $('vlab').addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('button') : null; if (!t) return;
    if (t.dataset.say) { try { speak(t.dataset.say); } catch (x) {} return; }
    if (t.classList.contains('vlab-chip')) { save.w = t.dataset.w; persist(); renderChips(); renderTable(); return; }
    if (t.classList.contains('vlab-lv')) { save.lv = t.dataset.lv; save.w = ''; persist(); Array.prototype.forEach.call(document.querySelectorAll('.vlab-lv'), function (b) { b.classList.toggle('on', b.dataset.lv === save.lv); }); renderChips(); renderTable(); return; }
    if (t.classList.contains('vlab-opt')) { pick(+t.dataset.i); return; }
    if (t.id === 'vlabStart') { lastScope = list(); startQuiz(lastScope); return; }
    if (t.id === 'vlabOne') { lastScope = [curVerb()]; startQuiz(lastScope); return; }
    if (t.id === 'vlabSubmit') { submit(); return; }
    if (t.id === 'vlabRedo') { startQuiz(null, quiz.wrong); return; }
    if (t.id === 'vlabAgain') { startQuiz(lastScope || list()); return; }
    if (t.id === 'vlabBack' || t.id === 'vlabQuit') { showBrowse(); return; }
  });
  Array.prototype.forEach.call(document.querySelectorAll('.vlab-lv'), function (b) { b.classList.toggle('on', b.dataset.lv === save.lv); });
  showBrowse();
  // 畫面上所有固定的中文字串（給 gen-l10n 的 ui-extra 用；新增字串後重跑一次把清單補進去）
  function strings() {
    var out = {}, add = function (s) { if (s) out[s] = 1; };
    ROWS.forEach(function (r) { add(r[1]); }); Object.keys(GROUP).forEach(function (k) { add(GROUP[k]); });
    var mk = function (w, r) { return { w: w, r: r, m: '', lv: 'n5' }; };
    var samples = [mk('食べる', 'たべる'), mk('する', 'する'), mk('行く', 'いく')];
    [['買う', 'かう'], ['待つ', 'まつ'], ['作る', 'つくる'], ['死ぬ', 'しぬ'], ['遊ぶ', 'あそぶ'], ['飲む', 'のむ'], ['書く', 'かく'], ['泳ぐ', 'およぐ'], ['話す', 'はなす']].forEach(function (x) { samples.push(mk(x[0], x[1])); });
    samples.forEach(function (d) { QFORMS.forEach(function (f) { try { add(rule(d, f)); } catch (e) {} }); });
    ['還沒練過', '累計答對', '只練這個動詞', '這個條件沒有可以出的題目，換一個變化形試試。', '辭書形', '送出', '下一題', '看結果', '答對了', '答錯了', '你選的', '這是套錯規則的寫法，沒有這個形。',
      '這一輪答對', '答錯的這幾個再看一次：', '全部答對，這一輪沒有要補的。', '只練答錯的題目', '再來一輪', '回變化表', '結束練習', '發音', '聽整句'].forEach(add);
    return Object.keys(out);
  }
  window.VerbLab = { start: function () { lastScope = list(); startQuiz(lastScope); }, strings: strings };
})();
