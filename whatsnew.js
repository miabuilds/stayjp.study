// whatsnew.js — 新功能上線提示(2026-12-15 Mia:「之後有新功能上線跳通知讓大家知道」)
// 首頁上方一張小卡(不是彈窗、不蓋任何按鈕):老用戶打開首頁,有他沒看過的新功能公告就顯示最新的那一則;
// 看過(在畫面上停留約 2 秒)、按了按鈕、或按 ✕ 關掉之後就不再出現。
//
// ── 之後有新功能要公告:只改下面 LIST,在最上面加一筆,然後 bump app.html 裡 whatsnew.js 的 ?v= ──
//   id    不能重複(建議 年-月-功能),「看過沒」是用它記的;改了 id 等於重新公告一次
//   date  上線日。當天起顯示,預設顯示 30 天(要改用 days: 天數,或 until: 'YYYY-MM-DD' 指定最後一天)
//   icon  icons.js 裡的圖示名(不放 emoji)
//   go    按主要按鈕要做的事(開哪個畫面);go2 + cta2 是第二顆按鈕,可以不寫
//   tx    七語文字:t 標題、d 一句說明、cta 主要按鈕、cta2 第二顆按鈕。簡中不用寫(從繁中自動轉);哪個語言沒寫就顯示繁中
//         ctaOn + on():on() 回 true 時主要按鈕改顯示 ctaOn(例:已經設過考試日的人看到「看我的考試計畫」),可以不寫
//
// 規則(都在下面 pick()):
//   ・一次只顯示一則(最新的);同時有好幾則沒看過,舊的直接記成看過,不會一則一則排隊跳
//   ・全新用戶(今天才第一次來)不顯示,而且把現有公告都記成看過——對他來說每個功能都是新的
//   ・卡片畫在首頁內容裡,其他面板/新手引導/付費牆開著時它在底下,被蓋住的時候不算「看過」,回到首頁才開始算
//   ・保險:同一則最多在 3 次開啟中出現(怕有的瀏覽器量不到「看過」,變成永遠都在)
// 記錄只放 localStorage stayjp_whatsnew:{ seen:{id:日期}, imp:{id:出現過幾次}, first:第一次載到這支的日期 },不進雲端同步。
const WhatsNew = (() => {
  const KEY = 'stayjp_whatsnew';
  const DEFAULT_DAYS = 30, MAX_IMP = 3;

  // ====== 公告清單(新的放最上面)======
  const LIST = [
    {
      id: '2026-12-exam-plan-mock-weak', date: '2026-12-15', icon: 'calendar',
      go: goExamPlan, go2: () => { if (window.MockExam && MockExam.start) MockExam.start(); },
      on: () => { try { return !!(window.ExamPlan && ExamPlan.state().kind === 'ok'); } catch (e) { return false; } },
      tx: {
        'zh-TW': { t: '考試計畫、模擬考弱點分析上線了',
          d: '設好 JLPT 考試日和目標級別，首頁會幫你排每天要背幾個單字、幾個文法。模擬考考完也看得到各題型錯誤率和最弱的三類（Premium）。',
          cta: '設定考試日', ctaOn: '看我的考試計畫', cta2: '去考模擬考' },
        en: { t: 'Exam plan and mock-exam weak spots are here',
          d: 'Set your JLPT date and target level, and the home screen works out how many words and grammar points to learn each day. After a mock exam you can also see your error rate by question type and your three weakest areas (Premium).',
          cta: 'Set exam date', ctaOn: 'See my exam plan', cta2: 'Take a mock exam' },
        ko: { t: '시험 계획과 모의고사 약점 분석이 생겼어요',
          d: 'JLPT 시험일과 목표 레벨을 설정하면 하루에 외울 단어와 문법 개수를 홈에서 계산해 드려요. 모의고사를 마치면 유형별 오답률과 가장 약한 유형 세 가지도 볼 수 있어요(Premium).',
          cta: '시험일 설정', ctaOn: '내 시험 계획 보기', cta2: '모의고사 보기' },
        vi: { t: 'Đã có Kế hoạch ôn thi và Phân tích điểm yếu',
          d: 'Đặt ngày thi JLPT và cấp độ mục tiêu, trang chủ sẽ tính mỗi ngày bạn cần học bao nhiêu từ và mẫu ngữ pháp. Sau khi làm đề thi thử, bạn còn xem được tỷ lệ sai theo từng dạng câu hỏi và ba dạng yếu nhất (Premium).',
          cta: 'Đặt ngày thi', ctaOn: 'Xem kế hoạch của tôi', cta2: 'Làm đề thi thử' },
        id: { t: 'Rencana ujian dan analisis kelemahan tryout sudah hadir',
          d: 'Atur tanggal ujian JLPT dan level target, lalu beranda akan menghitung berapa kata dan tata bahasa yang perlu dipelajari tiap hari. Setelah tryout, kamu juga bisa melihat tingkat kesalahan per jenis soal dan tiga jenis soal terlemahmu (Premium).',
          cta: 'Atur tanggal ujian', ctaOn: 'Lihat rencana ujian', cta2: 'Kerjakan tryout' },
        th: { t: 'มีแผนเตรียมสอบและวิเคราะห์จุดอ่อนแล้ว',
          d: 'ตั้งวันสอบ JLPT และระดับเป้าหมาย แล้วหน้าแรกจะคำนวณให้ว่าต้องท่องคำศัพท์และไวยากรณ์วันละเท่าไร หลังทำข้อสอบจำลองยังดูอัตราการตอบผิดแยกตามประเภทข้อสอบ และ 3 ประเภทที่อ่อนที่สุดได้ด้วย (Premium)',
          cta: 'ตั้งวันสอบ', ctaOn: 'ดูแผนเตรียมสอบ', cta2: 'ทำข้อสอบจำลอง' },
      },
    },
  ];
  // 「新功能」小標 + 關閉鈕的無障礙名稱
  const UI = {
    'zh-TW': { tag: '新功能', close: '關閉' }, en: { tag: 'New', close: 'Close' }, ko: { tag: '새 기능', close: '닫기' },
    vi: { tag: 'Mới', close: 'Đóng' }, id: { tag: 'Baru', close: 'Tutup' }, th: { tag: 'ใหม่', close: 'ปิด' },
  };

  // 考試計畫:已經排好(首頁有那張卡)就捲過去閃一下;還沒設就開「我的 → 設定」的考試日
  function goExamPlan() {
    const c = document.querySelector('.ep-card');
    if (c && c.offsetParent) {
      try { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { c.scrollIntoView(); }
      const old = c.style.boxShadow; c.style.transition = 'box-shadow .3s'; c.style.boxShadow = '0 0 0 2px var(--ac)';
      setTimeout(() => { c.style.boxShadow = old; }, 1800);
      return;
    }
    if (window.Stats && Stats.openExam) Stats.openExam();
  }

  // ====== 這個站的接法 ======
  function lang() { try { return (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : (localStorage.getItem('ui_lang') || 'zh-TW'); } catch (e) { return 'zh-TW'; } }
  function loc(map) {   // 取目前語言那份;簡中 = 繁中轉字;沒寫的語言退回繁中
    const l = lang(), zh = map['zh-TW'] || {};
    if (l === 'zh-CN' && !map[l]) { const o = {}; Object.keys(zh).forEach(k => { let s = zh[k]; try { if (typeof cvt === 'function') s = cvt(s); } catch (e) {} o[k] = s; }); return o; }
    return Object.assign({}, zh, map[l] || {});
  }
  // 老用戶 = 今天以前就有學習紀錄,或這支檔今天以前就在他的裝置上跑過。今天才第一次來的人不算
  function oldUser(t, first) {
    try { if (Object.keys(JSON.parse(localStorage.getItem('study_log') || '{}') || {}).some(k => /^\d{4}-\d{2}-\d{2}$/.test(k) && k < t)) return true; } catch (e) {}
    return !!first && first < t;
  }
  function ga(ev, p) { try { if (typeof gtag === 'function') gtag('event', ev, p || {}); } catch (e) {} }
  function ic(name, size) { try { if (typeof window.icon === 'function') return window.icon(name, { size: size }); } catch (e) {} return ''; }
  const NOLANG = 'data-nolang';   // 文字自帶七語,整張卡不再過翻譯層
  const CSS_SITE = '.whn-card{--whn-soft:rgba(var(--ac-rgb),.12);--whn-line:rgba(var(--ac-rgb),.45);--whn-on:#fff;box-shadow:0 3px 0 var(--bd)}'
    + '.hub.hg .whn-card{margin:24px 0 0}';

  // ====== 以下三個站共用(StayJP / StayKR / BirdSpeak 同一份邏輯)======
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => ymd(new Date());
  const addDays = (s, n) => { const p = s.split('-').map(Number); return ymd(new Date(p[0], p[1] - 1, p[2] + n)); };
  const esc = x => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const live = (x, t) => x.date <= t && t <= (x.until || addDays(x.date, x.days || DEFAULT_DAYS));
  function load() {
    let v = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!v || typeof v !== 'object') v = {};
    return { seen: v.seen || {}, imp: v.imp || {}, first: v.first || '' };
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return localStorage.getItem(KEY) != null; } catch (e) { return false; } }

  let cur = '', closed = false, counted = false, timer = null, demo = false;
  // 這次要顯示哪一則(沒有就回 null)。首頁每次重畫都會問一次,所以同一次開啟要回同一則
  function pick() {
    if (demo) return LIST.find(y => y.id === cur) || null;
    if (closed) return null;
    const t = today(), s = load();
    if (!s.first) { s.first = t; if (!save(s)) return null; }   // 存不進去(無痕/儲存被關)就不顯示,不然會每次都跳
    if (cur) {   // 這次開啟已經在顯示的那則:今天之內留著(首頁重畫時不要突然消失),換日或過期就收
      const x = LIST.find(y => y.id === cur);
      return (x && live(x, t) && (!s.seen[cur] || s.seen[cur] === t)) ? x : null;
    }
    const fresh = LIST.filter(x => x && x.id && x.date && live(x, t) && !s.seen[x.id]).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    if (!fresh.length) return null;
    if (!oldUser(t, s.first)) { fresh.forEach(x => { s.seen[x.id] = 'new'; }); save(s); return null; }
    const x = fresh[0];
    fresh.slice(1).forEach(y => { s.seen[y.id] = 'older'; });   // 一次只講最新的
    if ((s.imp[x.id] || 0) >= MAX_IMP) { s.seen[x.id] = 'max'; save(s); return null; }
    if (!counted) { counted = true; s.imp[x.id] = (s.imp[x.id] || 0) + 1; }
    if (!save(s)) return null;
    cur = x.id;
    return x;
  }
  function markSeen() {
    if (!cur || demo) return;
    const s = load(); if (s.seen[cur]) return;
    s.seen[cur] = today(); save(s);
  }
  // 卡片真的露在畫面上、上面沒有蓋別的東西(面板/引導/付費牆)才算看得到
  function visibleNow() {
    const el = document.getElementById('whnCard'); if (!el || document.hidden) return false;
    const r = el.getBoundingClientRect(); if (r.width < 40 || r.height < 20) return false;
    return [0.5, 0.3, 0.7].some(f => {
      const x = r.left + r.width / 2, y = r.top + r.height * f;
      if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return false;
      const h = document.elementFromPoint(x, y);
      return !!(h && el.contains(h));
    });
  }
  function watch() {
    if (timer || demo) return;
    let hits = 0, gone = 0;
    timer = setInterval(() => {
      if (!document.getElementById('whnCard')) { if (++gone > 8) { clearInterval(timer); timer = null; } return; }
      gone = 0;
      hits = visibleNow() ? hits + 1 : 0;
      if (hits >= 3) {   // 連續約 2 秒都看得到
        clearInterval(timer); timer = null;
        const s = load();
        if (!s.seen[cur]) { markSeen(); ga('whatsnew_show', { id: cur }); }
      }
    }, 700);
  }
  function removeCard() { const el = document.getElementById('whnCard'); if (el) el.remove(); }
  function act(n) {
    const x = LIST.find(y => y.id === cur); if (!x) return;
    markSeen(); closed = true; removeCard();
    if (!demo) ga('whatsnew_go', { id: x.id, btn: n === 2 ? 2 : 1 });
    demo = false;
    try { (n === 2 ? x.go2 : x.go)(); } catch (e) { try { console.error(e); } catch (e2) {} }
  }
  function close() { markSeen(); closed = true; removeCard(); if (!demo) ga('whatsnew_close', { id: cur }); demo = false; }
  // 預覽用(寫新公告時自己看、版面檢查用):不管看過沒、過期沒、是不是新用戶,下次畫首頁就顯示這一則,不寫任何紀錄。
  // 在瀏覽器 console 打 WhatsNew.preview() 再回首頁;不給 id 就是清單第一則
  function preview(id) { const x = LIST.find(y => y.id === id) || LIST[0]; if (!x) return false; demo = true; closed = false; cur = x.id; return true; }

  let cssDone = false;
  function ensureCss() {
    if (cssDone || document.getElementById('whatsnewCss')) return; cssDone = true;
    const st = document.createElement('style'); st.id = 'whatsnewCss';
    st.textContent = [
      '.whn-card{margin:14px 0;padding:14px 15px 15px;border-radius:18px;border:1px solid var(--whn-line,var(--bd));background:var(--bg2);color:var(--tx);text-align:left;box-sizing:border-box;min-width:0}',
      '.whn-head{display:flex;align-items:flex-start;gap:11px}',
      '.whn-ic{flex:none;width:36px;height:36px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:var(--whn-soft);color:var(--ac)}',
      '.whn-tt{flex:1;min-width:0;padding-top:1px}',
      '.whn-tag{display:block;font-size:11.5px;font-weight:800;line-height:1.3;color:var(--ac)}',
      '.whn-t{display:block;margin-top:3px;font-size:15px;font-weight:800;line-height:1.45;color:var(--tx);overflow-wrap:anywhere}',
      '.whn-x{flex:none;width:40px;height:40px;margin:-9px -10px 0 -4px;padding:0;border:0;border-radius:50%;background:none;color:var(--tx3,var(--tx2));display:flex;align-items:center;justify-content:center;cursor:pointer}',
      '.whn-d{margin:11px 0 0;font-size:13px;line-height:1.65;color:var(--tx2);overflow-wrap:anywhere}',
      '.whn-btns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:14px}',
      '.whn-btns.one{grid-template-columns:minmax(0,1fr)}',
      '@media(max-width:360px){.whn-btns{grid-template-columns:minmax(0,1fr)}}',
      '.whn-btns button{min-height:42px;padding:9px 12px;border-radius:13px;font:inherit;font-size:13.5px;font-weight:800;line-height:1.35;cursor:pointer;overflow-wrap:anywhere;box-sizing:border-box}',
      '.whn-go{border:1px solid var(--ac);background:var(--ac);color:var(--whn-on,#fff)}',
      '.whn-go2{border:1px solid var(--bd);background:transparent;color:var(--tx)}',
      CSS_SITE,
    ].join('\n');
    document.head.appendChild(st);
  }
  // 首頁在畫的時候呼叫:回一段 HTML(沒有要顯示的就回空字串)
  function card() {
    let x = null; try { x = pick(); } catch (e) { return ''; }
    if (!x) return '';
    let tx, ui, on = false;
    try { tx = loc(x.tx); ui = loc(UI); on = !!(x.on && tx.ctaOn && x.on()); } catch (e) { return ''; }
    if (!tx.t || !tx.cta || typeof x.go !== 'function') return '';
    ensureCss(); watch();
    const two = !!(tx.cta2 && typeof x.go2 === 'function');
    return '<div class="whn-card" id="whnCard" ' + NOLANG + '>'
      + '<div class="whn-head"><span class="whn-ic">' + ic(x.icon || 'sparkle', 20) + '</span>'
      + '<span class="whn-tt"><span class="whn-tag">' + esc(ui.tag) + '</span><b class="whn-t">' + esc(tx.t) + '</b></span>'
      + '<button type="button" class="whn-x" onclick="WhatsNew.close()" aria-label="' + esc(ui.close) + '">' + ic('x', 18) + '</button></div>'
      + (tx.d ? '<p class="whn-d">' + esc(tx.d) + '</p>' : '')
      + '<div class="whn-btns' + (two ? '' : ' one') + '"><button type="button" class="whn-go" onclick="WhatsNew.act(1)">' + esc(on ? tx.ctaOn : tx.cta) + '</button>'
      + (two ? '<button type="button" class="whn-go2" onclick="WhatsNew.act(2)">' + esc(tx.cta2) + '</button>' : '') + '</div>'
      + '</div>';
  }

  // 給首頁的「內容有沒有變」簽章用(引導版首頁內容沒變就不重畫):現在該顯示哪一則
  function sig() { try { const x = pick(); return x ? x.id + (demo ? ':demo' : '') : ''; } catch (e) { return ''; } }

  return { card, act, close, preview, sig, LIST, KEY };
})();
if (typeof window !== 'undefined') window.WhatsNew = WhatsNew;   // const 不會自己掛到 window
