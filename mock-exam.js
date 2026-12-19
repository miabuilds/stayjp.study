// ========== JLPT MOCK EXAM ==========
const MockExam = (() => {
  let examLevel = 'n3';
  let sections = [];
  let currentSection = 0;
  let currentQ = 0;
  let answers = [];
  let startTime = 0;
  let sectionStart = 0;
  let examStartTime = 0;
  let timerInterval = null;
  let sectionTimeLimit = 0; // ms
  let wrongThisExam = [];   // 本場錯題明細(結果頁「錯題回顧」用;重考時清空)

  // ── Reading Passage Bank ──
  const PASSAGES = [
    // ── N5 ──
    {level:'n5',text:'わたしは まいあさ 7じに おきます。あさごはんを たべてから、がっこうに いきます。がっこうは 9じから 3じまでです。3じに うちに かえります。',q:'この人は まいあさ なんじに おきますか。',opts:['6じ','7じ','8じ','9じ'],ans:1},
    {level:'n5',text:'きのう ともだちと えいがを みました。えいがは とても おもしろかったです。えいがの あとで、レストランで ばんごはんを たべました。',q:'きのう なにを しましたか。',opts:['べんきょうした','りょこうした','えいがを みた','かいものした'],ans:2},
    {level:'n5',text:'わたしの へやは ちいさいですが、まどが おおきくて あかるいです。つくえの うえに パソコンと ほんが あります。まいにち ここで べんきょうします。',q:'この人の へやは どんな へやですか。',opts:['おおきくて くらい','ちいさくて くらい','おおきくて あかるい','ちいさくて あかるい'],ans:3},
    {level:'n5',text:'スーパーで りんごと ぎゅうにゅうを かいました。りんごは 3つで 300えんでした。ぎゅうにゅうは 1ぽん 200えんでした。ぜんぶで 500えんでした。',q:'ぜんぶで いくらでしたか。',opts:['300えん','200えん','500えん','600えん'],ans:2},

    // ── N4 ──
    {level:'n4',text:'来週の金曜日にクラスのパーティーがあります。場所は学校の食堂です。時間は午後5時から8時までです。食べ物は みんなで持ってきてください。飲み物は先生が買ってくれます。',q:'飲み物はだれが用意しますか。',opts:['学生が持ってくる','先生が買う','学校が準備する','パーティーにない'],ans:1},
    {level:'n4',text:'田中さんは毎日電車で会社に通っています。朝は電車が混んでいるので、いつも早く家を出ます。会社まで1時間ぐらいかかります。最近、会社の近くに引っ越そうと思っています。',q:'田中さんはどうして引っ越したいですか。',opts:['会社がきらいだから','電車が好きだから','通勤が大変だから','家賃が高いから'],ans:2},
    {level:'n4',text:'お知らせ：来月から図書館の開館時間が変わります。月曜日から金曜日は午前9時から午後8時まで、土曜日と日曜日は午前10時から午後5時までです。毎週水曜日は休みです。',q:'土曜日は何時まで開いていますか。',opts:['午後8時','午後5時','午後6時','午後7時'],ans:1},
    {level:'n4',text:'昨日、友達にメールを書きました。「来週の日曜日にハイキングに行きませんか。天気がよかったら、山に登りましょう。雨だったら、映画を見に行きましょう。」と書きました。',q:'雨の日はどうしますか。',opts:['ハイキングに行く','山に登る','映画を見る','うちにいる'],ans:2},

    // ── N3 ──
    {level:'n3',text:'最近、日本では「食品ロス」が問題になっている。まだ食べられるのに捨てられる食品が年間約600万トンもある。この問題を解決するために、スーパーでは値引きを行ったり、フードバンクに寄付したりする取り組みが広がっている。',q:'この文章の主なテーマは何ですか。',opts:['スーパーの経営問題','日本の食糧不足','食べ物の廃棄問題と対策','フードバンクの歴史'],ans:2},
    {level:'n3',text:'先日、会社で新しいプロジェクトが始まりました。チームは5人で、私はリーダーを任されました。経験が少ないので不安でしたが、上司に「失敗を恐れずにやってみなさい」と言われ、やる気が出ました。',q:'この人はなぜやる気が出ましたか。',opts:['経験が多いから','チームが大きいから','上司に励まされたから','給料が上がったから'],ans:2},
    {level:'n3',text:'お客様各位：8月10日から15日まで、夏季休業とさせていただきます。休業中のお問い合わせにつきましては、16日以降に順次ご対応いたします。ご不便をおかけしますが、ご理解のほどよろしくお願いいたします。',q:'このお知らせは何について書かれていますか。',opts:['新商品の案内','営業時間の変更','夏休みの休業案内','社員募集'],ans:2},
    {level:'n3',text:'山田さんは毎朝6時に起きて、近くの公園を走っています。最初は1キロも走れませんでしたが、半年続けた結果、今では5キロ走れるようになりました。来月のマラソン大会に出る予定です。',q:'山田さんについて正しいものはどれですか。',opts:['最初から5キロ走れた','半年前に走り始めた','マラソン大会で優勝した','毎晩走っている'],ans:1},
    {level:'n3',text:'最近、リモートワークが増えたことで、地方に移住する人が多くなっている。都会に比べて家賃が安く、自然が豊かなのが魅力だという。一方で、買い物が不便だったり、近所付き合いに慣れないという声もある。',q:'地方移住のデメリットとして挙げられているのは何ですか。',opts:['家賃が高い','自然がない','買い物が不便','仕事がない'],ans:2},
    {level:'n3',text:'佐藤さんへ\n先日はお忙しい中、面接のお時間をいただきありがとうございました。御社の事業内容に大変興味を持ちました。ぜひ一緒に働かせていただきたいと思っております。ご検討のほど、よろしくお願いいたします。',q:'このメールは何のために書かれましたか。',opts:['退職の報告','面接のお礼','会議の連絡','商品の注文'],ans:1},

    // ── N2 ──
    {level:'n2',text:'日本の少子高齢化は深刻な問題となっている。出生率の低下に伴い、労働人口が減少し、社会保障制度の維持が困難になりつつある。政府は子育て支援策の拡充や、外国人労働者の受け入れ拡大などの対策を講じているが、根本的な解決には至っていない。',q:'筆者が述べている主な問題は何ですか。',opts:['外国人労働者の増加','教育制度の改革','少子高齢化による社会への影響','子育て支援策の効果'],ans:2},
    {level:'n2',text:'近年、AIの発展により多くの職業が自動化される可能性が指摘されている。しかし、AIに置き換えられない仕事もある。例えば、人の感情を理解し共感する能力が求められるカウンセラーや、創造的なアイデアを生み出すデザイナーなどである。',q:'AIに置き換えにくい仕事の特徴は何ですか。',opts:['単純作業が多い','データ処理が中心','人間的な感情や創造性が必要','給料が低い'],ans:2},
    {level:'n2',text:'このたび弊社は、環境への配慮から、すべての製品パッケージをプラスチックから紙素材に変更することを決定いたしました。2024年4月より順次切り替えを行います。品質には一切影響ございませんので、引き続きご愛顧のほどお願い申し上げます。',q:'この文章で伝えたいことは何ですか。',opts:['商品の値上げ','新商品の発売','包装材料の変更','工場の移転'],ans:2},
    {level:'n2',text:'「空気を読む」という表現は日本特有のコミュニケーション文化を表している。場の雰囲気を察して適切に振る舞うことが重視されるが、これは外国人にとって理解しにくい概念でもある。近年では、空気を読みすぎることへの弊害も指摘されている。',q:'「空気を読む」について述べられていないことはどれですか。',opts:['日本特有の文化である','外国人には難しい','弊害も指摘されている','若者には必要ない'],ans:3},

    // ── N1 ──
    {level:'n1',text:'言語は単なるコミュニケーションの手段ではなく、その民族の世界観や価値観を映し出す鏡でもある。例えば、日本語には自然現象を表す語彙が豊富であり、これは日本人が四季の変化に敏感であることと無関係ではないだろう。言語を学ぶということは、異なる世界の見方を獲得することに他ならない。',q:'筆者の主張として最も適切なものはどれですか。',opts:['日本語は世界で最も難しい言語だ','言語学習は文化や世界観の理解につながる','自然現象の語彙は不要だ','コミュニケーション手段は言語だけだ'],ans:1},
    {level:'n1',text:'現代社会において、情報の真偽を見極める力、いわゆるメディアリテラシーの重要性が増している。SNSの普及により、誰もが情報の発信者となりうる時代において、根拠のない情報が瞬時に拡散される危険性がある。我々は受け取った情報を鵜呑みにせず、複数の情報源を比較検討する姿勢が求められている。',q:'筆者が最も伝えたいことは何ですか。',opts:['SNSを使うべきではない','情報は一つの情報源で十分だ','情報を批判的に検証する力が必要だ','メディアは信頼できない'],ans:2},
    {level:'n1',text:'日本の伝統芸能である能は、室町時代に観阿弥・世阿弥父子によって大成された。能の特徴は、最小限の動きと象徴的な表現によって深い感情を表現する点にある。世阿弥が著した「花伝書」には、芸術論のみならず、人生哲学ともいえる深遠な思想が記されており、現代のビジネスにも通じる教訓が含まれている。',q:'「花伝書」について述べられていることはどれですか。',opts:['能の歴史だけが書かれている','芸術論と人生哲学が含まれている','室町時代の政治について書かれている','現代には関係がない'],ans:1},
    {level:'n1',text:'持続可能な開発目標（SDGs）の達成に向けて、企業の果たすべき役割は大きい。利益の追求のみならず、環境保全や社会貢献を経営戦略に組み込むことが、長期的な企業価値の向上につながるとの認識が広まっている。いわゆるESG投資の拡大は、こうした意識変革を如実に物語っている。',q:'ESG投資の拡大は何を示していますか。',opts:['企業の利益が増加したこと','環境問題が解決したこと','社会的責任への意識が変わったこと','政府の規制が厳しくなったこと'],ans:2},
  ];

  // ── Sentence templates for 文脈規定 ──
  const CONTEXT_TEMPLATES = {
    n5: [
      {s:'＿＿について話しました。',filter:c=>c==='名',category:'通用'},
      {s:'＿＿は面白いです。',filter:c=>c==='名',category:'通用'},
      {s:'＿＿は役に立ちます。',filter:c=>c==='名',category:'通用'},
      {s:'天気が＿＿です。',filter:c=>c==='い形'||c==='な形',category:'天気'},
      {s:'この本は＿＿です。',filter:c=>c==='い形'||c==='な形',category:'形容'},
    ],
    n4: [
      {s:'試験に＿＿ように、毎日勉強している。',filter:c=>c==='動',category:'動詞'},
      {s:'先生に＿＿と言われた。',filter:c=>c==='動',category:'動詞'},
      {s:'＿＿のに、とても高い。',filter:c=>c==='い形'||c==='な形',category:'形容'},
      {s:'＿＿ために、早起きしました。',filter:c=>c==='名'||c==='動',category:'目的'},
    ],
    n3: [
      {s:'彼は＿＿として知られている。',filter:c=>c==='名',category:'身分'},
      {s:'＿＿は非常に重要です。',filter:c=>c==='名',category:'通用'},
      {s:'＿＿はとても大切です。',filter:c=>c==='名',category:'通用'},
      {s:'天気が＿＿ので、出かけましょう。',filter:c=>c==='い形'||c==='な形',category:'天気'},
    ],
    n2: [
      {s:'＿＿について深く考えた。',filter:c=>c==='名',category:'通用'},
      {s:'＿＿に関する報告書を提出した。',filter:c=>c==='名',category:'主題'},
      {s:'＿＿は彼女の強みです。',filter:c=>c==='名',category:'通用'},
    ],
    n1: [
      {s:'＿＿は社会に大きな影響を与える。',filter:c=>c==='名',category:'通用'},
      {s:'＿＿は今後の課題です。',filter:c=>c==='名',category:'通用'},
    ],
  };

  // ── Usage sentences for 用法 (Q type 4) ──
  function generateUsageSentences(word, vocabData) {
    // Return 4 sentences: one correct usage, 3 incorrect
    const w = word.w;
    const m = word.m;
    // We'll pick 3 wrong words and make sentences that don't fit
    const wrongs = vocabData.filter(d => d.w !== w && d.c === word.c)
      .sort(() => Math.random() - 0.5).slice(0, 3);

    const correctSentence = makeUsageSentence(word, true);
    const wrongSentences = wrongs.map(wr => makeUsageSentence(wr, false, w));

    const allOpts = [
      { text: correctSentence, correct: true },
      ...wrongSentences.map(s => ({ text: s, correct: false }))
    ];
    const all = (typeof shuf === 'function' ? shuf(allOpts) : allOpts);

    return { sentences: all, correctIdx: all.findIndex(a => a.correct) };
  }

  function makeUsageSentence(word, isCorrect, replaceWith) {
    const templates = {
      // 名詞「昨日{w}を見ました」太 specific（需可見的詞），改成「{w}を勉強しています」更通用
      '名': ['{w}はとても大切です。', '{w}を勉強しています。', '{w}が好きです。', '{w}について話しました。'],
      '動': ['{w}ことが大好きです。', '毎日{w}ています。', 'もっと{w}たいです。'],
      // い形「{w}天気ですね」太 specific（需形容天氣的詞），改成「{w}本を読みました」更通用
      'い形': ['この部屋は{w}です。', 'とても{w}料理でした。', '{w}本を読みました。'],
      'な形': ['彼女は{w}な人です。', 'この町は{w}です。', '{w}な場所に行きたい。'],
      '副': ['{w}勉強しました。', '{w}歩きます。'],
    };
    const cat = word.c || '名';
    const t = templates[cat] || templates['名'];
    const tmpl = t[Math.floor(Math.random() * t.length)];
    const w = isCorrect ? word.w : (replaceWith || word.w);
    return tmpl.replace('{w}', '<u>' + w + '</u>');
  }

  // ── Helper: get vocab data ──
  function getVocab(lv) {
    if (lv === 'n5') return typeof VOCAB_N5 !== 'undefined' ? VOCAB_N5 : [];
    if (lv === 'n4') return typeof VOCAB_N4 !== 'undefined' ? VOCAB_N4 : [];
    if (lv === 'n3') return typeof VOCAB_N3 !== 'undefined' ? VOCAB_N3 : [];
    if (lv === 'n2') return typeof VOCAB_N2 !== 'undefined' ? VOCAB_N2 : [];
    if (lv === 'n1') return typeof VOCAB_N1 !== 'undefined' ? VOCAB_N1 : [];
    return [];
  }

  function getGrammar(lv) {
    if (lv === 'n5') return typeof N5 !== 'undefined' ? N5 : [];
    if (lv === 'n4') return typeof N4 !== 'undefined' ? N4 : [];
    if (lv === 'n3') return typeof N3 !== 'undefined' ? N3 : [];
    if (lv === 'n2') return typeof N2 !== 'undefined' ? N2 : [];
    if (lv === 'n1') return typeof N1 !== 'undefined' ? N1 : [];
    return [];
  }

  function shuffle(arr) { return [...arr].sort(() => Math.random() - 0.5); }

  // ── Start: level selection UI ──
  function start() {
    const box = document.getElementById('quizBox');
    const history = getHistory();
    let histHTML = '';
    if (history.length) {
      const last3 = history.slice(-3).reverse();
      histHTML = `<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--bd)"><div style="font-size:12px;color:var(--tx2);font-weight:600;margin-bottom:6px">${t('me_recent')}</div>`;
      last3.forEach(h => {
        const pct = Math.round(h.totalScore / h.totalQuestions * 100);
        const cls = pct >= 60 ? 'good' : 'bad';
        const date = new Date(h.date).toLocaleDateString('zh-TW', {month:'short',day:'numeric'});
        histHTML += '<div style="display:flex;justify-content:space-between;font-size:12px;padding:3px 0;color:var(--tx)">' +
          '<span>' + date + ' ' + h.level.toUpperCase() + '</span>' +
          '<span style="color:var(--' + (cls === 'good' ? 'correct-tx' : 'wrong-tx') + ')">' + h.totalScore + '/' + h.totalQuestions + ' (' + pct + '%)</span></div>';
      });
      histHTML += '</div>';
    }

    box.innerHTML =
      `<h3 style="margin-bottom:8px">${t('me_title')}</h3>` +
      `<div style="font-size:12px;color:var(--tx2);margin-bottom:12px">${t('me_subtitle')}</div>` +
      `<div class="qf"><label>${t('quiz_level')}</label><div class="qo" id="meLevel">` +
        '<button data-v="n5">N5</button><button data-v="n4">N4</button>' +
        '<button class="on" data-v="n3">N3</button><button data-v="n2">N2</button><button data-v="n1">N1</button>' +
      '</div></div>' +
      '<div style="background:var(--bg3);border-radius:8px;padding:12px;margin:12px 0;font-size:12px;color:var(--tx2);line-height:1.6">' +
        `<div style="font-weight:600;color:var(--tx);margin-bottom:4px">${t('me_structure')}</div>` +
        `<div>${t('me_part1')}</div>` +
        `<div>${t('me_part2')}</div>` +
        `<div style="margin-top:4px;color:var(--ac)">${t('me_pass_line')}</div>` +
      '</div>' +
      `<button class="qstart" onclick="MockExam.beginExam()">${t('me_start')}</button>` +
      `<button class="qclose" onclick="MockExam.close()">${t('me_cancel')}</button>` +
      histHTML + startCurveHtml(history);

    box.querySelectorAll('.qo').forEach(g => {
      g.querySelectorAll('button').forEach(b => {
        b.onclick = () => { g.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); };
      });
    });
    if (typeof cvtStaticUI === 'function') cvtStaticUI(box);   // 簡中:轉設定框寫死的繁體字(無日文,安全)
    document.getElementById('quizBg').classList.add('show');
  }

  // ── Begin exam ──
  function beginExam() {
    wrongThisExam = [];   // 重考清空本場錯題
    // 從起始面板讀 level；從結果頁呼叫時面板不存在，沿用上次
    const lvEl = document.querySelector('#meLevel .on');
    if (lvEl) examLevel = lvEl.dataset.v;
    // 免費版每等級限 1 套模考(gating);premium / 白名單 / 免費名單免擋(canUse 內含 shouldGate)
    if (window.ToolQuota && window.ToolQuota.canUse && !window.ToolQuota.canUse('mock_exam_' + examLevel)) {
      window.ToolQuota.showPaywall('mock_exam_' + examLevel);
      return;
    }
    const vocab = getVocab(examLevel);
    const grammar = getGrammar(examLevel);

    if (!vocab.length || vocab.length < 10) {
      AppUI.alert(t('me_no_data')); return;
    }

    // 確定開考 → 立刻計入該等級(開了就算用掉 1 套,避免「開了不做完→無限重開」繞過)
    if (window.ToolQuota && window.ToolQuota.markMockCompleted) window.ToolQuota.markMockCompleted(examLevel);

    sections = [];
    currentSection = 0;
    currentQ = 0;
    answers = [];
    examStartTime = Date.now();

    // Generate both sections
    sections.push(generateVocabSection(examLevel, vocab));
    sections.push(generateGrammarSection(examLevel, grammar, vocab));

    // Start section 1
    startSection();
  }

  // ── Generate vocab section (25 questions) ──
  function generateVocabSection(level, vocab) {
    const questions = [];
    const kanjiWords = vocab.filter(v => v.w !== v.r);
    const allWords = shuffle(vocab);

    // Type 1: 漢字讀音 (7 questions)
    const t1words = shuffle(kanjiWords).slice(0, 11);   // 文脈規定(Type 2)移除後,讀音題補到 11
    t1words.forEach(word => {
      // 干擾項優先用「語音易混淆」(促音/長音/濁音 最小對立),才不會用刪去法就猜到;不足 3 個再用別詞讀音補
      let wrongs = (typeof Quiz !== 'undefined' && Quiz.genPhoneticConfusables)
        ? shuffle(Quiz.genPhoneticConfusables(word.r)).slice(0, 3) : [];
      if (wrongs.length < 3) {
        const seen = new Set([word.r, ...wrongs]);
        wrongs = wrongs.concat(shuffle(kanjiWords.filter(w => !seen.has(w.r))).map(w => w.r).slice(0, 3 - wrongs.length));
      }
      const opts = shuffle([word.r, ...wrongs]);
      questions.push({
        type: 1,
        typeName: '漢字讀音',
        prompt: '以下劃線單字的讀音是什麼？',
        display: '<span style="font-size:28px;font-weight:700"><u>' + word.w + '</u></span>',
        options: opts,
        correctIdx: opts.indexOf(word.r),
        word: word,
      });
    });

    // Type 2 文脈規定 已移除:vocab 只有 {詞/讀音/意思/詞類}、無例句,通用模板套隨機詞會產出
    // 「天気が古いです(天氣是舊的)」這種語義不通的題(模板只配詞類、無法決定唯一正解)。
    // 與本檔 Type 4 註解同理(模板題不可靠)→ 該 7 題改分配到資料驅動的 Type 1(讀音)+ Type 3(言い換え)。

    // Type 3: 言い換え (6 questions)
    // 2026-10-21:意思題優先出「中文意思跟漢字不同字」的字(命題=命題 看字就知道答案);干擾項改 VocabDistract(同詞性/長度相近/排除近義)
    const VD = window.VocabDistract;
    const t3words = (VD ? VD.preferOpaque(shuffle(allWords), 9) : shuffle(allWords)).slice(0, 9);   // 文脈規定移除後,言い換え補到 9
    t3words.forEach(word => {
      let wrongs = VD ? VD.meanings(word, vocab, 3).map(w => w.m) : [];
      if (wrongs.length < 3) wrongs = shuffle(vocab.filter(w => w.m !== word.m))
        .slice(0, 3).map(w => w.m);
      const opts = shuffle([word.m, ...wrongs]);
      questions.push({
        type: 3,
        typeName: '言い換え',
        prompt: '以下劃線部分的意思是什麼？',
        display: '<div style="font-size:16px;line-height:1.8">「<u>' + word.w + '</u>」的意思最接近哪個選項？</div>' +
          (word.w !== word.r ? '<div style="font-size:13px;color:var(--tx2)">讀音：' + word.r + '</div>' : ''),
        options: opts,
        correctIdx: opts.indexOf(word.m),
        word: word,
      });
    });

    // Type 4: 中→日 詞彙選擇 (5 questions)
    // 原本 用法 題型靠模板套句子，沒有 curated 內容容易產出 4 個一樣的選項，
    // 改成 Type 3 的反向：給中譯選對應日文，純資料驅動可靠。
    const t4words = (VD ? VD.preferOpaque(shuffle(allWords).filter(w => !t3words.includes(w)), 5) : shuffle(allWords)).slice(0, 5);
    t4words.forEach(word => {
      let wl = VD ? VD.words(word, vocab, 3) : [];
      if (wl.length < 3) wl = shuffle(vocab.filter(w => w.w !== word.w && w.m !== word.m)).slice(0, 3);
      const wrongs = wl.map(w => word.w !== word.r ? (w.w + '（' + w.r + '）') : w.w);
      const correct = word.w !== word.r ? (word.w + '（' + word.r + '）') : word.w;
      const opts = shuffle([correct, ...wrongs]);
      questions.push({
        type: 4,
        typeName: '中→日',
        prompt: '以下哪個是「' + word.m + '」的日文？',
        display: '',
        options: opts,
        correctIdx: opts.indexOf(correct),
        word: word,
      });
    });

    return {
      name: '文字・語彙',
      timeLimit: 15 * 60 * 1000,
      questions: shuffle(questions),
    };
  }

  // ── Generate grammar section (25 questions) ──
  function generateGrammarSection(level, grammar, vocab) {
    const questions = [];

    // Type 5: 文法形式判斷 (10 questions)
    if (grammar.length >= 4) {
      const t5items = shuffle(grammar).slice(0, 10);
      t5items.forEach(item => {
        const ex = item.eg && item.eg[0] ? item.eg[0] : null;
        if (!ex) return;
        // 挖空:直接把例句 <em>文法點</em> 換成 ＿＿。
        // (原本用 item.t 比對挖空,遇到「～において・～における」這種多形式/活用
        //  常對不上 → 退回顯示整句 → 答案 において 就露在題目裡。改用 <em> 精準挖空。)
        let blankSentence;
        if (/<em>[\s\S]*?<\/em>/.test(ex.j)) {
          blankSentence = ex.j.replace(/<em>[\s\S]*?<\/em>/g, '＿＿');
        } else {
          // 極少數無 <em> 標記 → 退回 pattern 比對;仍挖不出就跳過此題,絕不露答案
          const pattern = item.t.replace(/^～/g, '').replace(/～$/g, '');
          const sentence = ex.j.replace(/<\/?em>/g, '');
          blankSentence = sentence.replace(new RegExp(escapeRegex(pattern.replace(/～/g, '.*?')), 'g'), '＿＿');
          if (blankSentence === sentence) return;   // 挖空失敗 → 不出這題
        }
        blankSentence = blankSentence.replace(/<\/?em>/g, '');   // 清掉殘留 em

        const wrongs = shuffle(grammar.filter(g => g.t !== item.t))
          .slice(0, 3).map(g => g.t);
        const opts = shuffle([item.t, ...wrongs]);

        questions.push({
          type: 5,
          typeName: '文法形式判斷',
          prompt: '選出最適合填入＿＿的文法',
          display: '<div style="font-size:15px;line-height:1.8">' + highlightBlank(blankSentence) + '</div>' +
            '<div style="font-size:12px;color:var(--tx2);margin-top:4px">(' + ex.z + ')</div>',
          options: opts,
          correctIdx: opts.indexOf(item.t),
          grammar: item,
        });
      });
    }

    // Type 6: 文の組み立て (最多 8 題)
    // 只用能切出 ≥3 片段、且湊得出 4 個「互不相同」排列的句子;湊不出就跳過,絕不重複填同一個錯排
    // (修:原本短句只切 2 段 → 排列只有 2 種 → 用重複的錯排湊滿 4 選項 → 3 個選項一模一樣)
    if (grammar.length >= 4) {
      const t6cands = shuffle(grammar.filter(g => g.eg && g.eg.length > 0));
      let t6count = 0;
      for (const item of t6cands) {
        if (t6count >= 8) break;
        const ex = item.eg[Math.floor(Math.random() * item.eg.length)];
        const sentence = ex.j.replace(/<\/?em>/g, '');
        const fragments = splitSentence(sentence);
        if (fragments.length < 3) continue;
        const correctOrder = fragments.join('');
        const arrangements = [correctOrder];
        for (let i = 0; i < 30 && arrangements.length < 4; i++) {
          const attempt = shuffle(fragments).join('');
          if (!arrangements.includes(attempt)) arrangements.push(attempt);
        }
        if (arrangements.length < 4) continue;   // 湊不出 4 個不同(罕見)→ 跳過
        const shuffledFrags = shuffle(fragments);
        const opts = shuffle(arrangements);
        questions.push({
          type: 6,
          typeName: '文の組み立て',
          prompt: '將以下片段排列成正確的句子',
          display: '<div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px 0">' +
            shuffledFrags.map(f => '<span style="padding:4px 10px;background:var(--bg3);border:1px solid var(--bd);border-radius:6px;font-size:14px">' + f + '</span>').join('') +
            '</div><div style="font-size:12px;color:var(--tx2);margin-top:4px">(' + ex.z + ')</div>',
          options: opts,
          correctIdx: opts.indexOf(correctOrder),
          grammar: item,
        });
        t6count++;
      }
    }

    // Type 7: 短文讀解 (7 questions)
    const levelPassages = PASSAGES.filter(p => p.level === level);
    const extraPassages = PASSAGES.filter(p => {
      const levels = ['n5', 'n4', 'n3', 'n2', 'n1'];
      const li = levels.indexOf(level);
      const pi = levels.indexOf(p.level);
      return Math.abs(li - pi) <= 1 && p.level !== level;
    });
    const passagePool = shuffle([...levelPassages, ...shuffle(extraPassages).slice(0, 3)]);
    const selectedPassages = passagePool.slice(0, Math.min(7, passagePool.length));

    selectedPassages.forEach(p => {
      questions.push({
        type: 7,
        typeName: '短文讀解',
        prompt: '閱讀以下短文，回答問題',
        display: '<div style="background:var(--bg3);padding:12px;border-radius:8px;font-size:14px;line-height:1.8;margin-bottom:10px;white-space:pre-wrap">' + p.text + '</div>' +
          '<div style="font-size:14px;font-weight:600;color:var(--tx)">' + p.q + '</div>',
        options: p.opts,
        correctIdx: p.ans,
      });
    });

    // Fill remaining if needed (ensure 25 total)
    while (questions.length < 25 && grammar.length >= 4) {
      const item = grammar[Math.floor(Math.random() * grammar.length)];
      const wrongs = shuffle(grammar.filter(g => g.t !== item.t)).slice(0, 3).map(g => g.t);
      const opts = shuffle([item.t, ...wrongs]);
      questions.push({
        type: 5,
        typeName: '文法形式判斷',
        prompt: '以下哪個文法的意思是「' + item.ex.substring(0, 15) + '...」？',
        display: '<div style="font-size:14px;line-height:1.8">' + item.ex + '</div>' +
          '<div style="font-size:12px;color:var(--tx2);margin-top:4px">接続：' + item.p + '</div>',
        options: opts,
        correctIdx: opts.indexOf(item.t),
        grammar: item,
      });
    }

    return {
      name: '文法・讀解',
      timeLimit: 25 * 60 * 1000,
      questions: shuffle(questions).slice(0, 25),
    };
  }

  // ── Utility ──
  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlightBlank(s) {
    return s.replace(/＿＿/g, '<span style="display:inline-block;width:60px;border-bottom:2px solid var(--ac2);margin:0 2px">&nbsp;</span>');
  }

  function splitSentence(s) {
    // 切成 3~4 段「等長」片段(重排題用)。等長切保證得到 n 段、且彼此不同(不會出現重複選項)。
    // 太短就回單一片段 → Type 6 會跳過(排列題沒意義)。
    const len = s.length;
    if (len < 9) return [s];
    const n = len >= 18 ? 4 : 3;
    const size = Math.ceil(len / n);
    const parts = [];
    for (let i = 0; i < len; i += size) parts.push(s.substring(i, i + size));
    return parts;
  }

  // ── Section control ──
  function startSection() {
    const section = sections[currentSection];
    currentQ = 0;
    if (!answers[currentSection]) answers[currentSection] = new Array(section.questions.length).fill(null);
    sectionStart = Date.now();
    sectionTimeLimit = section.timeLimit;

    // Show section intro
    showSectionIntro();
  }

  function showSectionIntro() {
    const section = sections[currentSection];
    const box = document.getElementById('quizBox');
    const sectionNum = currentSection + 1;
    const totalSections = sections.length;
    const mins = Math.round(section.timeLimit / 60000);

    box.innerHTML =
      '<div style="text-align:center;padding:20px 0">' +
        `<div style="font-size:12px;color:var(--tx2);margin-bottom:8px">JLPT ${examLevel.toUpperCase()} ${t('me_title')}</div>` +
        `<div style="font-size:32px;font-weight:700;margin:12px 0;color:var(--tx)">${t('me_part_n', { n: sectionNum })}</div>` +
        `<div style="font-size:20px;font-weight:600;color:var(--ac2);margin-bottom:8px">${section.name}</div>` +
        `<div style="font-size:14px;color:var(--tx2);margin-bottom:16px">${t('me_part_info', { n: section.questions.length, m: mins })}</div>` +
        '<div style="background:var(--bg3);border-radius:8px;padding:12px;margin:16px 0;font-size:13px;color:var(--tx2);text-align:left;line-height:1.7">' +
          getQuestionTypeSummary(section) +
        '</div>' +
        `<button class="qstart" onclick="MockExam.startTimer()">${t('me_begin')}</button>` +
        (currentSection > 0 ? '' : `<button class="qclose" onclick="MockExam.close()">${t('me_abandon')}</button>`) +
      '</div>';
  }

  function getQuestionTypeSummary(section) {
    const types = {};
    section.questions.forEach(q => {
      if (!types[q.typeName]) types[q.typeName] = 0;
      types[q.typeName]++;
    });
    return Object.entries(types).map(([name, count]) => '・' + name + '：' + count + ' 題').join('<br>');
  }

  function startTimer() {
    startTime = Date.now();
    renderQuestion();
    timerInterval = setInterval(updateTimer, 1000);
  }

  function updateTimer() {
    const elapsed = Date.now() - startTime;
    const remaining = Math.max(0, sectionTimeLimit - elapsed);
    const timerEl = document.getElementById('meTimer');
    if (timerEl) {
      const m = Math.floor(remaining / 60000);
      const s = Math.floor((remaining % 60000) / 1000);
      timerEl.textContent = m + ':' + (s < 10 ? '0' : '') + s;

      // Warn when < 2 minutes
      if (remaining < 120000) timerEl.style.color = 'var(--wrong-bd)';
      else if (remaining < 300000) timerEl.style.color = 'var(--ok-tx)';
    }

    // Time's up
    if (remaining <= 0) {
      clearInterval(timerInterval);
      timerInterval = null;
      // Auto-submit remaining as wrong
      const section = sections[currentSection];
      for (let i = 0; i < section.questions.length; i++) {
        if (answers[currentSection][i] === null) {
          answers[currentSection][i] = -1; // unanswered
        }
      }
      if (currentSection < sections.length - 1) {
        currentSection++;
        startSection();
      } else {
        showResults();
      }
    }
  }

  // ── Render question ──
  function renderQuestion() {
    const section = sections[currentSection];
    const q = section.questions[currentQ];
    const box = document.getElementById('quizBox');
    const total = section.questions.length;
    const answered = answers[currentSection].filter(a => a !== null).length;

    // Progress bar
    const pct = Math.round((currentQ) / total * 100);

    box.innerHTML =
      // Header
      '<div class="qhd" style="align-items:center">' +
        '<span style="font-weight:600">' + section.name + '</span>' +
        '<span id="meTimer" style="font-weight:700;font-size:15px;font-variant-numeric:tabular-nums">--:--</span>' +
        '<button class="qclose" style="width:auto;margin:0;padding:2px 10px" onclick="MockExam.close()"><i data-ic=x></i></button>' +
      '</div>' +
      // Progress bar
      '<div style="height:4px;background:var(--prog-empty);border-radius:2px;margin-bottom:14px;overflow:hidden">' +
        '<div style="height:100%;width:' + pct + '%;background:var(--ac2);border-radius:2px;transition:width .3s"></div>' +
      '</div>' +
      // Question number & type
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">' +
        '<span style="font-size:13px;color:var(--tx2)">' + (currentQ + 1) + ' / ' + total + '</span>' +
        '<span style="font-size:11px;padding:2px 8px;background:var(--bg3);border-radius:4px;color:var(--tx2)">' + q.typeName + '</span>' +
      '</div>' +
      // Prompt
      '<div style="font-size:14px;font-weight:600;color:var(--tx);margin-bottom:10px">' + q.prompt + '</div>' +
      // Display
      (q.display ? '<div style="margin-bottom:14px">' + q.display + '</div>' : '') +
      // Options
      '<div class="qopts" style="grid-template-columns:1fr">' +
        q.options.map((o, i) =>
          '<button class="qopt me-opt" data-idx="' + i + '" onclick="MockExam.answer(' + i + ')"' +
          (q.isHTML ? ' style="text-align:left;font-size:13px;line-height:1.6"' : '') +
          '>' + (q.isHTML ? o : escapeHTML(o)) + '</button>'
        ).join('') +
      '</div>';

    updateTimer();
  }

  // 詳解生成:單字題→讀音/意思/例句;文法題→接續/語感/例句;讀解題→回到原文找依據。
  // 資料(vocab 的 ex、grammar 的 p/ex/eg)本來就在,組起來就是完整解說,不需另外寫題庫。
  function buildExplain(q) {
    const E = s => escapeHTML(String(s == null ? '' : s));
    const eo = (zh, en) => (typeof enOr === 'function' ? enOr(zh, en) : zh);
    const w = q.word, g = q.grammar;
    let h = '';
    if (w) {
      h += '<b>' + E(w.w) + '</b>';
      if (w.r && w.r !== w.w) h += '（' + E(w.r) + '）';
      if (w.m) h += ' ' + E(typeof cvt === 'function' ? cvt(w.m) : w.m);
      if (w.c) h += ' <span style="color:var(--tx2)">[' + E(w.c) + ']</span>';
      const ex = w.ex || (Array.isArray(w.e) ? w.e[0] : null);
      if (ex && ex.j) {
        // 例句漢字標平假名(用戶 2026-09-22 回饋:例句看不懂漢字怎麼唸)
        const _f = window.furiganaHTMLRich || window.furiganaHTML;
        let _j; try { _j = _f ? _f(ex.j) : E(ex.j); } catch (e) { _j = E(ex.j); }
        h += '<br>' + eo('例:', 'e.g. ') + '<span class="srs-ex-j">' + _j + '</span>' + (ex.z ? '　' + E(typeof cvt === 'function' ? cvt(ex.z) : ex.z) : '');
      }
      return h;
    }
    if (g) {
      h += '<b>' + E(g.t) + '</b>';
      if (g.p) h += '<br>' + eo('接續:', 'Form: ') + E(g.p);
      if (g.ex) h += '<br>' + E(typeof cvt === 'function' ? cvt(g.ex) : g.ex);
      const eg = Array.isArray(g.eg) ? g.eg[0] : null;
      if (eg && eg.j) h += '<br>' + eo('例:', 'e.g. ') + E(String(eg.j).replace(/<[^>]+>/g, '')) + (eg.z ? '　' + E(typeof cvt === 'function' ? cvt(eg.z) : eg.z) : '');
      return h;
    }
    if (q.type === 7) return eo('讀解題:答案的線索就在短文裡,回頭找出對應那句再比對選項。', 'Reading: the clue is in the passage — find the matching line and compare the options.');
    return '';
  }

  function escapeHTML(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ── Answer ──
  function answer(idx) {
    const section = sections[currentSection];
    const q = section.questions[currentQ];
    const correct = idx === q.correctIdx;
    // 朗讀統一(用戶回饋:有的題唸有的不唸):一律唸「正確答案」——單字題唸單字,
    // 其他題唸正確選項(僅當它含日文;讀解的中文選項不唸)
    try {
      if (typeof speak === 'function') {
        if (q.word && q.word.w) speak(q.word.w);
        else {
          const ansTxt = String(q.options[q.correctIdx] || '').replace(/<[^>]+>/g, '').trim();
          if (/[ぁ-ヶ一-龯ァ-ヶー]/.test(ansTxt) && ansTxt.length <= 40) speak(ansTxt);
        }
      }
    } catch (e) {}
    const firstAnswer = answers[currentSection][currentQ] == null || answers[currentSection][currentQ] === -1;
    answers[currentSection][currentQ] = idx;
    if (firstAnswer && typeof Calendar !== 'undefined' && Calendar.logActivity) Calendar.logActivity('quiz');   // 模擬考答題算進今日目標(每題一次)

    // Highlight correct/wrong
    const opts = document.querySelectorAll('.me-opt');
    opts.forEach((b, i) => {
      b.disabled = true;
      b.style.pointerEvents = 'none';
      if (i === q.correctIdx) b.classList.add('qcorrect');
      if (i === idx && !correct) b.classList.add('qwrong');
    });

    // 詳解:單字題用「讀音+意思+例句」,文法題用「接續+語感+例句」——資料本來就有,組起來就是解說
    // (放在計分後、供錯題回顧與逐題檢討共用)
    // eslint-disable-next-line no-inner-declarations
    // (函式宣告在模組底部)

    // SRS record for vocab questions
    if (q.word && typeof SRS !== 'undefined' && SRS.record) {
      SRS.record(examLevel, q.word.w, correct);
    }

    // 本場錯題明細(結果頁回顧;附詳解——用戶回饋:考完要知道為什麼)
    if (!correct) {
      wrongThisExam.push({
        typeName: q.typeName,
        prompt: q.prompt || '',
        display: (q.display || '').replace(/<[^>]+>/g, '').trim(),
        options: (q.options || []).map(o => String(o).replace(/<[^>]+>/g, '').trim()),
        correctIdx: q.correctIdx, userIdx: idx,
        explain: buildExplain(q),
      });
    }
    // 答錯：單字題進生詞本，其他題（文法/讀解）進錯題回顧
    if (!correct && typeof Stats !== 'undefined') {
      if (q.word && Stats.addToNotebook) {
        // 抑制 addToNotebook 的 alert：直接寫 localStorage
        try {
          const nb = JSON.parse(localStorage.getItem('word_notebook')) || [];
          if (!nb.find(x => x.w === q.word.w && x.lv === examLevel)) {
            nb.push({ w: q.word.w, r: q.word.r || q.word.w, m: q.word.m || '', lv: examLevel, added: new Date().toISOString() });
            localStorage.setItem('word_notebook', JSON.stringify(nb));
            if (typeof saveAllCloud === 'function') saveAllCloud();
          }
        } catch(e) {}
      } else if (Stats.addWrongQuestion) {
        const plainDisplay = (q.display || '').replace(/<[^>]+>/g, '').trim();
        const sigSrc = `${q.type}|${q.prompt || ''}|${plainDisplay}|${(q.options || []).join('|')}`;
        let hash = 0; for (let i = 0; i < sigSrc.length; i++) { hash = ((hash << 5) - hash + sigSrc.charCodeAt(i)) | 0; }
        Stats.addWrongQuestion({
          mode: 'mock', id: `${examLevel}-t${q.type}-${(hash>>>0).toString(36)}`,
          level: examLevel, text: plainDisplay, q: q.prompt || q.typeName || '',
          options: q.options, correctIdx: q.correctIdx, userIdx: idx,
        });
      }
    }

    // 停留看對錯(用戶回饋:答錯直接跳走看不清),按「下一題」才前進
    const isLastQ = currentQ >= section.questions.length - 1;
    const isLastSection = currentSection >= sections.length - 1;
    const nextLabel = isLastQ ? (isLastSection ? (typeof enOr === 'function' ? enOr('看結果 →', 'See results →') : '看結果 →') : (typeof enOr === 'function' ? enOr('下一部分 →', 'Next section →') : '下一部分 →')) : (typeof enOr === 'function' ? enOr('下一題 →', 'Next →') : '下一題 →');
    const optsBox = document.querySelector('#quizBox .qopts');
    if (optsBox) {
      const btn = document.createElement('button');
      btn.className = 'qstart';
      btn.style.cssText = 'margin-top:12px';
      btn.textContent = nextLabel;
      btn.onclick = () => nextQ();
      optsBox.insertAdjacentElement('afterend', btn);
      try { btn.focus(); } catch (e) {}
    } else {
      setTimeout(nextQ, correct ? 400 : 900);   // 保險:找不到容器就照舊自動跳
    }
  }

  function nextQ() {
    const section = sections[currentSection];
    currentQ++;
    if (currentQ >= section.questions.length) {
      // Section done
      clearInterval(timerInterval);
      timerInterval = null;
      if (currentSection < sections.length - 1) {
        currentSection++;
        startSection();
      } else {
        showResults();
      }
    } else {
      renderQuestion();
    }
  }

  // ── Results ──
  function showResults() {
    clearInterval(timerInterval);
    timerInterval = null;

    // ToolQuota:標記該等級已完成 1 套(免費版 lifetime 限額用)
    if (typeof window.ToolQuota !== 'undefined' && typeof examLevel === 'string') {
      try { window.ToolQuota.markMockCompleted(examLevel); } catch (e) {}
    }

    const totalTime = Date.now() - sectionStart; // approximate
    const sectionResults = sections.map((section, si) => {
      let correct = 0;
      let unanswered = 0;
      const typeScores = {};
      section.questions.forEach((q, qi) => {
        const ans = answers[si] ? answers[si][qi] : null;
        const isCorrect = ans === q.correctIdx;
        if (isCorrect) correct++;
        if (ans === null || ans === -1) unanswered++;
        const tn = q.typeName;
        if (!typeScores[tn]) typeScores[tn] = { correct: 0, total: 0 };
        typeScores[tn].total++;
        if (isCorrect) typeScores[tn].correct++;
      });
      return {
        name: section.name,
        correct,
        total: section.questions.length,
        unanswered,
        typeScores,
      };
    });

    const totalScore = sectionResults.reduce((a, s) => a + s.correct, 0);
    const totalQuestions = sectionResults.reduce((a, s) => a + s.total, 0);
    const totalPct = Math.round(totalScore / totalQuestions * 100);
    try { if (window.RatePrompt && totalPct >= 80) RatePrompt.moment('result_80'); } catch (e) {}   // 開心時刻 → 評分提醒(rate-prompt.js 自己延遲+判資格)
    const passed = totalPct >= 60;

    // Also check per-section pass (JLPT requires each section >= baseline)
    const sectionPass = sectionResults.every(s => (s.correct / s.total) >= 0.3);
    const finalPass = passed && sectionPass;

    // Calculate total elapsed time
    const totalElapsed = Date.now() - (examStartTime || Date.now());
    const mins = Math.floor(totalElapsed / 60000);
    const secs = Math.floor((totalElapsed % 60000) / 1000);
    const timeStr = mins + ':' + (secs < 10 ? '0' : '') + secs;

    // 各題型 [答對, 總數](弱點分析用;同題型跨兩個部分的話加總)
    const examTypes = {};
    sectionResults.forEach(sr => Object.entries(sr.typeScores).forEach(([tn, sc]) => { const e = examTypes[tn] || (examTypes[tn] = [0, 0]); e[0] += sc.correct; e[1] += sc.total; }));

    // Save to history
    saveHistory({
      date: new Date().toISOString(),
      level: examLevel,
      totalScore,
      totalQuestions,
      sections: sectionResults.map(s => ({ name: s.name, correct: s.correct, total: s.total })),
      types: examTypes,   // {題型:[答對,總數]}:弱點分析的「近幾次平均」用
      timeUsed: timeStr,
      passed: finalPass,
    });

    // Telemetry: lets us tweet "X users completed N3 mock this week".
    try { if (typeof gtag === 'function') gtag('event', 'mock_complete', { level: examLevel, score: totalScore, total: totalQuestions, passed: finalPass }); } catch (e) {}

    // Find weak areas
    const weakAreas = [];
    sectionResults.forEach(sr => {
      Object.entries(sr.typeScores).forEach(([type, score]) => {
        if (score.total >= 2 && (score.correct / score.total) < 0.5) {
          weakAreas.push(type);
        }
      });
    });

    // Build result HTML
    const box = document.getElementById('quizBox');
    let html = '<div style="text-align:center;padding:8px 0">' +
      '<div style="font-size:12px;color:var(--tx2)">JLPT ' + examLevel.toUpperCase() + ' 模擬考結果</div>' +
      '<div class="qscore ' + (totalPct >= 80 ? 'good' : totalPct >= 60 ? 'ok' : 'bad') + '" style="font-size:40px">' +
        totalScore + ' / ' + totalQuestions +
      '</div>' +
      '<div style="font-size:14px;color:var(--tx2);margin-bottom:16px">' + totalPct + '%</div>' +
      '</div>';

    // Section breakdown
    html += '<div style="border:1px solid var(--bd);border-radius:8px;overflow:hidden;margin-bottom:14px">';
    sectionResults.forEach(sr => {
      const pct = Math.round(sr.correct / sr.total * 100);
      html += '<div style="display:flex;justify-content:space-between;padding:10px 14px;border-bottom:1px solid var(--bd);font-size:14px">' +
        '<span style="color:var(--tx)">' + sr.name + '</span>' +
        '<span style="font-weight:600;color:' + (pct >= 60 ? 'var(--correct-tx)' : 'var(--wrong-tx)') + '">' + sr.correct + '/' + sr.total + ' (' + pct + '%)</span>' +
      '</div>';
    });
    html += '<div style="display:flex;justify-content:space-between;padding:10px 14px;font-size:14px;background:var(--bg3)">' +
      `<span style="font-weight:600;color:var(--tx)">${t('me_time')}</span>` +
      `<span style="color:var(--tx2)">${timeStr}</span>` +
    '</div>';
    html += '</div>';

    html += '<div style="text-align:center;padding:12px;border-radius:8px;margin-bottom:14px;' +
      (finalPass
        ? 'background:var(--correct-bg);color:var(--correct-tx);border:1px solid var(--correct-bd)'
        : 'background:var(--wrong-bg);color:var(--wrong-tx);border:1px solid var(--wrong-bd)') +
      '">' +
      `<div style="font-size:20px;font-weight:700">${finalPass ? t('me_passed') : t('me_failed')}</div>` +
      `<div style="font-size:12px;margin-top:4px">${t('me_pass_criteria')}</div>` +
    '</div>';

    if (weakAreas.length) {
      html += '<div style="background:var(--note-bg);color:var(--note-tx);padding:10px 14px;border-radius:8px;margin-bottom:14px;font-size:13px">' +
        `<div style="font-weight:600;margin-bottom:4px">${t('me_weak_areas')}</div>` +
        weakAreas.map(w => '・' + w).join('<br>') +
      '</div>';
    }

    html += `<div style="margin-bottom:14px"><div style="font-size:12px;color:var(--tx2);font-weight:600;margin-bottom:6px">${t('me_type_scores')}</div>`;
    sectionResults.forEach(sr => {
      Object.entries(sr.typeScores).forEach(([type, score]) => {
        const p = Math.round(score.correct / score.total * 100);
        html += '<div style="display:flex;justify-content:space-between;font-size:12px;padding:3px 0;color:var(--tx)">' +
          '<span>' + type + '</span>' +
          '<span style="color:' + (p >= 60 ? 'var(--correct-tx)' : p >= 40 ? 'var(--ok-tx)' : 'var(--wrong-tx)') + '">' +
            score.correct + '/' + score.total + ' (' + p + '%)</span>' +
        '</div>';
      });
    });
    html += '</div>';

    // 弱點分析 + 分數曲線(Premium;免費是鎖住的示意畫面)。上面的分數、各題型得分、下面的錯題回顧免費照舊
    html += analysisHtml(examTypes, examLevel);

    // 本場錯題回顧(用戶回饋:考完不知道錯在哪)
    // ※ 詳解由 buildExplain() 生成,見檔案下方
    if (wrongThisExam.length) {
      const eo = (zh, en) => (typeof enOr === 'function' ? enOr(zh, en) : zh);
      html += '<details style="margin-bottom:14px;border:1px solid var(--bd);border-radius:8px;padding:10px 14px">' +
        '<summary style="cursor:pointer;font-size:13px;font-weight:700;color:var(--tx)">' + eo('本場錯題回顧', 'Wrong answers this exam') + '(' + wrongThisExam.length + ')</summary>';
      wrongThisExam.forEach(w => {
        html += '<div style="border-top:1px solid var(--bd);padding:10px 0;font-size:13px">' +
          '<div style="font-size:11px;color:var(--tx2)">' + escapeHTML(w.typeName || '') + '</div>' +
          (w.prompt ? '<div style="font-weight:600;margin:2px 0">' + escapeHTML(w.prompt) + '</div>' : '') +
          (w.display ? '<div style="color:var(--tx);margin:2px 0;line-height:1.6">' + escapeHTML(w.display) + '</div>' : '') +
          '<div style="color:var(--wrong-tx)">✗ ' + eo('你的答案:', 'Your answer: ') + escapeHTML(w.options[w.userIdx] || '-') + '</div>' +
          '<div style="color:var(--correct-tx)">✓ ' + eo('正解:', 'Correct: ') + escapeHTML(w.options[w.correctIdx] || '-') + '</div>' +
          (w.explain ? '<div style="margin-top:6px;padding:8px 10px;background:var(--bg3);border-radius:8px;font-size:12.5px;line-height:1.75;color:var(--tx)">' + w.explain + '</div>' : '') +
        '</div>';
      });
      html += '<div style="border-top:1px solid var(--bd);padding-top:8px;font-size:11.5px;color:var(--tx2)">' + eo('錯的單字已自動加入生詞本;文法/讀解錯題收在「我的 → 學習統計 → 錯題回顧」。', 'Missed words go to your notebook; grammar/reading mistakes are saved under Me → Stats → Wrong answers.') + '</div>' +
      '</details>';
    }

    // Actions
    html += '<div class="qactions me-actions">' +
      `<button class="qstart" onclick="MockExam.shareCard('${examLevel}',${totalScore},${totalQuestions},${totalPct},${finalPass ? 1 : 0},'${timeStr}')"><i data-ic=camera></i> 分享成績卡</button>` +
      `<button class="qstart" onclick="MockExam.beginExam()">${t('me_retry')}</button>` +
      `<button class="qclose" onclick="MockExam.close()">${t('me_back')}</button>` +
    '</div>';

    box.innerHTML = html + (window.StayTWCard ? StayTWCard.completionHtml('mock') : '');
  }

  // ── 弱點分析 + 分數曲線(2026-12-15「考試護城河」B)──
  // 免費:分數、各題型得分、錯題清單照舊。Premium:各題型錯誤率由高到低、標出最弱的 3 類、歷次分數曲線。
  // 免費用戶看到的是模糊的示意畫面(假資料,不是他的)＋升級入口。文字自帶七語,整塊 data-nolang。
  const MA_TX = {
    'zh-TW': { title: '弱點分析', sub: '這次各題型的錯誤率，由高到低', top: '標數字的是最弱的 3 類，先補這幾個', none: '這次每一類都沒有錯，沒有明顯弱點', err: '錯 {p}%', avg: '近 {n} 次平均 {p}%', curve: '分數曲線', curveSub: '{lv} 最近 {n} 次模擬考的得分率，虛線是 60% 及格線', need: '同一級再考一次，就會出現分數曲線', lockT: '弱點分析和分數曲線是 Premium 功能', lockS: '看每種題型的錯誤率、最弱的 3 類，還有每次模考的分數變化', btn: '看 Premium', sample: '示意畫面', gV: '單字', gG: '文法', gR: '讀解' },
    en: { title: 'Weak-spot analysis', sub: 'Error rate by question type this exam, highest first', top: 'The numbered ones are your 3 weakest — fix these first', none: 'No mistakes in any type this time', err: '{p}% wrong', avg: 'avg {p}% over last {n}', curve: 'Score trend', curveSub: 'Your last {n} {lv} mock exams; the dashed line is the 60% pass mark', need: 'Take one more mock at this level to see your score trend', lockT: 'Weak-spot analysis and score trend are Premium', lockS: 'See the error rate of each question type, your 3 weakest, and how your mock scores change', btn: 'See Premium', sample: 'Sample', gV: 'Vocabulary', gG: 'Grammar', gR: 'Reading' },
    ko: { title: '약점 분석', sub: '이번 시험의 유형별 오답률(높은 순)', top: '숫자가 붙은 유형이 가장 약한 3가지예요. 여기부터 보완하세요', none: '이번에는 모든 유형에서 틀린 문제가 없어요', err: '오답 {p}%', avg: '최근 {n}회 평균 {p}%', curve: '점수 추이', curveSub: '{lv} 최근 {n}회 모의고사 정답률, 점선은 합격선 60%', need: '같은 레벨을 한 번 더 보면 점수 추이가 나타나요', lockT: '약점 분석과 점수 추이는 Premium 기능이에요', lockS: '유형별 오답률, 가장 약한 3가지, 모의고사 점수 변화를 볼 수 있어요', btn: 'Premium 보기', sample: '예시 화면', gV: '어휘', gG: '문법', gR: '독해' },
    vi: { title: 'Phân tích điểm yếu', sub: 'Tỷ lệ sai theo dạng câu hỏi lần này, từ cao đến thấp', top: 'Các dạng có đánh số là 3 dạng yếu nhất, hãy ôn trước', none: 'Lần này không sai dạng nào', err: 'Sai {p}%', avg: 'TB {n} lần gần đây {p}%', curve: 'Biểu đồ điểm', curveSub: 'Tỷ lệ đúng của {n} lần thi thử {lv} gần nhất, đường nét đứt là mức đỗ 60%', need: 'Thi thử thêm một lần cùng cấp độ để xem biểu đồ điểm', lockT: 'Phân tích điểm yếu và biểu đồ điểm là tính năng Premium', lockS: 'Xem tỷ lệ sai của từng dạng câu hỏi, 3 dạng yếu nhất và điểm thi thử thay đổi thế nào', btn: 'Xem Premium', sample: 'Hình minh họa', gV: 'Từ vựng', gG: 'Ngữ pháp', gR: 'Đọc hiểu' },
    id: { title: 'Analisis kelemahan', sub: 'Tingkat salah per jenis soal kali ini, dari yang tertinggi', top: 'Yang bernomor adalah 3 jenis terlemah, perbaiki ini dulu', none: 'Kali ini tidak ada jenis soal yang salah', err: 'Salah {p}%', avg: 'rata-rata {n} terakhir {p}%', curve: 'Grafik nilai', curveSub: 'Persentase benar {n} tryout {lv} terakhir, garis putus-putus adalah batas lulus 60%', need: 'Kerjakan satu tryout lagi di level ini untuk melihat grafik nilai', lockT: 'Analisis kelemahan dan grafik nilai adalah fitur Premium', lockS: 'Lihat tingkat salah tiap jenis soal, 3 jenis terlemah, dan perubahan nilai tryout', btn: 'Lihat Premium', sample: 'Contoh tampilan', gV: 'Kosakata', gG: 'Tata bahasa', gR: 'Membaca' },
    th: { title: 'วิเคราะห์จุดอ่อน', sub: 'อัตราตอบผิดแยกตามประเภทข้อสอบครั้งนี้ เรียงจากมากไปน้อย', top: 'ประเภทที่มีตัวเลขคือ 3 จุดที่อ่อนที่สุด ควรทบทวนก่อน', none: 'ครั้งนี้ไม่มีประเภทไหนตอบผิดเลย', err: 'ผิด {p}%', avg: 'เฉลี่ย {n} ครั้งล่าสุด {p}%', curve: 'กราฟคะแนน', curveSub: 'อัตราตอบถูกของข้อสอบจำลอง {lv} {n} ครั้งล่าสุด เส้นประคือเกณฑ์ผ่าน 60%', need: 'ทำข้อสอบจำลองระดับเดิมอีกหนึ่งครั้งเพื่อดูกราฟคะแนน', lockT: 'วิเคราะห์จุดอ่อนและกราฟคะแนนเป็นฟีเจอร์ Premium', lockS: 'ดูอัตราตอบผิดของแต่ละประเภท 3 จุดที่อ่อนที่สุด และคะแนนข้อสอบจำลองที่เปลี่ยนไป', btn: 'ดู Premium', sample: 'ภาพตัวอย่าง', gV: 'คำศัพท์', gG: 'ไวยากรณ์', gR: 'การอ่าน' },
  };
  function maT(k, v) {
    let l = 'zh-TW'; try { l = (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : (localStorage.getItem('ui_lang') || 'zh-TW'); } catch (e) {}
    let s = (MA_TX[l] || MA_TX['zh-TW'])[k]; if (s == null) s = MA_TX['zh-TW'][k] || '';
    if (l === 'zh-CN') { try { if (typeof cvt === 'function') s = cvt(s); } catch (e) {} }
    return s.replace(/\{(\w+)\}/g, (m, x) => (v && v[x] != null ? v[x] : ''));
  }
  // 題型 → 大類(這套模考沒有聽力)
  const MA_GROUP = { '漢字讀音': 'gV', '言い換え': 'gV', '中→日': 'gV', '文法形式判斷': 'gG', '文の組み立て': 'gG', '短文讀解': 'gR' };
  const MA_EN = { '漢字讀音': 'Kanji reading', '言い換え': 'Paraphrase', '中→日': 'Meaning → Japanese', '文法形式判斷': 'Grammar form', '文の組み立て': 'Sentence order', '短文讀解': 'Short reading' };
  function maTypeName(n) { try { return (typeof enOr === 'function') ? enOr(n, MA_EN[n] || n) : n; } catch (e) { return n; } }
  function maPremium() { try { return !!(window.ToolQuota && ((ToolQuota.isPremium && ToolQuota.isPremium()) || (ToolQuota.shouldGate && !ToolQuota.shouldGate()))); } catch (e) { return false; } }   // 同 path.js premium()
  function maPlans() {
    try { if (typeof gtag === 'function') gtag('event', 'mock_analysis_upsell'); } catch (e) {}
    try { if (window.ToolQuota && ToolQuota.goToPlans) { ToolQuota.goToPlans(); return; } } catch (e) {}
    location.href = 'pricing.html';
  }
  function maCss() {
    if (document.getElementById('mockAnalysisCss')) return;
    const st = document.createElement('style'); st.id = 'mockAnalysisCss';
    st.textContent = [
      '.ma{position:relative;margin:0 0 14px;padding:14px 12px;border:1px solid var(--bd);border-radius:14px;background:var(--bg2);text-align:left;color:var(--tx)}',
      '.ma-h{display:flex;align-items:center;gap:7px;font-size:14px;font-weight:800}.ma-h i{color:var(--ac);flex:none}',
      '.ma-sub{margin-top:5px;font-size:12px;line-height:1.55;color:var(--tx2)}',
      '.ma-groups{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:13px}',
      '.ma-g{padding:10px 4px;border-radius:12px;background:var(--bg3);text-align:center;min-width:0}.ma-g b{display:block;font-size:16px;font-variant-numeric:tabular-nums}.ma-g span{display:block;margin-top:3px;font-size:11.5px;color:var(--tx2);overflow-wrap:anywhere}',
      '.ma-rows{margin-top:6px}',
      '.ma-row{display:grid;grid-template-columns:22px minmax(0,1fr) auto;align-items:center;gap:6px 9px;padding:11px 0;border-bottom:1px solid var(--bd)}.ma-row:last-child{border-bottom:0}',
      '.ma-rk{width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;background:var(--bg3);color:var(--tx3)}',
      '.ma-rk:empty{background:none}',
      '.ma-row.weak .ma-rk{background:var(--wrong-bg,#fee2e2);color:var(--wrong-tx,#b91c1c)}',
      '.ma-n{font-size:13px;font-weight:700;min-width:0;overflow-wrap:anywhere}.ma-avg{grid-column:2 / -1;font-size:11px;color:var(--tx3)}',
      '.ma-p{font-size:13px;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--tx2)}.ma-row.weak .ma-p{color:var(--wrong-tx,#b91c1c)}',
      '.ma-bar{grid-column:2 / -1;display:block;height:6px;border-radius:99px;background:var(--bd);overflow:hidden}.ma-bar b{display:block;height:100%;border-radius:99px;background:var(--tx3)}.ma-row.weak .ma-bar b{background:var(--wrong-bd,#ef4444)}',
      '.ma-tip{margin-top:10px;font-size:12px;line-height:1.55;color:var(--tx2)}',
      '.ma-sep{margin:16px 0 0;padding-top:14px;border-top:1px solid var(--bd)}',
      '.ma-chart{display:block;width:100%;height:auto;margin-top:10px}',
      '.ma-chart text{font-size:10.5px;fill:var(--tx3);font-family:inherit}.ma-chart .ma-last{font-size:11px;font-weight:800;fill:var(--ac)}',
      '.ma-blur{filter:blur(5px);opacity:.75;pointer-events:none;user-select:none}',
      '.ma-lock{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:16px;border-radius:14px;text-align:center;background:color-mix(in srgb,var(--bg2) 62%,transparent)}',
      '.ma-lock-ic{width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(var(--ac-rgb),.14);color:var(--ac);font-size:19px}',
      '.ma-lock b{font-size:14.5px;line-height:1.45}.ma-lock span{font-size:12.5px;line-height:1.6;color:var(--tx2);max-width:300px}',
      '.ma-lock button{margin-top:6px;padding:11px 22px;border:0;border-radius:99px;background:var(--ac);color:#fff;font:inherit;font-size:14px;font-weight:800;cursor:pointer}',
      // 結果頁三顆按鈕:原本硬排一列,窄螢幕或放大字級會被擠成一個字一行 → 那兩種情況改成一顆一排(一般寬度照舊三顆一排)
      '@media (max-width:380px){.me-actions{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}.me-actions .qstart,.me-actions .qclose{min-width:0;margin:0}}',
      'html[data-fs="large"] .me-actions,html[data-fs="xlarge"] .me-actions{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}html[data-fs="large"] .me-actions>button,html[data-fs="xlarge"] .me-actions>button{min-width:0;margin:0}',
      '.ma-sample{position:absolute;top:10px;right:12px;font-size:10.5px;color:var(--tx3)}',
    ].join('\n');
    document.head.appendChild(st);
  }
  // types:{題型:[答對,總數]}。回傳依錯誤率高→低排好的列,weak=最弱 3 類(要真的有錯才算)
  function maRows(types) {
    const rows = Object.keys(types || {}).map(n => { const c = types[n][0] || 0, tt = types[n][1] || 0; return { n, c, t: tt, err: tt ? Math.round((tt - c) / tt * 100) : 0 }; }).filter(r => r.t > 0);
    rows.sort((a, b) => b.err - a.err || b.t - a.t);
    rows.forEach((r, i) => { r.weak = i < 3 && r.err > 0; });
    return rows;
  }
  function maAvg(level, name) {   // 同一級最近 5 次(有題型紀錄的)這個題型的平均錯誤率
    const hs = getHistory().filter(h => h && h.level === level && h.types && h.types[name]).slice(-5);
    if (hs.length < 2) return null;
    let c = 0, tt = 0; hs.forEach(h => { c += h.types[name][0] || 0; tt += h.types[name][1] || 0; });
    return tt ? { n: hs.length, p: Math.round((tt - c) / tt * 100) } : null;
  }
  function maAnalysisHtml(types, level, withAvg) {
    const rows = maRows(types);
    const g = { gV: [0, 0], gG: [0, 0], gR: [0, 0] };
    rows.forEach(r => { const k = MA_GROUP[r.n]; if (k) { g[k][0] += r.t - r.c; g[k][1] += r.t; } });
    const groups = Object.keys(g).filter(k => g[k][1] > 0).map(k => '<div class="ma-g"><b>' + Math.round(g[k][0] / g[k][1] * 100) + '%</b><span>' + maT(k) + '</span></div>').join('');
    const anyWeak = rows.some(r => r.weak);
    return '<div class="ma-h"><i data-ic=target></i>' + maT('title') + '</div><div class="ma-sub">' + maT('sub') + '</div>'
      + (groups ? '<div class="ma-groups">' + groups + '</div>' : '')
      + '<div class="ma-rows">' + rows.map((r, i) => {
        const a = withAvg ? maAvg(level, r.n) : null;
        return '<div class="ma-row' + (r.weak ? ' weak' : '') + '"><span class="ma-rk">' + (r.weak ? (i + 1) : '') + '</span>'
          + '<span class="ma-n">' + escapeHTML(maTypeName(r.n)) + '</span>'
          + '<span class="ma-p">' + maT('err', { p: r.err }) + '</span>'
          + (a ? '<span class="ma-avg">' + maT('avg', a) + '</span>' : '')
          + '<i class="ma-bar"><b style="width:' + r.err + '%"></b></i></div>';
      }).join('') + '</div>'
      + '<div class="ma-tip">' + (anyWeak ? maT('top') : maT('none')) + '</div>';
  }
  // 分數曲線:純 SVG,點=每次的得分率,虛線=60% 及格線
  function maChartSvg(pts) {
    const W = 280, H = 150, L = 26, R = 40, T = 14, B = 24, n = pts.length;
    const x = i => L + (n === 1 ? (W - L - R) / 2 : (W - L - R) * i / (n - 1));
    const y = p => T + (H - T - B) * (1 - Math.max(0, Math.min(100, p)) / 100);
    let h = '<svg class="ma-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img">';
    [0, 50, 100].forEach(v => { h += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--bd)" stroke-width="1"/><text x="' + (L - 5) + '" y="' + (y(v) + 3.5) + '" text-anchor="end">' + v + '</text>'; });
    h += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(60) + '" y2="' + y(60) + '" stroke="var(--tx3)" stroke-width="1" stroke-dasharray="4 4"/>';
    h += '<polyline fill="none" stroke="var(--ac)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="' + pts.map((p, i) => x(i).toFixed(1) + ',' + y(p.pct).toFixed(1)).join(' ') + '"/>';
    pts.forEach((p, i) => { h += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.pct).toFixed(1) + '" r="' + (i === n - 1 ? 4.5 : 3.5) + '" fill="' + (i === n - 1 ? 'var(--ac)' : 'var(--bg2)') + '" stroke="var(--ac)" stroke-width="2"/>'; });
    const last = pts[n - 1];
    h += '<text class="ma-last" x="' + (x(n - 1) + 8).toFixed(1) + '" y="' + (y(last.pct) + 4).toFixed(1) + '">' + last.pct + '%</text>';
    h += '<text x="' + x(0).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="start">' + pts[0].label + '</text>';
    if (n > 1) h += '<text x="' + x(n - 1).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="end">' + last.label + '</text>';
    return h + '</svg>';
  }
  function maCurvePts(level) {
    return getHistory().filter(h => h && h.level === level && h.totalQuestions > 0).slice(-10).map(h => {
      const d = new Date(h.date);
      return { pct: Math.round(h.totalScore / h.totalQuestions * 100), label: isNaN(d.getTime()) ? '' : (d.getMonth() + 1) + '/' + d.getDate() };
    });
  }
  function maCurveHtml(level, pts) {
    return '<div class="ma-h"><i data-ic=chart></i>' + maT('curve') + '</div>'
      + (pts.length >= 2 ? '<div class="ma-sub">' + maT('curveSub', { lv: level.toUpperCase(), n: pts.length }) + '</div>' + maChartSvg(pts)
        : '<div class="ma-sub">' + maT('need') + '</div>');
  }
  const MA_SAMPLE_TYPES = { '漢字讀音': [7, 11], '文法形式判斷': [4, 10], '短文讀解': [5, 7] };   // 示意畫面放三列就好(鎖頭那塊不要太長)
  const MA_SAMPLE_PTS = [{ pct: 48, label: '' }, { pct: 55, label: '' }, { pct: 52, label: '' }, { pct: 64, label: '' }, { pct: 71, label: '' }];
  function maLockHtml(inner) {
    return '<div class="ma" data-nolang><div class="ma-blur" aria-hidden="true">' + inner + '</div><span class="ma-sample">' + maT('sample') + '</span>'
      + '<div class="ma-lock"><span class="ma-lock-ic"><i data-ic=lock></i></span><b>' + maT('lockT') + '</b><span>' + maT('lockS') + '</span>'
      + '<button type="button" onclick="MockExam.plans()">' + maT('btn') + ' ›</button></div></div>';
  }
  /** 結果頁:弱點分析 + 分數曲線。types = 這一場的 {題型:[答對,總數]} */
  function analysisHtml(types, level) {
    maCss();
    if (!maPremium()) return maLockHtml(maAnalysisHtml(MA_SAMPLE_TYPES, level, false) + '<div class="ma-sep">' + maCurveHtml(level, MA_SAMPLE_PTS) + '</div>');
    return '<div class="ma" data-nolang>' + maAnalysisHtml(types, level, true) + '<div class="ma-sep">' + maCurveHtml(level, maCurvePts(level)) + '</div></div>';
  }
  /** 開始頁:最近考的那一級有 2 次以上紀錄才放分數曲線(免費是鎖住的示意圖) */
  function startCurveHtml(history) {
    if (!history.length) return '';
    const level = history[history.length - 1].level, pts = maCurvePts(level);
    if (pts.length < 2) return '';
    maCss();
    if (!maPremium()) return '<div style="margin-top:14px">' + maLockHtml(maCurveHtml(level, MA_SAMPLE_PTS)) + '</div>';
    return '<div style="margin-top:14px"><div class="ma" data-nolang style="margin-bottom:0">' + maCurveHtml(level, pts) + '</div></div>';
  }

  // ── History ──
  function getHistory() {
    try { return JSON.parse(localStorage.getItem('mock_exam_history')) || []; }
    catch (e) { return []; }
  }

  function saveHistory(result) {
    let h = getHistory();
    h.push(result);
    // 同 date 去重+只留最近 200 筆(app.html capExamHistory;雲端合併同一套規則,見 2026-10-31 翻倍事故)
    if (typeof window.capExamHistory === 'function') h = window.capExamHistory(h);
    else if (h.length > 200) h.splice(0, h.length - 200);
    localStorage.setItem('mock_exam_history', JSON.stringify(h));
  }

  // ── Share card ──
  // 1080×1080 canvas (Instagram/Threads-friendly square). Renders branded result PNG,
  // pushes via Web Share API on mobile, falls back to download elsewhere.
  function shareCard(level, score, total, pct, passedFlag, timeStr) {
    const passed = !!passedFlag;
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1080;
    const ctx = canvas.getContext('2d');

    // Background — 和紙 cream like home.html
    ctx.fillStyle = '#FAF8F3'; ctx.fillRect(0, 0, 1080, 1080);
    // 朱印 accent line
    ctx.fillStyle = '#B8362A'; ctx.fillRect(72, 80, 80, 6);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    // Eyebrow
    ctx.fillStyle = '#B8362A';
    ctx.font = '600 28px -apple-system, "Hiragino Sans", "PingFang TC", sans-serif';
    ctx.fillText('JLPT MOCK · 模擬考結果', 540, 180);

    // Level + meta
    ctx.fillStyle = '#1C1C1E';
    ctx.font = 'bold 56px "Hiragino Mincho ProN", "Songti TC", serif';
    ctx.fillText(level.toUpperCase() + ' 模擬考', 540, 260);

    // Score (huge)
    ctx.fillStyle = passed ? '#1C7F3F' : '#B8362A';
    ctx.font = 'bold 200px "Hiragino Mincho ProN", "Songti TC", serif';
    ctx.fillText(score + ' / ' + total, 540, 540);

    // Percentage
    ctx.fillStyle = '#1C1C1E';
    ctx.font = '600 64px -apple-system, "Hiragino Sans", "PingFang TC", sans-serif';
    ctx.fillText(pct + '%', 540, 630);

    // Pass / fail badge
    // canvas fillText 只吃純文字:別放 <i data-ic> 標籤(會原樣印出),用文字符號
    const badgeText = passed ? '✓ 達標' : '繼續加油!';
    ctx.fillStyle = passed ? '#1C7F3F' : '#B8362A';
    ctx.font = 'bold 48px -apple-system, "Hiragino Sans", "PingFang TC", sans-serif';
    ctx.fillText(badgeText, 540, 740);

    // Time
    ctx.fillStyle = '#6A6A6A';
    ctx.font = '28px -apple-system, "Hiragino Sans", "PingFang TC", sans-serif';
    ctx.fillText('用時 ' + timeStr, 540, 800);

    // Divider
    ctx.fillStyle = '#DDD5C0';
    ctx.fillRect(360, 870, 360, 1);

    // Brand
    ctx.fillStyle = '#1C1C1E';
    ctx.font = 'bold 36px "Hiragino Mincho ProN", "Songti TC", serif';
    ctx.fillText('StayJP', 540, 940);

    ctx.fillStyle = '#6A6A6A';
    ctx.font = '24px -apple-system, "Hiragino Sans", "PingFang TC", sans-serif';
    ctx.fillText('stayjp.study · 免費 JLPT N5~N1 備考工具', 540, 980);

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const filename = `stayjp-${level.toUpperCase()}-${score}-${total}.png`;
      const file = new File([blob], filename, { type: 'image/png' });

      // Telemetry
      try { if (typeof gtag === 'function') gtag('event', 'share_card_generated', { level, score, total, passed }); } catch (e) {}

      // Mobile native share if available
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `我在 StayJP ${level.toUpperCase()} 模擬考`,
            text: `我在 StayJP ${level.toUpperCase()} 模擬考拿了 ${score}/${total} ${passed ? '達標！' : '繼續加油！'} stayjp.study`,
          });
          return;
        } catch (e) { /* user cancelled or share failed — fall through to download */ }
      }
      // Desktop / unsupported → download
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }, 'image/png');
  }

  // ── Close ──
  function close() {
    clearInterval(timerInterval);
    timerInterval = null;
    document.getElementById('quizBg').classList.remove('show');
    try { if (window.NavBack) NavBack.back(); } catch (e) {}   // 從「日語從頭學」點進來 → 關掉回那張清單
  }

  return { start, beginExam, startTimer, answer, close, shareCard, plans: maPlans };
})();
