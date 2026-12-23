// 限時活動的單一事實來源:活動碼與截止時間。Mia 2026-09-23。
//
// 為什麼要獨立一支、而且放在 <head> 同步執行:
//   活動碼會被存進 localStorage(stayjp_ref)並寫進帳號,活動結束後不清掉的話 ——
//   後端會正確拒絕折扣,但前端仍顯示折後價 → 按下訂閱被擋「價格已更新」,體驗很差。
//   所以一進站、在任何頁面腳本讀 stayjp_ref 之前,先把過期的活動碼清掉。
//
// 加新活動:往 LIST 裡加一筆就好,結束時間一到全站自動失效,不必回來拆任何東西。
(function () {
  // ⚠️ banner 是否顯示看 `banner: true`。
  //    2026-09-23 Mia 決定先關掉中秋倒數條:雖然已經擋住「活動碼蓋掉 KOL 碼」,
  //    但要不要在站上主動推活動、會不會稀釋 KOL 的推廣效果,是行銷決策不是技術問題,
  //    想清楚機制再開。把 banner 設回 true 就會恢復,其餘邏輯(過期清碼、claim 保護)照常運作。
  var LIST = [
    { code: 'TSUKIMI', end: Date.UTC(2026, 8, 25, 15, 59, 59), link: '/tsukimi.html',
      zh: '中秋 9 折', en: 'Mid-Autumn 10% off', banner: false }
  ];
  var now = Date.now();

  function isCampaignCode(c) {
    c = String(c || '').toUpperCase();
    for (var i = 0; i < LIST.length; i++) if (LIST[i].code === c) return LIST[i];
    return null;
  }
  /** 這個碼是不是「已經過期的活動碼」→ 前端一律當它不存在 */
  function isExpired(c) {
    var m = isCampaignCode(c);
    return !!(m && now > m.end);
  }
  /** 目前進行中的活動(沒有就 null)。碼的效期判斷用這個。 */
  function active() {
    for (var i = 0; i < LIST.length; i++) if (now <= LIST[i].end) return LIST[i];
    return null;
  }
  /** 目前「要顯示倒數條」的活動(沒有就 null)。banner:false 的活動碼照樣有效,只是站上不主動推。 */
  function banner() {
    var a = active();
    return (a && a.banner) ? a : null;
  }

  // 一進站就清掉過期的活動碼,免得後面每一頁都帶著它跑
  try {
    var saved = localStorage.getItem('stayjp_ref');
    if (saved && isExpired(saved)) localStorage.removeItem('stayjp_ref');
  } catch (e) {}

  /**
   * 收下一個碼(寫進 localStorage)。回傳有沒有真的寫進去。
   *
   * ⚠️ 活動碼「絕不」蓋掉已經存在的碼 —— 這是保護 KOL 的分潤:
   *    有人從探長的貼文點進來(存了他的碼),又看到站上的中秋活動去點一下,
   *    如果讓 TSUKIMI 覆蓋過去,使用者折扣一模一樣(都是年費現折 200),
   *    但探長的 10% 分潤就這樣沒了,而且沒有任何人會發現。
   *    活動碼只填「空位」;KOL 碼與個人碼照舊可以互相覆蓋(使用者自己選最後點的那個)。
   */
  function claim(code) {
    code = String(code || '').toUpperCase();
    if (!code || isExpired(code)) return false;
    try {
      var cur = localStorage.getItem('stayjp_ref');
      // 想寫入的是活動碼,而位子上已經有別的碼(且不是過期活動碼)→ 讓位
      if (isCampaignCode(code) && cur && cur !== code && !isExpired(cur)) return false;
      localStorage.setItem('stayjp_ref', code);
      return true;
    } catch (e) { return false; }
  }

  // ───── 檔期特價(2026-10 雙十首用;2026-11 雙11、2026-12 考後「發奮圖強優惠」沿用同一套,只換時間、名稱與買斷價)──────────────
  // 不用輸碼、官網人人有;有效推薦碼再疊折。時間到全站自動恢復原價,不必回來拆。
  // ⚠️ 數字與時間必須和後端 functions/src/utils/constants.ts 的 SALE + resolveWebPrice 一字不差:
  //    pricing.html 把這裡算出的金額當 expected_twd 送去 createPayment,兩邊不同就 409 擋單。
  //    scripts/test-sale-price.cjs 會把兩邊逐時間點對答案,改了就跑一次。
  var LIST_PRICE = { monthly: 390, yearly: 1990, yearly_early_bird: 990, lifetime: 4990 };
  var REF_OFF = { yearly: 200, lifetime: 500 };            // = 後端 WEB_CODE_DISCOUNT_TWD(檔期外)
  var SALE = {
    id: 'jlpt_2026_12',
    start: Date.UTC(2026, 11, 6, 16, 0, 0),                // 2026-12-07 00:00 台灣(JLPT 12/6 考完隔天)
    kolEarlyStart: Date.UTC(2026, 11, 6, 16, 0, 0),        // 這檔沒有搶先(= start,early 階段不會出現;Mia 2026-11-25:KOL 影片 12/7 18:00 才上)
    end: Date.UTC(2026, 11, 13, 15, 59, 59),               // 2026-12-13 23:59:59 台灣(七天)
    prices: { yearly: 1490, lifetime: 4190 },              // 買斷 3,990 → 4,190(Mia 2026-11-24:檔期買斷折太深,調高試水溫)
    refDiscount: { yearly: 150, lifetime: 400 },
    groupBonusDays: { group4_yearly: 30 },                 // 檔期內開的揪團年費:每人多送一個月(買斷團不送;後端 saleGroupBonusDays 同步)
    link: '/pricing.html',
    zh: '發奮圖強優惠', cn: '发奋图强优惠', en: 'Post-JLPT Sale'
  };

  /**
   * 「現在幾點」—— 只給畫面用。本機預覽可用 ?sale_now=<ms> 或 localStorage.stayjp_sale_now 假裝時間,
   * 只在 localhost 生效:正式站帶這個參數也沒用(就算有人亂帶,後端照真實時間算,頂多 409 擋單,不會少收錢)。
   */
  var LOADED_AT = Date.now();
  function saleNow() {
    try {
      var h = location.hostname;
      if (h === 'localhost' || h === '127.0.0.1' || location.protocol === 'file:') {
        var m = (location.search || '').match(/[?&]sale_now=(\d{10,})/);
        var v = m ? m[1] : localStorage.getItem('stayjp_sale_now');
        if (v && /^\d{10,}$/.test(v)) return Number(v) + (Date.now() - LOADED_AT);   // 假時間照樣往前走,倒數才看得出在跑
      }
    } catch (e) {}
    return Date.now();
  }
  /** 檔期階段:before / early(KOL 搶先 4 小時)/ on / after */
  function salePhase(at) {
    var t = at == null ? saleNow() : at;
    if (t > SALE.end) return 'after';
    if (t >= SALE.start) return 'on';
    if (t >= SALE.kolEarlyStart) return 'early';
    return 'before';
  }
  /**
   * 官網建單金額。與後端 resolveWebPrice 同一套算法(純函式)。
   * @param hasRef      帳上有有效推薦碼(pricing.html 的 __refActive)
   * @param isCampaign  那個碼是活動碼(官方/限期)→ 沒有 KOL 搶先資格
   * @param winback     取消訂閱後的個人限時價有效(newbie-offer.js 的 NewbieOffer.winbackActive())
   *                    → 視同在檔期內(年費/買斷走 SALE.prices,有碼再折 SALE.refDiscount);= 後端 resolveWebPrice 第 5 個參數
   * @returns { twd, list, onSale, refOff, saleTwd, winback }  winback=true:這個價錢是靠個人限時價拿到的(真的檔期中為 false)
   */
  // Stay 家族價(2026-12-23):買過別的 Stay App → 年費/買斷原價 8 折;跟其他優惠取最低、不疊加。= 後端 constants.ts 的 FAMILY_PRICES
  var FAMILY = { yearly: 1590, lifetime: 3990 };
  /** @param family  家族價資格(newbie-offer.js 的 NewbieOffer.family);= 後端 resolveWebPrice 第 6 個參數。回傳多 family=true 表示這個價是家族價 */
  function price(plan, hasRef, isCampaign, at, winback, family) {
    var b = priceBase(plan, hasRef, isCampaign, at, winback), fp = FAMILY[plan];
    if (family && fp != null && fp < b.twd) return { twd: fp, list: b.list, onSale: false, refOff: 0, saleTwd: b.list, winback: false, family: true };
    b.family = false; return b;
  }
  function priceBase(plan, hasRef, isCampaign, at, winback) {
    var t = at == null ? saleNow() : at;
    var list = LIST_PRICE[plan] || 0;
    var sp = SALE.prices[plan];
    var inWin = t >= SALE.start && t <= SALE.end;
    var early = t >= SALE.kolEarlyStart && t < SALE.start && !!hasRef && !isCampaign;
    var off;
    if (sp != null && (inWin || early || !!winback)) {
      off = hasRef ? (SALE.refDiscount[plan] || 0) : 0;
      return { twd: sp - off, list: list, onSale: true, refOff: off, saleTwd: sp, winback: !(inWin || early) };
    }
    off = hasRef ? (REF_OFF[plan] || 0) : 0;
    return { twd: list - off, list: list, onSale: false, refOff: off, saleTwd: list, winback: false };
  }
  // ── 新人限時 9 折(2026-10-13)── 與後端 constants.ts 的 NEWBIE / newbieUntil 一字不差。
  //    資格(有沒有付過錢)只有後端知道 → 實際截止時間由 newbie-offer.js 打 newbieOffer API 拿;
  //    這裡只放規則,讓測試能對答案、訪客畫面能先講「註冊後 72 小時」。
  var NEWBIE = { launch: Date.UTC(2026, 9, 15, 12, 0, 0), hours: 72 };   // 2026-10-15 20:00 台灣
  function newbieUntil(createdMs, now) {
    if (!(now >= NEWBIE.launch) || !(createdMs > 0)) return 0;
    return Math.max(createdMs, NEWBIE.launch) + NEWBIE.hours * 3600e3;
  }
  /** 這個人「現在」看不看得到檔期價(決定要不要顯示倒數、劃線) */
  function saleOpenFor(hasRef, isCampaign, at) { return price('yearly', hasRef, isCampaign, at).onSale; }
  /** 倒數字串:「2 天 03:04:05」/ en「2d 03:04:05」 */
  function fmtLeft(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var d = Math.floor(s / 86400); s %= 86400;
    var h = Math.floor(s / 3600); s %= 3600;
    var m = Math.floor(s / 60); s %= 60;
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return (d > 0 ? d + tr(' 天 ', 'd ', ' 天 ') : '') + p(h) + ':' + p(m) + ':' + p(s);
  }
  /** 檔期文案挑字:外語(en/ko/vi/id/th)→ I18n.pick(zh,en);簡中 → cn(沒給就用 cvt 轉);其餘 → 繁中 */
  function tr(zh, en, cn) {
    try {
      var l = (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : (localStorage.getItem('ui_lang') || 'zh-TW');
      var fg = (typeof I18n !== 'undefined' && I18n.isForeign) ? I18n.isForeign() : ['en', 'ko', 'vi', 'id', 'th'].indexOf(l) >= 0;
      if (fg) return (typeof I18n !== 'undefined' && I18n.pick) ? I18n.pick(zh, en) : en;
      if (l === 'zh-CN') return cn || (typeof cvt === 'function' ? cvt(zh) : zh);
    } catch (e) {}
    return zh;
  }

  window.Campaign = { list: LIST, active: active, isExpired: isExpired, isCampaignCode: isCampaignCode, claim: claim, banner: banner,
    SALE: SALE, LIST_PRICE: LIST_PRICE, REF_OFF: REF_OFF, FAMILY: FAMILY, now: saleNow, salePhase: salePhase, price: price, saleOpenFor: saleOpenFor, tr: tr, fmtLeft: fmtLeft,
    NEWBIE: NEWBIE, newbieUntil: newbieUntil };
})();

// ── 來源追蹤(2026-10-13 Mia「流量好差」→ 先量得到才知道錢花哪)──
// 一進站就記:first = 這台裝置第一次來的來源(之後不覆蓋);last = 最近一次「有來源」的造訪(帶 utm/ref 或從外站點進來)。
// 登入後由 acq.js 寫進 users/{uid}.acq,scripts/acq-report.mjs 依來源算註冊/試用/付費。
// 只記來源欄位,不記個資;拿不到 localStorage 就算了,不影響頁面。
(function () {
  try {
    var q = new URLSearchParams(location.search || '');
    var host = '';
    try { if (document.referrer) { host = new URL(document.referrer).hostname.replace(/^www\./, ''); } } catch (e) {}
    if (host === location.hostname.replace(/^www\./, '')) host = '';   // 站內換頁不算來源
    // 從哪個 App 的內建瀏覽器點進來(主頁連結沒帶 utm 也分得出平台,Mia 不用每次去改主頁連結)
    var ua = navigator.userAgent || '', inapp = '';
    if (/Barcelona/i.test(ua)) inapp = 'threads';            // Threads App 內建瀏覽器
    else if (/Instagram/i.test(ua)) inapp = 'instagram';
    else if (/FBAN|FBAV|FB_IAB/i.test(ua)) inapp = 'facebook';
    else if (/\bLine\//i.test(ua)) inapp = 'line';
    var native = false;
    try { native = !!(window.STAYJP_NATIVE && window.STAYJP_NATIVE.isNativeApp); } catch (e) {}
    var cut = function (v) { return String(v || '').slice(0, 60); };
    var t = {
      src: cut(q.get('utm_source')), med: cut(q.get('utm_medium')), camp: cut(q.get('utm_campaign')),
      cont: cut(q.get('utm_content')), ref: cut(q.get('ref')).toUpperCase(), host: cut(host),
      inapp: inapp, land: cut(location.pathname), app: native ? 1 : 0, at: Date.now()
    };
    var has = !!(t.src || t.ref || t.host || t.inapp || q.get('fbclid') || q.get('gclid'));
    if (!t.src && q.get('fbclid')) t.src = 'meta_ads';
    if (!t.src && q.get('gclid')) t.src = 'google_ads';
    if (!localStorage.getItem('stayjp_acq_first')) localStorage.setItem('stayjp_acq_first', JSON.stringify(t));
    if (has) localStorage.setItem('stayjp_acq_last', JSON.stringify(t));
  } catch (e) {}
})();
