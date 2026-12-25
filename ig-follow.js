// 追蹤 IG 入口(2026-12-26):在「我的」頁尾放一張卡、「更多」選單放一列。
// 只給繁中介面(IG @stayjp.study 是繁中帳號)。新頁面要用就加一行 <script src="ig-follow.js">。
(function () {
  var URL_IG = 'https://www.instagram.com/stayjp.study/';
  var IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.2 6.8h.01"/></svg>';

  function zh() {
    try { var l = localStorage.getItem('ui_lang') || 'zh-TW'; return /^zh/i.test(l); } catch (e) { return true; }
  }

  function go(from) {
    try { if (window.gtag) gtag('event', 'ig_follow_click', { from: from }); } catch (e) {}
    // App 內:交給原生開(iOS 的 WebView 直接開 IG 網址會困在 App 裡的網頁版、沒登入追蹤不了)
    try {
      if (window.ReactNativeWebView && window.STAYJP_NATIVE && STAYJP_NATIVE.canOpenSocial) {
        ReactNativeWebView.postMessage(JSON.stringify({ type: 'OPEN_SOCIAL', url: URL_IG }));
        return;
      }
    } catch (e) {}
    window.open(URL_IG, '_blank', 'noopener');
  }

  // 舊版 App 殼不認得 OPEN_SOCIAL → iOS 殼先不顯示入口,免得按了卡在 App 內網頁
  function usable() {
    if (!zh()) return false;
    if (!window.ReactNativeWebView) return true;                       // 一般瀏覽器
    if (window.STAYJP_NATIVE && STAYJP_NATIVE.canOpenSocial) return true;
    return /Android/i.test(navigator.userAgent);                       // Android 殼的 target=_blank 本來就交給系統開
  }

  function css() {
    if (document.getElementById('igfCss')) return;
    var s = document.createElement('style'); s.id = 'igfCss';
    s.textContent =
      '.igf-card{display:flex;align-items:center;gap:12px;width:100%;margin:0 0 14px;padding:14px;border:1px solid var(--bd);border-radius:16px;background:var(--bg2);color:var(--tx);text-align:left;font:inherit;cursor:pointer;box-sizing:border-box}' +
      '.igf-card:active{background:var(--bg3)}' +
      '.igf-ic{flex:0 0 44px;width:44px;height:44px;border-radius:12px;background:rgba(var(--ac-rgb),.1);color:var(--ac);display:flex;align-items:center;justify-content:center}' +
      '.igf-ic svg{width:24px;height:24px}' +
      '.igf-tx{flex:1;min-width:0}' +
      '.igf-t{font-size:15px;font-weight:700;line-height:1.35}' +
      '.igf-s{font-size:12.5px;color:var(--tx2);line-height:1.5;margin-top:2px}' +
      '.igf-go{flex:0 0 auto;padding:8px 14px;border-radius:999px;background:var(--ac);color:#fff;font-size:13px;font-weight:700;white-space:nowrap}';
    document.head.appendChild(s);
  }

  function card() {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'igf-card'; b.id = 'igfCard';
    b.innerHTML = '<span class="igf-ic">' + IC + '</span>' +
      '<span class="igf-tx"><span class="igf-t" style="display:block">追蹤 StayJP 的 IG</span>' +
      '<span class="igf-s" style="display:block">每兩天一支短片，學一句在日本用得到的日文</span></span>' +
      '<span class="igf-go">追蹤</span>';
    b.onclick = function () { go('profile'); };
    return b;
  }

  // 放在「我的 → 學習統計」的考試紀錄上面(頁尾太低沒人看到)
  function addToProfile() {
    var box = document.querySelector('#mn .pf2');
    if (!box || document.getElementById('igfCard')) return;
    var ic = box.querySelector('.st-section > .st-title [data-ic="clipboard"]');
    var sec = ic && ic.closest('.st-section');
    if (!sec) return;
    css(); sec.parentNode.insertBefore(card(), sec);
  }

  function addToMore() {
    var menu = document.getElementById('moreMenu');
    if (!menu || document.getElementById('igfMore')) return;
    var log = menu.querySelector('a.more-item[href="changelog.html"]');
    if (!log) return;
    var a = document.createElement('button');
    a.type = 'button'; a.className = 'more-item'; a.id = 'igfMore';
    a.innerHTML = IC.replace('<svg ', '<svg class="mi-ic" ') + '<span>追蹤 IG</span>';
    a.onclick = function () { try { if (window.closeMore) closeMore(); } catch (e) {} go('more'); };
    log.parentNode.insertBefore(a, log.nextSibling);
  }

  function init() {
    if (!usable()) return;
    addToMore();
    // 「我的」是整塊重畫的(切子分頁也會重畫)→ 盯著 #mn,有考試紀錄那塊就把卡片補回去
    var mn = document.getElementById('mn');
    if (mn && window.MutationObserver) {
      var busy = 0;
      new MutationObserver(function () {
        if (busy) return; busy = 1;
        setTimeout(function () { busy = 0; try { addToProfile(); } catch (e) {} }, 0);
      }).observe(mn, { childList: true, subtree: true });
    }
    try { addToProfile(); } catch (e) {}
  }
  window.IGFollow = { usable: usable, go: go };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
