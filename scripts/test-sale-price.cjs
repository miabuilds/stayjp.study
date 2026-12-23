#!/usr/bin/env node
/**
 * test-sale-price.cjs — 檔期價格(雙十 → 雙11 → 12 月考後檔沿用):後端 resolveWebPrice 與前端 Campaign.price 對答案
 *
 * 為什麼要兩邊一起測:pricing.html 把前端算出的金額當 expected_twd 送 createPayment,
 * 後端自己再算一次,不一樣就 409 擋單。只要兩邊差 1 塊,檔期當天所有人都買不了。
 *
 * 執行(專案根目錄):
 *   (cd functions && npx tsc) && node scripts/test-sale-price.cjs
 */
'use strict';
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const B = require(path.join(__dirname, '..', 'functions', 'lib', 'utils', 'constants.js'));

// 前端 campaign.js 放進沙盒跑(假的 window / localStorage / location)
const sandbox = {
  window: {}, location: { hostname: 'stayjp.study', search: '', protocol: 'https:' },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'campaign.js'), 'utf8'), sandbox);
const F = sandbox.window.Campaign;

const T = (y, mo, d, h, mi, s) => Date.UTC(y, mo - 1, d, h - 8, mi || 0, s || 0);   // 台灣時間 → ms
let n = 0;
function check(name, plan, now, hasRef, isCamp, want) {
  const b = B.resolveWebPrice(plan, now, hasRef, isCamp).twd;
  const f = F.price(plan, hasRef, isCamp, now).twd;
  assert.strictEqual(b, want, `[後端] ${name}: got ${b}, want ${want}`);
  assert.strictEqual(f, want, `[前端] ${name}: got ${f}, want ${want}`);
  n++;
}

// 0. 設定兩邊一致
assert.strictEqual(F.SALE.start, B.SALE.start, 'start 不一致');
assert.strictEqual(F.SALE.kolEarlyStart, B.SALE.kolEarlyStart, 'kolEarlyStart 不一致');
assert.strictEqual(F.SALE.end, B.SALE.end, 'end 不一致');
for (const p of ['yearly', 'lifetime']) {
  assert.strictEqual(F.SALE.prices[p], B.SALE.prices[p], `${p} 檔期價不一致`);
  assert.strictEqual(F.SALE.refDiscount[p], B.SALE.refDiscount[p], `${p} 檔期碼折不一致`);
  assert.strictEqual(F.REF_OFF[p], B.WEB_CODE_DISCOUNT_TWD[p], `${p} 平時碼折不一致`);
}
// 揪團方案(group4_*)不走 Campaign.price(群組頁自己有價目,檔期只送天數不改價)→ 不比牌價
const SOLO_PLANS = Object.keys(B.PLANS).filter(p => !B.isGroupPlan(p));
for (const p of SOLO_PLANS) assert.strictEqual(F.LIST_PRICE[p], B.PLANS[p].price_twd, `${p} 牌價不一致`);
assert.strictEqual(B.SALE.id, 'jlpt_2026_12');
assert.strictEqual(B.SALE.start, T(2026, 12, 7, 0, 0, 0));
assert.strictEqual(B.SALE.kolEarlyStart, B.SALE.start, '這檔沒有 KOL 搶先');
assert.strictEqual(B.SALE.end, T(2026, 12, 13, 23, 59, 59));

const BEFORE = T(2026, 12, 6, 23, 59, 59);
const EVE = T(2026, 12, 6, 20, 0, 0);   // 前一晚(以前的 KOL 搶先時段):這檔沒有搶先
const START = T(2026, 12, 7, 0, 0, 0);
const MID = T(2026, 12, 10, 12, 0, 0);
const LAST = T(2026, 12, 13, 23, 59, 59);
const AFTER = LAST + 1000;
const LONG_AFTER = T(2027, 2, 1, 0, 0, 0);

// 1. 檔期前:一切照舊
check('檔期前 年費 無碼', 'yearly', BEFORE, false, false, 1990);
check('檔期前 年費 KOL碼', 'yearly', BEFORE, true, false, 1790);
check('檔期前 買斷 KOL碼', 'lifetime', BEFORE, true, false, 4490);
check('檔期前 買斷 無碼', 'lifetime', BEFORE, false, false, 4990);

