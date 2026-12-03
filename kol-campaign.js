// 合作夥伴看的「當期活動」區塊(2026-12-03 Mia:KOL 的頁面也要顯示當期活動,讓大家從頁面就知道)。
// 資料直接讀 campaign.js 的 SALE(全站活動價的唯一來源),換檔期不用回來改這支。
// 用法:頁面先載 campaign.js,再載這支;KolCampaign.html() 回一段 HTML 字串(沒有可講的活動時回一行說明)。
(function () {
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var nt = function (n) { return 'NT$' + Number(n).toLocaleString('en-US'); };
  // 一律用台灣時間講日期(活動起訖是照台灣時間定的)
  function twDate(ms) { var d = new Date(ms + 8 * 3600e3); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '（' + '日一二三四五六'.charAt(d.getUTCDay()) + '）'; }
  function twTime(ms) { var d = new Date(ms + 8 * 3600e3); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); }
  function box(inner) { return '<div style="border:1px solid var(--bd,#E7E3DC);border-radius:14px;padding:16px 18px;background:var(--bg2,#fff)">' + inner + '</div>'; }
  // opt.upcoming:false = 還沒開始的活動不顯示(公開的合作夥伴頁用:活動開始前不對外預告,免得有人看到就等特價;
  //   KOL 自己的成效頁才提前顯示,方便準備素材)
  function html(opt) {
    var showUpcoming = !(opt && opt.upcoming === false);
    var C = window.Campaign, S = C && C.SALE;
    if (!S || !S.start || !S.end) return box('<div style="color:var(--tx2,#6B6B6B);font-size:14px">目前沒有進行中的限時活動。有新活動時會顯示在這裡，也會另外寄信通知。</div>');
    var now = Date.now(), DAY = 864e5;
    if (now > S.end) return box('<div style="color:var(--tx2,#6B6B6B);font-size:14px">目前沒有進行中的限時活動（上一檔「' + esc(S.zh) + '」已於 ' + twDate(S.end) + ' 結束）。有新活動時會顯示在這裡，也會另外寄信通知。</div>');
    if (S.start - now > 21 * DAY || (now < S.start && !showUpcoming)) return box('<div style="color:var(--tx2,#6B6B6B);font-size:14px">目前沒有進行中的限時活動。有新活動時會顯示在這裡，也會另外寄信通知。</div>');
    var on = now >= S.start, L = C.LIST_PRICE || {}, P = S.prices || {}, R = S.refDiscount || {};
    var left = on ? Math.max(0, Math.ceil((S.end - now) / DAY)) : Math.max(0, Math.ceil((S.start - now) / DAY));
    var tag = on ? '<span style="display:inline-block;font-size:12px;font-weight:800;color:#fff;background:var(--ac,#C6553B);border-radius:999px;padding:3px 10px">進行中・剩 ' + left + ' 天</span>'
                 : '<span style="display:inline-block;font-size:12px;font-weight:800;color:var(--ac,#C6553B);border:1.5px solid var(--ac,#C6553B);border-radius:999px;padding:2px 10px">即將開始・還有 ' + left + ' 天</span>';
    var row = function (name, sale, list, off) {
      if (!sale) return '';
      return '<tr><td style="padding:7px 12px 7px 0;white-space:nowrap">' + name + '</td>'
        + '<td style="padding:7px 12px 7px 0;white-space:nowrap"><b>' + nt(sale) + '</b>' + (list ? ' <span style="color:var(--tx3,#9A9A9A);text-decoration:line-through;font-size:13px">' + nt(list) + '</span>' : '') + '</td>'
        + '<td style="padding:7px 0;color:var(--tx2,#6B6B6B);font-size:13.5px">' + (off ? '官網用你的連結再折 ' + nt(off) + ' → <b style="color:var(--tx,#2C2C2C)">' + nt(sale - off) + '</b>' : '') + '</td></tr>';
    };
    return box(
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:6px"><b style="font-size:16px">StayJP ' + esc(S.zh) + '</b>' + tag + '</div>'
      + '<div style="color:var(--tx2,#6B6B6B);font-size:14px;margin-bottom:10px">' + twDate(S.start) + ' ' + twTime(S.start) + ' ～ ' + twDate(S.end) + ' ' + twTime(S.end) + '（台灣時間）</div>'
      + '<div style="overflow-x:auto"><table style="border-collapse:collapse;font-size:14.5px">' + row('年費', P.yearly, L.yearly, R.yearly) + row('買斷', P.lifetime, L.lifetime, R.lifetime) + '</table></div>'
      + '<div style="color:var(--tx2,#6B6B6B);font-size:13px;line-height:1.7;margin-top:8px">活動價所有人都看得到；透過你的連結成交一樣計分潤。App 內購買以商店顯示的活動價為準。月費不在活動內。</div>');
  }
  window.KolCampaign = { html: html };
})();
