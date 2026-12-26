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
    + '.talk-bn .tb-ic{flex:none;width:48px;height:48px;border-radius:50%;background:#FDF0E2;display:flex;align-items:flex-end;justify-content:center;overflow:hidden}'
    + '.talk-bn .tb-ic img{width:40px;height:auto;display:block;margin-bottom:-2px}'
    + '.talk-bn .tb-tx{flex:1;min-width:0}'
    + '.talk-bn .tb-t{font-size:14px;font-weight:700;line-height:1.4}'
    + '.talk-bn .tb-d{font-size:12px;color:var(--tx2,#7A7468);margin-top:2px;line-height:1.4}'
    + '.talk-bn .tb-go{flex:none;font-size:12.5px;font-weight:700;color:#C25E10;white-space:nowrap}'
    + '.talk-sh{position:fixed;inset:0;z-index:99990;background:rgba(0,0,0,0);transition:background .3s;display:flex;align-items:flex-end;justify-content:center}'
    + '.talk-sh.in{background:rgba(0,0,0,.45)}'
    + '.talk-sh .ts-box{width:100%;max-width:560px;height:100%;background:var(--bg,#FAF8F4);color:var(--tx,#2B2A28);display:flex;flex-direction:column;transform:translate3d(0,100%,0);transition:transform .32s cubic-bezier(.32,.72,0,1)}'
    + '.talk-sh.in .ts-box{transform:none}'
    + '.talk-sh .ts-top{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:calc(env(safe-area-inset-top) + 10px) 8px 10px 18px;border-bottom:1px solid var(--bd,#E6E2DA)}'
    + '.talk-sh .ts-h{font-size:16px;font-weight:800}'
    + '.talk-sh .ts-x{flex:none;width:44px;height:44px;border:0;background:none;color:var(--tx,#2B2A28);display:flex;align-items:center;justify-content:center;cursor:pointer;border-radius:50%;padding:0}'
    + '.talk-sh .ts-fr{flex:1;min-height:0;width:100%;border:0;background:#fff}'
    + '.talk-sh .ts-ft{flex:none;padding:12px 16px calc(env(safe-area-inset-bottom) + 14px);border-top:1px solid var(--bd,#E6E2DA);background:var(--bg,#FAF8F4)}'
    + '.talk-sh .ts-tip{font-size:12.5px;line-height:1.5;color:var(--tx2,#7A7468);margin-bottom:10px}'
    + '.talk-sh .ts-cp{display:block;width:100%;min-height:48px;border:0;border-radius:14px;background:var(--ac,#C25E10);color:#fff;font:inherit;font-size:15px;font-weight:800;cursor:pointer;padding:0 14px}'
    + '.talk-bn .tb-x{flex:none;width:28px;height:28px;border:0;background:none;color:var(--tx2,#9A9488);font-size:18px;line-height:1;cursor:pointer;padding:0;margin-left:-4px}';

  // iPhone App 的殼會把 target=_blank 直接開在同一個畫面,沒有網址列也沒有上一頁 → 進了報名頁回不來,只能把 App 關掉(2026-12-26 Mia 回報)。
  // Android 殼會交給系統瀏覽器開、一般瀏覽器會開新分頁,都沒事。iPhone App 內改成站內滑上來一頁、上面有關閉鈕。
  function trapped() {
    try { return !!window.ReactNativeWebView && !/Android/i.test(navigator.userAgent); } catch (e) { return false; }
  }
  var FULL = 'https://www.accupass.com/event/2612240811302144235655';
  function copy(t, done) {
    function old() {
      try { var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-999px;top:0';
        document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, 999); var ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
    }
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(function () { done(true); }, function () { done(old()); }); return; } } catch (e) {}
    done(old());
  }
  function sheet() {
    if (document.querySelector('.talk-sh')) return;
    var w = document.createElement('div'); w.className = 'talk-sh';
    // sandbox 不給開新視窗和換掉最上層頁面:報名頁裡的外部連結按了不會把整個 App 帶走
    w.innerHTML = '<div class="ts-box"><div class="ts-top"><span class="ts-h">1/21 分享會</span>'
      + '<button class="ts-x" type="button" aria-label="關閉"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
      + '<iframe class="ts-fr" title="1/21 分享會報名頁" src="' + FULL + '" sandbox="allow-scripts allow-same-origin allow-forms"></iframe>'
      + '<div class="ts-ft"><div class="ts-tip">報名要登入，這裡登不進去的話，複製連結到 Safari 開。</div>'
      + '<button class="ts-cp" type="button">複製報名連結</button></div></div>';
    function close() { w.classList.remove('in'); setTimeout(function () { w.remove(); }, 320); }
    w.querySelector('.ts-x').addEventListener('click', close);
    var cp = w.querySelector('.ts-cp');
    cp.addEventListener('click', function () {
      copy(URL, function (ok) { cp.textContent = ok ? '已複製 ✓ 到 Safari 貼上' : URL; });
      try { gtag('event', 'talk0121_copy'); } catch (_) {}
    });
    document.body.appendChild(w);
    requestAnimationFrame(function () { requestAnimationFrame(function () { w.classList.add('in'); }); });
  }

  function make() {
    var a = document.createElement('a');
    a.className = 'talk-bn'; a.href = URL; a.target = '_blank'; a.rel = 'noopener';
    a.innerHTML = ''
      + '<span class="tb-ic"><img src="images/mascot/tanuki-bye-sm.webp" alt="" width="40" height="44"></span>'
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
    a.addEventListener('click', function (e) {
      try { gtag('event', 'talk0121_click'); } catch (_) {}
      if (trapped()) { e.preventDefault(); sheet(); }
    });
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
