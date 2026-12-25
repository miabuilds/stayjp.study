// ux-extras.js — 共用小工具
//   1) window.furiganaHTML(text) / furiganaHTMLRich(html)：例句漢字自動 furigana(ruby)。
//      字典最長匹配,保守策略:單漢字後接漢字(多音字風險)就跳過,寧可不上 ruby 也不標錯讀音。
//      字典來源:各級 VOCAB 的整詞→讀音(可靠)優先,再用 GRAMMAR_KANJI_READINGS 補漏。
//   2) 即點即查:例句裡「字典查得到的詞」變成可點,點了跳小彈窗顯示 辭書形+讀音+意思+詞性(+活用形)。
//      動詞會用 Conjugate 正向展開活用形重建漢字面來比對(通っています→通う·て形),消歧義、不亂猜。
//      純本機、零 API:資料全來自已載入的 VOCAB。查不到的(助詞/罕字)不跳窗。
//   3) window.showToast(msg)：非阻斷式輕提示。
(function () {
  'use strict';

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function escAttr(s) { return escapeHtml(s).replace(/'/g, '&#39;'); }
  function isKanji(c) { return /[一-鿿]/.test(c); }

  // ── 字典(延遲建) ──
  //  READ  : word → reading            (furigana 用;含 vocab 整詞 + 文法漢字補漏)
  //  ENTRY : word → { r, m, c }         (可點查詢用;只有 vocab 有意思)
  //  CONJ  : 活用漢字面 → { base, r, m, c, label, reading }  (動詞活用形反查辭書形)
  var _d = null;
  var FORM_LABEL = {
    masu: 'ます形（禮貌）', te: 'て形', ta: 'た形（過去）', nai: 'ない形（否定）',
    potential: '可能形', passive: '受身形（被動）', causative: '使役形', imperative: '命令形', volitional: '意向形',
  };
  var CSTEM = Object.create(null);
  var STEM_NEXT = /^(さえ|ながら|たい|たく|たが|そう|やす|にく|かた|方|はじ|始|つづ|続|おわ|終|すぎ|過|なさい|つつ|ます|ません|ましょ|まし|、)/;
  function addConj(CONJ, v) {
    if (!window.Conjugate || !window.Conjugate.allForms) return;
    var mm = v.w.match(/[ぁ-ゖ]+$/);            // 送假名(詞尾的平假名)
    var oku = mm ? mm[0] : '';
    var kanjiPart = oku ? v.w.slice(0, v.w.length - oku.length) : v.w;
    if (!kanjiPart || !isKanji(kanjiPart[0])) return;      // 需以漢字開頭才重建得出漢字面
    if (oku && !v.r.endsWith(oku)) return;                 // 讀音尾須與送假名一致(保守,不硬湊)
    var readStem = oku ? v.r.slice(0, v.r.length - oku.length) : v.r;
    var forms;
    try { forms = window.Conjugate.allForms(v.w, v.r); } catch (e) { return; }
    Object.keys(FORM_LABEL).forEach(function (fk) {
      var fr = forms[fk];
      if (!fr || fr === '—' || typeof fr !== 'string') return;
      if (fr.slice(0, readStem.length) !== readStem) return;   // 形須以讀音幹開頭,才能拼回漢字面
      var surface = kanjiPart + fr.slice(readStem.length);
      if (!isKanji(surface[0]) || surface === v.w) return;
      if (!CONJ[surface]) CONJ[surface] = { base: v.w, r: v.r, m: v.m || '', c: v.c || '', label: FORM_LABEL[fk], reading: fr };
    });
    // ます形去掉ます的語幹(連用形):進めさえすれば、読みながら、食べたい… 這種後面接別的東西的寫法以前對不到。
    // 而且「進め」同時是 進む 的命令形 → 以前被判成 進む(2026-12-01 用戶回報:手順通りに進めさえすれば 點出來是 進む)。
    // 同一個寫法兩個動詞都有時,比對那一刻看後面接什麼:接 さえ/ながら/たい/ます… 是連用形(進める),接 ば 或句尾是 進む。
    try {
      var ms = forms.masu;
      if (typeof ms === 'string' && /ます$/.test(ms)) {
        var stemR = ms.slice(0, -2);
        if (stemR.slice(0, readStem.length) === readStem) {
          var sf = kanjiPart + stemR.slice(readStem.length);
          if (sf.length >= 2 && isKanji(sf[0]) && sf !== v.w) {
            var se = { base: v.w, r: v.r, m: v.m || '', c: v.c || '', label: 'ます形語幹（連用形）', reading: stemR };
            // 只處理「跟別的動詞撞寫法」的情況。沒撞的連用形(通り、入り…)不全面加進字典:複合詞裡讀音常不一樣(大通り=どおり、入り口=いり),寧缺勿錯
            if (CONJ[sf] && CONJ[sf].base !== v.w) CSTEM[sf] = se;   // 同一個寫法另一個動詞也有(進め=進む 的命令/假定)→ 另外記,看後面接什麼再決定
          }
        }
      }
    } catch (e) {}
  }
  // 高頻多音字:單獨出現(非整詞匹配)時,讀音太看語境,標了常錯(中=なか/ちゅう、下=した/お/か…)。
  // 這些字「只在被整詞匹配到時才標」,單漢字裸出現一律不標。人工精選 vocab 稽核揪出的高頻錯源。
  var AMBIG_KANJI = {}; '中上下方何時月日人分実悪話足語少年数散関他代通書得生気間目手口心力名前後外内多大小高長重軽近遠明暗開閉入出立行来見聞言思知作使者楽物味試都今逆食干引決降'.split('').forEach(function(c){ AMBIG_KANJI[c]=1; });
  function buildDict() {
    var READ = Object.create(null), ENTRY = Object.create(null), CONJ = Object.create(null);
    var STEM1 = Object.create(null);   // 活用詞(動/形)的「單漢字語干」→ 裸出現不標(分かる的分、悪い的悪、実る的実…)
    ['VOCAB_N5', 'VOCAB_N4', 'VOCAB_N3', 'VOCAB_N2', 'VOCAB_N1'].forEach(function (k) {
      var arr = window[k];
      if (!Array.isArray(arr)) return;
      arr.forEach(function (v) {
        if (!(v && v.w && v.r && v.w !== v.r && isKanji(v.w))) return;
        if (!READ[v.w]) READ[v.w] = v.r;
        if (!ENTRY[v.w]) ENTRY[v.w] = { r: v.r, m: v.m || '', c: v.c || '' };
        if (v.c && /[動形]/.test(v.c)) {   // 動詞/形容詞:記語干、展開活用
          var mm = v.w.match(/[ぁ-ゖ]+$/); var okr = mm ? mm[0] : '';
          var kp = okr ? v.w.slice(0, v.w.length - okr.length) : v.w;
          if (kp.length === 1 && isKanji(kp)) STEM1[kp] = 1;
          if (/動/.test(v.c)) addConj(CONJ, v);
        }
      });
    });
    var g = window.GRAMMAR_KANJI_READINGS;
    if (g) for (var key in g) { if (!READ[key]) READ[key] = g[key]; }
    // 少數「詞級」讀音,在例句幾乎必為此讀,讓它蓋過 vocab 的單字多音(最中=さいちゅう 非さなか;〜得る=うる 非える)。
    var OVERRIDE = { '最中': 'さいちゅう', '得る': 'うる', '休み中': 'やすみちゅう',
      // 楽しむ(動詞)不在單字庫,而 N4 有單字「楽=らく」搶走單漢字 → 楽しみます被標成らく(2026-08-28 用戶報錯)。
      // 詞級蓋過去:活用開頭全列(楽しく/楽しかった 由 楽しく/楽しか 前綴吃到)。
      '楽しみ': 'たのしみ', '楽しん': 'たのしん', '楽しむ': 'たのしむ', '楽しめ': 'たのしめ', '楽しく': 'たのしく', '楽しか': 'たのしか' };
    // 来る(カ変)的活用:讀音幹會變(く/き/こ),addConj 拼不回漢字面所以全被略過,裸的「来」就去吃例句補讀音表,
    // 表的順序一跟字典錯開就標錯(2026-11-17 用戶回報 n5-43「来ない」被標成く)。詞級列出活用開頭,整個繞開補讀音表。
    var KURU = { '来な': 'こな', '来ま': 'きま', '来て': 'きて', '来た': 'きた', '来ち': 'きち', '来ず': 'こず', '来ぬ': 'こぬ',
      '来られ': 'こられ', '来させ': 'こさせ', '来よう': 'こよう', '来い': 'こい', '来れば': 'くれば', '来れる': 'これる', '来れな': 'これな', '来れま': 'これま', '来そう': 'きそう', '来に': 'きに' };
    for (var kk in KURU) READ[kk] = KURU[kk];
    for (var ok in OVERRIDE) READ[ok] = OVERRIDE[ok];

    // 首字索引:漢字 → 以它開頭且長度>1 的詞條清單(依長度由長到短)。
    // 用途見 furiganaHTML 的「詞被截斷」判斷。
    var BYFIRST = {};
    function idx(map) {
      for (var w in map) {
        if (w.length < 2) continue;
        var c = w[0];
        if (!isKanji(c)) continue;
        (BYFIRST[c] || (BYFIRST[c] = [])).push(w);
      }
    }
    // 複合詞/連濁:拆開標會錯的詞整個收進來(替え玉 的 玉 不是 たま、注意書き 的 書 不是 か…)。
    // 2026-12-01 試用回饋(米作り 標成べい、開いた 標成あ)後,把闖關例句+小劇場 6,867 句跟斷詞字典全部對過一遍抓出來的。
    // 只有讀音、沒有意思 → 會標假名但不會變成可點的字。
    var EXTRA = {
      '替え玉': 'かえだま', '貼り紙': 'はりがみ', '落ち葉': 'おちば', '素通り': 'すどおり', '一人暮らし': 'ひとりぐらし', '足取り': 'あしどり',
      '家族連れ': 'かぞくづれ', '和菓子': 'わがし', '洋菓子': 'ようがし', '茶菓子': 'ちゃがし', '注意書き': 'ちゅういがき', '肩書き': 'かたがき',
      '手書き': 'てがき', '上書き': 'うわがき', '落書き': 'らくがき', '教え子': 'おしえご', '役立つ': 'やくだつ', '役立ち': 'やくだち', '役立っ': 'やくだっ', '役立て': 'やくだて',
      '掛け声': 'かけごえ', '値引き': 'ねびき', '盛り付け': 'もりつけ', '片付く': 'かたづく', '片付き': 'かたづき', '片付い': 'かたづい', '片付け': 'かたづけ',
      '気付く': 'きづく', '気付き': 'きづき', '気付い': 'きづい', '気付か': 'きづか', '着替え': 'きがえ', '手放す': 'てばなす', '手放し': 'てばなし', '手放せ': 'てばなせ',
      '素早い': 'すばやい', '素早く': 'すばやく', '心細い': 'こころぼそい', '心細く': 'こころぼそく', '心細かっ': 'こころぼそかっ', '福引き': 'ふくびき', '飼い主': 'かいぬし',
      '前触れ': 'まえぶれ', '電池切れ': 'でんちぎれ', '見当たる': 'みあたる', '見当たり': 'みあたり', '見当たら': 'みあたら', '気配り': 'きくばり', '上出来': 'じょうでき',
      '反射': 'はんしゃ', '調整': 'ちょうせい', '和太鼓': 'わだいこ', '古文書': 'こもんじょ', '問い質': 'といただ', '痛み止め': 'いたみどめ', '通行止め': 'つうこうどめ',
      '突き止め': 'つきとめ', '日焼け止め': 'ひやけどめ', '歯止め': 'はどめ', '足止め': 'あしどめ', '堰き止め': 'せきとめ', '聞き入れ': 'ききいれ', '聞き入': 'ききい',
      '資金繰り': 'しきんぐり', '粘り強い': 'ねばりづよい', '粘り強く': 'ねばりづよく', '粘り強さ': 'ねばりづよさ', '力強い': 'ちからづよい', '力強く': 'ちからづよく', '力強さ': 'ちからづよさ',
      '強いられ': 'しいられ', '強いる': 'しいる', '笑い声': 'わらいごえ', '泣き声': 'なきごえ', '歌声': 'うたごえ', '話し声': 'はなしごえ', '鳴き声': 'なきごえ', '叫び声': 'さけびごえ',
      '途絶え': 'とだえ', '木の葉': 'このは', '国境': 'こっきょう', '乗り心地': 'のりごこち', '居心地': 'いごこち', '寝心地': 'ねごこち', '着心地': 'きごこち',
      '根深い': 'ねぶかい', '根深く': 'ねぶかく', '輩出': 'はいしゅつ', '渡り鳥': 'わたりどり', '背け': 'そむけ', '吊り橋': 'つりばし',
      '和らい': 'やわらい', '和らぐ': 'やわらぐ', '和らげ': 'やわらげ', '先立つ': 'さきだつ', '先立ち': 'さきだち', '先立っ': 'さきだっ', '白熱': 'はくねつ',
      '志す': 'こころざす', '裏切り': 'うらぎり', '裏切る': 'うらぎる', '裏切ら': 'うらぎら', '裏切っ': 'うらぎっ', '裏付け': 'うらづけ', '夜な夜な': 'よなよな', '米作り': 'こめづくり', '想像以上': 'そうぞういじょう', '何分': 'なんぷん'
    };
    for (var ew in EXTRA) { READ[ew] = EXTRA[ew]; if (ENTRY[ew]) ENTRY[ew].r = EXTRA[ew]; }
    idx(READ); idx(CONJ);
    for (var bc in BYFIRST) BYFIRST[bc].sort(function (a, b) { return b.length - a.length; });

    for (var ak in AMBIG_KANJI) STEM1[ak] = 1;   // 多音字也併進「裸出現不標」集
    return { READ: READ, ENTRY: ENTRY, CONJ: CONJ, BYFIRST: BYFIRST, NOBARE: STEM1 };
  }
  function dict() {
    // 字典快取要跟著單字檔載入進度失效:文法列表常在 vocab-n3~n1 載完前就先渲染,
    // 早建的字典缺整詞(如 楽しむ),單漢字就被標成錯讀(楽しみます→らく;2026-08-28 用戶報錯實錘)。
    // 單字總量變了 → 下次呼叫時重建(惰性,最多重建幾次,成本可接受)。
    var n = 0;
    ['VOCAB_N5','VOCAB_N4','VOCAB_N3','VOCAB_N2','VOCAB_N1'].forEach(function (k) { var v = window[k]; if (v && v.length) n += v.length; });
    // 空字典判斷只在建完當下算一次(之前每次標音都 Object.keys 整本字典,字卡每張都跑好幾次)
    if (!_d || _d._srcCount !== n || _d._empty) { _d = buildDict(); _d._srcCount = n; _d._empty = Object.keys(_d.READ).length === 0; }
    return _d;
  }
  // 動態併入額外詞條(如文章的重點單字),讓它們在內文也能 ruby+即點即查。
  // 只對「含漢字的詞」有效(假名詞沒漢字,不會被 furigana 掃到)。
  function addEntries(list) {
    try {
      var d = dict();
      (list || []).forEach(function (e) {
        if (!e || !e.w) return;
        var r = e.r || e.w;
        if (!d.READ[e.w]) d.READ[e.w] = r;
        if (!d.ENTRY[e.w] || !d.ENTRY[e.w].m) d.ENTRY[e.w] = { r: r, m: e.m || '', c: e.c || '' };
      });
    } catch (err) { /* no-op */ }
  }

  // 建 ruby(漢字+送假名的 token 只在漢字部分加 ruby,假名尾維持純文字)
  function rubyOf(sub, rd) {
    var tailM = sub.match(/[ぁ-ゖ]+$/);
    var tail = tailM ? tailM[0] : '';
    if (tail) {
      if (rd.slice(-tail.length) === tail) {
        var kj = sub.slice(0, sub.length - tail.length);
        var kjRd = rd.slice(0, rd.length - tail.length);
        if (!kjRd) return escapeHtml(sub);   // 漢字段讀音為空(壞資料)→ 純文字,不渲染空 ruby
        return '<ruby>' + escapeHtml(kj) + '<rt>' + escapeHtml(kjRd) + '</rt></ruby>' + escapeHtml(tail);
      }
      return escapeHtml(sub);   // 讀音尾對不上送假名(字典 entry 壞)→ 純文字,不上多餘 ruby
    }
    if (!rd) return escapeHtml(sub);   // 讀音空 → 不渲染空 ruby
    return '<ruby>' + escapeHtml(sub) + '<rt>' + escapeHtml(rd) + '</rt></ruby>';
  }
  function tapSpan(inner, data) {
    var c = data.c || '';
    var pos = /動/.test(c) ? ' pos-v' : (/形/.test(c) ? ' pos-a' : (/副/.test(c) ? ' pos-adv' : ''));
    return '<span class="jlk' + pos + '" role="button" tabindex="0"'
      + ' data-w="' + escAttr(data.w) + '" data-r="' + escAttr(data.r) + '"'
      + ' data-m="' + escAttr(data.m) + '" data-c="' + escAttr(data.c || '') + '"'
      + ' data-f="' + escAttr(data.f || '') + '"' + (data.u ? ' data-u="1"' : '') + '>' + inner + '</span>';
  }

  // 數字 + 計數漢字 → 計數讀音(規則且高頻;避開不規則的 日/分/人)。前一字為阿拉伯或全形數字時套用。
  var COUNTER_READ = { '月': 'がつ', '年': 'ねん', '円': 'えん', '時': 'じ' };
  // opts.kana=true(目前只有 AI 情境對話頁開):純假名詞也可點(kana-lookup.js 的保守比對器);
  // opts.kanaExtra = 該則 AI 回覆附的 WORDS(優先於字典)。沒帶 opts 的頁面行為完全不變。
  function kanaMatchesAt(text, opts) {
    if (!opts || !opts.kana || !window.KanaLookup) return null;
    try {
      var ms = window.KanaLookup.findMatches(text, window.KanaLookup.getIndex(), opts.kanaExtra);
      if (!ms.length) return null;
      var at = Object.create(null);
      ms.forEach(function (m) { at[m.start] = m; });
      return at;
    } catch (e) { return null; }
  }
  // 例句補讀音表(ex-furigana.js,離線用 kuromoji+VOICEVOX 交叉驗證產生):key=整句,value=[[裸漢字段, 讀音],…] 依出現順序。
  // 只在這句本來會「留白」的段落才用,字典有的詞照舊;表裡沒這句就跟以前一樣。
  function exHash(t) {   // 跟 scripts/gen-ex-furigana.mjs 同一條 djb2(8 hex)
    var h = 5381; for (var q = 0; q < t.length; q++) { var cp = t.codePointAt(q); if (cp > 0xffff) q++; h = ((Math.imul(h, 33) ^ cp) >>> 0); }
    return ('0000000' + h.toString(16)).slice(-8);
  }
  // 「方」指人(かた)還是指方向/比較(ほう):補讀音表是機器產的,「あの方」「ご希望の方は」「参加される方は」全被標成ほう。
  // 先排除一定是ほう的(〜た方がいい、悪い方へ、〜より…の方が),再認人稱的型:あの/この/その/どの方、〜の方(年配・担当・希望…)、動詞/形容詞修飾+は/に/と/も/を/が増える。
  function hitoNoKata(t, i) {
    var nx = t.substr(i + 1, 6), pre = t.slice(Math.max(0, i - 6), i);
    if (/^(へ|より|向|面|法|針|式|程|角|言|位|策)/.test(nx)) return false;
    if (/^が(いい|よ[いかくろさ]|良|まし|早|速|安|高|多い|少な|好|楽|無難|得|賢明|ずっと|まだ|むしろ|大き|小さ|上|下|強|弱|近|遠|便利|簡単|うま|おいし|美味)/.test(nx)) return false;
    if (/(あの|この|その|どの)$/.test(pre) && /^が/.test(nx)) return false;   // その方がいい／この方が早い＝ほう;人的「あの方が」分不出來,寧可不改
    if (/(あの|この|その|どの|どちらの|年配の|高齢の|お年寄りの|担当の|係の|取引先の|お客様の|希望の|他の|ほかの|多くの|お連れの|関係者の|初めての|お持ちの|ご存じの|お困りの)$/.test(pre)) return true;
    if (/[るたいなだ]$/.test(pre) && /^(は|には|にも|に[^向]|と|も|を|、|が(増|い[るまな]|お|多く|大勢)|々|です|でしょ|だ)/.test(nx)) return true;
    return false;
  }
  function exFuriFor(text) {
    var m = (typeof window !== 'undefined' && window.EX_FURI) ? window.EX_FURI[exHash(text)] : null;
    if (!m || !m.length) return null;
    var pairs = m.slice();
    return { take: function (i, t) {   // 位置 i 起若正好是表裡某個裸段 → 回讀音並消耗掉(含它前面的)
      // 以前只看 pairs[0]:字典後來長大、表裡排前面的段(如「字」)現在已由字典標到、永遠不會被消耗,
      // 後面真正留白的段(「消」)就被卡死不標(2026-11-08 KOL 回報漏讀音,全掃 1,677 句中招)。改成往後找第一個對得上的。
      for (var k = 0; k < pairs.length; k++) {
        var run = pairs[k][0];
        if (t.substr(i, run.length) === run) {
          var r = pairs[k][1]; pairs.splice(0, k + 1);
          if (run === '方' && r === 'ほう' && hitoNoKata(t, i)) r = 'かた';   // あの方(人)被兩個引擎都念成ほう(2026-12-02 用戶回報)
          return { run: run, reading: r };
        }
      }
      return null;
    } };
  }
  // 標音更正表(furi-fix.js 的 window.FURI_FIX):逐句指定「這一段該怎麼標」,優先於字典與補讀音表。
  // 字典最長匹配會把別的詞的活用認錯(時が経てば → 抓到「経て(へて)」+ば,2026-12-15 用戶回報),這類逐句更正放那張表。
  function furiFixFor(text) {
    var m = (typeof window !== 'undefined' && window.FURI_FIX) ? window.FURI_FIX[exHash(text)] : null;
    if (!m || !m.length) return null;
    var pairs = m.slice();
    return { take: function (i, t, room) {   // 位置 i 起正好是表裡某一段 → 回 {run, reading};room=這一段文字還剩幾個字(跨過標籤的不換)
      for (var k = 0; k < pairs.length; k++) {
        var run = pairs[k][0];
        if (t.substr(i, run.length) === run && (room == null || run.length <= room)) { var r = pairs[k][1]; pairs.splice(k, 1); return { run: run, reading: r }; }
      }
      return null;
    } };
  }
  // 一段「漢字假名混寫」配整段讀音 → 逐塊上 ruby(天ぷら丼/てんぷらどん → 天(てん)ぷら丼(どん));對不上就整段一顆 ruby
  function rubyRun(run, rd) {
    var parts = run.match(/[ぁ-ゖァ-ヶー]+|[^ぁ-ゖァ-ヶー]+/g) || [run];
    var k2h = function (x) { return x.replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); }); };
    var out = '', pos = 0;
    for (var a = 0; a < parts.length; a++) {
      var pt = parts[a];
      if (/^[ぁ-ゖァ-ヶー]+$/.test(pt)) { var kk = k2h(pt).replace(/ー/g, ''); var cut = k2h(rd.substr(pos, pt.length)).replace(/ー/g, ''); if (k2h(rd.substr(pos, pt.length)) !== k2h(pt)) return '<ruby>' + escapeHtml(run) + '<rt>' + escapeHtml(rd) + '</rt></ruby>'; out += escapeHtml(pt); pos += pt.length; continue; }
      var nextKana = a + 1 < parts.length ? k2h(parts[a + 1]) : null, end;
      if (nextKana == null) end = rd.length; else { end = rd.indexOf(nextKana, pos + 1); if (end < 0) return '<ruby>' + escapeHtml(run) + '<rt>' + escapeHtml(rd) + '</rt></ruby>'; }
      out += '<ruby>' + escapeHtml(pt) + '<rt>' + escapeHtml(rd.slice(pos, end)) + '</rt></ruby>'; pos = end;
    }
    return out;
  }
  // 整句表 + 位移:furiganaHTMLRich 把 <em> 切成多段各自呼叫 furiganaHTML,段落 hash 查不到整句的表;
  // 改由 Rich 端用「去標籤的整句」查一次,各段帶位移共用同一個消耗游標。
  function exFuriShift(exf, plain, off) {
    if (!exf) return null;
    return { take: function (i) { return exf.take(i + off, plain); } };
  }
  function furiganaHTML(text, opts) {
    if (text == null) return '';
    text = String(text);
    var dc = dict();
    var kAt = kanaMatchesAt(text, opts);
    var exf = (opts && opts._exf) ? opts._exf : exFuriFor(text);
    var fxf = (opts && opts._fix) ? opts._fix : furiFixFor(text);
    var out = '', i = 0;
    while (i < text.length) {
      if (fxf) {   // 標音更正表:這一段有逐句指定的讀音就直接用
        var fx0 = fxf.take(i, text, text.length - i);
        if (fx0) { out += rubyRun(fx0.run, fx0.reading); i += fx0.run.length; continue; }
      }
      if (!isKanji(text[i])) {
        var km = kAt && kAt[i];
        if (km) {   // 假名詞:同一套 .jlk 虛線+彈窗;未收錄片假名帶 u 旗標(彈窗顯示「外來語・字典沒有收錄」、收藏存空意思)
          out += tapSpan(escapeHtml(text.slice(km.start, km.end)),
            { w: km.w, r: km.r, m: km.src === 'unknown' ? '' : km.m, c: km.c, f: '', u: km.src === 'unknown' });
          i = km.end; continue;
        }
        // お/ご 開頭的整詞(お姉さん/お兄さん/お金/ご飯):以前從假名「お」直接跳過,只拿後面的漢字單獨查,
        // お姉さん 被標成 あね、お兄さん 標成 あに(2026-11-29 改跟讀視窗時抓到)。字典有整詞就用整詞的讀音。
        if ((text[i] === 'お' || text[i] === 'ご') && isKanji(text[i + 1] || '')) {
          var hm = null;
          for (var hl = Math.min(12, text.length - i); hl >= 2; hl--) {
            var hs = text.substr(i, hl), hr = dc.READ[hs];
            if (hr && hr.charAt(0) === text[i]) { hm = { sub: hs, reading: hr, entry: dc.ENTRY[hs] || null }; break; }
          }
          if (hm) {
            var hin = escapeHtml(text[i]) + rubyOf(hm.sub.slice(1), hm.reading.slice(1));
            out += (hm.entry && hm.entry.m) ? tapSpan(hin, { w: hm.sub, r: hm.entry.r, m: hm.entry.m, c: hm.entry.c, f: '' }) : hin;
            i += hm.sub.length; continue;
          }
        }
        out += escapeHtml(text[i]); i++; continue;
      }
      if (text[i] === '数' && /[かヶヵ]/.test(text[i + 1] || '')) {   // 数か月/数ヶ国 → すう(非かず)
        out += '<ruby>数<rt>すう</rt></ruby>'; i++; continue;
      }
      if (i > 0) {
        var _pc = text[i - 1];
        if (COUNTER_READ[text[i]] && /[0-9０-９]/.test(_pc) && !(isKanji(text[i + 1] || '') && dc.READ[text.substr(i, 2)])) {   // 數字+計數字:10月→がつ、3年→ねん;但 2時間/3年間/年度 走整詞(不然 時 標 じ、間 留白)
          out += '<ruby>' + escapeHtml(text[i]) + '<rt>' + COUNTER_READ[text[i]] + '</rt></ruby>'; i++; continue;
        }
        if (text[i] === '月' && /[かヶヵ]/.test(_pc)) {          // か月/ヶ月 → げつ(いっかげつ)
          out += '<ruby>月<rt>げつ</rt></ruby>'; i++; continue;
        }
        if (text[i] === '半' && /[時分間]/.test(_pc)) {          // 時間半/一時間半/30分半 的 半 → はん(時間語境,非なかば)
          out += '<ruby>半<rt>はん</rt></ruby>'; i++; continue;
        }
      }
      var matched = null;
      for (var len = Math.min(12, text.length - i); len >= 1; len--) {
        var sub = text.substr(i, len);
        if (dc.READ[sub]) { matched = { sub: sub, reading: dc.READ[sub], entry: dc.ENTRY[sub] || null, conj: null }; break; }
        if (dc.CONJ[sub]) {
          var cj = dc.CONJ[sub];
          if (CSTEM[sub] && STEM_NEXT.test(text.substr(i + sub.length, 4) || (opts && opts._next) || '')) cj = CSTEM[sub];   // 後面接連用形才會接的東西 → 另一個動詞
          // 「合えば」「進めば」:寫法跟命令形一樣,但後面接 ば 是假定形 → 標籤別寫成命令形
          if (cj.label === FORM_LABEL.imperative && /^ば/.test(text.substr(i + sub.length, 1) || (opts && opts._next) || '')) cj = Object.assign({}, cj, { label: '假定形（ば形）' });
          matched = { sub: sub, reading: cj.reading, entry: null, conj: cj }; break;
        }
      }
      // ── 看前後文才知道怎麼唸的字(2026-12-01 全語料對過斷詞字典後整理)──
      (function () {
        var pv = i > 0 ? text[i - 1] : '';
        var pre = text.slice(Math.max(0, i - 4), i);
        var sub0 = matched ? matched.sub : text[i];
        var nx = text.substr(i + sub0.length, 4) || (opts && opts._next) || '';
        var set = function (sub, rd) { matched = { sub: sub, reading: rd, entry: null, conj: null, ctx: true }; };
        var swap = function (from, to) { var r = matched.reading || ''; if (r.indexOf(from) === 0) { matched.reading = to + r.slice(from.length); matched.ctx = true; if (matched.conj && matched.conj.base) matched.conj = null; } };
        var c0 = text[i];
        if (matched) {
          var sb = matched.sub;
          // 開く:を開く/開かれる=ひらく(店を開く、会議を開いた);窓が開く=あく
          // 何で:「何で来ましたか／何で行きます／何で食べます」這種「用什麼(手段、工具)」念 なにで;問原因的 なんで 多半是「何で来なかったの／来たんですか」。
          // 2026-12-03 回報:N5 文法詳解「何で来ましたか(你是怎麼來的)」標成 なん、點開還寫「為什麼」,跟下面那句說明「這裡念なにで」打架。
          // 只認「何で+動詞ます/ました」這個教科書句型,其他照舊。拆成 何(なに)+で,查字就會是「什麼」。
          if (sb === '何で' && /^(来|行き|帰り|通い|作り|書き|食べ|払い)ま(す|した)/.test(nx)) set('何', 'なに');
          else if (c0 === '開' && /^開[くいかきこ]/.test(sb) && (pv === 'を' || /^開かれ/.test(sb + nx) || /(花|蕾|つぼみ)[がはも]$/.test(pre))) swap('あ', 'ひら');   // 花が開く=ひらく(2026-12-18 全單字例句比對)   // 開け〜 是 開ける(あける),不碰
          // 止める:漢字寫的 止める 幾乎都是 とめる(やめる 多半寫假名或 辞める)
          else if (/^止め/.test(sb)) swap('や', 'と');
          // 空ける=あける(席を空けておく);空く 留給字典
          else if (/^空け/.test(sb)) swap('す', 'あ');
          // を通る=とおる(ここを通った);学校に通う=かよう
          else if (c0 === '通' && /^通[っりるれら]/.test(sb) && pv === 'を') swap('かよ', 'とお');
          // 入れる=いれる(〜を入れない);入れば=はいれば
          else if (/^入れ/.test(sb) && pv === 'を' && !/^ば/.test((sb + nx).slice(2))) swap('はい', 'い');   // 只認「を入れ〜」;店には入れない 是 入る 的可能形(はいれない)
          // 触れる=ふれる(書面);勝る=まさる
          else if (/^触れ/.test(sb)) swap('さわ', 'ふ');
          else if (/^勝[るりれ]/.test(sb)) swap('か', 'まさ');
          // ある種の/この種の=しゅ(某種、這類);種をまく 的 たね 照舊。2026-12-18 用戶回報單字卡「ある種の」例句標成 たね
          else if (sb === '種' && /(ある|この|その|あの|どの|同じ)$/.test(pre) && /^の/.test(nx)) set('種', 'しゅ');
          // 興味深い=きょうみぶかい(連濁);活用形(興味深くて)字典對不到整詞,深 被單獨標成 ふか
          else if (c0 === '深' && /(興味|奥)$/.test(pre)) swap('ふか', 'ぶか');
          // 大勢の人/大勢の前=おおぜい;「大勢は動かなかった」(たいせい)照舊。航空会社/保険会社 這類「○○会社」=がいしゃ
          else if (sb === '大勢' && /^の/.test(nx)) set('大勢', 'おおぜい');
          else if (sb === '会社' && /(航空|保険|保証|株式|旅行|製薬|証券|運送|建設|広告|貿易|電力|鉄道|関連|合弁|派遣|警備|不動産|通信|食品|自動車|親|子)$/.test(pre)) set('会社', 'がいしゃ');   // 「毎朝会社へ」這種前面只是剛好接漢字的不算
          // 〜を得る=える(知識を得る、許可を得た);あり得る/起こり得る 的 うる 照舊
          else if (c0 === '得' && pv === 'を') swap('う', 'え');
          // 恐れ入ります=おそれいります(複合動詞的 入る 念 いる)
          else if (c0 === '入' && /恐れ$/.test(pre)) swap('はい', 'い');
        }
        // 三十分/あと十分/十分以内:時間的 十分=じっぷん(足夠的 十分=じゅうぶん 留給字典)
        if (text.substr(i, 2) === '十分' && (/[一二三四五六七八九0-9０-９]/.test(pv) || (/^(以内|ぐらい|くらい|ほど|程|後|間|前|で着|かか|待)/.test(text.substr(i + 2, 3)) && text.substr(i + 2, 3) !== '間に合') || /(あと|歩いて|徒歩)$/.test(pre))) set('十分', 'じっぷん');
        // 一時間後/二十分後/三日後:後=ご
        else if (c0 === '後' && /[間分日年月秒]/.test(pv) && !isKanji(text[i + 1] || '')) set('後', 'ご');
        // 十キロ/十センチ:十=じゅっ
        else if (c0 === '十' && /^[ァ-ヶ]/.test(text[i + 1] || '') && !/[一二三四五六七八九百千]/.test(pv)) set('十', 'じゅっ');
        // ナレーション風:片假名+風=ふう
        else if (c0 === '風' && /[ァ-ヶー]/.test(pv) && !isKanji(text[i + 1] || '')) set('風', 'ふう');
        // 〜に値する=あたい
        else if (c0 === '値' && pv === 'に' && /^[しす]/.test(text[i + 1] || '')) set('値', 'あたい');
        // 假名開頭的複合詞:後半的漢字要連濁
        else if (c0 === '氷' && /かき$/.test(pre)) set('氷', 'ごおり');
        else if (c0 === '箱' && /ごみ$/.test(pre)) set('箱', 'ばこ');
        else if (c0 === '米' && /もち$/.test(pre)) set('米', 'ごめ');
        else if (c0 === '火' && /たき$/.test(pre)) set('火', 'び');
        else if (text.substr(i, 2) === '買い' && /まとめ$/.test(pre)) set('買い', 'がい');
        else if (text.substr(i, 2) === '強い' && /がまん$/.test(pre)) set('強い', 'づよい');
        else if (c0 === '兄' && pv === 'お' && /^(ちゃん|さん)/.test(text.substr(i + 1, 3))) set('兄', 'にい');
        else if (c0 === '傷' && /^[めむまみ]/.test(text[i + 1] || '')) set('傷', 'いた');                        // 髪を傷める=いためる
        else if (text.substr(i, 3) === '思い出' && /^[さしすせそ]/.test(text[i + 3] || '')) set('思い出', 'おもいだ');   // 思い出される/思い出す
        else if (c0 === '店' && /(うどん|ラーメン|そば|すし|パン|カレー|ケーキ)$/.test(pre) && !isKanji(text[i + 1] || '')) set('店', 'てん');
        else if (c0 === '形' && /(ます|て|た|ない)$/.test(pre) && !isKanji(pv) && !isKanji(text[i + 1] || '')) set('形', 'けい');
      })();
      // 行った/行って:行く(いく)與 行う(おこなう)的た/て形同字面,活用展開互相覆蓋,標音會亂猜
      // (用戶回饋:〜ついでに例句「取りに行った」被標成おこなった)。語境判讀:
      // 前一字是「を」= 他動詞受詞 → 行う(会議を行った);其他(に/へ/で/句首…)→ 行く。全語料掃過無反例。
      if (matched && matched.sub.charAt(0) === '行' && matched.sub.charAt(1) === 'っ') {
        var pv = i > 0 ? text[i - 1] : '';
        var r0 = matched.reading || '';
        if (pv === 'を') { if (r0.indexOf('い') === 0) matched.reading = 'おこな' + r0.slice(1); }
        else { if (r0.indexOf('おこな') === 0) matched.reading = 'い' + r0.slice(3); }
      }
      // 降り/降っ:降る(ふる,雨雪)與 降りる(おりる,下車)活用同字面(用戶回饋 2026-11-03:「雪が降ります」標成おります)。
      // 語境判讀:前文 8 字內有 雨/雪/雹/霜/みぞれ/あられ → ふ;有 電車/バス/車/駅/飛行機/船/タクシー/階段/山/坂 → お;都沒有就維持字典結果。
      if (matched && matched.sub.charAt(0) === '降' && matched.reading) {
        var pre = text.slice(Math.max(0, i - 8), i), rd = matched.reading;
        if (/[雨雪雹霜]|みぞれ|あられ/.test(pre)) { if (rd.charAt(0) === 'お') matched.reading = 'ふ' + rd.slice(1); }
        else if (/電車|バス|車|駅|飛行機|船|タクシー|階段|山|坂|エレベーター/.test(pre)) { if (rd.charAt(0) === 'ふ') matched.reading = 'お' + rd.slice(1); }
      }
      // 單漢字「貼著別的漢字」(前或後任一側)→ 這是漢語複合詞的一部分,單字讀音多半是錯的
      //   後接漢字:新○(新提案的新→しん 非あたら)  前接漢字:○者(離職者的者→しゃ 非もの)
      // 複合詞不一定用哪個音(者接漢字可しゃ可もの:離職者/若者),無法靠規則猜 → 一律不標,寧缺勿錯。
      // (活用形有送假名尾、長度>1,走 conj 分支不受此限;真的整詞在字典裡的會先以長詞匹配到,也不受影響。)
      if (matched && matched.sub.length === 1 && !matched.conj && !matched.ctx &&
          ((i + 1 < text.length && isKanji(text[i + 1])) || (i > 0 && isKanji(text[i - 1]))
           || (dc.NOBARE && dc.NOBARE[matched.sub]))) {   // 多音字/活用語干 裸出現 → 不標(語境不定,標了常錯)
        var ef1 = exf && exf.take(i, text);
        if (ef1) { out += '<ruby>' + escapeHtml(ef1.run) + '<rt>' + escapeHtml(ef1.reading) + '</rt></ruby>'; i += ef1.run.length; continue; }
        out += escapeHtml(text[i]); i++; continue;
      }
      // 單漢字 + 剩餘文字是某個長詞條的「前綴」→ 這個詞被截斷了(最常見成因:
      // 例句用 <em> 標記文法點,把詞從中間切開,如「変わっ<em>てきました</em>」)。
      // 此時單漢字比對到的往往是別的讀音(変→へん,實際該是 変わって→かわって)。
      // 依本模組一貫原則「寧可不上 ruby 也不標錯讀音」→ 直接跳過不標。
      if (matched && matched.sub.length === 1 && !matched.conj && !matched.ctx) {
        var rest = text.substr(i);
        var cands = dc.BYFIRST && dc.BYFIRST[text[i]];
        if (cands) {
          for (var ci = 0; ci < cands.length; ci++) {
            // rest 是 cands[ci] 的真前綴,且不只有那個漢字本身 → 判定為被截斷
            if (rest.length > 1 && cands[ci].length > rest.length && cands[ci].indexOf(rest) === 0) {
              // 升級:能從完整詞條安全反推漢字讀音就標對的,推不出來才不標。
              // 條件:詞條=「這個漢字+純假名尾」且讀音以該假名尾結尾(変わって=かわって → 変=か)
              var cw = cands[ci], crd = dc.READ[cw] || (dc.CONJ[cw] && dc.CONJ[cw].reading) || '';
              var tail = cw.slice(1);
              if (crd && /^[ぁ-ゖー]+$/.test(tail) && crd.length > tail.length && crd.slice(-tail.length) === tail) {
                matched = { sub: text[i], reading: crd.slice(0, crd.length - tail.length), entry: null, conj: null, safe1: true };
              } else {
                matched = null;
              }
              break;
            }
          }
        }
        if (!matched) {
          var ef2 = exf && exf.take(i, text);
          if (ef2) { out += '<ruby>' + escapeHtml(ef2.run) + '<rt>' + escapeHtml(ef2.reading) + '</rt></ruby>'; i += ef2.run.length; continue; }
          out += escapeHtml(text[i]); i++; continue;
        }
      }
      if (matched) {
        var inner = rubyOf(matched.sub, matched.reading);
        var data = null;
        if (matched.conj) data = { w: matched.conj.base, r: matched.conj.r, m: matched.conj.m, c: matched.conj.c, f: matched.conj.label };
        else if (matched.entry && matched.entry.m) data = { w: matched.sub, r: matched.entry.r, m: matched.entry.m, c: matched.entry.c, f: '' };
        out += data ? tapSpan(inner, data) : inner;
        i += matched.sub.length;
      } else {
        var ef3 = exf && exf.take(i, text);   // 字典完全沒有這個詞 → 補讀音表有就標
        if (ef3) { out += '<ruby>' + escapeHtml(ef3.run) + '<rt>' + escapeHtml(ef3.reading) + '</rt></ruby>'; i += ef3.run.length; }
        else { out += escapeHtml(text[i]); i++; }
      }
    }
    return out;
  }
  // 保留既有簡單標籤(如例句標文法點的 <em>):只對標籤外文字上 furigana/可點,標籤原樣穿過
  function furiganaHTMLRich(html, opts) {
    if (html == null) return '';
    // 標籤白名單:只有內容裡合法會出現的排版標籤放行(文法例句的 <em>、既有 ruby 等);
    // 其他一律轉義——AI 生成的台詞會經過這裡進 innerHTML,模型被誘導輸出 <img onerror=…> 這類
    // 標籤時不轉義就是 stored XSS(對話紀錄回放同路徑,審查實錘)。
    var SAFE_TAG = /^<\/?(em|b|i|u|strong|br|ruby|rt|rp|span)((\s+(class|style)="[^"<>]*")*\s*\/?)>$/i;   // 屬性只准 class/style(雙引號):span onclick=… 這種一律轉義
    var segs = String(html).split(/(<[^>]+>)/);
    // 文法例句帶 <em>(お客様<em>に対して</em>…心がける):各段分開 hash 查不到 EX_FURI,留白的「心」就一直沒讀音。
    // 用去標籤整句查表,各段帶位移;整句查不到才退回舊的逐段查(純文字例句兩者相同)。
    var plain = segs.filter(function (sg) { return sg.charAt(0) !== '<'; }).join('');
    var full = plain !== html ? exFuriFor(plain) : null;
    var fullFix = plain !== html ? furiFixFor(plain) : null;
    var off = 0;
    return segs.map(function (seg) {
      if (seg.charAt(0) === '<') return SAFE_TAG.test(seg) ? seg : escapeHtml(seg);
      var o = Object.assign({}, opts || {}, { _next: plain.substr(off + seg.length, 4) });   // 這一段後面接什麼(跨過 <em> 標籤):判斷 進め 是連用形還是命令/假定形要用
      if (full) o._exf = exFuriShift(full, plain, off);
      if (fullFix) o._fix = (function (ff, o0) { return { take: function (i, t, room) { return ff.take(i + o0, plain, room); } }; })(fullFix, off);
      off += seg.length;
      return furiganaHTML(seg, o);
    }).join('');
  }

  // 全站共用「回報錯誤」連結:任何地方要回報都用它(統一收件匣、統一格式)
  function reportHref(kind, id, detail) {
    var subj = '[回報·' + kind + '] ' + (id || '');
    var body = detail + '\n\n錯誤描述(請補充哪裡怪):\n\n———\n頁面:' + (typeof location !== 'undefined' ? location.href : '');
    return 'mailto:support@stayjp.study?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
  }
  window.stayjpReportHref = reportHref;

  // ===== 即點即查彈窗 =====
  var _pop = null;
  function ensureCss() {
    if (document.getElementById('jlkCss')) return;
    var st = document.createElement('style');
    st.id = 'jlkCss';
    st.textContent = [
      '.jlk{cursor:pointer;border-radius:3px;transition:background .12s;border-bottom:1.5px dotted rgba(214,101,74,.45)}',
      '.jlk:hover,.jlk:focus{background:rgba(214,101,74,.14);outline:none}',
      '#jlkPop .jacts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}',   // 2026-10-06:五顆鈕(發音/收藏/辭典/Jisho/問小狸)在手機會爆出卡片右邊 → 允許換行
      '#jlkPop .jact{flex:1 1 auto;min-width:0;white-space:nowrap;text-align:center;border:1px solid var(--bd,#e0e0e0);background:var(--bg,#faf9f6);color:var(--tx,#333);border-radius:10px;padding:9px 6px;font-size:13px;font-weight:700;cursor:pointer}',
      '#jlkPop .jact:active{transform:scale(.96)}',
      '#jlkPop .jact-ask{flex:1 1 100%}','#jlkPop .jacts:has(a.jact) .jact:not(.jact-ask){flex:1 1 40%}',   // 2026-12-25 探長回饋:問小狸跟收藏同一排,拇指按收藏會碰到、白扣一次額度 → 一律獨立一排(跟未收錄詞的卡長一樣)
      '#jlkPop .jreport{display:block;text-align:center;margin-top:10px;font-size:12px;color:var(--tx3,#9a9a9a);text-decoration:none}',
      '#jlkPop .jreport:hover{color:var(--ac,#d4654a);text-decoration:underline}',
      '#jlkPop .jact.on{background:var(--ac,#d4654a);color:#fff;border-color:var(--ac,#d4654a)}',
      '#jlkPop{position:fixed;z-index:100000;width:max-content;max-width:min(300px,calc(100vw - 16px));box-sizing:border-box;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:var(--bg2,#fff);color:var(--tx,#222);border:1px solid var(--bd,#e5e5e5);border-radius:14px;box-shadow:0 12px 38px rgba(0,0,0,.28);padding:14px 16px;font-size:14px;line-height:1.7;-webkit-font-smoothing:antialiased;font-family:-apple-system,"PingFang TC","Noto Sans TC",sans-serif}',
      '#jlkPop .jw{font-size:21px;font-weight:700;font-family:"Hiragino Mincho ProN","Noto Serif JP",serif;color:var(--tx,#1c1c1e)}',
      '#jlkPop .jr{font-size:13px;color:var(--tx2,#8a8a8a);margin-left:7px}',
      '#jlkPop .jtags{margin:7px 0 2px}',
      '#jlkPop .jtag{display:inline-block;font-size:11px;font-weight:700;padding:2px 9px;border-radius:20px;background:rgba(214,101,74,.15);color:var(--ac,#d4654a);margin:0 5px 4px 0}',
      '#jlkPop .jtag-i{background:rgba(22,163,74,.14);color:#16a34a}','#jlkPop .jtag-t{background:rgba(220,38,38,.12);color:#dc2626}','#jlkPop .jtag-b{background:rgba(180,83,9,.14);color:#b45309}',
      '[data-theme="dark"] #jlkPop .jtag-i{color:#4ade80}','[data-theme="dark"] #jlkPop .jtag-t{color:#f87171}','[data-theme="dark"] #jlkPop .jtag-b{color:#fbbf24}',
      '#jlkPop .jm{color:var(--tx,#222);margin-top:6px}',
      '#jlkPop .jbase{font-size:12px;color:var(--tx2,#8a8a8a);margin-top:8px;padding-top:8px;border-top:1px dashed var(--bd,#e5e5e5)}',
      '#jlkPop .jbase b{color:var(--tx,#222);font-size:15px;font-family:"Hiragino Mincho ProN","Noto Serif JP",serif}',
      '#jlkPop .jx{position:absolute;top:7px;right:11px;cursor:pointer;color:var(--tx3,#b0b0b0);font-size:15px;line-height:1;padding:4px}',
      '#jlkPop .jfreq{margin-top:9px;font-size:12.5px;font-weight:700;color:var(--ac,#d4654a)}',
      '#jlkPop .jfreq-dim{font-weight:600;color:var(--tx2,#8a8a8a)}',
      '#jlkPop .jact-pulse{background:var(--ac,#d4654a);color:#fff;border-color:var(--ac,#d4654a);animation:jpulse 1.1s ease-in-out infinite}',
      '@keyframes jpulse{0%,100%{box-shadow:0 0 0 0 rgba(var(--ac-rgb),.45)}50%{box-shadow:0 0 0 5px rgba(var(--ac-rgb),0)}}',
    ].join('');
    document.head.appendChild(st);
  }
  // 雲端發音兜底(預錄缺口):ttsSpeak function 以假名合成;記憶體快取。
  // 2026-10-02 用戶回報「YouTube 影片查到的單字不能發音」:這裡以前「沒登入/失敗就靜默」,
  // 而 yt-shadow 頁沒載預錄 manifest → 每個字都走這條 → 沒登入的人永遠無聲。
  // 現在:① App 內交給原生播(錄過音後 WKWebView 頁內播放會被 iOS 靜音,跟 AI 聊聊同一條橋)
  //      ② 沒登入 / 雲端失敗 / 沒聲音 → 呼叫 fallback(各頁的 speak(),有預錄用預錄、沒有用瀏覽器合成),絕不無聲
  var _cloudCache = {};
  var _cloudAu = null;
  function _playB64(b64) {
    try { if (window.STAYJP_NATIVE && window.STAYJP_NATIVE.canPlayB64 && window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'PLAY_B64', b64: b64 })); return true; } } catch (e) {}
    try { _cloudAu && _cloudAu.pause(); } catch (e2) {}
    _cloudAu = new Audio('data:audio/mp3;base64,' + b64);
    var p = _cloudAu.play(); if (p && p.catch) p.catch(function () {});
    return true;
  }
  function cloudSay(kana, fallback) {
    var fb = function () { try { if (typeof fallback === 'function') fallback(); } catch (e) {} };
    try {
      if (!kana) return fb();
      if (_cloudCache[kana]) { _playB64(_cloudCache[kana]); return; }
      var user = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null;
      if (!user) return fb();
      user.getIdToken().then(function (tk) {
        return fetch('https://asia-east1-jpnote-1bdd6.cloudfunctions.net/ttsSpeak', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk }, body: JSON.stringify({ text: kana, voice: 'f' }) });
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (!d || !d.audio) return fb();
        _cloudCache[kana] = d.audio;
        _playB64(d.audio);
      }).catch(fb);
    } catch (e) { fb(); }
  }
  window.stayjpCloudSay = cloudSay;   // 給沒載預錄 manifest 的頁(yt-shadow)當 speak() 的主路徑
  // 最後一層:頁面連 speak() 都沒有(jlpt-drill / speak-chat)→ 瀏覽器合成,總比沒聲音好
  function _browserSay(t) {
    try {
      if (!window.speechSynthesis || !t) return;
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(t); u.lang = 'ja-JP'; u.rate = .95;
      var v = speechSynthesis.getVoices().filter(function (x) { return /ja|Japanese/i.test(x.lang); })[0];
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  function closePop() { if (_pop) { _pop.remove(); _pop = null; } }
  // 常查單字:自動記錄每次點查的次數,供「常查複習」用(存 localStorage)
  function lookHist() { try { return JSON.parse(localStorage.getItem('lookup_history')) || {}; } catch (e) { return {}; } }
  function recordLook(d) {
    if (!d || !d.w) return 0;
    try {
      var h = lookHist(), e = h[d.w] || {};
      e.n = (e.n || 0) + 1; e.t = Date.now();
      if (d.r) e.r = d.r; if (d.m) e.m = d.m; if (d.c) e.c = d.c;
      h[d.w] = e; localStorage.setItem('lookup_history', JSON.stringify(h));
      return e.n;
    } catch (e) { return 0; }
  }
  // 供未來「常查單字」複習頁取用:回傳依查詢次數排序、且尚未收藏的字
  window.stayjpFreqWords = function (limit) {
    var h = lookHist(), arr = [];
    for (var w in h) { if (window.stayjpHasWord && window.stayjpHasWord(w)) continue; arr.push({ w: w, r: h[w].r || '', m: h[w].m || '', c: h[w].c || '', n: h[w].n || 0, t: h[w].t || 0 }); }
    arr.sort(function (a, b) { return b.n - a.n || b.t - a.t; });
    return limit ? arr.slice(0, limit) : arr;
  };
  // 動詞的自他:從單字表查(詞+讀音都對上才算,同字不同讀音不亂標)
  var _TR = null;
  function transOf(d) {
    if (!d || !d.w || !/動/.test(d.c || '')) return '';
    if (!_TR) {
      _TR = Object.create(null);
      ['VOCAB_N5', 'VOCAB_N4', 'VOCAB_N3', 'VOCAB_N2', 'VOCAB_N1'].forEach(function (k) {
        var arr = window[k]; if (!Array.isArray(arr)) return;
        arr.forEach(function (v) { if (v && v.w && v.t && v.c === '動' && !_TR[v.w + '|' + v.r]) _TR[v.w + '|' + v.r] = v.t; });
      });
    }
    return _TR[d.w + '|' + (d.r || '')] || '';
  }
  function trLabel(t) {
    var zh = t === '自' ? '自動詞' : t === '他' ? '他動詞' : '自他動詞';
    var en = t === '自' ? 'Intransitive' : t === '他' ? 'Transitive' : 'Trans. / Intrans.';
    try { if (window.I18n && I18n.isForeign && I18n.isForeign()) return escapeHtml(I18n.pick(zh, en)); } catch (e) {}
    try { if (typeof window.cvt === 'function') return escapeHtml(window.cvt(zh)); } catch (e) {}
    return zh;
  }
  function showLookup(data, anchor) {
    ensureCss(); closePop();
    var _ln = recordLook(data);   // 記錄本次點查,取得累計次數
    var _saved = window.stayjpHasWord && window.stayjpHasWord(data.w);
    var _nudge = (_ln >= 3 && !_saved);   // 常查且未收藏 → 提示收藏複習
    var pop = document.createElement('div');
    pop.id = 'jlkPop';
    var tags = '';
    if (data.c) tags += '<span class="jtag">' + escapeHtml(data.c) + '</span>';
    var _tr = transOf(data);   // 自動詞/他動詞(回報 2026-12-15:查字小視窗也要標)
    if (_tr) tags += '<span class="jtag jtag-' + (_tr === '自' ? 'i' : _tr === '他' ? 't' : 'b') + '">' + trLabel(_tr) + '</span>';
    if (data.f) tags += '<span class="jtag">' + escapeHtml(data.f) + '</span>';
    pop.innerHTML = '<span class="jx" role="button" aria-label="關閉">✕</span>'
      + '<div><span class="jw">' + escapeHtml(data.w) + '</span>' + (data.r && data.r !== data.w ? '<span class="jr">' + escapeHtml(data.r) + '</span>' : '') + '</div>'   // 純假名詞讀音=本身 → 不重複印
      + (tags ? '<div class="jtags">' + tags + '</div>' : '')
      + '<div class="jm">' + escapeHtml(data.m || (data.u ? '外來語・字典沒有收錄' : '（本站未收錄，可查辭典 ↓）')) + '</div>'
      + (data.f && data.f !== '依讀音推測' ? '<div class="jbase">辭書形（原形）：<b>' + escapeHtml(data.w) + '</b></div>' : '')
      + (data.x ? '<div class="jbase jcomp">' + escapeHtml(data.x) + '</div>' : '')   // 這一塊是怎麼變化來的(誘われた＝誘う＋れる(被動)＋た(過去))
      + (_nudge ? '<div class="jfreq"><i data-ic=refresh></i> 你查過這個字 ' + _ln + ' 次，收藏起來複習吧</div>'
        : (_ln >= 2 ? '<div class="jfreq jfreq-dim"><i data-ic=search></i> 查過 ' + _ln + ' 次</div>' : ''))
      + '<div class="jacts"><button class="jact jact-spk" type="button"><i data-ic=volume></i> 發音</button><button class="jact jact-fav' + (_nudge ? ' jact-pulse' : '') + '" type="button">' + (_nudge ? '<i data-ic=star></i> 收藏複習' : '<i data-ic=star></i> 收藏') + '</button>'
      + (data.m ? '' : '<a class="jact" href="https://cjjc.weblio.jp/content/' + encodeURIComponent(data.w) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()"><i data-ic=book></i> 中文辭典</a><a class="jact" href="https://jisho.org/search/' + encodeURIComponent(data.w) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()">Jisho</a>')
      + (window.Tutor ? '<button class="jact jact-ask" type="button" title="用法、例句、相似字差別"><i data-ic=chat></i> 問小狸</button>' : '')
      + '</div>'
      + '<a class="jreport" href="' + reportHref('讀音/內容', data.w, '詞：' + data.w + '\n目前顯示讀音：' + (data.r || '') + '\n意思：' + (data.m || '')) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()"><i data-ic=flag></i> 這個字讀音/意思有誤?回報</a>';
    document.body.appendChild(pop);
    // 定位在被點詞附近,夾在視窗內
    // 2026-12-01 用戶回報(特大字):「紅色底線的單字跳出來的小視窗被切掉、也滑不動」。三個原因一次處理:
    //  ① 被點的字在放大(zoom)過的面板裡 → 舊版 WebKit 回報的座標是「除過 zoom」的,要乘回去才是畫面上的位置
    //  ② iPhone 打完字收鍵盤後,畫面可能還留著位移(visualViewport.offsetTop>0),position:fixed 的東西會跑到可視範圍上面 → 用 visualViewport 算可視範圍
    //  ③ 小視窗比可視範圍高時要能自己捲(以前 overflow:hidden,切掉就看不到)
    var z = 1;
    try {
      var pr = document.createElement('div'); pr.style.cssText = 'position:fixed;left:0;top:0;width:10px;height:10px;zoom:2;visibility:hidden'; document.body.appendChild(pr);
      var legacy = pr.getBoundingClientRect().width < 15; pr.remove();
      if (legacy) for (var n = anchor; n && n.nodeType === 1; n = n.parentElement) { var zv = parseFloat(getComputedStyle(n).zoom); if (zv && zv !== 1) z *= zv; }
    } catch (e) { z = 1; }
    var r0 = anchor.getBoundingClientRect();
    var r = { left: r0.left * z, top: r0.top * z, bottom: r0.bottom * z };
    var vv = window.visualViewport;
    var vx = vv ? vv.offsetLeft : 0, vy = vv ? vv.offsetTop : 0, vw = vv ? vv.width : window.innerWidth, vh = vv ? vv.height : window.innerHeight;
    pop.style.maxHeight = Math.max(160, vh - 16) + 'px';
    try { if (window.Icons && Icons.hydrate) Icons.hydrate(pop); } catch (e) {}   // 圖示先畫出來再量(晚一拍才畫的話寬高會變,位置就算錯)
    var place = function () {
      if (_pop !== pop) return;
      var pw = pop.offsetWidth, ph = pop.offsetHeight;
      var left = Math.min(Math.max(vx + 8, r.left), vx + vw - pw - 8);
      var top = r.bottom + 8;
      if (top + ph > vy + vh - 8) top = r.top - ph - 8;                    // 下面放不下 → 放到字的上面
      top = Math.min(Math.max(vy + 8, top), Math.max(vy + 8, vy + vh - ph - 8));   // 不管怎樣都夾在可視範圍裡
      // 靠右邊放不下時改成「貼右邊 8px」:之後內容再變寬(外語字長、圖示晚一拍畫出來)也只會往左長,不會超出畫面
      if (r.left + pw > vx + vw - 8) { pop.style.left = 'auto'; pop.style.right = Math.max(8, window.innerWidth - (vx + vw) + 8) + 'px'; }
      else { pop.style.right = 'auto'; pop.style.left = Math.max(vx + 8, left) + 'px'; }
      pop.style.top = top + 'px';
    };
    _pop = pop; place();
    try { requestAnimationFrame(place); setTimeout(place, 260); } catch (e) {}   // 內容換行/圖示補上後再對一次
    try { if (window.ResizeObserver) { var ro = new ResizeObserver(function () { if (_pop === pop) place(); else ro.disconnect(); }); ro.observe(pop); } } catch (e) {}   // 寬高一變就重對(在畫出來之前)
    pop.querySelector('.jx').addEventListener('click', function (e) { e.stopPropagation(); closePop(); });
    // 🔊 發音:預錄 mp3 依「讀音→詞」順序找鍵(音檔有的以詞為鍵、有的以假名為鍵);
    // 都沒有 → 登入者用雲端 TTS 以假名讀音即時合成(字音必對);雲端不可用再退回頁面 speak()(寧可機器音也不要無聲)。
    var spk = pop.querySelector('.jact-spk');
    if (spk) spk.addEventListener('click', function (e) {
      e.stopPropagation();
      var T = window.__TTS || {};
      var key = T[data.r] ? data.r : (T[data.w] ? data.w : null);
      if (key) { if (typeof speak === 'function') speak(key); return; }
      var kana = data.r || data.w;
      cloudSay(kana, function () { if (typeof speak === 'function') speak(kana); else _browserSay(kana); });
    });
    // 🦝 問小狸:帶著這個詞(讀音/詞性/釋義)開助教,直接問用法(回饋:點單字後想看更多用法介紹)
    var ask = pop.querySelector('.jact-ask');
    if (ask) ask.addEventListener('click', function (e) {
      e.stopPropagation(); closePop();
      try {
        var ctxType = /助詞|助動詞|語尾|接続/.test(data.c || '') ? 'grammar' : 'vocab';
        var isFg = !!(typeof I18n !== 'undefined' && I18n.isForeign && I18n.isForeign());
        window.Tutor.open({ type: ctxType, title: data.w + (data.r && data.r !== data.w ? '(' + data.r + ')' : ''), body: [data.c, data.m].filter(Boolean).join(' / '), level: window.currentLevel || '' });
        // 外語(en/ko/vi/id/th):以模板查 pick(不帶單字,對照表才對得到),再填回單字
        window.Tutor.ask(isFg
          ? I18n.pick('「{w}」怎麼用?給我 3 個生活例句,並說明跟相似的字差在哪。', 'How is 「{w}」 used? Give 3 example sentences from everyday life, and note any similar words and how they differ.').replace('{w}', data.w)
          : '「' + data.w + '」怎麼用?給我 3 個生活例句,並說明跟相似的字差在哪。', 'ask');
      } catch (err) {}
    });
    // ☆ 收藏 → 生字本
    // 頁面自己有 stayjpAddWord(app.html、speak-chat.html)就用它;沒有的獨立頁(YouTube 跟讀等)用同格式寫 word_notebook,
    // app.html 開啟時會與雲端聯集合併。(2026-10-19 KOL 回饋:YouTube 跟讀點收藏跳「收藏功能未載入」)
    var hasWord = window.stayjpHasWord || function (w) { try { return (JSON.parse(localStorage.getItem('word_notebook')) || []).some(function (x) { return x && x.w === w; }); } catch (err) { return false; } };
    var addWord = window.stayjpAddWord || function (w, r, m) {
      var nb; try { nb = JSON.parse(localStorage.getItem('word_notebook')) || []; } catch (err) { nb = []; }
      if (nb.some(function (x) { return x && x.w === w; })) return 'exists';
      nb.push({ w: w, r: r || w, m: m || '', lv: String(window.currentLevel || 'n5').toLowerCase(), added: new Date().toISOString() });
      try { localStorage.setItem('word_notebook', JSON.stringify(nb)); } catch (err) { return 'fail'; }
      return 'added';
    };
    var fav = pop.querySelector('.jact-fav');
    if (fav) {
      if (hasWord(data.w)) { fav.textContent = '★ 已收藏'; fav.classList.add('on'); }
      fav.addEventListener('click', function (e) {
        e.stopPropagation();
        var res = addWord(data.w, data.r, data.m);
        if (res === 'fail') { showToast('收藏失敗,請稍後再試'); return; }
        fav.textContent = '★ 已收藏'; fav.classList.add('on');
        showToast(res === 'exists' ? '已在生字本' : '已加入生字本 ✓');   // showToast 走 textContent:不能放 <i data-ic>(會印字面)
      });
    }
    // 整張卡片點擊 = 發音(✕/發音/收藏 已各自 stopPropagation,不會誤觸)
    pop.style.cursor = 'pointer';
    pop.addEventListener('click', function () { if (typeof speak === 'function') speak(window.wordSpeakKey ? wordSpeakKey(data) : (data.r || data.w)); });
    _pop = pop;
  }
  // 捕獲階段:點到 .jlk → 查詢並阻止事件(不觸發例句框的播音/卡片收合)
  document.addEventListener('click', function (e) {
    var sp = e.target.closest && e.target.closest('.jlk');
    if (sp) {
      e.stopPropagation();
      showLookup({ w: sp.dataset.w, r: sp.dataset.r, m: sp.dataset.m, c: sp.dataset.c, f: sp.dataset.f, x: sp.dataset.x || '', u: sp.dataset.u === '1' }, sp);
    }
  }, true);
  // 冒泡階段:點彈窗以外的地方 → 關閉
  document.addEventListener('click', function (e) {
    if (!_pop) return;
    if (e.target.closest && (e.target.closest('#jlkPop') || e.target.closest('.jlk'))) return;
    closePop();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePop(); });

  // ===== Toast =====
  var _toastEl = null, _toastTimer = null;
  function showToast(msg) {
    try {
      if (!_toastEl) {
        _toastEl = document.createElement('div');
        _toastEl.id = 'uxToast';
        _toastEl.setAttribute('role', 'status');
        _toastEl.style.cssText = [
          'position:fixed', 'left:50%', 'bottom:88px', 'transform:translateX(-50%) translateY(10px)',
          'background:rgba(30,30,30,.94)', 'color:#fff', 'padding:10px 18px', 'border-radius:22px',
          'font-size:14px', 'font-weight:600', 'z-index:9999', 'pointer-events:none',
          'opacity:0', 'transition:opacity .2s ease, transform .3s cubic-bezier(.34,1.56,.64,1)',
          'max-width:80vw', 'text-align:center', 'box-shadow:0 6px 24px rgba(0,0,0,.28)'
        ].join(';');
        document.body.appendChild(_toastEl);
      }
      _toastEl.textContent = msg;
      void _toastEl.offsetWidth;
      _toastEl.style.opacity = '1';
      _toastEl.style.transform = 'translateX(-50%) translateY(0)';
      if (_toastTimer) clearTimeout(_toastTimer);
      _toastTimer = setTimeout(function () {
        _toastEl.style.opacity = '0';
        _toastEl.style.transform = 'translateX(-50%) translateY(10px)';
      }, 1600);
    } catch (e) { /* no-op */ }
  }

  window.furiganaHTML = furiganaHTML;
  window.furiganaHTMLRich = furiganaHTMLRich;
  window.furiAddEntries = addEntries;
  // 依詞查 VOCAB 釋義(供文章逐詞可點用):回 {r,m,c} 或 null。ENTRY 以含漢字的詞為 key。
  window.furiganaAddEntries = addEntries;   // 晚載詞庫(對話頁按需載 N3↑)併入字典
  window.furiLookup = function (w) { try { return dict().ENTRY[w] || null; } catch (e) { return null; } };
  window.furiRead = function (w) { try { return dict().READ[w] || null; } catch (e) { return null; } };   // 只要讀音(含文法讀音表的詞,如 今週末)
  // ── 假名查詢:以「讀音/純假名表記」為 key(ENTRY 只收含漢字詞,假名詞查不到 → 初學者讀 N5 假名文全點不了)。
  // 同音詞(かみ=紙/神/髪)列前三個讓學習者自己對上下文。lazy build,vocab 檔載完後第一次查才建索引。
  var __kanaDict = null;
  function kanaDict() {
    if (__kanaDict) return __kanaDict;
    var K = Object.create(null);
    ['VOCAB_N5', 'VOCAB_N4', 'VOCAB_N3', 'VOCAB_N2', 'VOCAB_N1'].forEach(function (lvl) {
      var arr = window[lvl];
      if (!Array.isArray(arr)) return;
      arr.forEach(function (v) {
        if (!(v && v.w && v.r)) return;
        var keys = [v.r];
        if (v.w !== v.r && /^[ぁ-ゖーァ-ヶ]+$/.test(v.w)) keys.push(v.w);   // 純假名/片假名表記也當 key
        keys.forEach(function (key) { (K[key] || (K[key] = [])).push(v); });
      });
    });
    __kanaDict = K;
    return K;
  }
  // 文章補充字典(article-dict.js):vocab 主庫沒收的詞。回 {r,m} 或 null。
  window.dictExtra = function (w) {
    try {
      var d = window.ARTICLE_DICT && window.ARTICLE_DICT[w];
      return d ? { r: d[0] || '', m: d[1] || '', c: '' } : null;
    } catch (e) { return null; }
  };
  window.kanaLookup = function (kana) {
    try {
      var list = kanaDict()[kana];
      if (!list || !list.length) return null;
      var seen = Object.create(null), uniq = [];   // 同詞出現在多級 vocab → 去重
      list.forEach(function (v) { if (!seen[v.w]) { seen[v.w] = 1; uniq.push(v); } });
      if (uniq.length === 1) {
        var v = uniq[0];
        return { w: v.w, r: v.r, m: v.m || '', c: v.c || '' };
      }
      return {   // 同音詞:列出候選讓學習者對上下文
        w: kana, r: '',
        m: uniq.slice(0, 3).map(function (v2) { return v2.w + '：' + (v2.m || ''); }).join('；'),
        c: ''
      };
    } catch (e) { return null; }
  };
  window.showToast = showToast;
  // iPhone:打完字收鍵盤後,頁面有時停在被鍵盤推上去的位置(整個畫面往上偏、position:fixed 的面板和小視窗被切到上面)。
  // 輸入框失焦後把捲動位置「原地再設一次」,WebKit 就會重新對齊;位置不變,所以不影響正常捲動。
  try {
    document.addEventListener('focusout', function (e) {
      var t = e.target; if (!t || !/^(INPUT|TEXTAREA)$/.test(t.tagName)) return;
      [120, 420].forEach(function (ms) { setTimeout(function () {
        var a = document.activeElement; if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) return;   // 只是換到另一個輸入框
        var vv = window.visualViewport; if (vv && vv.offsetTop < 1) return;
        try { window.scrollTo(window.scrollX, window.scrollY); } catch (x) {}
      }, ms); });
    }, true);
  } catch (e) {}
})();
