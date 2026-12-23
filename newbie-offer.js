// 新人限時 9 折:拿「我的新人價到幾點」給 pricing.html 與 promo-banner.js 用。Mia 2026-10-13 定案。
//
// 規則在 campaign.js NEWBIE(= 後端 constants.ts):從沒付過錢的帳號,註冊後 72 小時;
// 上線前就註冊的免費用戶,從上線(10/15 20:00 台灣)起算 72 小時。
// 「有沒有付過錢」只有後端知道 → 打 newbieOffer API(要登入),結果存 localStorage,
// 沒載 Firebase 的頁面(單純內容頁)就讀快取。真正扣款金額一律由 createPayment 再算一次。
//
// 對外:window.NewbieOffer = { until, uid, active(), left() };拿到/更新資格時發 window 事件 'newbie-offer'。
//
// 2026-12-17 取消訂閱後的個人限時價(winback):同一支 API 多回 winback(截止時間 ms,沒有就 0;規則在後端 utils/winback.ts)。
//   NewbieOffer.winback / winbackActive() / winbackLeft();refresh(force) 重新問後端(回 Promise);
//   syncWinback(ms) 給 pricing.html 在 createPayment 回 409 時,直接用後端回的值對齊。
//   - Premium 的人不會是新人(until 一律 0),但「已取消、還沒到期」的人有 winback → 一樣要問後端。
//   - 「確定沒有」6 小時內不重問的快取,pricing.html 不吃:後端有 winback、前端不知道的話,
//     畫面原價、後端算優惠價 → 409 → 重新整理還是原價 → 永遠買不了。
(function () {
  if (window.NewbieOffer) return;
  var API = 'https://asia-east1-jpnote-1bdd6.cloudfunctions.net/newbieOffer';
  var KEY = 'stayjp_newbie';                 // { uid, until, winback, at }
  var RECHECK_MS = 6 * 3600e3;                // 確定「沒有」的人,6 小時內不再問(pricing.html 例外)
  var CP = window.Campaign;
  var now = function () { return (CP && CP.now) ? CP.now() : Date.now(); };
  var ON_PRICING = false;
  try { ON_PRICING = /(^|\/)pricing(\.html)?$/.test(location.pathname); } catch (e) {}
  var NO = window.NewbieOffer = {
    until: 0, winback: 0, uid: '', family: false,   // family = Stay 家族價資格(2026-12-23,後端 utils/family.ts 判定)
    active: function () { return NO.until > now(); },
    left: function () { return Math.max(0, NO.until - now()); },
    winbackActive: function () { return NO.winback >= now(); },   // 後端判定是 now <= endsAt
    winbackLeft: function () { return Math.max(0, NO.winback - now()); },
    refresh: function () { return Promise.resolve(NO); },         // 下面確定有載 campaign.js 才換成真的
    syncWinback: function () {},
  };
  function launched() { return !!(CP && CP.NEWBIE && now() >= CP.NEWBIE.launch); }   // 沒載 campaign.js 的頁面不動作
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  // App 內:把截止時間交給原生 Paywall(src/lib/newbie.ts),它照這個決定要不要賣推薦價/限時優惠商品
  function toNative() {
    try {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage)
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'NEWBIE_OFFER', payload: { until: NO.until, winback: NO.winback } }));
    } catch (e) {}
  }
  function emit() { toNative(); try { window.dispatchEvent(new Event('newbie-offer')); } catch (e) {} }
  function premium() {
    try {
      if (window.STAYJP_NATIVE && window.STAYJP_NATIVE.isPremium) return true;
      return localStorage.getItem('premium_hint') === '1';
    } catch (e) { return false; }
  }
  function set(uid, until, winback, family) {
    winback = Number(winback) || 0;
    if (family === undefined) family = NO.uid === uid ? NO.family : false;   // 沒帶就沿用(同一個帳號)
    family = !!family;
    var changed = NO.uid !== uid || NO.until !== until || NO.winback !== winback || NO.family !== family;
    NO.uid = uid; NO.until = until; NO.winback = winback; NO.family = family;
    save({ uid: uid, until: until, winback: winback, family: family, at: Date.now() });
    if (changed) emit();
  }

  if (!launched()) return;
  var c = load();
  if (c && (c.until > now() || c.winback >= now() || c.family)) { NO.uid = c.uid || ''; NO.until = Number(c.until) || 0; NO.winback = Number(c.winback) || 0; NO.family = !!c.family; toNative(); }

  var curUser = null;
  /** 問後端。force=true 不看「6 小時內問過」的快取。回 Promise(永遠 resolve)。 */
  function check(user, force) {
    curUser = user || null;
    if (!user) { if (NO.uid) set('', 0, 0, false); return Promise.resolve(NO); }
    // Premium 的人不會是新人:快取裡還留著新人價就先收掉(不等 API)
    if (premium() && NO.until) set(user.uid, 0, NO.uid === user.uid ? NO.winback : 0);
    var c2 = load();
    if (!force && !ON_PRICING && c2 && c2.uid === user.uid && !(c2.until > now()) && !(c2.winback >= now())
        && Date.now() - (c2.at || 0) < RECHECK_MS) return Promise.resolve(NO);
    return user.getIdToken().then(function (t) {
      return fetch(API, { headers: { Authorization: 'Bearer ' + t } });
    }).then(function (r) { return r.json(); }).then(function (j) {
      // Premium(含已取消、還沒到期)不會是新人;winback 照後端說的
      set(user.uid, premium() ? 0 : (Number(j && j.until) || 0), Number(j && j.winback) || 0, !!(j && j.family));
      return NO;
    }).catch(function () { return NO; });
  }
  NO.refresh = function (force) {
    var u = curUser;
    try { if (!u && window.firebase && firebase.apps && firebase.apps.length && firebase.auth) u = firebase.auth().currentUser; } catch (e) {}
    return check(u, force !== false);
  };
  // createPayment 回 409 時帶著後端當下認定的 winback 截止時間 → 直接照它存(重新整理後畫面就跟後端一致)
  NO.syncWinback = function (ms) {
    var uid = NO.uid;
    try { if (!uid && window.firebase && firebase.auth && firebase.auth().currentUser) uid = firebase.auth().currentUser.uid; } catch (e) {}
    set(uid || '', NO.until, Number(ms) || 0);
  };
  // createPayment 回 409 時也帶後端當下認定的家族價資格 → 照它存
  NO.syncFamily = function (on) {
    var uid = NO.uid;
    try { if (!uid && window.firebase && firebase.auth && firebase.auth().currentUser) uid = firebase.auth().currentUser.uid; } catch (e) {}
    set(uid || '', NO.until, NO.winback, !!on);
  };
  // Firebase 是各頁自己初始化的(有的頁面晚載、有的根本沒載)→ 等一下,等不到就只用快取
  var tries = 0;
  (function hook() {
    try {
      if (window.firebase && firebase.apps && firebase.apps.length && firebase.auth) {
        firebase.auth().onAuthStateChanged(function (u) { check(u); });
        return;
      }
    } catch (e) {}
    if (++tries < 30) setTimeout(hook, 500);
  })();
})();
