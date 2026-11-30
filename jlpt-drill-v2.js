// JLPT 刷題特區・首頁優化 demo(2026-11-30 Mia:「那頁看起來有點無聊,弄個優化 demo,但還是要看起來乾淨」)
// 首頁新版面(主卡、四科分色、工具列);開關規則見下面。
// 只重畫首頁(#home 的主卡、四科、工具列),做題/結果/模擬試験完全沒動,資料也都讀原本的。
(function () {
  // 2026-11-30 正式上線:中文/英文介面預設新版;韓/越/印/泰的新字串還沒翻譯,先維持原本的樣子。
  // ?ui=1 換回舊版(記在 jd_ui)、?ui=2 強制新版。
  try {
    var m = new URLSearchParams(location.search).get('ui');
    if (m === '2' || m === '1') localStorage.setItem('jd_ui', m);
    var pref = localStorage.getItem('jd_ui');
    if (pref === '1') return;
    if (pref !== '2') {
      var lg = (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : 'zh-TW';
      if (!/^(zh|en)/i.test(lg)) return;
    }
  } catch (e) { return; }
  if (typeof renderHome !== 'function') return;

  var HUE = { vocab: 12, gram: 205, read: 152, listen: 36 };
  function T(zh, en) { return typeof enOr === 'function' ? enOr(zh, en) : zh; }
  function todayN(rec) { var d = today(), n = 0; for (var k in rec) if (rec[k] && rec[k].last === d) n++; return n; }

  function css() {
    if (document.getElementById('jd2Css')) return;
    var s = document.createElement('style'); s.id = 'jd2Css';
    s.textContent = [
      'body.jd2 #home .hero{padding:14px 0 0}',
      'body.jd2 #wrongBtn,body.jd2 #recBtn,body.jd2 #examOpenBtn{display:none!important}',
      '.j2-hero{position:relative;overflow:hidden;display:grid;grid-template-columns:1fr auto;gap:6px 14px;align-items:center;padding:20px 18px 18px;border-radius:22px;color:#fff;background:linear-gradient(135deg,hsl(238 46% 58%),hsl(256 48% 52%));box-shadow:0 10px 26px hsl(245 45% 50%/.25)}',
      '.j2-hero::before{content:"";position:absolute;right:-50px;top:-60px;width:210px;height:210px;border-radius:50%;background:rgba(255,255,255,.12)}',
      '.j2-tx{position:relative;min-width:0;display:flex;flex-direction:column;gap:6px}',
      '.j2-tx small{font-size:12.5px;font-weight:700;opacity:.9;letter-spacing:.03em}',
      '.j2-tx b{font-size:22px;line-height:1.3;font-weight:800}',
      '.j2-tx span{font-size:13px;line-height:1.55;opacity:.95}',
      '.j2-img{position:relative;width:96px;height:96px;object-fit:contain;background:rgba(255,255,255,.92);border-radius:50%;padding:8px;box-sizing:border-box}',
      '.j2-bar{grid-column:1/-1;height:6px;border-radius:9px;background:rgba(255,255,255,.28);overflow:hidden;margin-top:8px}.j2-bar i{display:block;height:100%;background:#fff;border-radius:9px}',
      '.j2-go{grid-column:1/-1;position:relative;display:flex;align-items:center;justify-content:center;gap:8px;margin-top:10px;padding:14px 16px;border:0;border-radius:16px;background:#fff;color:hsl(245 46% 50%);font:inherit;font-size:16.5px;font-weight:800;cursor:pointer;box-shadow:0 4px 0 rgba(0,0,0,.14)}',
      '.j2-go:active{transform:translateY(2px);box-shadow:0 2px 0 rgba(0,0,0,.14)}.j2-go small{font-size:12.5px;font-weight:700;opacity:.7}',
      'body.jd2 .lvtabs{gap:8px;margin:20px 0 4px}body.jd2 .lvtab{border-radius:999px;padding:9px 0;box-shadow:0 3px 0 var(--bd)}body.jd2 .lvtab.on{box-shadow:0 3px 0 color-mix(in srgb,var(--ac) 70%,#000)}',
      '.j2-sk{--h:12;margin-top:18px;padding:16px 16px 16px;border-radius:20px;background:var(--bg2);border:1px solid var(--bd);box-shadow:0 3px 0 var(--bd)}',
      '.j2-skh{display:flex;align-items:center;gap:12px}',
      '.j2-ring{position:relative;flex:none;width:46px;height:46px;display:flex;align-items:center;justify-content:center;color:hsl(var(--h) 55% 48%);font-size:19px}',
      '.j2-ring svg.r{position:absolute;inset:0}',
      '.j2-skt{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}.j2-skt b{font-size:17px;font-weight:800;line-height:1.25}.j2-skt small{font-size:12px;color:var(--tx3)}',
      '.j2-mix{flex:none;font:inherit;font-size:12.5px;font-weight:700;padding:7px 13px;border-radius:999px;border:1.5px solid hsl(var(--h) 50% 50%/.45);background:hsl(var(--h) 60% 50%/.08);color:hsl(var(--h) 55% 44%);cursor:pointer;white-space:nowrap}',
      '.j2-types{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px}',
      '@media (max-width:340px){.j2-types{grid-template-columns:1fr}}',
      '.j2-ty{display:flex;flex-direction:column;gap:5px;text-align:left;font:inherit;color:var(--tx);padding:13px 14px;border-radius:14px;border:1px solid hsl(var(--h) 45% 50%/.22);background:hsl(var(--h) 60% 50%/.05);cursor:pointer;min-width:0}',
      '.j2-ty:active{transform:translateY(1px)}',
      '.j2-ty:only-child{grid-column:1/-1}',
      '.j2-ty b{font-size:15px;font-weight:800}',
      '.j2-ty em{align-self:flex-start;font-style:normal;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:hsl(var(--h) 60% 50%/.13);color:hsl(var(--h) 55% 44%)}',
      '.j2-ty span{font-size:12.5px;color:var(--tx2);line-height:1.5}',
      '.j2-pb{display:flex;align-items:center;gap:8px;margin-top:4px}.j2-pb i{flex:1;height:5px;border-radius:9px;background:hsl(var(--h) 30% 50%/.16);overflow:hidden}.j2-pb i u{display:block;height:100%;border-radius:9px;background:hsl(var(--h) 58% 50%)}',
      '.j2-pb small{flex:none;font-size:11.5px;color:var(--tx3);font-variant-numeric:tabular-nums}',
      '.j2-sec{margin:26px 4px 10px;font-size:13.5px;font-weight:800;color:var(--tx2)}',
      '.j2-tools{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}',
      '.j2-tool{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;padding:15px 6px 13px;border-radius:16px;border:1px solid var(--bd);background:var(--bg2);box-shadow:0 3px 0 var(--bd);color:var(--tx);font:inherit;cursor:pointer;min-width:0;text-align:center}',
      '.j2-tool:active{transform:translateY(2px);box-shadow:0 1px 0 var(--bd)}',
      '.j2-tool>span{width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--ac) 12%,transparent);color:var(--ac);font-size:18px}',
      '.j2-tool b{font-size:13.5px;font-weight:700}.j2-tool small{font-size:11.5px;color:var(--tx3);line-height:1.4}',
      '.j2-tool em{position:absolute;top:8px;right:10px;font-style:normal;min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:var(--ac);color:#fff;font-size:11.5px;font-weight:800;display:flex;align-items:center;justify-content:center;box-sizing:border-box}',
      '.j2-tool.off{opacity:.55}',
    ].join('\n');
    document.head.appendChild(s);
  }

  function ring(d, n) {
    var pct = n ? Math.round(d / n * 100) : 0, R = 19, C = 2 * Math.PI * R;
    return '<svg class="r" width="46" height="46" viewBox="0 0 46 46"><circle cx="23" cy="23" r="' + R + '" fill="none" stroke="hsl(var(--h) 30% 50%/.18)" stroke-width="4"/>'
      + '<circle cx="23" cy="23" r="' + R + '" fill="none" stroke="hsl(var(--h) 58% 50%)" stroke-width="4" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - pct / 100)).toFixed(1) + '" transform="rotate(-90 23 23)"/></svg>';
  }

  var pickSk = null;
  function paint() {
    css(); document.body.classList.add('jd2');
    var rec = getRec(), counts = {}, doneC = {}, tot = 0, done = 0, n = 0, c = 0;
    bank().forEach(function (q) {
      if (q.lv !== lv) return;
      counts[q.t] = (counts[q.t] || 0) + 1; tot++;
      var e = rec[q.id]; if (e) { doneC[q.t] = (doneC[q.t] || 0) + 1; done++; n += e.n || 0; c += e.c || 0; }
    });
    if (!tot) return;   // 題庫還在載入:先留原本的載入畫面
    var tn = todayN(rec), acc = n ? Math.round(c / n * 100) : null, wrong = Object.keys(getWrong()).length;

    // 接著刷哪一科:做過比例最低的那科
    var best = null;
    SKILLS.forEach(function (sk) {
      var a = 0, b = 0; sk.types.forEach(function (k) { a += counts[k] || 0; b += doneC[k] || 0; });
      if (!a) return; var r = b / a; if (!best || r < best.r) best = { sk: sk, r: r };
    });
    pickSk = best ? best.sk.k : null;

    var hero = document.querySelector('#home .hero');
    if (hero) hero.innerHTML = '<div class="j2-hero">'
      + '<div class="j2-tx"><small>' + lv.toUpperCase() + ' · ' + T('JLPT 刷題特區', 'JLPT Drills') + '</small>'
      + '<b>' + (tn ? T('今天刷了 ' + tn + ' 題', tn + ' done today') : T('今天還沒刷，先來一輪？', 'Nothing yet today — one round?')) + '</b>'
      + '<span>' + T('這一級做過 ' + done + ' / ' + tot + ' 題', done + ' / ' + tot + ' at this level') + (acc != null ? T('・正答率 ' + acc + '%', ' · ' + acc + '% correct') : '') + '</span></div>'
      + '<img class="j2-img" src="images/mascot/tanuki-p02.png" alt="">'
      + '<div class="j2-bar"><i style="width:' + Math.max(done ? 2 : 0, Math.round(done / tot * 100)) + '%"></i></div>'
      + (best ? '<button type="button" class="j2-go" onclick="JD2.quick()"><i data-ic=play></i> ' + T('接著刷：', 'Continue: ') + skName(best.sk) + '<small>' + T('沒做過的先出', 'new ones first') + '</small></button>' : '')
      + '</div>';

    document.getElementById('types').innerHTML = SKILLS.map(function (sk) {
      var ins = sk.types.filter(function (k) { return (counts[k] || 0) > 0; });
      if (!ins.length) return '';
      var skN = 0, skD = 0; ins.forEach(function (k) { skN += counts[k] || 0; skD += doneC[k] || 0; });
      return '<div class="j2-sk" style="--h:' + (HUE[sk.k] || 12) + '">'
        + '<div class="j2-skh"><span class="j2-ring">' + ring(skD, skN) + sk.ic + '</span>'
        + '<span class="j2-skt"><b>' + skName(sk) + '</b><small>' + skSub(sk) + ' · ' + skD + ' / ' + skN + '</small></span>'
        + '<button type="button" class="j2-mix" onclick="startDrill(\'skill:' + sk.k + '\')">' + T('整科混練', 'Mix all') + '</button></div>'
        + '<div class="j2-types">' + ins.map(function (k) {
          var t = TYPES.find(function (x) { return x.k === k; }), a = counts[k] || 0, d = doneC[k] || 0;
          return '<button type="button" class="j2-ty" onclick="startDrill(\'' + k + '\')"><b>' + tyName(t) + '</b>'
            + (t.tj && t.tj !== tyName(t) ? '<em>' + t.tj + '</em>' : '')
            + '<span>' + tyDesc(t) + '</span>'
            + '<div class="j2-pb"><i><u style="width:' + Math.round(d / a * 100) + '%"></u></i><small>' + d + ' / ' + a + '</small></div></button>';
        }).join('') + '</div></div>';
    }).join('');

    var tools = document.getElementById('jd2Tools');
    if (!tools) {
      tools = document.createElement('div'); tools.id = 'jd2Tools';
      var ex = document.getElementById('examOpenBtn'); ex.parentNode.insertBefore(tools, ex);
    }
    var hasRec = Object.keys(rec).length > 0;
    tools.innerHTML = '<div class="j2-sec">' + T('更多練法', 'More ways to practise') + '</div><div class="j2-tools">'
      + '<button type="button" class="j2-tool' + (wrong ? '' : ' off') + '" onclick="' + (wrong ? 'startWrong()' : 'JD2.none(\'wrong\')') + '">' + (wrong ? '<em>' + wrong + '</em>' : '') + '<span><i data-ic=book></i></span><b>' + T('錯題本', 'Mistakes') + '</b><small>' + (wrong ? T('重刷答錯的題', 'Redo what you missed') : T('答錯的會收在這', 'Misses land here')) + '</small></button>'
      + '<button type="button" class="j2-tool' + (hasRec ? '' : ' off') + '" onclick="' + (hasRec ? 'showRecords()' : 'JD2.none(\'rec\')') + '"><span><i data-ic=chart></i></span><b>' + T('刷題紀錄', 'History') + '</b><small>' + T('正答率、場次', 'Accuracy & sessions') + '</small></button>'
      + '<button type="button" class="j2-tool" onclick="JD2.exam()"><span><i data-ic=edit></i></span><b>' + T('模擬試験', 'Mock exam') + '</b><small>' + T('組一份完整考卷', 'A full paper') + '</small></button>'
      + '</div>';
  }

  var orig = renderHome;
  window.renderHome = function () { orig.apply(this, arguments); try { paint(); } catch (e) {} };
  window.JD2 = {
    quick: function () { if (pickSk) startDrill('skill:' + pickSk); },
    exam: function () { toggleExamSet(); var s = document.getElementById('examSet'); if (s && s.classList.contains('show')) try { s.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} },
    none: function (k) {
      var msg = k === 'wrong' ? T('還沒有錯題。做題時答錯的會自動收進來。', 'No mistakes yet — wrong answers are collected here.') : T('還沒有紀錄，先刷一輪就會出現。', 'No history yet — finish a round first.');
      if (window.AppUI && AppUI.alert) AppUI.alert(msg);
    },
  };
  try { renderHome(); } catch (e) {}
})();