// 2. 這檔沒有 KOL 搶先:前一晚有碼也還是平時價
for (const t of [EVE, BEFORE]) {
  check('前一晚 年費 KOL碼(沒有搶先)', 'yearly', t, true, false, 1790);
  check('前一晚 買斷 KOL碼(沒有搶先)', 'lifetime', t, true, false, 4490);
  check('前一晚 年費 無碼', 'yearly', t, false, false, 1990);
  check('前一晚 買斷 活動碼', 'lifetime', t, true, true, 4490);
}

// 3. 檔期中
for (const t of [START, MID, LAST]) {
  check('檔期 年費 無碼', 'yearly', t, false, false, 1490);
  check('檔期 買斷 無碼', 'lifetime', t, false, false, 4190);
  check('檔期 年費 KOL碼', 'yearly', t, true, false, 1340);
  check('檔期 買斷 KOL碼', 'lifetime', t, true, false, 3790);
  check('檔期 年費 活動碼也疊折', 'yearly', t, true, true, 1340);
  check('檔期 買斷 活動碼也疊折', 'lifetime', t, true, true, 3790);
}

// 4. 結束後自動回原價
for (const t of [AFTER, LONG_AFTER]) {
  check('結束後 年費 無碼', 'yearly', t, false, false, 1990);
  check('結束後 年費 KOL碼', 'yearly', t, true, false, 1790);
  check('結束後 買斷 無碼', 'lifetime', t, false, false, 4990);
  check('結束後 買斷 KOL碼', 'lifetime', t, true, false, 4490);
}

// 5. 月費、早鳥任何時候都不受影響
for (const t of [BEFORE, EVE, START, MID, LAST, AFTER]) {
  for (const r of [false, true]) {
    check('月費不受影響', 'monthly', t, r, false, 390);
    check('早鳥不受影響', 'yearly_early_bird', t, r, false, 990);
  }
}

// 5b. 揪團送天數(沿用雙11):檔期內揪團年費 +30、買斷團 0、檔期外 0;前後端設定一致
for (const p of ['group4_yearly', 'group4_lifetime']) assert.strictEqual(F.SALE.groupBonusDays[p], B.SALE.groupBonusDays[p], `${p} 送天數不一致`);
for (const t of [START, MID, LAST]) {
  assert.strictEqual(B.saleGroupBonusDays('group4_yearly', t), 30, '檔期內揪團年費應送 30 天');
  assert.strictEqual(B.saleGroupBonusDays('group4_lifetime', t), 0, '買斷團不送');
  assert.strictEqual(B.saleGroupBonusDays('yearly', t), 0, '個人年費不送天數');
}
for (const t of [EVE, BEFORE, AFTER, LONG_AFTER]) assert.strictEqual(B.saleGroupBonusDays('group4_yearly', t), 0, '檔期外不送');

// 6. 每 10 分鐘掃一遍 12/4–12/16,兩邊逐點一致(抓邊界差一秒的那種錯)
let sweep = 0;
for (let t = T(2026, 12, 4, 0); t <= T(2026, 12, 16, 0); t += 600e3) {
  for (const p of SOLO_PLANS) for (const r of [false, true]) for (const c of [false, true]) {
    assert.strictEqual(F.price(p, r, c, t).twd, B.resolveWebPrice(p, t, r, c).twd, `sweep 不一致 ${p} ${t} ${r} ${c}`);
    sweep++;
  }
}

// 7. 活動碼判斷
assert.strictEqual(B.isCampaignRefCode({ type: 'official' }), true);
assert.strictEqual(B.isCampaignRefCode({ type: 'kol', expires_at: 1 }), true);
assert.strictEqual(B.isCampaignRefCode({ type: 'kol' }), false);
assert.strictEqual(B.isCampaignRefCode({ type: 'user' }), false);
assert.strictEqual(B.isCampaignRefCode(undefined), false);

