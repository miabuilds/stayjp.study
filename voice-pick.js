// voice-pick.js — 換朗讀聲音的共用入口(2026-12-18 Mia:「每一個有出現聲音的地方,都讓 user 可以換聲音;
//   有 Premium 才可以換;想換卻沒有 Premium 就跳提示說要買 Premium」「免費試聽可以改成 10 句」)。
//
// 做法:不在三十幾個喇叭旁邊各塞一顆按鈕,而是「只要站上的朗讀音檔一開始播」,畫面左邊就滑出一個小耳標「聲音」,
//   幾秒後自己收回去;點它從下面滑上來一張選單(標準/自然語音女/自然語音男,各有試聽)。所有頁面、所有播放點共用這一支。
// 規則:
//   ・標準聲:誰都可以選
//   ・自然語音(Premium):有 Premium 直接換;沒有 Premium → 今天的免費試聽還有剩就讓他先用(選單上寫剩幾句),
//     用完了再點 → 跳「自然語音是 Premium 功能」+「看方案」(App 內開原生付費牆,不開網頁價格頁)
//   ・只動 transform / opacity;開了「減少動態效果」就不滑動。不用 emoji、不用原生 alert、高度不用 dvh。
// 需要 tts-config.js(ttsVoice / ttsHasPremium / ttsGFreeLeft / ttsGSampleUrl)。設定頁原本的聲音選單(study-plan.js)照舊。
const VoicePick = (() => {
  const root = window;
  const VOICES = [
    ['2', '標準', 'Standard', '四国めたん・女', 'Metan, female', false],
    ['leda', 'Leda', 'Leda', '女・自然語音', 'Female, natural voice', true],
    ['charon', 'Charon', 'Charon', '男・自然語音', 'Male, natural voice', true],
  ];
  // 試聽句(hash 來自 audio/tts/manifest.js,三種聲音都有;跟 study-plan.js 同一組)
  const SAMPLES = ['abc98d724a26', '20427a708c3f', 'e2699b27128a'];
  const zh = () => { try { return /^zh/.test(localStorage.getItem('ui_lang') || 'zh-TW'); } catch (e) { return true; } };
  const L = (a, b) => (zh() ? a : b);
  const esc = (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cur = () => { try { return root.ttsVoice ? root.ttsVoice() : '2'; } catch (e) { return '2'; } };
  const prem = () => { try { return !!(root.ttsHasPremium && root.ttsHasPremium()); } catch (e) { return false; } };
  const left = () => { try { return root.ttsGFreeLeft ? root.ttsGFreeLeft() : 0; } catch (e) { return 0; } };
  const IC = {
    vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  };
  const CSS = `
.vpk-tab{position:fixed;left:0;top:46%;z-index:3500;display:flex;flex-direction:column;align-items:center;gap:3px;width:30px;padding:9px 0 8px;border:1px solid var(--bd);border-left:0;border-radius:0 12px 12px 0;background:var(--bg2);color:var(--tx2);font:inherit;font-size:10.5px;font-weight:700;line-height:1.15;box-shadow:0 4px 14px rgba(0,0,0,.12);cursor:pointer;transform:translate3d(-110%,0,0);opacity:0;transition:transform .46s cubic-bezier(.32,.72,0,1),opacity .3s ease;-webkit-tap-highlight-color:transparent;pointer-events:none}
.vpk-tab.on{transform:none;opacity:.94;pointer-events:auto}
.vpk-tab:active{opacity:.6}
.vpk-tab svg{width:15px;height:15px;color:var(--ac)}
.vpk-tab span{writing-mode:vertical-rl;letter-spacing:.08em}
.vpk{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;background:rgba(20,16,12,0);transition:background .3s ease;-webkit-tap-highlight-color:transparent}
.vpk.in{background:rgba(20,16,12,.36)}
.vpk-sheet{width:100%;max-width:520px;max-height:88%;overflow:auto;background:var(--bg2);border-radius:22px 22px 0 0;padding:8px 18px calc(env(safe-area-inset-bottom) + 18px);box-shadow:0 -10px 40px rgba(0,0,0,.18);transform:translate3d(0,100%,0);transition:transform .5s cubic-bezier(.32,.72,0,1);will-change:transform}
.vpk.in .vpk-sheet{transform:none}
.vpk.out .vpk-sheet{transform:translate3d(0,100%,0);transition-duration:.32s;transition-timing-function:cubic-bezier(.4,0,.8,.4)}
@media(min-width:560px){.vpk{align-items:center}.vpk-sheet{border-radius:22px;padding-bottom:20px}}
.vpk-grip{width:38px;height:4px;border-radius:99px;background:var(--bd);margin:2px auto 10px}
.vpk-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:4px}
.vpk-top b{font-size:17px;color:var(--tx)}
.vpk-x{width:44px;height:44px;margin-right:-10px;border:0;background:none;color:var(--tx2);display:flex;align-items:center;justify-content:center;border-radius:50%;cursor:pointer}
.vpk-x svg{width:18px;height:18px}
.vpk-sub{font-size:12.5px;color:var(--tx2);line-height:1.6;margin:0 0 14px}
.vpk-row{display:flex;align-items:center;gap:12px;width:100%;min-height:62px;padding:11px 12px 11px 14px;margin-top:12px;border:1.5px solid var(--bd);border-radius:16px;background:var(--bg);color:var(--tx);font:inherit;text-align:left;cursor:pointer;transition:border-color .2s ease,transform .18s cubic-bezier(.32,.72,0,1)}
.vpk-row:active{transform:scale(.985)}
.vpk-row.on{border-color:var(--ac)}
.vpk-dot{flex:none;width:22px;height:22px;border-radius:50%;border:2px solid var(--bd);display:flex;align-items:center;justify-content:center;color:#fff;transition:background .2s ease,border-color .2s ease}
.vpk-dot svg{width:13px;height:13px;opacity:0;transform:scale(.4);transition:opacity .2s ease,transform .3s cubic-bezier(.3,1.5,.6,1)}
.vpk-row.on .vpk-dot{background:var(--ac);border-color:var(--ac)}
.vpk-row.on .vpk-dot svg{opacity:1;transform:none}
.vpk-tx{flex:1;min-width:0}
.vpk-tx b{display:block;font-size:15px}
.vpk-tx small{display:block;font-size:12px;color:var(--tx2);margin-top:2px;line-height:1.45}
.vpk-tag{display:inline-flex;align-items:center;gap:3px;margin-left:6px;padding:1px 7px;border-radius:99px;background:var(--soft,var(--bg3));color:var(--ac);font-size:10.5px;font-weight:700;vertical-align:1px}
.vpk-tag svg{width:10px;height:10px}
.vpk-play{flex:none;display:flex;align-items:center;gap:5px;min-height:40px;padding:0 12px;border:1px solid var(--bd);border-radius:99px;background:var(--bg2);color:var(--tx2);font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}
.vpk-play svg{width:15px;height:15px}
.vpk-play.playing{color:var(--ac);border-color:var(--ac)}
.vpk-play:active{opacity:.6}
.vpk-need{margin-top:14px;padding:14px;border-radius:16px;background:var(--soft,var(--bg3));opacity:0;transform:translate3d(0,8px,0);transition:opacity .3s ease,transform .4s cubic-bezier(.32,.72,0,1)}
.vpk-need.show{opacity:1;transform:none}
.vpk-need b{display:block;font-size:14.5px;color:var(--tx)}
.vpk-need p{margin:4px 0 12px;font-size:12.5px;color:var(--tx2);line-height:1.65}
.vpk-go{width:100%;min-height:48px;border:0;border-radius:14px;background:var(--ac);color:#fff;font:inherit;font-size:15px;font-weight:800;cursor:pointer}
.vpk-go:active{opacity:.75}
@media(prefers-reduced-motion:reduce){.vpk-tab,.vpk-sheet,.vpk-need,.vpk-dot svg,.vpk-row{transition-duration:.01s}}
`;
  function css() { if (document.getElementById('vpkCss')) return; const s = document.createElement('style'); s.id = 'vpkCss'; s.textContent = CSS; document.head.appendChild(s); }

  // ── 選單 ──
  let el = null, pv = null, pvIdx = 0;
  function rowsHtml() {
    const c = cur(), p = prem(), n = left();
    return VOICES.map((v) => {
      const sub = v[5] ? (p ? L(v[3], v[4]) : L(v[3] + '・今天還能免費試聽 ' + n + ' 句', v[4] + ' · ' + n + ' free clips left today')) : L(v[3] + '・免費', v[4] + ' · free');
      return '<div class="vpk-row' + (c === v[0] ? ' on' : '') + '" role="button" tabindex="0" data-v="' + v[0] + '">'
        + '<span class="vpk-dot">' + IC.check + '</span>'
        + '<span class="vpk-tx"><b>' + esc(L(v[1], v[2])) + (v[5] ? '<span class="vpk-tag">' + (p ? '' : IC.lock) + 'Premium</span>' : '') + '</b><small>' + esc(sub) + '</small></span>'
        + '<button type="button" class="vpk-play" data-pv="' + v[0] + '">' + IC.vol + esc(L('試聽', 'Preview')) + '</button>'
        + '</div>';
    }).join('');
  }
  function open() {
    if (el) return;
    css();
    el = document.createElement('div');
    el.className = 'vpk'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', L('朗讀聲音', 'Voice'));
    el.innerHTML = '<div class="vpk-sheet"><div class="vpk-grip"></div>'
      + '<div class="vpk-top"><b>' + esc(L('朗讀聲音', 'Voice')) + '</b><button type="button" class="vpk-x" aria-label="' + esc(L('關閉', 'Close')) + '">' + IC.x + '</button></div>'
      + '<p class="vpk-sub">' + esc(L('換了之後，全站的單字、例句、文章朗讀都會用這個聲音。', 'Your choice applies to words, example sentences and article read-aloud everywhere.')) + '</p>'
      + '<div class="vpk-rows">' + rowsHtml() + '</div><div class="vpk-need" hidden></div></div>';
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('.vpk-x')) { close(); return; }
      const pb = e.target.closest('.vpk-play'); if (pb) { e.stopPropagation(); preview(pb.dataset.pv, pb); return; }
      const go = e.target.closest('.vpk-go'); if (go) { plans(); return; }
      const row = e.target.closest('.vpk-row'); if (row) pick(row.dataset.v);
    });
    document.addEventListener('keydown', onKey);
    hideTab();
    requestAnimationFrame(() => requestAnimationFrame(() => { if (el) el.classList.add('in'); }));
    ga('voice_pick_open');
  }
  function onKey(e) { if (el && e.key === 'Escape') close(); }
  function close() {
    if (!el) return;
    try { if (pv) pv.pause(); } catch (e) {}
    const dead = el; el = null;
    document.removeEventListener('keydown', onKey);
    dead.classList.remove('in'); dead.classList.add('out');
    setTimeout(() => { try { dead.remove(); } catch (e) {} }, 360);
  }
  function ga(ev, p) { try { if (typeof gtag === 'function') gtag('event', ev, p || {}); } catch (e) {} }
  function plans() {
    ga('voice_pick_plans');
    try { if (root.ToolQuota && root.ToolQuota.goToPlans) { close(); root.ToolQuota.goToPlans(); return; } } catch (e) {}
    try {
      if (root.STAYJP_NATIVE && root.STAYJP_NATIVE.isNativeApp && root.ReactNativeWebView && root.ReactNativeWebView.postMessage) {
        close(); try{gtag('event','paywall_view',{src:'app'})}catch(_e){} root.ReactNativeWebView.postMessage(JSON.stringify({ type: 'OPEN_PAYWALL', lang: (localStorage.getItem('ui_lang') || 'zh-TW') })); return;
      }
    } catch (e) {}
    location.href = 'pricing.html';
  }
  function needPremium() {
    if (!el) return;
    const box = el.querySelector('.vpk-need');
    try { el.querySelector('.vpk-rows').innerHTML = rowsHtml(); } catch (e) {}   // 剩餘試聽句數、目前選的聲音重畫一次
    const n = String(root.TTS_G_FREE_PER_DAY || 10);
    box.innerHTML = '<b>' + esc(L('自然語音是 Premium 功能', 'Natural voices are a Premium feature')) + '</b>'
      + '<p>' + esc(L('今天的免費試聽（' + n + ' 句）用完了。升級 Premium 之後，全站每一句都能用自然語音聽。', 'Today\'s ' + n + ' free clips are used up. With Premium, every sentence on the site can be played in a natural voice.')) + '</p>'
      + '<button type="button" class="vpk-go">' + esc(L('看 Premium 方案', 'See Premium plans')) + '</button>';
    box.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => { box.classList.add('show'); try { box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} }));
    ga('voice_pick_need_premium');
  }
  function pick(v) {
    const info = VOICES.find((x) => x[0] === v); if (!info) return;
    if (info[5] && !prem() && left() <= 0) { needPremium(); return; }
    try { localStorage.setItem('tts_voice', String(v)); } catch (e) {}
    try { if (root.__ttsCacheClear) root.__ttsCacheClear(); } catch (e) {}
    try { if (root.StudyPlan && root.StudyPlan.syncVoice) root.StudyPlan.syncVoice(); } catch (e) {}
    try { document.querySelectorAll('.sp-voice').forEach((x) => { x.classList.toggle('on', x.dataset.v === String(v)); const r = x.querySelector('input'); if (r) r.checked = x.dataset.v === String(v); }); } catch (e) {}
    if (el) { el.querySelectorAll('.vpk-row').forEach((r) => r.classList.toggle('on', r.dataset.v === String(v))); const box = el.querySelector('.vpk-need'); if (box) { box.classList.remove('show'); box.hidden = true; } }
    ga('voice_pick_set', { voice: String(v) });
    try { root.dispatchEvent(new CustomEvent('stayjp:voice', { detail: { voice: String(v) } })); } catch (e) {}
  }
  // 試聽:不看 Premium、不扣免費額度;每按一次換下一句
  function preview(v, btn) {
    try { if (pv) pv.pause(); } catch (e) {}
    try { if (root._ttsNow) root._ttsNow.pause(); } catch (e) {}
    const h = SAMPLES[pvIdx++ % SAMPLES.length];
    const url = (root.TTS_G_VOICES && root.TTS_G_VOICES[v] && root.ttsGSampleUrl) ? root.ttsGSampleUrl(v, h) : ((root.TTS_BASE || '') + 'audio/tts/' + h + '.mp3');
    pv = new Audio(url); pv.__vpk = 1;
    if (el) el.querySelectorAll('.vpk-play.playing').forEach((b) => b.classList.remove('playing'));
    if (btn) btn.classList.add('playing');
    const off = () => { try { if (btn) btn.classList.remove('playing'); } catch (e) {} };
    pv.onended = off; pv.onerror = off;
    const p = pv.play(); if (p && p.catch) p.catch(off);
  }

  // ── 左邊的小耳標:站上的朗讀音檔一播就滑出來,幾秒後收回去 ──
  let tab = null, tabT = 0;
  function ensureTab() {
    if (tab) return tab;
    css();
    tab = document.createElement('button');
    tab.type = 'button'; tab.className = 'vpk-tab'; tab.setAttribute('aria-label', L('換朗讀聲音', 'Change voice'));
    tab.innerHTML = IC.vol + '<span>' + esc(L('聲音', 'Voice')) + '</span>';
    tab.addEventListener('click', open);
    document.body.appendChild(tab);
    return tab;
  }
  // 12/19 用戶回饋:每次發音都滑出來會擋到字 → 只在前 3 次播放時自己滑出來,之後不再自動出現(設定頁的選單還在)。
  const TAB_MAX = 3, TAB_K = 'vpk_tab_shown';
  const tabSeen = () => { try { return parseInt(localStorage.getItem(TAB_K) || '0', 10) || 0; } catch (e) { return 0; } };
  function showTab() {
    if (el || !document.body) return;
    if (tab && tab.classList.contains('on')) { clearTimeout(tabT); tabT = setTimeout(hideTab, 6000); return; }   // 還開著:只延長,不重算次數
    const n = tabSeen(); if (n >= TAB_MAX) return;
    try { localStorage.setItem(TAB_K, String(n + 1)); } catch (e) {}
    const t = ensureTab();
    requestAnimationFrame(() => t.classList.add('on'));
    clearTimeout(tabT); tabT = setTimeout(hideTab, 6000);
  }
  function hideTab() { clearTimeout(tabT); if (tab) tab.classList.remove('on'); }
  const isTts = (src) => /\/audio\/tts(-v)?\/|\/tts-g\/|(^|\/)audio\/tts\//.test(String(src || ''));
  try {
    const P = root.HTMLMediaElement && root.HTMLMediaElement.prototype;
    if (P && !P.__vpkHooked) {
      const orig = P.play; P.__vpkHooked = 1;
      P.play = function () { try { if (!this.__vpk && isTts(this.currentSrc || this.src)) showTab(); } catch (e) {} return orig.apply(this, arguments); };
    }
  } catch (e) {}

  return { open, close, showTab, hideTab };
})();
if (typeof window !== 'undefined') window.VoicePick = VoicePick;   // const 不會自己掛到 window
