// hub-guide-pill.js — 刷題頁上的「今天的三步」小條(引導版首頁第 3 步,2026-11-29 demo)
// 只有從引導版首頁的三步進來(hg_flow 是今天、on=1)才出現;做滿 5 題變成「回首頁」。題數讀 jd_rec(last=今天),不另外記。
// jd_rec 的 last 是刷題頁寫的「2026/12/30」格式,跟 DayKey 的「2026-12-30」不同 → 兩種都認(回饋 2026-12-30)。
(function () {
  var N = 5;
  function today() { return window.DayKey ? DayKey.today() : new Date().toISOString().slice(0, 10); }
  function flow() { try { var f = JSON.parse(localStorage.getItem('hg_flow') || 'null'); return f && f.d === today() && f.on && localStorage.getItem('ui_hub') === 'guide'; } catch (e) { return false; } }
  function count() { var n = 0; try { var r = JSON.parse(localStorage.getItem('jd_rec') || '{}') || {}, d = today(), x = new Date(), d2 = x.getFullYear() + '/' + (x.getMonth() + 1) + '/' + x.getDate(); for (var k in r) if (r[k] && (r[k].last === d || r[k].last === d2)) n++; } catch (e) {} return n; }
  function tr(zh, en) { try { return typeof enOr === 'function' ? enOr(zh, en) : zh; } catch (e) { return zh; } }
  if (!flow()) return;
  var st = document.createElement('style');
  st.textContent = '.hgp{position:sticky;top:0;z-index:50;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 16px;background:var(--bg2,#fff);border-bottom:1px solid var(--bd,#e5e0d8);font-size:13.5px;color:var(--tx2,#666)}'
    + '.hgp b{color:var(--tx,#222)}.hgp a{flex:none;padding:8px 14px;border-radius:99px;background:var(--bg3,#f1ede6);color:var(--tx,#222);font-weight:800;text-decoration:none;font-size:13px}'
    + '.hgp.ok a{background:var(--ac,#d4634a);color:#fff}';
  document.head.appendChild(st);
  var el = document.createElement('div'); el.className = 'hgp';
  function draw() {
    var n = count(), ok = n >= N;
    el.className = 'hgp' + (ok ? ' ok' : '');
    el.innerHTML = '<span>' + tr('今天的三步・第 3 步', 'Today’s three · step 3') + '　<b>' + (ok ? '✓ ' + tr('刷題完成', 'Done') : tr('刷題 ', '') + n + ' / ' + N) + '</b></span>'
      + '<a href="app.html">' + (ok ? tr('回首頁 →', 'Back home →') : tr('回首頁', 'Home')) + '</a>';
  }
  function mount() { document.body.insertBefore(el, document.body.firstChild); draw(); }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
  document.addEventListener('click', function () { setTimeout(draw, 120); }, true);
})();