// 8. 正式站網址帶 ?sale_now 不能改到價錢(只有 localhost 吃得到)
const sb2 = { window: {}, location: { hostname: 'stayjp.study', search: '?sale_now=' + MID, protocol: 'https:' },
  localStorage: { getItem: () => String(MID), setItem() {}, removeItem() {} } };
vm.createContext(sb2);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'campaign.js'), 'utf8'), sb2);
assert.ok(Math.abs(sb2.window.Campaign.now() - Date.now()) < 5000, '正式站不該吃 sale_now');

// 9. 新人限時 9 折:規則兩邊一致 + 邊界
assert.strictEqual(F.NEWBIE.launch, B.NEWBIE.launch, 'NEWBIE.launch 不一致');
assert.strictEqual(F.NEWBIE.hours, B.NEWBIE.hours, 'NEWBIE.hours 不一致');
assert.strictEqual(B.NEWBIE.launch, T(2026, 10, 15, 20, 0, 0));
{
  const L = B.NEWBIE.launch, H = 72 * 3600e3;
  const cases = [
    ['上線前查詢 → 沒有', T(2026, 10, 1, 0), L - 1, 0],
    ['舊帳號 → 從上線起 72h', T(2026, 1, 1, 0), L, L + H],
    ['上線後註冊 → 從註冊起 72h', L + 5 * 3600e3, L + 6 * 3600e3, L + 5 * 3600e3 + H],
    ['沒有建立時間 → 沒有', 0, L + 1, 0],
  ];
  for (const [name, created, now, want] of cases) {
    assert.strictEqual(B.newbieUntil(created, now), want, `[後端] ${name}`);
    assert.strictEqual(F.newbieUntil(created, now), want, `[前端] ${name}`);
    n++;
  }
}
// 新人 = 「有碼 + 活動碼」的價錢:年費 1,790、買斷 4,490、月費不折
assert.strictEqual(B.resolveWebPrice('yearly', B.NEWBIE.launch + 1, true, true).twd, 1790);
assert.strictEqual(B.resolveWebPrice('lifetime', B.NEWBIE.launch + 1, true, true).twd, 4490);
assert.strictEqual(B.resolveWebPrice('monthly', B.NEWBIE.launch + 1, true, true).twd, 390);
n += 3;

