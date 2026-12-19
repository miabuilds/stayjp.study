// ========== i18n — 繁中(預設) / 简中 / English / 한국어 / Tiếng Việt / Bahasa Indonesia / ไทย ==========
// 架構(2026-10 多語化):
//   zh-TW 是正本;zh-CN 用 OpenCC 即時轉;其餘語言都走同一條「外語層」:
//   ① 字典 t(key)      → zh-TW/zh-CN/en 內建在這檔;ko/vi/id/th 在 lang/<code>.js(window.__L10N[code].dict),本檔依 ui_lang 同步載入
//   ② UI 對照 pick(zh,en) → 硬編字串用 I18n.pick(繁中, 英文):en 回英文;ko 等查 __L10N[code].ui[繁中],查不到退英文
//   ③ translate-layer.js  → 渲染後把殘留的繁中 DOM 文字換成目標語(en 用 ui-map.js,其他用 __L10N[code].ui)
//   ④ 內容疊層           → content-<code>.js / reading-listening-<code>.js / jlpt-questions-<code>.js … 由各頁按需載入
//   新增語言:LANGS 加一列 + 跑 scripts/gen-l10n.mjs all <code> && build <code> 即可。
const I18n = (() => {
  const LANG_KEY = 'ui_lang';
  // 語言登錄表(順序 = 選單順序)。label 用該語言自己的寫法。
  const LANGS = [
    { code: 'zh-TW', label: '繁體', name: '繁體中文' },
    { code: 'zh-CN', label: '简体', name: '简体中文' },
    { code: 'en', label: 'EN', name: 'English' },
    { code: 'ko', label: '한국어', name: '한국어' },
    { code: 'vi', label: 'Tiếng Việt', name: 'Tiếng Việt' },
    { code: 'id', label: 'Indonesia', name: 'Bahasa Indonesia' },
    { code: 'th', label: 'ไทย', name: 'ภาษาไทย' },
  ];
  const CODES = LANGS.map(l => l.code);
  const FOREIGN = CODES.filter(c => c.indexOf('zh') !== 0);   // 非中文 = 走外語層
  const PACKED = FOREIGN.filter(c => c !== 'en');              // 字典在 lang/<code>.js 的語言

  // 首次造訪(localStorage 尚無 ui_lang)→ 依系統語言決定:簡體→zh-CN、繁體/其他→zh-TW。
  // 偵測後「寫回 localStorage」,這樣 App 端 bridge 讀 ui_lang 也會拿到同一值(繁簡一致)。
  function detectLang() {
    try {
      const list = (navigator.languages && navigator.languages.length)
        ? navigator.languages : [navigator.language || ''];
      for (const raw of list) {
        const l = String(raw).toLowerCase();
        if (l.indexOf('zh') === 0) {                             // 中文
          if (/hans|^zh-cn|^zh-sg|^zh-my/.test(l)) return 'zh-CN';  // 簡體系
          return 'zh-TW';                                           // 其他中文(繁/TW/HK/MO)→ 繁
        }
        if (l.indexOf('en') === 0) return 'en';                  // 英文系統 → 英文(依語言優先序)
        if (l.indexOf('ko') === 0) return 'ko';
        if (l.indexOf('vi') === 0) return 'vi';
        if (l.indexOf('id') === 0 || l.indexOf('in') === 0) return 'id';   // 舊 Android 把印尼文報成 in
        if (l.indexOf('th') === 0) return 'th';
        // 其他語言 → 看下一個;全非中英則默認繁(保守,不驚動中文為主的既有客群)
      }
    } catch (_) { /* 偵測失敗 → 默認繁 */ }
    return 'zh-TW';
  }

  // 跨啟動持久化備援：iOS WKWebView 的 localStorage 有時會在 App 重啟後被清掉，
  // ui_lang 一消失就回退到 detectLang()（英文系統 → 又變英文，回饋「設了中文重開還是英文」）。
  // 用 cookie 做備援：cookie 在 WebView 保存較穩，localStorage 被清時仍能還原語言選擇。
  function readCookieLang() {
    try { const m = document.cookie.match(/(?:^|;\s*)ui_lang=([^;]+)/); return m ? decodeURIComponent(m[1]) : null; }
    catch (_) { return null; }
  }
  function writeCookieLang(l) {
    try { document.cookie = 'ui_lang=' + encodeURIComponent(l) + ';path=/;max-age=' + (60 * 60 * 24 * 365 * 2) + ';SameSite=Lax'; }
    catch (_) {}
  }

  let lang = localStorage.getItem(LANG_KEY);
  if (!lang) lang = readCookieLang();   // localStorage 被清 → 先試 cookie 還原
  if (!lang) lang = detectLang();       // 都沒有 → 首次造訪，偵測系統語言
  if (CODES.indexOf(lang) < 0) lang = 'zh-TW';   // 存了未知值(舊版/手改)→ 回繁
  try { localStorage.setItem(LANG_KEY, lang); } catch (_) {}
  writeCookieLang(lang);                // 一律鏡射到 cookie，之後被清也救得回
  try { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'LANG', lang: lang })); } catch (_) {}   // 每次載頁同步給原生殼
  try { document.documentElement.lang = lang; } catch (_) {}
  // GA:記介面語言(看哪個語言真的有人用)。user property 要在 GA 後台註冊自訂維度才看得到;
  // 另外每個工作階段送一次事件 uilang_<code>,事件報表不用註冊就能直接看人數。
  function gaLang(l, force) {
    try {
      if (typeof gtag !== 'function') return;
      gtag('set', 'user_properties', { ui_lang: l });
      var k = 'ga_uilang_sent';
      if (!force && sessionStorage.getItem(k) === l) return;
      sessionStorage.setItem(k, l);
      gtag('event', 'uilang_' + String(l).toLowerCase().replace(/[^a-z]/g, '_'));
    } catch (_) {}
  }
  gaLang(lang);

  // ko/vi/id/th:字典+UI 對照在 lang/<code>.js。用 document.write 同步載入,讓後面的 script 一執行就查得到
  // (改成 async 注入會有一瞬間先畫繁中再換字,而且 enOr/pick 在首繪時查不到會退成英文)。
  // 路徑以本檔的 src 為基準,子目錄頁(grammar/*.html)也能對。
  (function loadPack() {
    if (PACKED.indexOf(lang) < 0) return;
    if (window.__L10N && window.__L10N[lang]) return;
    try {
      var me = document.currentScript && document.currentScript.src;
      var base = me ? me.replace(/[^/]*(\?.*)?$/, '') : '';
      var ver = me && /[?&]v=([^&]+)/.test(me) ? '?v=' + RegExp.$1 : '';
      document.write('<script src="' + base + 'lang/' + lang + '.js' + ver + '"><\/script>');
    } catch (_) {}
  })();

  // ── Translation dictionaries ──
  const dict = {
'zh-TW': {
  tab_mine: '我的',
  // Header
  site_name: 'StayJP',
  search_ph: '搜尋文法・單字...',
  about: '關於',
  login: '登入',
  logout: '登出',
  login_fail: '登入失敗: ',
  menu: '選單',
  theme_toggle: '切換深色模式',
  quick_guide: '使用說明',

  // Mode pills
  grammar: '文法',
  vocab: '單字',
  compare: '比較',
  all: '全部',

  // Bottom toolbar
  learn: '學習',
  learn_home: '面板',
  hub_panel: '面板',
  quiz: '測驗',
  review: '複習',
  stats: '統計',
  more: '更多',

  // More menu
  mock_exam: '模擬考',
  grammar_drill: '文法練習',
  keigo_practice: '敬語練習',
  reading_practice: '讀解練習',
  listening_practice: '聽力練習',
  verb_conjugation: '動詞變化',
  feedback: '意見回饋',
  notebook: '生詞本',
  exam_history: '考試紀錄',

  // Calendar
  streak_fire: ' 連續 {n} 天',
  streak_empty: ' 開始你的第一天,養成每日學習習慣!',
  streak_longest: '最長 {n} 天',
  today_prefix: '今日：',
  today_learned: '已學 {n} 項',
  today_not_started: '尚未開始',
  today_goal: '今日目標：',
  legend_less: '少',
  legend_more: '多',
  cal_tooltip: '{date}：詞彙 {v}・文法 {g}・測驗 {q}',
  cal_tooltip_empty: '{date}：無活動',
  months: ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'],
  weekdays: ['日','月','火','水','木','金','土'],

  // Daily mode
  total_progress: '總進度 {lv}',
  total_progress_grammar: '總進度 {lv} 文法',
  progress_txt: '已接觸 {n} / {total} 個{unit}',
  unit_vocab: '單字',
  unit_grammar: '文法點',
  daily_mode: '每日模式',
  show_all: '顯示全部',
  next_batch: '下一批 →',
  prev_batch: '← 上一批',
  reset_progress: '重置進度',
  reset_confirm: '確定要重置這個等級的每日進度嗎？\n（雲端同步資料也會被覆蓋）',
  cancel: '取消',
  daily_title: '今日學習 — {lv}',
  daily_title_grammar: '今日學習 — {lv} 文法',
  daily_desc: '第 {start}～{end} 個單字（共 {count} 個）。背完後點「下一批」進入下一組。',
  daily_desc_grammar: '第 {start}～{end} 個文法點（共 {count} 個）。看完後點「下一批」進入下一組。',
  daily_tag: '每日 {n} 個',
  listen_tag: ' 點擊喇叭聽發音',

  // Vocab intro
  vocab_title: 'JLPT {lv} 單字表',
  vocab_desc: '收錄 {lv} 級別常考單字共 {n} 個，涵蓋名詞、動詞、形容詞、副詞等詞性。',
  vocab_tag: '{n} 單字',

  // Grammar intro
  grammar_title: 'JLPT {lv} 文法筆記',
  grammar_desc: '收錄 {lv} 級別完整文法共 {n} 個文法點，含接續規則、例句及中文解說。',
  grammar_tag: '{n} 文法點',
  brand_tag: 'StayJP',

  // Confuse intro
  confuse_title: '易混淆詞比較',
  confuse_desc: 'N2 考試最愛考近義詞辨析。每組收錄差異說明 + 對比例句，掌握細微語感。',
  confuse_tag: '{n} 組',
  confuse_expand: '點擊展開詳細',

  // Empty states
  no_fav_vocab: '還沒有收藏任何單字',
  no_result_vocab: '找不到符合的單字',
  no_fav_grammar: '還沒有收藏任何文法點',
  no_result_grammar: '找不到符合的文法項目',
  no_result_confuse: '找不到符合的比較項目',
  sidebar_more: '…還有 {n} 個',

  // Stats panel
  stats_title: '學習統計',
  tab_overview: '總覽',
  tab_history: '考試紀錄',
  tab_notebook: '生詞本',
  tab_weak: '弱點',
  score_title: '測驗成績',
  score_empty: '還沒有測驗紀錄，去測驗看看吧！',
  score_recent: '最近：{n}%',
  score_avg: '平均：{n}%',
  score_high: '最高：{n}%',
  score_total: '共 {n} 次',
  progress_title: '學習進度',
  mastered: '已掌握 {n}',
  learning: '學習中 {n}',
  unlearned: '未學 {n}',
  history_title: '考試紀錄（最近 50 筆）',
  history_empty: '還沒有測驗紀錄',
  type_ja_zh: '看日選中',
  type_zh_ja: '看中選日',
  type_reading: '選讀音',
  type_typing: '️ 打字',
  ty_sub: '看中文，輸入讀音（假名）',
  ty_placeholder: '輸入讀音…',
  ty_submit: '送出',
  ty_correct_is: '正解',
  ty_you_typed: '你打了',
  ty_diff_daku: '差在濁音/半濁音（゛゜）',
  ty_diff_soku: '差在促音（っ）',
  ty_diff_long: '差在長音',
  ty_diff_other: '假名拼寫不同',
  retry_wrong: '錯題重考',
  no_wrong: '沒有錯題紀錄！先去測驗幾次吧。',
  notebook_title: '生詞本',
  notebook_count: '（{n} 個）',
  notebook_empty: '還沒有收藏生詞。\n在單字卡片上長按或在測驗中答錯的詞會自動加入。\n也可以手動點擊單字旁的  加入。',
  notebook_quiz: '生詞本測驗',
  notebook_review: '逐一複習',
  notebook_min: '生詞本至少需要 4 個詞才能測驗！',
  notebook_empty_alert: '生詞本是空的！',
  added_to_notebook: '{w} 已加入生詞本！',
  flip_hint: '點擊翻面',
  nb_next: '下一個',
  nb_remove: '記住了，移除',
  nb_progress: '生詞複習 {cur} / {total}',
  weak_title: '弱點單字',
  weak_subtitle: '（正確率 < 70%）',
  weak_empty: '還沒有發現弱點單字。多做幾次測驗後這裡會顯示你最需要加強的詞！',
  weak_quiz: '弱點單字測驗（{n} 題）',
  weak_none: '沒有弱點單字！',
  weak_progress: '弱點測驗 {cur} / {total}',
  weak_result: '弱點測驗結果',
  back_to_stats: '回統計',
  try_again: '再來一次',

  // Quiz
  quiz_title: '單字測驗',
  quiz_level: '級別',
  quiz_type: '題型',
  quiz_count: '題數',
  quiz_start: '開始測驗',
  quiz_cancel: '取消',
  quiz_score: '正確: {n}',
  quiz_reading_sub: '選出正確讀音',
  quiz_result: '測驗結果',
  quiz_you_chose: '你選: {chose} → 正確: {correct}',
  quiz_retry: '再來一次',
  quiz_back: '返回',
  quiz_no_data: '此級別無單字資料',

  // SRS
  srs_new: ' 新詞',
  srs_review: ' 複習',
  srs_flip: '點擊翻面查看答案',
  srs_hard: '不會',
  srs_ok: '記得',
  srs_stats: '已學 {learned} ｜ 待複習 {due} ｜ 已掌握 {mastered}',
  srs_stat_learned: '已學 {n}',
  srs_stat_due: '待複習 {n}',
  srs_stat_mastered: '已掌握 {n}',
  srs_done: '複習完成！',
  srs_today: '今日複習：{n} 個',
  srs_total_learned: '累計已學：{n} 個',
  srs_total_mastered: '已掌握：{n} 個',
  srs_total_learning: '學習中：{n} 個',
  srs_no_review: '今天沒有需要複習的單字！你可以先去測驗模式學新詞。',

  // Grammar drill
  gd_title: '文法練習',
  gd_mode: '模式',
  gd_flip_mode: '翻牌記憶',
  gd_quiz_mode: '選擇題測驗',
  gd_range: '範圍',
  gd_range_today: '今日學習',
  gd_range_due: '待複習',
  gd_range_new: '新的',
  gd_range_all: '全部隨機',
  gd_today_empty: '今日還沒學任何文法，請先到文法模式開始學習，或選「新的」「全部隨機」。',
  gd_due_empty: '目前沒有待複習的文法。複習會在你學過、隔一段時間後自動出現。先用「今日學習」或「新的」練習吧！',
  gd_start: '開始',
  gd_cancel: '取消',
  gd_new: ' 新文法',
  gd_review: ' 複習',
  gd_flip_hint: '看到文法名，試著回想接續和意思 → 點擊翻面',
  gd_hard: '不熟',
  gd_ok: '記得',
  gd_done: '文法練習完成！',
  gd_today: '今日練習：{n} 個文法',
  gd_motivate: '繼續每天複習，文法就不會忘！',
  gd_retry: '再來一輪',
  gd_back: '返回',
  gd_result: '文法測驗結果',
  gd_no_data: '此級別無文法資料',
  gd_no_match: '沒有符合條件的文法點！',

  // Mock exam
  me_title: 'JLPT 快速小考',
  me_subtitle: '快速測一下手感：文字語彙 + 文法讀解兩小節。想照真題完整刷，請走 JLPT 刷題特區的「完整模擬試験」',
  me_structure: '考試結構',
  me_part1: '第一部分：文字・語彙 — 25 題 / 15 分鐘',
  me_part2: '第二部分：文法・讀解 — 25 題 / 25 分鐘',
  me_pass_line: '合格基準：總分 60% 以上',
  me_recent: '最近成績',
  me_start: '開始小考',
  me_cancel: '取消',
  me_part_n: '第 {n} 部分',
  me_part_info: '{n} 題 ／ {m} 分鐘',
  me_begin: '開始作答',
  me_abandon: '放棄',
  me_time: '用時',
  me_passed: '合格ライン達成！',
  me_failed: '不合格',
  me_pass_criteria: '合格基準：總分 60% 以上 + 各科 30% 以上',
  me_weak_areas: '需加強的題型',
  me_type_scores: '各題型成績',
  me_retry: '再考一次',
  me_back: '返回',
  me_no_data: '此級別單字資料不足，無法生成模擬考',

  // Reading
  rd_title: '讀解練習',
  rd_subtitle: '閱讀日文段落，回答理解問題',
  rd_timer: '計時',
  rd_timer_on: '開啟',
  rd_timer_off: '關閉',
  rd_start: '開始練習',
  rd_cancel: '取消',
  rd_no_data: '此級別無讀解資料',
  rd_furigana_show: '振假名：顯示',
  rd_furigana_hide: '振假名：隱藏',
  rd_next: '下一題',
  rd_show_result: '查看結果',
  rd_correct: ' 正確',
  rd_wrong: ' 錯誤',
  rd_time_used: '用時：{t}',

  // Listening
  ls_title: '聽力練習',
  ls_subtitle: '使用瀏覽器語音合成聆聽日語，回答理解問題',
  ls_hint: '提示：需要瀏覽器支援日語語音（macOS/iOS/Android 通常內建）',
  ls_mode: '模式',
  ls_mode_test: '測驗（限播2次）',
  ls_mode_practice: '練習（不限播放）',
  ls_all: '全部',
  ls_start: '開始練習',
  ls_cancel: '取消',
  ls_no_data: '此級別無聽力資料',
  ls_practice_info: '練習模式：不限播放',
  ls_plays_left: '剩餘播放次數：{n}',
  ls_speed_normal: '原速',
  ls_script: '原文：',
  ls_result: '聽力結果',
  ls_retry: '再來一組',
  ls_close: '關閉',
  ls_no_tts: '您的瀏覽器不支援語音合成',

  // Footer
  copyright: '© 2026 StayJP — All rights reserved.',
  disclaimer: '本站為原創學習整理，建議搭配 JLPT 官方教材使用。若發現內容有誤，歡迎點卡片上「 回報此項錯誤」告知。不隸屬於 JLPT 官方或任何教育機構。',
  ft_vocab: '全站收錄 N5~N1 共 {total} 個單字（本頁 {lv} {n} 個）',
  ft_confuse: '易混淆詞比較 {n} 組收錄',
  ft_grammar: 'N5～N1 共 {total} 個文法點',

  // Report error
  report_error: ' 回報此項錯誤',

  // Category count suffix
  cat_count_vocab: '{n} 個',
  cat_count_grammar: '{n} 項',

  // Page title
  page_title: 'StayJP — 免費 JLPT N5~N1 備考工具｜單字・文法・模考・複習',
  verbs_page_title: 'StayJP — 動詞變化完全攻略',

  // Language
  lang_label: '繁',
},

'zh-CN': {
  site_name: 'StayJP',
  search_ph: '搜索语法・单词...',
  about: '关于',
  login: '登录',
  logout: '退出',
  login_fail: '登录失败: ',
  menu: '菜单',
  theme_toggle: '切换深色模式',
  quick_guide: '使用说明',
  grammar: '语法',
  vocab: '单词',
  compare: '对比',
  all: '全部',
  learn: '学习',
  learn_home: '面板',
  hub_panel: '面板',
  quiz: '测验',
  review: '复习',
  stats: '统计',
  more: '更多',
  mock_exam: '模拟考',
  grammar_drill: '语法练习',
  keigo_practice: '敬语练习',
  reading_practice: '阅读练习',
  listening_practice: '听力练习',
  verb_conjugation: '动词变化',
  feedback: '意见反馈',
  notebook: '生词本',
  exam_history: '考试记录',
  streak_fire: ' 连续 {n} 天',
  streak_empty: ' 开始你的第一天,养成每日学习习惯!',
  streak_longest: '最长 {n} 天',
  today_prefix: '今日：',
  today_learned: '已学 {n} 项',
  today_not_started: '尚未开始',
  today_goal: '今日目标：',
  legend_less: '少',
  legend_more: '多',
  cal_tooltip: '{date}：词汇 {v}・语法 {g}・测验 {q}',
  cal_tooltip_empty: '{date}：无活动',
  months: ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'],
  weekdays: ['日','一','二','三','四','五','六'],
  total_progress: '总进度 {lv}',
  total_progress_grammar: '总进度 {lv} 语法',
  progress_txt: '已接触 {n} / {total} 个{unit}',
  unit_vocab: '单字',
  unit_grammar: '语法点',
  daily_mode: '每日模式',
  show_all: '显示全部',
  next_batch: '下一批 →',
  prev_batch: '← 上一批',
  reset_progress: '重置进度',
  reset_confirm: '确定要重置这个等级的每日进度吗？\n（云端同步数据也会被覆盖）',
  cancel: '取消',
  daily_title: '今日学习 — {lv}',
  daily_title_grammar: '今日学习 — {lv} 语法',
  daily_desc: '第 {start}～{end} 个单词（共 {count} 个）。背完后点「下一批」进入下一组。',
  daily_desc_grammar: '第 {start}～{end} 个语法点（共 {count} 个）。看完后点「下一批」进入下一组。',
  daily_tag: '每日 {n} 个',
  listen_tag: ' 点击喇叭听发音',
  vocab_title: 'JLPT {lv} 单词表',
  vocab_desc: '收录 {lv} 级别常考单词共 {n} 个，涵盖名词、动词、形容词、副词等词性。',
  vocab_tag: '{n} 单词',
  grammar_title: 'JLPT {lv} 语法笔记',
  grammar_desc: '收录 {lv} 级别完整语法共 {n} 个语法点，含接续规则、例句及中文解说。',
  grammar_tag: '{n} 语法点',
  brand_tag: 'StayJP',
  confuse_title: '易混淆词对比',
  confuse_desc: 'N2 考试最爱考近义词辨析。每组收录差异说明 + 对比例句，掌握细微语感。',
  confuse_tag: '{n} 组',
  confuse_expand: '点击展开详细',
  no_fav_vocab: '还没有收藏任何单词',
  no_result_vocab: '找不到符合的单词',
  no_fav_grammar: '还没有收藏任何语法点',
  no_result_grammar: '找不到符合的语法项目',
  no_result_confuse: '找不到符合的对比项目',
  sidebar_more: '…还有 {n} 个',
  stats_title: '学习统计',
  tab_overview: '总览',
  tab_history: '考试记录',
  tab_notebook: '生词本',
  tab_weak: '弱点',
  score_title: '测验成绩',
  score_empty: '还没有测验记录，去测验看看吧！',
  score_recent: '最近：{n}%',
  score_avg: '平均：{n}%',
  score_high: '最高：{n}%',
  score_total: '共 {n} 次',
  progress_title: '学习进度',
  mastered: '已掌握 {n}',
  learning: '学习中 {n}',
  unlearned: '未学 {n}',
  history_title: '考试记录（最近 50 笔）',
  history_empty: '还没有测验记录',
  type_ja_zh: '看日选中',
  type_zh_ja: '看中选日',
  type_reading: '选读音',
  type_typing: '️ 打字',
  ty_sub: '看中文，输入读音（假名）',
  ty_placeholder: '输入读音…',
  ty_submit: '送出',
  ty_correct_is: '正解',
  ty_you_typed: '你打了',
  ty_diff_daku: '差在浊音/半浊音（゛゜）',
  ty_diff_soku: '差在促音（っ）',
  ty_diff_long: '差在长音',
  ty_diff_other: '假名拼写不同',
  retry_wrong: '错题重考',
  no_wrong: '没有错题记录！先去测验几次吧。',
  notebook_title: '生词本',
  notebook_count: '（{n} 个）',
  notebook_empty: '还没有收藏生词。\n在单词卡片上长按或在测验中答错的词会自动加入。\n也可以手动点击单词旁的  加入。',
  notebook_quiz: '生词本测验',
  notebook_review: '逐一复习',
  notebook_min: '生词本至少需要 4 个词才能测验！',
  notebook_empty_alert: '生词本是空的！',
  added_to_notebook: '{w} 已加入生词本！',
  flip_hint: '点击翻面',
  nb_next: '下一个',
  nb_remove: '记住了，移除',
  nb_progress: '生词复习 {cur} / {total}',
  weak_title: '弱点单词',
  weak_subtitle: '（正确率 < 70%）',
  weak_empty: '还没有发现弱点单词。多做几次测验后这里会显示你最需要加强的词！',
  weak_quiz: '弱点单词测验（{n} 题）',
  weak_none: '没有弱点单词！',
  weak_progress: '弱点测验 {cur} / {total}',
  weak_result: '弱点测验结果',
  back_to_stats: '回统计',
  try_again: '再来一次',
  quiz_title: '单词测验',
  quiz_level: '级别',
  quiz_type: '题型',
  quiz_count: '题数',
  quiz_start: '开始测验',
  quiz_cancel: '取消',
  quiz_score: '正确: {n}',
  quiz_reading_sub: '选出正确读音',
  quiz_result: '测验结果',
  quiz_you_chose: '你选: {chose} → 正确: {correct}',
  quiz_retry: '再来一次',
  quiz_back: '返回',
  quiz_no_data: '此级别无单词资料',
  srs_new: ' 新词',
  srs_review: ' 复习',
  srs_flip: '点击翻面查看答案',
  srs_hard: '不会',
  srs_ok: '记得',
  srs_stats: '已学 {learned} ｜ 待复习 {due} ｜ 已掌握 {mastered}',
  srs_stat_learned: '已学 {n}',
  srs_stat_due: '待复习 {n}',
  srs_stat_mastered: '已掌握 {n}',
  srs_done: '复习完成！',
  srs_today: '今日复习：{n} 个',
  srs_total_learned: '累计已学：{n} 个',
  srs_total_mastered: '已掌握：{n} 个',
  srs_total_learning: '学习中：{n} 个',
  srs_no_review: '今天没有需要复习的单词！你可以先去测验模式学新词。',
  gd_title: '语法练习',
  gd_mode: '模式',
  gd_flip_mode: '翻牌记忆',
  gd_quiz_mode: '选择题测验',
  gd_range: '范围',
  gd_range_today: '今日学习',
  gd_range_due: '待复习',
  gd_range_new: '新的',
  gd_range_all: '全部随机',
  gd_today_empty: '今日还没学任何文法，请先到文法模式开始学习，或选「新的」「全部随机」。',
  gd_due_empty: '目前没有待复习的文法。复习会在你学过、隔一段时间后自动出现。先用「今日学习」或「新的」练习吧！',
  gd_start: '开始',
  gd_cancel: '取消',
  gd_new: ' 新语法',
  gd_review: ' 复习',
  gd_flip_hint: '看到语法名，试着回想接续和意思 → 点击翻面',
  gd_hard: '不熟',
  gd_ok: '记得',
  gd_done: '语法练习完成！',
  gd_today: '今日练习：{n} 个语法',
  gd_motivate: '继续每天复习，语法就不会忘！',
  gd_retry: '再来一轮',
  gd_back: '返回',
  gd_result: '语法测验结果',
  gd_no_data: '此级别无语法资料',
  gd_no_match: '没有符合条件的语法点！',
  me_title: 'JLPT 快速小考',
  me_subtitle: '快速测一下手感：文字语汇 + 语法阅读两小节。想照真题完整刷，请走 JLPT 刷题特区的「完整模拟试验」',
  me_structure: '考试结构',
  me_part1: '第一部分：文字・语汇 — 25 题 / 15 分钟',
  me_part2: '第二部分：语法・阅读 — 25 题 / 25 分钟',
  me_pass_line: '合格基准：总分 60% 以上',
  me_recent: '最近成绩',
  me_start: '开始小考',
  me_cancel: '取消',
  me_part_n: '第 {n} 部分',
  me_part_info: '{n} 题 ／ {m} 分钟',
  me_begin: '开始作答',
  me_abandon: '放弃',
  me_time: '用时',
  me_passed: '合格ライン达成！',
  me_failed: '不合格',
  me_pass_criteria: '合格基准：总分 60% 以上 + 各科 30% 以上',
  me_weak_areas: '需加强的题型',
  me_type_scores: '各题型成绩',
  me_retry: '再考一次',
  me_back: '返回',
  me_no_data: '此级别单词资料不足，无法生成模拟考',
  rd_title: '阅读练习',
  rd_subtitle: '阅读日文段落，回答理解问题',
  rd_timer: '计时',
  rd_timer_on: '开启',
  rd_timer_off: '关闭',
  rd_start: '开始练习',
  rd_cancel: '取消',
  rd_no_data: '此级别无阅读资料',
  rd_furigana_show: '振假名：显示',
  rd_furigana_hide: '振假名：隐藏',
  rd_next: '下一题',
  rd_show_result: '查看结果',
  rd_correct: ' 正确',
  rd_wrong: ' 错误',
  rd_time_used: '用时：{t}',
  ls_title: '听力练习',
  ls_subtitle: '使用浏览器语音合成聆听日语，回答理解问题',
  ls_hint: '提示：需要浏览器支持日语语音（macOS/iOS/Android 通常内置）',
  ls_mode: '模式',
  ls_mode_test: '测验（限播2次）',
  ls_mode_practice: '练习（不限播放）',
  ls_all: '全部',
  ls_start: '开始练习',
  ls_cancel: '取消',
  ls_no_data: '此级别无听力资料',
  ls_practice_info: '练习模式：不限播放',
  ls_plays_left: '剩余播放次数：{n}',
  ls_speed_normal: '原速',
  ls_script: '原文：',
  ls_result: '听力结果',
  ls_retry: '再来一组',
  ls_close: '关闭',
  ls_no_tts: '您的浏览器不支持语音合成',
  copyright: '© 2026 StayJP — All rights reserved.',
  disclaimer: '本站为原创学习整理，建议搭配 JLPT 官方教材使用。若发现内容有误，欢迎点卡片上「 回报此项错误」告知。不隶属于 JLPT 官方或任何教育机构。',
  ft_vocab: '全站收录 N5~N1 共 {total} 个单词（本页 {lv} {n} 个）',
  ft_confuse: '易混淆词对比 {n} 组收录',
  ft_grammar: 'N5～N1 共 {total} 个语法点',
  report_error: ' 回报此项错误',
  cat_count_vocab: '{n} 个',
  cat_count_grammar: '{n} 项',
  page_title: 'StayJP — 免费 JLPT N5~N1 备考工具｜单词・语法・模考・复习',
  verbs_page_title: 'StayJP — 动词变化完全攻略',
  lang_label: '简',
},
  
  'en': {"tab_mine":"Me","site_name":"StayJP","search_ph":"Search grammar or vocabulary...","about":"About","login":"Log in","logout":"Log out","login_fail":"Login failed: ","menu":"Menu","theme_toggle":"Toggle dark mode","quick_guide":"How to use","grammar":"Grammar","vocab":"Vocabulary","compare":"Compare","all":"All","learn":"Learn","learn_home":"Home","hub_panel":"Panel","quiz":"Quiz","review":"Review","stats":"Stats","more":"More","mock_exam":"Mock Exam","grammar_drill":"Grammar Practice","keigo_practice":"Keigo Practice","reading_practice":"Reading Practice","listening_practice":"Listening Practice","verb_conjugation":"Verb Conjugation","feedback":"Feedback","notebook":"Word Notebook","exam_history":"Exam History","streak_fire":" {n}-day streak","streak_empty":" Start day one — build your learning streak!","streak_longest":"Longest {n} days","today_prefix":"Today: ","today_learned":"{n} learned","today_not_started":"Not started yet","today_goal":"Today's goal: ","legend_less":"Less","legend_more":"More","cal_tooltip":"{date}: Vocab {v} · Grammar {g} · Quiz {q}","cal_tooltip_empty":"{date}: No activity","total_progress":"Total progress {lv}","total_progress_grammar":"Total progress {lv} grammar","progress_txt":"{n} / {total} {unit} covered","unit_vocab":"words","unit_grammar":"grammar points","daily_mode":"Daily Mode","show_all":"Show All","next_batch":"Next batch →","prev_batch":"← Previous batch","reset_progress":"Reset Progress","reset_confirm":"Reset daily progress for this level?\n(Cloud-synced data will also be overwritten)","cancel":"Cancel","daily_title":"Today's Study — {lv}","daily_title_grammar":"Today's Study — {lv} Grammar","daily_desc":"Words {start}–{end} of {count}. Tap \"Next batch\" once you've learned them.","daily_desc_grammar":"Grammar points {start}–{end} of {count}. Tap \"Next batch\" once you've read them.","daily_tag":"{n} per day","listen_tag":" Tap the speaker to hear it","vocab_title":"JLPT {lv} Vocabulary List","vocab_desc":"{n} commonly tested {lv} words covering nouns, verbs, adjectives, adverbs and more.","vocab_tag":"{n} words","grammar_title":"JLPT {lv} Grammar Notes","grammar_desc":"{n} complete {lv} grammar points with conjugation rules, examples and explanations.","grammar_tag":"{n} grammar points","brand_tag":"StayJP","confuse_title":"Confusing Word Comparisons","confuse_desc":"N2 loves testing near-synonyms. Each set explains the difference with side-by-side examples to master the nuance.","confuse_tag":"{n} sets","confuse_expand":"Tap to expand","no_fav_vocab":"No saved words yet","no_result_vocab":"No matching words found","no_fav_grammar":"No saved grammar points yet","no_result_grammar":"No matching grammar found","no_result_confuse":"No matching comparisons found","sidebar_more":"…{n} more","stats_title":"Study Stats","tab_overview":"Overview","tab_history":"Exam History","tab_notebook":"Word Notebook","tab_weak":"Weak Spots","score_title":"Quiz Scores","score_empty":"No quiz records yet — give one a try!","score_recent":"Recent: {n}%","score_avg":"Average: {n}%","score_high":"Best: {n}%","score_total":"{n} attempts","progress_title":"Learning Progress","mastered":"Mastered {n}","learning":"Learning {n}","unlearned":"Not started {n}","history_title":"Quiz History (last 50)","history_empty":"No quiz history yet","type_ja_zh":"JP → meaning","type_zh_ja":"Meaning → JP","type_reading":"Pick the reading","type_typing":"️ Typing","ty_sub":"See the meaning, type the reading (kana)","ty_placeholder":"Type the reading…","ty_submit":"Submit","ty_correct_is":"Correct answer","ty_you_typed":"You typed","ty_diff_daku":"Off by a dakuten/handakuten (゛゜)","ty_diff_soku":"Off by a small tsu (っ)","ty_diff_long":"Off by a long vowel","ty_diff_other":"Kana spelling differs","retry_wrong":"Retry wrong answers","no_wrong":"No wrong answers yet! Try a few quizzes first.","notebook_title":"Word Notebook","notebook_count":"({n})","notebook_empty":"No saved words yet.\nLong-press a word card, or miss a word in a quiz, and it's added automatically.\nYou can also tap the  next to a word to add it.","notebook_quiz":"Notebook Quiz","notebook_review":"Review one by one","notebook_min":"You need at least 4 words in your notebook to take a quiz!","notebook_empty_alert":"Your notebook is empty!","added_to_notebook":"{w} added to your notebook!","flip_hint":"Tap to flip","nb_next":"Next","nb_remove":"Got it, remove","nb_progress":"Notebook review {cur} / {total}","weak_title":"Weak Words","weak_subtitle":"(accuracy < 70%)","weak_empty":"No weak words found yet. Take a few more quizzes and the words you need to work on most will show up here!","weak_quiz":"Weak Words Quiz ({n})","weak_none":"No weak words!","weak_progress":"Weak words quiz {cur} / {total}","weak_result":"Weak Words Results","back_to_stats":"Back to stats","try_again":"Try again","quiz_title":"Vocabulary Quiz","quiz_level":"Level","quiz_type":"Question type","quiz_count":"Questions","quiz_start":"Start quiz","quiz_cancel":"Cancel","quiz_score":"Correct: {n}","quiz_reading_sub":"Pick the correct reading","quiz_result":"Quiz Results","quiz_you_chose":"You chose: {chose} → Correct: {correct}","quiz_retry":"Try again","quiz_back":"Back","quiz_no_data":"No vocabulary for this level","srs_new":" New","srs_review":" Review","srs_flip":"Tap to flip and see the answer","srs_hard":"Didn't know","srs_ok":"Got it","srs_stats":"Learned {learned} ｜ Due {due} ｜ Mastered {mastered}","srs_stat_learned":"Learned {n}","srs_stat_due":"Due {n}","srs_stat_mastered":"Mastered {n}","srs_done":"Review complete!","srs_today":"Today's review: {n}","srs_total_learned":"Total learned: {n}","srs_total_mastered":"Mastered: {n}","srs_total_learning":"Learning: {n}","srs_no_review":"Nothing to review today! Head to Quiz mode to learn some new words.","gd_title":"Grammar Practice","gd_mode":"Mode","gd_flip_mode":"Flashcards","gd_quiz_mode":"Multiple choice","gd_range":"Range","gd_range_today":"Today's study","gd_range_due":"Due for review","gd_range_new":"New","gd_range_all":"All (random)","gd_today_empty":"You haven't studied any grammar today. Start in Grammar mode first, or choose \"New\" or \"All (random)\".","gd_due_empty":"Nothing to review right now. Reviews appear automatically a while after you learn something. Try \"Today's study\" or \"New\" for now!","gd_start":"Start","gd_cancel":"Cancel","gd_new":" New Grammar","gd_review":" Review","gd_flip_hint":"See the grammar name, recall its usage and meaning → tap to flip","gd_hard":"Not sure","gd_ok":"Got it","gd_done":"Grammar practice complete!","gd_today":"Today's practice: {n} grammar points","gd_motivate":"Keep reviewing daily and you won't forget your grammar!","gd_retry":"Another round","gd_back":"Back","gd_result":"Grammar Quiz Results","gd_no_data":"No grammar data for this level","gd_no_match":"No grammar points match your filters!","me_title":"JLPT Quick Test","me_subtitle":"A quick check-in: a short Vocabulary section plus Grammar & Reading. For full real-format practice, use the mock exams in JLPT Drills.","me_structure":"Exam Structure","me_part1":"Part 1: Vocabulary — 25 questions / 15 min","me_part2":"Part 2: Grammar & Reading — 25 questions / 25 min","me_pass_line":"Pass mark: 60% or above overall","me_recent":"Recent Scores","me_start":"Start quick test","me_cancel":"Cancel","me_part_n":"Part {n}","me_part_info":"{n} questions / {m} min","me_begin":"Begin","me_abandon":"Quit","me_time":"Time","me_passed":"You passed!","me_failed":"Not passed","me_pass_criteria":"Pass mark: 60% overall + 30% in each section","me_weak_areas":"Areas to work on","me_type_scores":"Scores by question type","me_retry":"Retake exam","me_back":"Back","me_no_data":"Not enough vocabulary at this level to build a mock exam","rd_title":"Reading Practice","rd_subtitle":"Read Japanese passages and answer comprehension questions","rd_timer":"Timer","rd_timer_on":"On","rd_timer_off":"Off","rd_start":"Start Practice","rd_cancel":"Cancel","rd_no_data":"No reading data for this level","rd_furigana_show":"Furigana: On","rd_furigana_hide":"Furigana: Off","rd_next":"Next","rd_show_result":"See Results","rd_correct":" Correct","rd_wrong":" Wrong","rd_time_used":"Time: {t}","ls_title":"Listening Practice","ls_subtitle":"Listen to Japanese via your browser's speech synthesis and answer comprehension questions","ls_hint":"Tip: requires browser support for Japanese speech (usually built into macOS/iOS/Android)","ls_mode":"Mode","ls_mode_test":"Test (2 plays max)","ls_mode_practice":"Practice (unlimited plays)","ls_all":"All","ls_start":"Start Practice","ls_cancel":"Cancel","ls_no_data":"No listening data for this level","ls_practice_info":"Practice mode: unlimited plays","ls_plays_left":"Plays left: {n}","ls_speed_normal":"Normal speed","ls_script":"Transcript:","ls_result":"Listening Results","ls_retry":"Another set","ls_close":"Close","ls_no_tts":"Your browser doesn't support speech synthesis","copyright":"© 2026 StayJP — All rights reserved.","disclaimer":"This site is original study material; we recommend using it alongside official JLPT resources. Spot an error? Tap \" Report an error\" on the card to let us know. Not affiliated with JLPT or any educational institution.","ft_vocab":"{total} vocabulary words across N5–N1 ({n} on this {lv} page)","ft_confuse":"{n} sets of confusable words included","ft_grammar":"{total} grammar points across N5–N1","report_error":" Report an error","cat_count_vocab":"{n} words","cat_count_grammar":"{n} points","page_title":"StayJP — Free JLPT N5–N1 Prep Tools | Vocabulary · Grammar · Mock Exams · Review","verbs_page_title":"StayJP — Complete Verb Conjugation Guide","lang_label":"EN","months":["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],"weekdays":["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]}
};

  // OpenCC 繁→簡 converter,由頁面在 OpenCC 載入後用 setConverter() 註冊。
  // 目的:zh-CN 缺某 key 時,原本會 fallback 到 zh-TW(繁體)露餡;有了它就即時轉簡,不必逐 key 補字典。
  let _conv = null;
  function setConverter(fn) { _conv = fn; }

  // ── Template engine: t('key', {n: 5, lv: 'N5'}) ──
  function pack() { return (window.__L10N && window.__L10N[lang]) || null; }
  function dictFor(l) { if (dict[l]) return dict[l]; const p = (window.__L10N && window.__L10N[l]); return (p && p.dict) || {}; }
  function t(key, params) {
    let s = dictFor(lang)[key];
    if (s == null && PACKED.indexOf(lang) >= 0) s = dict.en[key];   // 外語缺 key → 先退英文(對外國人比繁中有用)
    if (s == null) {
      const tw = dict['zh-TW'][key];
      if (tw == null) s = key;
      else if (lang === 'zh-CN' && _conv) s = _conv(tw);   // zh-CN 缺 key → OpenCC 轉繁→簡,別露繁體
      else s = tw;
    }
    if (!params) return s;
    return s.replace(/\{(\w+)\}/g, (_, k) => params[k] !== undefined ? params[k] : _);
  }

  function getLang() { return lang; }

  // App 內:把語言送給原生殼(web.tsx LANG)→ 原生存起來,冷啟動排推播/付費牆就用對的語言
  function postLangToNative(l) {
    try { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'LANG', lang: l })); } catch (_) {}
  }
  function setLang(l) {
    if (CODES.indexOf(l) < 0) return;
    lang = l;
    try { localStorage.setItem(LANG_KEY, l); } catch (_) {}
    writeCookieLang(l);   // 同步寫 cookie，跨啟動保存（修 iOS 重開變英文）
    try { document.documentElement.lang = l; } catch (_) {}
    postLangToNative(l);
    gaLang(l);
    try { if (typeof window.__recordUiLang === 'function') window.__recordUiLang(); } catch (_) {}   // 登入中換語言 → 更新帳號上的 ui_lang
  }

  function getMonths() { return dictFor(lang).months || dict.en.months; }
  function getWeekdays() { return dictFor(lang).weekdays || dict.en.weekdays; }

  // ── 外語層 API ──
  function isForeign() { return FOREIGN.indexOf(lang) >= 0; }        // en/ko/vi/id/th:非中文
  function isPacked() { return PACKED.indexOf(lang) >= 0; }          // ko/vi/id/th
  function uiMap() {                                                   // 目前語言的「繁中 → 目標語」對照表
    if (lang === 'en') return window.__UI_MAP || {};
    const p = pack(); return (p && p.ui) || {};
  }
  function uiPatterns() {
    if (lang === 'en') return (window.__UI_PATTERNS || []).map(p => ({ pattern: p.pattern, to: p.en }));
    const p = pack(); return (p && p.patterns) || [];
  }
  // 硬編字串三選一:中文 → 回繁中(呼叫端自己 cvt);en → 英文;其他外語 → 查對照表,查不到退英文。
  function pick(zh, en) {
    if (!isForeign()) return zh;
    if (lang === 'en') return (en != null ? en : zh);
    const m = uiMap(); const k = String(zh == null ? '' : zh).trim();
    if (Object.prototype.hasOwnProperty.call(m, k)) return m[k];
    // 動態字串(含數字):把數字 token 換成 # 再查(gen-l10n 把 '已切換到 ' + lv 這類串接/樣板字串存成「已切換到 #」)。
    // key 裡可能有保留的字面數字(「要不要 30 秒導覽」的 30),所以每個 token 都試「換/不換」的組合(最多 5 個 token = 31 種),命中就把換掉的依序填回。
    // 先用「整個含數字的 token」(N2、12/6、1,990),再用「純數字」(N2 → N#)。
    if (/\d/.test(k)) {
      const tryMask = (re) => {
        const toks = []; let mm; re.lastIndex = 0;
        while ((mm = re.exec(k))) toks.push({ s: mm.index, e: mm.index + mm[0].length, v: mm[0] });
        if (!toks.length || toks.length > 5) return null;
        for (let mask = (1 << toks.length) - 1; mask >= 1; mask--) {
          let out = '', pos = 0; const fill = [];
          toks.forEach((t, i) => { out += k.slice(pos, t.s); if (mask & (1 << i)) { out += '#'; fill.push(t.v); } else out += t.v; pos = t.e; });
          out += k.slice(pos);
          if (Object.prototype.hasOwnProperty.call(m, out)) { let i = 0; return m[out].replace(/#/g, () => (i < fill.length ? fill[i++] : '')); }
        }
        return null;
      };
      const r1 = tryMask(/[A-Za-z]*\d[\w.,:/-]*/g); if (r1 != null) return r1;
      const r2 = tryMask(/\d+(?:[.,]\d+)?/g); if (r2 != null) return r2;
    }
    for (const p of uiPatterns()) { try { const re = new RegExp(p.pattern); if (re.test(k)) { const o = k.replace(re, p.to); if (o !== k) return o; } } catch (_) {} }
    // 漏翻偵測:localStorage.l10n_debug=1 時把查不到的繁中記進 window.__L10N_MISS,抓完丟 scripts/out/l10n/ui-extra.json 再跑 ui
    try { if (/[一-鿿]/.test(k) && localStorage.getItem('l10n_debug')) (window.__L10N_MISS = window.__L10N_MISS || new Set()).add(k); } catch (_) {}
    return en != null ? en : zh;
  }
  function langName(l) { const o = LANGS.filter(x => x.code === (l || lang))[0]; return o ? o.name : (l || lang); }

  return { t, getLang, setLang, getMonths, getWeekdays, setConverter, LANGS, isForeign, isPacked, uiMap, uiPatterns, pick, langName };
})();

if (typeof window !== "undefined") window.I18n = I18n;   // const 不會掛上 window,別頁用 window.I18n 判斷

// Global shortcut
const t = I18n.t;
