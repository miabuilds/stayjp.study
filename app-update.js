// app-update.js — App 內「有新版本,請更新」提醒(2026-12-19 Mia:「之後有更新都跳提醒,說有啥更新請大家更新」)
// 只在手機 App 裡動作:讀 app-version.json,手上的版本比商店的舊,就用整頁介紹(intro-sheet.js)滑上來,
// 上半是新圖示+版本徽章+這版有什麼,下面一顆「去更新」直接開商店。
//
// ── 之後每次 App 出新版:只改 app-version.json(不用改這支、不用 bump)──
//   ・新版在商店「真的上架」後,把該平台的 v 改成新版號(iOS / Android 分開,哪邊先上就先改哪邊)
//   ・notes 加一筆該版號的說明(chips 最多三個短字、lines 條列;android 沒有的功能用 chips_android 另寫)
// 規則:
//   ・按「晚點再說」或關掉 → 3 天後再提醒;同一版最多提醒 4 次,不會每次開都跳
//   ・首頁露在最上面才出;別的整頁介紹(新功能公告)正開著就等它關掉
//   ・讀不到設定檔、版本號看不懂、不在 App 裡 → 什麼都不做
// 記錄:localStorage stayjp_app_update:{ v:版本, n:提醒過幾次, until:'YYYY-MM-DD' 之前不再提醒 }
const AppUpdate = (() => {
  const KEY = 'stayjp_app_update', SNOOZE_DAYS = 3, MAX_ASK = 4;
  const UI = {
    'zh-TW': { tag: '有新版本', h: 'StayJP {v} 可以更新了', lead: '這版有：', cta: '去更新', later: '晚點再說', close: '關閉' },
    en: { tag: 'Update available', h: 'StayJP {v} is ready', lead: 'In this version:', cta: 'Update now', later: 'Later', close: 'Close' },
    ko: { tag: '새 버전', h: 'StayJP {v} 업데이트가 나왔어요', lead: '이번 버전:', cta: '업데이트하기', later: '나중에', close: '닫기' },
    vi: { tag: 'Có bản mới', h: 'Đã có StayJP {v}', lead: 'Trong bản này:', cta: 'Cập nhật', later: 'Để sau', close: 'Đóng' },
    id: { tag: 'Versi baru', h: 'StayJP {v} sudah tersedia', lead: 'Di versi ini:', cta: 'Perbarui', later: 'Nanti saja', close: 'Tutup' },
    th: { tag: 'มีเวอร์ชันใหม่', h: 'StayJP {v} พร้อมให้อัปเดตแล้ว', lead: 'ในเวอร์ชันนี้:', cta: 'อัปเดตเลย', later: 'ไว้ทีหลัง', close: 'ปิด' },
  };
  function lang() { try { return (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : (localStorage.getItem('ui_lang') || 'zh-TW'); } catch (e) { return 'zh-TW'; } }
  function zhcn(x) { try { if (typeof cvt === 'function') return cvt(x); } catch (e) {} return x; }
  function pickLang(map) {   // 目前語言 → 簡中用繁中轉 → 英文 → 繁中
    const l = lang(); if (!map) return null;
    if (map[l]) return map[l];
    if (l === 'zh-CN' && map['zh-TW']) { const o = {}; Object.keys(map['zh-TW']).forEach((k) => { const v = map['zh-TW'][k]; o[k] = Array.isArray(v) ? v.map(zhcn) : zhcn(v); }); return o; }
    return map[/^zh/.test(l) ? 'zh-TW' : 'en'] || map['zh-TW'] || null;
  }
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => ymd(new Date());
  const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };
  // 版本比大小:只認 1.2.3 這種;看不懂回 null(當作不用提醒)
  function cmp(a, b) {
    if (!/^\d+(\.\d+){0,3}$/.test(String(a)) || !/^\d+(\.\d+){0,3}$/.test(String(b))) return null;
    const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0 ? -1 : 1; }
    return 0;
  }
  function load() { let v = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} return (v && typeof v === 'object') ? v : {}; }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return localStorage.getItem(KEY) != null; } catch (e) { return false; } }
  function ga(ev, p) { try { if (typeof gtag === 'function') gtag('event', ev, p || {}); } catch (e) {} }
  function native() { const n = window.STAYJP_NATIVE; return (n && n.isNativeApp && (n.platform === 'ios' || n.platform === 'android')) ? n : null; }
  function homeOnTop() {
    if (document.hidden) return false;
    if (window.IntroSheet && IntroSheet.isOpen()) return false;
    const h = document.elementFromPoint(window.innerWidth / 2, window.innerHeight * 0.4);
    return !!(h && h.closest && h.closest('.hub'));
  }
  function openStore(url) {
    try { if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'OPEN_STORE', url: url })); return; } } catch (e) {}
    try { const w = window.open(url, '_blank', 'noopener'); if (!w) location.href = url; } catch (e) { location.href = url; }
  }

  let cfg = null, asked = false, tries = 0, timer = 0;
  // 這個人現在該不該被提醒;要的話回 { v, url, platform, note }
  function due(c, n, s, t) {
    if (!c || !n) return null;
    const p = c[n.platform]; if (!p || !p.v || !p.url) return null;
    if (cmp(n.appVersion, p.v) !== -1) return null;                    // 一樣新、比較新、或看不懂 → 不提醒
    if (s.v === p.v) { if ((s.n || 0) >= MAX_ASK) return null; if (s.until && t < s.until) return null; }
    return { v: p.v, url: p.url, platform: n.platform, note: pickLang((c.notes || {})[p.v]) };
  }
  // 滑上來。isDemo = 預覽(不寫紀錄、不送 GA、按了也不開商店)
  function show(d, isDemo) {
    if (!window.IntroSheet || IntroSheet.isOpen()) return false;
    const ui = pickLang(UI), note = d.note || {};
    const chips = (d.platform === 'android' && note.chips_android) || note.chips || [];
    const lines = note.lines || [];
    const body = lines.length ? ui.lead + '\n' + lines.map((x) => '・' + x).join('\n') : '';
    const ok = IntroSheet.open({
      id: 'appUpdSheet', title: ui.tag, close: ui.close, done: ui.cta,
      pages: [{ demo: IntroSheet.demo.update(d.v, chips), h: ui.h.replace('{v}', d.v), b: body }],
      cta2: { label: ui.later, fn: () => {} },
      onDone: () => { if (!isDemo) openStore(d.url); },
      onClose: (how) => {
        if (isDemo) return;
        const s = load(), same = s.v === d.v;
        save({ v: d.v, n: (same ? (s.n || 0) : 0) + 1, until: addDays(how === 'done' ? 1 : SNOOZE_DAYS) });   // 按了去更新:明天還是舊版才再提醒
        ga(how === 'done' ? 'app_update_go' : 'app_update_later', { v: d.v, platform: d.platform });
      },
    });
    if (ok && !isDemo) ga('app_update_show', { v: d.v, platform: d.platform });
    return ok;
  }
  function attempt() {
    timer = 0;
    if (asked) return;
    let d = null; try { d = due(cfg, native(), load(), today()); } catch (e) { return; }
    if (!d) return;
    if (!homeOnTop()) { if (++tries < 8) timer = setTimeout(attempt, 15000); return; }   // 首頁被蓋著(新功能公告/引導/付費牆):等一下再試
    if (show(d, false)) asked = true;
  }
  function check() {
    if (!native() || asked || timer) return;
    const go = () => { tries = 0; timer = setTimeout(attempt, 2600); };   // 比新功能公告(0.9 秒)晚,讓它先出
    if (cfg) { go(); return; }
    try {
      fetch('app-version.json?t=' + Date.now(), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) { cfg = j; go(); } }).catch(() => {});
    } catch (e) {}
  }
  // 預覽(寫說明時自己看、版面檢查用):AppUpdate.preview('1.0.13','ios')
  function preview(v, platform) {
    const run = (c) => show({ v: v || (c.ios && c.ios.v) || '1.0.0', url: 'https://stayjp.study', platform: platform || 'ios', note: pickLang((c.notes || {})[v]) }, true);
    if (cfg) return run(cfg);
    return fetch('app-version.json?t=' + Date.now(), { cache: 'no-store' }).then((r) => r.json()).then((j) => { cfg = j; return run(j); });
  }
  if (typeof document !== 'undefined') {
    const boot = () => { try { check(); } catch (e) {} };
    if (document.readyState === 'complete') boot(); else window.addEventListener('load', boot);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) boot(); });   // 從背景回來也檢查一次
  }
  return { check, preview, cmp, due, KEY };
})();
if (typeof window !== 'undefined') window.AppUpdate = AppUpdate;   // const 不會自己掛到 window