// 10. 取消訂閱後的個人限時價(winback):檔期外也拿檔期價;有碼再折檔期碼折;月費、早鳥不動;檔期中照檔期(winback 旗標 false)
function checkWb(name, plan, now, hasRef, isCamp, want) {
  const b = B.resolveWebPrice(plan, now, hasRef, isCamp, true);
  const f = F.price(plan, hasRef, isCamp, now, true);
  assert.strictEqual(b.twd, want, `[後端] winback ${name}: got ${b.twd}, want ${want}`);
  assert.strictEqual(f.twd, want, `[前端] winback ${name}: got ${f.twd}, want ${want}`);
  assert.strictEqual(f.winback, b.winback, `winback 旗標不一致 ${name}`);
  assert.strictEqual(f.onSale, b.onSale, `onSale 不一致 ${name}`);
  n++;
  return b;
}
for (const t of [BEFORE, AFTER, LONG_AFTER, T(2027, 6, 1, 0)]) {
  assert.strictEqual(checkWb('年費 無碼', 'yearly', t, false, false, 1490).winback, true);
  assert.strictEqual(checkWb('買斷 無碼', 'lifetime', t, false, false, 4190).winback, true);
  checkWb('年費 KOL碼', 'yearly', t, true, false, 1340);
  checkWb('買斷 KOL碼', 'lifetime', t, true, false, 3790);
  checkWb('年費 活動碼/新人', 'yearly', t, true, true, 1340);
  checkWb('買斷 活動碼/新人', 'lifetime', t, true, true, 3790);
  assert.strictEqual(checkWb('月費不動', 'monthly', t, false, false, 390).winback, false);
  checkWb('月費有碼不動', 'monthly', t, true, false, 390);
  assert.strictEqual(checkWb('早鳥不動', 'yearly_early_bird', t, false, false, 990).onSale, false);
}
// 真的檔期中:價錢一樣,但不算「靠個人限時價」(畫面照檔期畫、交易 note 照檔期標)
assert.strictEqual(checkWb('檔期中 年費', 'yearly', MID, false, false, 1490).winback, false);
assert.strictEqual(checkWb('檔期中 買斷 KOL碼', 'lifetime', MID, true, false, 3790).winback, false);
// 揪團沒有檔期價 → winback 不影響金額;也不因 winback 送天數(saleGroupBonusDays 只看時間)
for (const p of ['group4_yearly', 'group4_lifetime']) {
  for (const r of [false, true]) {
    assert.deepStrictEqual(B.resolveWebPrice(p, LONG_AFTER, r, false, true), B.resolveWebPrice(p, LONG_AFTER, r, false, false), `揪團不該受 winback 影響 ${p}`);
    n++;
  }
}
assert.strictEqual(B.resolveWebPrice('group4_yearly', LONG_AFTER, false, false, true).twd, 5990);
assert.strictEqual(B.saleGroupBonusDays('group4_yearly', LONG_AFTER), 0);
// 沒帶第 5 個參數 = false(既有呼叫點不受影響)
for (const p of SOLO_PLANS) for (const r of [false, true]) {
  assert.deepStrictEqual(B.resolveWebPrice(p, LONG_AFTER, r, false), B.resolveWebPrice(p, LONG_AFTER, r, false, false));
  assert.strictEqual(F.price(p, r, false, LONG_AFTER).twd, F.price(p, r, false, LONG_AFTER, false).twd);
  assert.strictEqual(F.price(p, r, false, LONG_AFTER).winback, false);
}
// winback 開著掃一遍(跨檔期邊界),前後端逐點一致
for (let t = T(2026, 12, 4, 0); t <= T(2026, 12, 16, 0); t += 600e3) {
  for (const p of SOLO_PLANS) for (const r of [false, true]) for (const c of [false, true]) {
    const b = B.resolveWebPrice(p, t, r, c, true), f = F.price(p, r, c, t, true);
    assert.strictEqual(f.twd, b.twd, `winback sweep 金額不一致 ${p} ${t} ${r} ${c}`);
    assert.strictEqual(f.winback, b.winback, `winback sweep 旗標不一致 ${p} ${t} ${r} ${c}`);
    sweep++;
  }
}

// 11. winback 資格與期限(純函式;utils/winback.ts)
{
  const W = require(path.join(__dirname, '..', 'functions', 'lib', 'utils', 'winback.js'));
  const H = 3600e3, D = 864e5, NOW = T(2026, 12, 17, 12);
  const ok = { plan: 'yearly', status: 'cancelled', source: 'web', willRenew: false, cancelAskAt: NOW - D, expiresAt: NOW + 5 * D };
  assert.strictEqual(W.winbackEligible(ok), true);
  assert.strictEqual(W.winbackEligible({ ...ok, plan: 'monthly', status: 'active', source: 'app' }), true, 'App 取消(status 仍 active)也算');
  assert.strictEqual(W.winbackEligible({ ...ok, status: 'expired' }), true, '到期後仍可');
  assert.strictEqual(W.winbackEligible({ ...ok, cancelAskAt: undefined }), false, '不是自己取消(ATM/贈送)');
  assert.strictEqual(W.winbackEligible({ ...ok, willRenew: true }), false, '又續訂');
  assert.strictEqual(W.winbackEligible({ ...ok, willRenew: undefined }), false);
  assert.strictEqual(W.winbackEligible({ ...ok, plan: 'lifetime' }), false, '買斷');
  assert.strictEqual(W.winbackEligible({ ...ok, plan: 'group4_lifetime' }), false);
  assert.strictEqual(W.winbackEligible({ ...ok, plan: 'group4_yearly' }), false, '揪團');
  assert.strictEqual(W.winbackEligible({ ...ok, source: 'group' }), false, '揪團團員');
  assert.strictEqual(W.winbackEligible({ ...ok, status: 'refunded' }), false, '退款戶');
  assert.strictEqual(W.winbackEligible(null), false);
  assert.strictEqual(W.winbackEndsAt(NOW, NOW + 5 * D), NOW + 5 * D + 72 * H, '到期日 + 72h');
  assert.strictEqual(W.winbackEndsAt(NOW, NOW + 35 * D), NOW + 35 * D + 72 * H, '剛好 35 天仍延長');
  assert.strictEqual(W.winbackEndsAt(NOW, NOW + 35 * D + 1), NOW + 72 * H, '超過 35 天(年繳取消)→ 現在 + 72h');
  assert.strictEqual(W.winbackEndsAt(NOW, NOW + 300 * D), NOW + 72 * H);
  assert.strictEqual(W.winbackEndsAt(NOW, NOW - 10 * D), NOW + 72 * H, '已到期 → 現在 + 72h');
  assert.strictEqual(W.winbackEndsAt(NOW, 0), NOW + 72 * H);
  n += 18;
}

