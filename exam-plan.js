// exam-plan.js — 考試日倒數計畫(2026-12-15,「考試護城河」A)
// 設了考試日(exam_date)+目標級(goal_level)之後,依「剩幾天、範圍內還沒學的單字/文法」算每天該做多少,首頁一張卡:倒數 + 今日任務 + 進度。
// 落後時(連續 3 天沒做完,或每 7 天對一次帳發現不夠)把沒做完的量攤到剩下的天數 —— 這個「自動重排」是 Premium;
// 免費版看到的是一開始排好的固定量 + 一行說明。考試日/倒數/今日任務免費都看得到,原本的功能一個都不擋。
//
// 算法(全部是純計算,不另外存「重排後的量」,所以不會有免費/付費切換時寫壞資料的問題):
//   範圍   = 目前程度(base_level)的下一級 ~ 目標級(同 flashcard.js scopeLevels);base ≥ goal 就只算目標級
//   保留天 = 開始排的那天離考試 ≥45 天留 7 天、≥21 天留 5 天、≥10 天留 2 天、其餘 0(考前總複習/模考)
//   學習天 = max(1, 離考試天數 − 保留天)
//   每日量 = ceil(還沒學的量 ÷ 學習天),單字上限 CAP_W、文法上限 CAP_G(超過會在卡上明講)
//   單字「哪天學的」讀 srs_data 的 created;文法沒有時間戳,用每天記一筆累計數(glog)回推
//   重排   = 從開始排的隔天起逐日回放:當天學的 < 當天該學的 算沒做完;連續 MISS_N 天 → 隔天起改用「剩下的量 ÷ 剩下的學習天」
// 只存一個錨點 localStorage exam_plan_v1:{ exam, goal, base, start, r, gBase, glog }。沒進雲端同步(換裝置會從當天重新起算)。
const ExamPlan = (() => {
  const KEY = 'exam_plan_v1';
  const LEVELS = ['n5', 'n4', 'n3', 'n2', 'n1'];
  const MISS_N = 3, WEEK = 7, CAP_W = 60, CAP_G = 8, BATCH = 20;

  // ── 文字:自帶七語(繁中正本;簡中走 cvt;其餘五語寫在這裡,整張卡 data-nolang 不再過翻譯層)──
  const TX = {
    'zh-TW': {
      title: '考試計畫', adjust: '調整', left: '距離 {lv} 考試', day: '天', today: '今天', examDay: '今天考試，加油！',
      total: '{lv} 單字已學 {a} / {b}', tasks: '今日任務', w: '新單字', g: '新文法', go: '背今天的單字', more: '再多背 {n} 個', gGo: '學一個文法',
      doneAll: '今天的份做完了', track: '照這個步調，考前 {r} 天背完，最後 {r} 天留給總複習', track0: '照這個步調，考試前剛好背完',
      rebal: '進度落後了，已經把沒做完的量攤到剩下 {d} 天：單字每天 {a} → {b} 個', rebalG: '、文法每天 {a} → {b} 個',
      freeBehind: '進度落後了，這裡是原本排的量。Premium 會自動把沒做完的攤到剩下 {d} 天（單字每天 {b} 個）', free: '落後的時候，Premium 會自動把沒做完的量攤到剩下的天數',
      plans: '看 Premium', cap: '照考試日算每天要背 {n} 個，太多了，先排每天 {c} 個；想全部背完可以把考試日往後', learned: '{lv} 的單字都學過了，剩下的時間拿來複習和模考',
      set: '設定考試日，幫你算每天要背多少', past: '考試日過了，選下一場吧', needGoal: '選一個目標級別，才能幫你排每天的量',
    },
    en: {
      title: 'Exam plan', adjust: 'Edit', left: 'Until the {lv} exam', day: 'days', today: 'Today', examDay: 'Exam day — good luck!',
      total: '{lv} words learned {a} / {b}', tasks: 'Today’s tasks', w: 'New words', g: 'New grammar', go: 'Learn today’s words', more: 'Learn {n} more', gGo: 'Learn one',
      doneAll: 'Today’s share is done', track: 'At this pace you finish {r} days early, leaving {r} days for review', track0: 'At this pace you finish right before the exam',
      rebal: 'You fell behind, so the backlog is now spread over the remaining {d} days: words {a} → {b} a day', rebalG: ', grammar {a} → {b} a day',
      freeBehind: 'You are behind — this is the original plan. Premium re-spreads the backlog over the remaining {d} days ({b} words a day)', free: 'When you fall behind, Premium re-spreads the backlog over the days you have left',
      plans: 'See Premium', cap: 'This date needs {n} words a day — too many, so the plan uses {c} a day. Move the exam date back to cover everything', learned: 'All {lv} words learned — use the rest of the time for review and mock exams',
      set: 'Set your exam date to get a daily target', past: 'That exam date has passed — pick the next one', needGoal: 'Pick a target level to get a daily plan',
    },
    ko: {
      title: '시험 계획', adjust: '변경', left: '{lv} 시험까지', day: '일', today: '오늘', examDay: '오늘이 시험일이에요. 화이팅!',
      total: '{lv} 단어 {a} / {b} 학습', tasks: '오늘 할 일', w: '새 단어', g: '새 문법', go: '오늘 단어 외우기', more: '{n}개 더 외우기', gGo: '문법 하나 배우기',
      doneAll: '오늘 분량을 끝냈어요', track: '이 속도면 시험 {r}일 전에 끝나고, 마지막 {r}일은 총복습에 쓸 수 있어요', track0: '이 속도면 시험 직전에 딱 끝나요',
      rebal: '진도가 밀려서 남은 분량을 남은 {d}일에 다시 나눴어요: 단어 하루 {a} → {b}개', rebalG: ', 문법 하루 {a} → {b}개',
      freeBehind: '진도가 밀렸어요. 여기는 처음 계획한 분량이에요. Premium은 밀린 분량을 남은 {d}일에 자동으로 다시 나눠 줘요(단어 하루 {b}개)', free: '진도가 밀리면 Premium이 남은 날짜에 맞춰 분량을 자동으로 다시 나눠 줘요',
      plans: 'Premium 보기', cap: '시험일에 맞추려면 하루 {n}개가 필요한데 너무 많아서 하루 {c}개로 잡았어요. 전부 외우려면 시험일을 뒤로 미뤄 보세요', learned: '{lv} 단어를 모두 학습했어요. 남은 시간은 복습과 모의고사에 쓰세요',
      set: '시험일을 설정하면 하루 분량을 계산해 드려요', past: '시험일이 지났어요. 다음 시험을 선택하세요', needGoal: '목표 레벨을 선택하면 하루 분량을 계산해 드려요',
    },
    vi: {
      title: 'Kế hoạch ôn thi', adjust: 'Sửa', left: 'Còn đến kỳ thi {lv}', day: 'ngày', today: 'Hôm nay', examDay: 'Hôm nay thi rồi, cố lên!',
      total: 'Từ vựng {lv}: đã học {a} / {b}', tasks: 'Việc hôm nay', w: 'Từ mới', g: 'Ngữ pháp mới', go: 'Học từ hôm nay', more: 'Học thêm {n} từ', gGo: 'Học một mẫu',
      doneAll: 'Đã xong phần hôm nay', track: 'Với tốc độ này bạn sẽ học xong trước kỳ thi {r} ngày, {r} ngày cuối để tổng ôn', track0: 'Với tốc độ này bạn sẽ học xong ngay trước kỳ thi',
      rebal: 'Bạn bị chậm tiến độ nên phần còn thiếu đã được chia lại cho {d} ngày còn lại: từ vựng {a} → {b} từ mỗi ngày', rebalG: ', ngữ pháp {a} → {b} mỗi ngày',
      freeBehind: 'Bạn đang chậm tiến độ, đây là lượng theo kế hoạch ban đầu. Premium sẽ tự chia lại phần còn thiếu cho {d} ngày còn lại ({b} từ mỗi ngày)', free: 'Khi bị chậm, Premium sẽ tự chia lại phần còn thiếu cho những ngày còn lại',
      plans: 'Xem Premium', cap: 'Theo ngày thi này cần {n} từ mỗi ngày, quá nhiều nên kế hoạch tạm tính {c} từ mỗi ngày. Muốn học hết, hãy lùi ngày thi lại', learned: 'Bạn đã học hết từ vựng {lv}, thời gian còn lại hãy ôn tập và làm đề thi thử',
      set: 'Đặt ngày thi để biết mỗi ngày cần học bao nhiêu', past: 'Ngày thi đã qua, hãy chọn kỳ thi tiếp theo', needGoal: 'Chọn cấp độ mục tiêu để lên kế hoạch mỗi ngày',
    },
    id: {
      title: 'Rencana ujian', adjust: 'Ubah', left: 'Menuju ujian {lv}', day: 'hari', today: 'Hari ini', examDay: 'Hari ini ujian, semangat!',
      total: 'Kosakata {lv}: {a} / {b} dipelajari', tasks: 'Tugas hari ini', w: 'Kata baru', g: 'Tata bahasa baru', go: 'Pelajari kata hari ini', more: 'Tambah {n} kata lagi', gGo: 'Pelajari satu',
      doneAll: 'Jatah hari ini selesai', track: 'Dengan kecepatan ini kamu selesai {r} hari sebelum ujian, {r} hari terakhir untuk mengulang', track0: 'Dengan kecepatan ini kamu selesai tepat sebelum ujian',
      rebal: 'Kamu tertinggal, jadi sisa yang belum selesai dibagi ulang ke {d} hari tersisa: kosakata {a} → {b} per hari', rebalG: ', tata bahasa {a} → {b} per hari',
      freeBehind: 'Kamu tertinggal. Ini jumlah dari rencana awal. Premium otomatis membagi ulang sisanya ke {d} hari tersisa ({b} kata per hari)', free: 'Saat tertinggal, Premium otomatis membagi ulang sisa materi ke hari yang tersisa',
      plans: 'Lihat Premium', cap: 'Tanggal ujian ini butuh {n} kata per hari, terlalu banyak, jadi rencana memakai {c} per hari. Mundurkan tanggal ujian kalau ingin menyelesaikan semuanya', learned: 'Semua kosakata {lv} sudah dipelajari. Pakai sisa waktu untuk mengulang dan tryout',
      set: 'Atur tanggal ujian untuk melihat target harian', past: 'Tanggal ujian sudah lewat, pilih ujian berikutnya', needGoal: 'Pilih level target untuk membuat rencana harian',
    },
    th: {
      title: 'แผนเตรียมสอบ', adjust: 'แก้ไข', left: 'ถึงวันสอบ {lv} อีก', day: 'วัน', today: 'วันนี้', examDay: 'วันนี้สอบแล้ว สู้ ๆ นะ!',
      total: 'คำศัพท์ {lv} เรียนแล้ว {a} / {b}', tasks: 'งานวันนี้', w: 'คำศัพท์ใหม่', g: 'ไวยากรณ์ใหม่', go: 'ท่องคำศัพท์ของวันนี้', more: 'ท่องเพิ่มอีก {n} คำ', gGo: 'เรียน 1 ข้อ',
      doneAll: 'ทำส่วนของวันนี้ครบแล้ว', track: 'ด้วยความเร็วนี้จะท่องจบก่อนสอบ {r} วัน เหลือ {r} วันสุดท้ายไว้ทบทวน', track0: 'ด้วยความเร็วนี้จะท่องจบพอดีก่อนสอบ',
      rebal: 'ตอนนี้ตามแผนไม่ทัน จึงเกลี่ยส่วนที่ค้างไปยัง {d} วันที่เหลือแล้ว: คำศัพท์วันละ {a} → {b} คำ', rebalG: ' ไวยากรณ์วันละ {a} → {b} ข้อ',
      freeBehind: 'ตอนนี้ตามแผนไม่ทัน ตัวเลขนี้คือแผนเดิม Premium จะเกลี่ยส่วนที่ค้างไปยัง {d} วันที่เหลือให้อัตโนมัติ (คำศัพท์วันละ {b} คำ)', free: 'ถ้าตามแผนไม่ทัน Premium จะเกลี่ยส่วนที่ค้างไปยังวันที่เหลือให้อัตโนมัติ',
      plans: 'ดู Premium', cap: 'ถ้ายึดวันสอบนี้ต้องท่องวันละ {n} คำ ซึ่งมากเกินไป แผนจึงตั้งไว้วันละ {c} คำ ถ้าอยากท่องให้ครบลองเลื่อนวันสอบออกไป', learned: 'เรียนคำศัพท์ {lv} ครบแล้ว เวลาที่เหลือใช้ทบทวนและทำข้อสอบจำลอง',
      set: 'ตั้งวันสอบเพื่อดูว่าต้องท่องวันละเท่าไร', past: 'วันสอบผ่านไปแล้ว เลือกรอบถัดไปได้เลย', needGoal: 'เลือกระดับเป้าหมายเพื่อวางแผนรายวัน',
    },
  };
  function lang() { try { return (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : (localStorage.getItem('ui_lang') || 'zh-TW'); } catch (e) { return 'zh-TW'; } }
  function T(k, v) {
    const l = lang();
    let s = (TX[l] || TX['zh-TW'])[k]; if (s == null) s = TX['zh-TW'][k] || '';
    if (l === 'zh-CN') { try { if (typeof cvt === 'function') s = cvt(s); } catch (e) {} }
    return s.replace(/\{(\w+)\}/g, (m, x) => (v && v[x] != null ? v[x] : ''));
  }

  // ── 讀資料 ──
  const ls = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const lsJ = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
  const today = () => DayKey.today();
  const diff = (a, b) => { const x = DayKey.parse(a), y = DayKey.parse(b); return (x && y) ? Math.round((y - x) / 86400000) : 0; };   // b − a(天)
  const vocab = lv => { try { return (typeof getVocabData === 'function' ? getVocabData(lv) : []) || []; } catch (e) { return []; } };
  const grammar = lv => { try { return (typeof getGrammarData === 'function' ? (getGrammarData(lv).data || []) : []) || []; } catch (e) { return []; } };
  function premium() { try { return !!(window.ToolQuota && ((ToolQuota.isPremium && ToolQuota.isPremium()) || (ToolQuota.shouldGate && !ToolQuota.shouldGate()))); } catch (e) { return false; } }   // 同 path.js premium():訂閱/試用/App 內已購買;沒有 ToolQuota 一律當免費

  function scope() {
    const goal = ls('goal_level'); if (!LEVELS.includes(goal)) return null;
    const base = ls('base_level'), gi = LEVELS.indexOf(goal), bi = LEVELS.indexOf(base);
    const lvs = LEVELS.slice(bi + 1, gi + 1);
    return { goal, base: base || 'none', levels: lvs.length ? lvs : [goal] };
  }
  function scopeLabel(sc) { return sc.levels.length > 1 ? sc.levels[0].toUpperCase() + '–' + sc.goal.toUpperCase() : sc.goal.toUpperCase(); }

  // 單字:範圍內總數、已學(進過 SRS)、每天新學幾個(created 的本地日)
  function wordStats(sc) {
    let total = 0; sc.levels.forEach(l => { total += vocab(l).length; });
    const srs = lsJ('srs_data', {}), byDay = {}; let learned = 0;
    for (const k in srs) {
      const ci = k.indexOf(':'); if (ci < 0 || !sc.levels.includes(k.slice(0, ci))) continue;
      const e = srs[k]; if (!e) continue;
      learned++;
      const d = DayKey.of(e.created || e.lastReviewTs || 0) || '';
      byDay[d] = (byDay[d] || 0) + 1;
    }
    return { total, learned: Math.min(learned, total), byDay, srs };
  }
  // 文法:練過(grammar_srs)或在闖關裡學過(path_progress 做過的關帶的那個文法)都算
  function grammarStats(sc) {
    const ids = new Set(); sc.levels.forEach(l => grammar(l).forEach(g => { if (g && g.id) ids.add(g.id); }));
    const got = new Set(), gs = lsJ('grammar_srs', {});
    for (const id in gs) if (ids.has(id)) got.add(id);
    try {
      const pp = lsJ('path_progress', {});
      sc.levels.forEach(l => {
        const done = pp[l] && pp[l].done; if (!done || !window.Path || !Path.units) return;
        const us = Path.units(l);
        const skip = pp[l].skip || {};   // 自動定位跳過的關(skip=1 且沒真的過關)沒看過那個文法,不算
        Object.keys(done).forEach(k => { if (skip[k] && !(done[k] > 0)) return; const u = us[+k]; if (u && u.grammar && ids.has(u.grammar.id)) got.add(u.grammar.id); });
      });
    } catch (e) {}
    return { total: ids.size, learned: got.size, got, ids };
  }

  // ── 錨點 ──
  function load() { const s = lsJ(KEY, null); return (s && typeof s === 'object') ? s : null; }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function reserveFor(d) { return d >= 45 ? 7 : d >= 21 ? 5 : d >= 10 ? 2 : 0; }

  let memo = null, memoKey = '';
  function state() {
    const exam = ls('exam_date'), sc = scope(), t = today();
    const examOk = /^\d{4}-\d{2}-\d{2}$/.test(exam) && !!DayKey.parse(exam);
    if (!examOk) return { kind: 'unset' };
    const days = diff(t, exam);
    if (days < 0) return { kind: 'past' };
    if (!sc) return { kind: 'nogoal', days };
    const key = [t, exam, sc.goal, sc.base, ls('srs_data').length, ls('grammar_srs').length, ls('path_progress'), vocab(sc.goal).length, grammar(sc.goal).length, ls(KEY).length, premium() ? 1 : 0].join('|');
    if (memo && key === memoKey) return memo;
    const W = wordStats(sc), G = grammarStats(sc);
    if (!W.total) return { kind: 'loading', days };   // 單字資料還沒載到:先不排(也不建錨點),載完首頁會重畫
    // 錨點:考試日/目標/程度任何一個變了就從今天重新起算
    let st = load();
    if (!st || st.exam !== exam || st.goal !== sc.goal || st.base !== sc.base || !DayKey.parse(st.start) || st.start > t) {
      st = { v: 1, exam, goal: sc.goal, base: sc.base, start: t, r: reserveFor(days), gBase: G.learned, glog: {} };
      save(st);
    }
    if (!st.glog) st.glog = {};
    if (st.glog[t] !== G.learned) {   // 文法每天記一筆累計數,只留最近 200 天
      st.glog[t] = G.learned;
      const ks = Object.keys(st.glog).sort(); while (ks.length > 200) delete st.glog[ks.shift()];
      save(st);
    }
    const sd = d => Math.max(1, diff(d, exam) - st.r);                       // 從 d 這天算起還有幾個學習天
    const dayKeys = Object.keys(W.byDay).sort();
    const before = d => { let n = 0; for (const k of dayKeys) { if (k < d) n += W.byDay[k]; else break; } return n; };   // d 之前學了幾個
    const gAt = d => { let v = st.gBase || 0, bk = ''; for (const k in st.glog) if (k <= d && k > bk) { bk = k; v = st.glog[k]; } return v; };   // d 當天結束時的文法累計
    const needW = d => Math.max(0, Math.ceil((W.total - before(d)) / sd(d)));
    const needG = d => Math.max(0, Math.ceil((G.total - gAt(DayKey.addDays(d, -1))) / sd(d)));
    const need0 = Math.max(0, Math.ceil((W.total - before(st.start)) / sd(st.start)));
    const q0 = Math.min(CAP_W, need0);
    const g0 = Math.min(CAP_G, Math.max(0, Math.ceil((G.total - (st.gBase || 0)) / sd(st.start))));
    // 逐日回放(開始排的那天不算,從隔天起)
    let q = q0, gq = g0, streak = 0, since = 0; const events = [];
    for (let d = DayKey.addDays(st.start, 1); d < t; d = DayKey.addDays(d, 1)) {
      const rem = W.total - before(d), target = Math.min(q, rem), got = W.byDay[d] || 0;
      streak = (target > 0 && got < target) ? streak + 1 : 0;
      since++;
      const nx = DayKey.addDays(d, 1);
      if (streak >= MISS_N || (since >= WEEK && needW(nx) > q)) {
        const nq = Math.min(CAP_W, needW(nx)), ng = Math.min(CAP_G, Math.max(gq, needG(nx)));
        if (nq !== q || ng !== gq) events.push({ d: nx, from: q, to: nq, gFrom: gq, gTo: ng, days: sd(nx) });
        q = nq; gq = ng; streak = 0; since = 0;
      }
    }
    const prem = premium();
    const remW = W.total - before(t), doneW = W.byDay[t] || 0;
    const gPrev = gAt(DayKey.addDays(t, -1)), remG = Math.max(0, G.total - gPrev), doneG = Math.max(0, G.learned - gPrev);
    const useQ = prem ? q : q0, useG = prem ? gq : g0;
    const up = events.filter(e => e.to > e.from || e.gTo > e.gFrom).pop() || null;
    memoKey = key;
    memo = {
      kind: 'ok', days, sc, prem, exam, start: st.start, reserve: st.r, studyDays: sd(t),
      wTotal: W.total, wLearned: W.learned, gTotal: G.total, gLearned: G.learned,
      wTarget: Math.min(useQ, remW), wDone: doneW, gTarget: Math.min(useG, remG), gDone: doneG,
      q0, g0, q, gq, need0, needNow: needW(t), capped: need0 > CAP_W || needW(t) > CAP_W,
      behind: q > q0 || gq > g0, events, lastUp: up, upRecent: !!(up && diff(up.d, t) < WEEK),
    };
    return memo;
  }
  function sig() {
    try { const s = state(); return s.kind === 'ok' ? ['ok', s.days, s.wTarget, s.wDone, s.gTarget, s.gDone, s.wLearned, s.prem ? 1 : 0, s.behind ? 1 : 0, s.q, lang()].join('/') : s.kind + (s.days || '') + lang(); } catch (e) { return ''; }
  }

  // ── 動作 ──
  function tk(ev, p) { try { track(ev, p || {}); } catch (e) {} }
  function nextWords(n) {   // 範圍內由低到高,第一個還有沒學的級別,取 n 個(SRS.start 的 words 一次只能同一級)
    const s = state(); if (s.kind !== 'ok') return null;
    const srs = lsJ('srs_data', {});
    for (const lv of s.sc.levels) {
      const ws = vocab(lv).filter(v => v && v.w && !srs[lv + ':' + v.w]);
      if (ws.length) return { lv, words: ws.slice(0, n) };
    }
    return null;
  }
  function go(extra) {
    const s = state(); if (s.kind !== 'ok' || !window.SRS) return;
    const leftN = extra ? 10 : Math.max(1, Math.min(BATCH, s.wTarget - s.wDone));
    const nw = nextWords(leftN); if (!nw) return;
    tk('exam_plan_go', { n: nw.words.length, lv: nw.lv, extra: extra ? 1 : 0 });
    SRS.start(nw.lv, { words: nw.words });
  }
  function goGrammar() {
    const s = state(); if (s.kind !== 'ok') return;
    const G = grammarStats(s.sc);
    for (const lv of s.sc.levels) {
      const g = grammar(lv).find(x => x && x.id && !G.got.has(x.id));
      if (g) { tk('exam_plan_grammar', { lv }); if (window.GrammarDrill && GrammarDrill.startOne) GrammarDrill.startOne(g.id, lv); return; }
    }
  }
  function edit() { tk('exam_plan_edit'); try { if (window.Stats && Stats.openExam) Stats.openExam(); } catch (e) {} }
  function plans() {
    tk('exam_plan_upsell');
    try { if (window.ToolQuota && ToolQuota.goToPlans) { ToolQuota.goToPlans(); return; } } catch (e) {}
    location.href = 'pricing.html';
  }

  // ── 首頁卡 ──
  let cssDone = false;
  function ensureCss() {
    if (cssDone || document.getElementById('examPlanCss')) return; cssDone = true;
    const s = document.createElement('style'); s.id = 'examPlanCss';
    s.textContent = [
      '.ep-card{margin:14px 0;padding:16px 16px 15px;border-radius:20px;border:1px solid var(--bd);background:var(--bg2);box-shadow:0 3px 0 var(--bd);color:var(--tx);text-align:left}',
      '.hub.hg .ep-card{margin:24px 0 0}',
      '.ep-top{display:flex;align-items:center;justify-content:space-between;gap:10px}',
      '.ep-top b{display:flex;align-items:center;gap:7px;font-size:14px;min-width:0}.ep-top b i{color:var(--ac);flex:none}',
      '.ep-edit{flex:none;padding:7px 12px;border-radius:99px;border:1px solid var(--bd);background:var(--bg);color:var(--tx2);font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}',
      '.ep-cd{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 8px;margin-top:14px;font-size:13.5px;color:var(--tx2)}',
      '.ep-cd strong{font-size:36px;line-height:1;font-weight:900;color:var(--ac);font-variant-numeric:tabular-nums}',
      '.ep-sum{margin-top:12px;font-size:12.5px;color:var(--tx2)}',
      '.ep-bar{display:block;height:6px;margin-top:7px;border-radius:99px;background:var(--bd);overflow:hidden}.ep-bar b{display:block;height:100%;border-radius:99px;background:var(--ac)}',
      '.ep-sec{margin:16px 0 0;padding-top:14px;border-top:1px solid var(--bd);font-size:12.5px;font-weight:800;color:var(--tx2)}',
      '.ep-task{display:grid;grid-template-columns:34px minmax(0,1fr) auto;align-items:center;gap:4px 11px;padding:12px 0;border-bottom:1px solid var(--bd)}',
      '.ep-task-ic{grid-row:1 / span 2;width:34px;height:34px;border-radius:11px;display:flex;align-items:center;justify-content:center;background:rgba(var(--ac-rgb),.12);color:var(--ac);font-size:16px}',
      '.ep-task.ok .ep-task-ic{background:var(--correct-bg,#dcfce7);color:var(--correct-tx,#15803d)}',
      '.ep-task-t{font-size:14.5px;font-weight:700;min-width:0;overflow-wrap:anywhere}',
      '.ep-task-n{font-size:14.5px;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.ep-task .ep-bar{grid-column:2 / -1;margin-top:0}',
      '.ep-task-go{grid-column:2 / -1;justify-self:start;margin-top:6px;padding:8px 14px;border-radius:99px;border:1px solid var(--bd);background:var(--bg);color:var(--tx);font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}',
      '.ep-go{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin-top:14px;padding:14px;border:0;border-radius:14px;background:var(--ac);color:#fff;font:inherit;font-size:15.5px;font-weight:800;cursor:pointer}',
      '.ep-go.sub{background:var(--bg3);color:var(--tx);border:1px solid var(--bd)}',
      '.ep-ok{display:flex;align-items:center;gap:7px;margin-top:14px;font-size:14px;font-weight:800;color:var(--correct-tx,#15803d)}',
      '.ep-note{display:flex;align-items:flex-start;gap:8px;margin-top:14px;padding:11px 13px;border-radius:12px;background:var(--bg3);font-size:12.5px;line-height:1.6;color:var(--tx2)}',
      '.ep-note>i{flex:none;margin-top:2px}.ep-note span{min-width:0;overflow-wrap:anywhere}',
      '.ep-note.up{background:rgba(var(--ac-rgb),.08);color:var(--tx)}.ep-note.up>i{color:var(--ac)}',
      '.ep-lock{display:block;margin-top:14px;padding:13px;border-radius:12px;border:1px dashed rgba(var(--ac-rgb),.55);background:rgba(var(--ac-rgb),.05);font-size:12.5px;line-height:1.6;color:var(--tx)}',
      '.ep-lock-t{display:flex;align-items:flex-start;gap:8px}.ep-lock-t>i{flex:none;margin-top:2px;color:var(--ac)}.ep-lock-t span{min-width:0;overflow-wrap:anywhere}',
      '.ep-lock button{display:block;margin:10px 0 0 24px;padding:8px 14px;border-radius:99px;border:0;background:var(--ac);color:#fff;font:inherit;font-size:12.5px;font-weight:800;cursor:pointer}',
      '.ep-set{display:flex;align-items:center;gap:11px;width:100%;margin:14px 0;padding:13px 15px;border-radius:16px;border:1px dashed rgba(var(--ac-rgb),.5);background:rgba(var(--ac-rgb),.05);color:var(--tx);font:inherit;font-size:13.5px;font-weight:700;text-align:left;cursor:pointer}',
      '.hub.hg .ep-set{margin:24px 0 0}',
      '.ep-set>i{flex:none;color:var(--ac)}.ep-set span{flex:1;min-width:0;overflow-wrap:anywhere;line-height:1.5}.ep-set em{flex:none;font-style:normal;color:var(--tx3);font-size:18px}',
    ].join('\n');
    document.head.appendChild(s);
  }
  const pct = (a, b) => (b > 0 ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 0);
  function setRow(k) { return '<button type="button" class="ep-set" data-nolang onclick="ExamPlan.edit()"><i data-ic=calendar></i><span>' + T(k) + '</span><em>›</em></button>'; }
  function taskRow(ic, name, done, target, extra) {
    const ok = target > 0 && done >= target;
    return '<div class="ep-task' + (ok ? ' ok' : '') + '"><span class="ep-task-ic"><i data-ic=' + (ok ? 'check' : ic) + '></i></span>'
      + '<span class="ep-task-t">' + name + '</span><span class="ep-task-n">' + done + ' / ' + target + '</span>'
      + '<i class="ep-bar"><b style="width:' + pct(done, target) + '%"></b></i>' + (extra || '') + '</div>';
  }
  function hubHtml() {
    let s; try { s = state(); } catch (e) { return ''; }
    if (!s || s.kind === 'loading') return '';
    ensureCss();
    if (s.kind === 'unset') return setRow('set');
    if (s.kind === 'past') return setRow('past');
    if (s.kind === 'nogoal') return setRow('needGoal');
    const lv = s.sc.goal.toUpperCase(), sl = scopeLabel(s.sc);
    const wLeft = Math.max(0, s.wTarget - s.wDone), allToday = wLeft === 0 && (s.gTarget === 0 || s.gDone >= s.gTarget);
    let note = '';
    if (s.wTotal - s.wLearned <= 0) note = '<div class="ep-note"><i data-ic=check></i><span>' + T('learned', { lv: sl }) + '</span></div>';
    else if (s.prem && s.upRecent) {
      const e = s.lastUp;
      note = '<div class="ep-note up"><i data-ic=refresh></i><span>' + T('rebal', { d: e.days, a: e.from, b: e.to }) + (e.gTo > e.gFrom ? T('rebalG', { a: e.gFrom, b: e.gTo }) : '') + '</span></div>';
    } else if (s.prem) note = '<div class="ep-note"><i data-ic=flag></i><span>' + (s.reserve > 0 ? T('track', { r: s.reserve }) : T('track0')) + '</span></div>';
    if (s.capped && s.wTotal - s.wLearned > 0) note += '<div class="ep-note"><i data-ic=warning></i><span>' + T('cap', { n: Math.max(s.need0, s.needNow), c: CAP_W }) + '</span></div>';
    if (!s.prem) note += '<div class="ep-lock"><div class="ep-lock-t"><i data-ic=lock></i><span>' + (s.behind ? T('freeBehind', { d: s.studyDays, b: s.q }) : T('free')) + '</span></div>'
      + '<button type="button" onclick="ExamPlan.plans()">' + T('plans') + ' ›</button></div>';
    return '<div class="ep-card" data-nolang>'
      + '<div class="ep-top"><b><i data-ic=calendar></i>' + T('title') + ' · ' + lv + '</b><button type="button" class="ep-edit" onclick="ExamPlan.edit()">' + T('adjust') + '</button></div>'
      + (s.days === 0 ? '<div class="ep-cd"><span>' + T('examDay') + '</span></div>'
        : '<div class="ep-cd"><span>' + T('left', { lv: lv }) + '</span><strong>' + s.days + '</strong><span>' + T('day') + '</span></div>')
      + '<div class="ep-sum">' + T('total', { lv: sl, a: s.wLearned, b: s.wTotal }) + '<i class="ep-bar"><b style="width:' + pct(s.wLearned, s.wTotal) + '%"></b></i></div>'
      + '<div class="ep-sec">' + T('tasks') + '</div>'
      + ((s.wTarget > 0 || s.wDone > 0) ? taskRow('book', T('w'), s.wDone, Math.max(s.wTarget, 0)) : '')
      + ((s.gTarget > 0 || s.gDone > 0) ? taskRow('edit', T('g'), s.gDone, s.gTarget, (s.gTarget > s.gDone ? '<button type="button" class="ep-task-go" onclick="ExamPlan.goGrammar()">' + T('gGo') + ' ›</button>' : '')) : '')
      + (wLeft > 0 ? '<button type="button" class="ep-go" onclick="ExamPlan.go()"><i data-ic=play></i> ' + T('go') + '</button>'
        : (allToday ? '<div class="ep-ok"><i data-ic=check></i> ' + T('doneAll') + '</div>' : '')
          + (s.wTotal - s.wLearned > 0 ? '<button type="button" class="ep-go sub" onclick="ExamPlan.go(1)">' + T('more', { n: 10 }) + '</button>' : ''))
      + note
      + '</div>';
  }

  return { state, sig, hubHtml, go, goGrammar, edit, plans, _T: T, CAP_W, MISS_N };
})();
if (typeof window !== 'undefined') window.ExamPlan = ExamPlan;
