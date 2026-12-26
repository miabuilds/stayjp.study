// 1/21 實體分享會的首頁小橫幅(2026-12-26 Mia 同意)。
// 只給繁中介面看、可以關掉(關了就不再出現)、1/21 19:30 開場後自動消失,不用回來拆。
// 免費活動報名、不賣東西 → 不碰 App Store 3.1.1「導去外部購買」;文案別加價格或付費課程。
// 文案只寫活動本身。
(function () {
  var END = Date.UTC(2027, 0, 21, 11, 30);          // 台灣 1/21 19:30
  var KEY = 'talk0121_closed';
  var URL = 'https://accu.ps/xkfuDK';
  if (Date.now() > END) return;
  try { if (localStorage.getItem(KEY)) return; } catch (e) {}

  function zh() {
    try { return (window.I18n && I18n.getLang ? I18n.getLang() : document.documentElement.lang) === 'zh-TW'; } catch (e) { return false; }
  }

  var css = ''
    + '.talk-bn{max-width:680px;margin:6px auto 10px;display:flex;align-items:center;gap:12px;padding:12px 12px 12px 14px;'
    + 'background:var(--bg2,#fff);border:1px solid var(--bd,#E6E2DA);border-radius:14px;box-sizing:border-box;text-decoration:none;color:inherit}'
    + '.talk-bn .tb-ic{flex:none;width:38px;height:38px;border-radius:10px;background:#FDF0E2;color:#C25E10;display:flex;align-items:center;justify-content:center}'
    + '.talk-bn .tb-tx{flex:1;min-width:0}'
    + '.talk-bn .tb-t{font-size:14px;font-weight:700;line-height:1.4}'
    + '.talk-bn .tb-d{font-size:12px;color:var(--tx2,#7A7468);margin-top:2px;line-height:1.4}'
    + '.talk-bn .tb-go{flex:none;font-size:12.5px;font-weight:700;color:#C25E10;white-space:nowrap}'
    + '.talk-bn .tb-x{flex:none;width:28px;height:28px;border:0;background:none;color:var(--tx2,#9A9488);font-size:18px;line-height:1;cursor:pointer;padding:0;margin-left:-4px}';

  function make() {
    var a = document.createElement('a');
    a.className = 'talk-bn'; a.href = URL; a.target = '_blank'; a.rel = 'noopener';
    a.innerHTML = ''
      + '<span class="tb-ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/></svg></span>'
      + '<span class="tb-tx"><div class="tb-t">做這個 App 的我，1/21 在台北辦分享會</div>'
      + '<div class="tb-d">下班後用 AI 做 App 的過程・19:30 中山站旁・免費</div></span>'
      + '<span class="tb-go">看看 ›</span>'
      + '<button class="tb-x" aria-label="關閉">×</button>';
    a.querySelector('.tb-x').addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      try { localStorage.setItem(KEY, '1'); } catch (_) {}
      a.remove(); if (obs) obs.disconnect();
      try { gtag('event', 'talk0121_close'); } catch (_) {}
    });
    a.addEventListener('click', function () { try { gtag('event', 'talk0121_click'); } catch (_) {} });
    return a;
  }

  var obs;
  function place() {
    var mn = document.getElementById('mn'); if (!mn) return;
    var hub = mn.querySelector(':scope > .hub');
    if (!hub || !zh() || mn.querySelector(':scope > .talk-bn')) return;
    mn.insertBefore(make(), hub);
  }
  function start() {
    var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    var mn = document.getElementById('mn'); if (!mn) return;
    place();
    obs = new MutationObserver(place); obs.observe(mn, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