// ── Stay 家族價(2026-12-23):年費 1,590 / 買斷 3,990,跟其他優惠取最低、不疊加;月費沒有 ──
{
  for (const p of ['yearly', 'lifetime']) assert.strictEqual(F.FAMILY[p], B.FAMILY_PRICES[p], `${p} 家族價不一致`);
  assert.strictEqual(B.FAMILY_PRICES.yearly, 1590); assert.strictEqual(B.FAMILY_PRICES.lifetime, 3990);
  const OUT = T(2026, 12, 23, 12), IN = T(2026, 12, 10, 12);   // 檔期外 / 檔期內(12/7～12/13)
  const fam = (name, plan, now, hasRef, isCamp, wb, family, want, wantFam) => {
    const b = B.resolveWebPrice(plan, now, hasRef, isCamp, wb, family), f = F.price(plan, hasRef, isCamp, now, wb, family);
    assert.strictEqual(b.twd, want, `[後端] ${name}: got ${b.twd}, want ${want}`);
    assert.strictEqual(f.twd, want, `[前端] ${name}: got ${f.twd}, want ${want}`);
    assert.strictEqual(b.family, wantFam, `[後端] ${name} family 旗標`); assert.strictEqual(f.family, wantFam, `[前端] ${name} family 旗標`);
    n++;
  };
  fam('家族 年費', 'yearly', OUT, false, false, false, true, 1590, true);
  fam('家族 買斷', 'lifetime', OUT, false, false, false, true, 3990, true);
  fam('家族 月費不變', 'monthly', OUT, false, false, false, true, B.PLANS.monthly.price_twd, false);
  fam('家族＋推薦碼 年費(不疊加,取低)', 'yearly', OUT, true, false, false, true, 1590, true);
  fam('家族＋推薦碼 買斷', 'lifetime', OUT, true, false, false, true, 3990, true);
  fam('不是家族 年費', 'yearly', OUT, false, false, false, false, 1990, false);
  fam('不是家族＋碼 買斷', 'lifetime', OUT, true, false, false, false, 4490, false);
  fam('檔期內 家族 年費(檔期價 1,490 比較低)', 'yearly', IN, false, false, false, true, 1490, false);
  fam('檔期內 家族 買斷(家族 3,990 比 4,190 低)', 'lifetime', IN, false, false, false, true, 3990, true);
  fam('檔期內 家族＋碼 買斷(4,190−400=3,790 比較低)', 'lifetime', IN, true, false, false, true, 3790, false);
  fam('取消後限時價＋家族 年費', 'yearly', OUT, false, true, true, true, 1490, false);
  fam('取消後限時價＋家族 買斷', 'lifetime', OUT, false, true, true, true, 3990, true);
  // 全掃:每種組合前後端同價
  for (const plan of SOLO_PLANS) for (const now of [OUT, IN]) for (const r of [false, true]) for (const c of [false, true]) for (const w of [false, true]) for (const fa of [false, true]) {
    const b = B.resolveWebPrice(plan, now, r, c, w, fa), f = F.price(plan, r, c, now, w, fa);
    assert.strictEqual(f.twd, b.twd, `家族掃描 ${plan} ${now} ${r} ${c} ${w} ${fa}`); assert.strictEqual(!!f.family, !!b.family); n++;
  }
}

console.log(`✓ test-sale-price: ${n} 個情境 + ${sweep} 個掃描點全部通過`);
