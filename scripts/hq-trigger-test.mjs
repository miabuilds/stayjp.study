// 實測「回饋一有變動就推總部」的觸發有沒有通(functions/src/hq-feedback-push.ts)。
// 做法:在 reports 寫一筆 status=test 的暫時文件再刪掉(不會出現在任何清單),等幾秒後看總部的 StayJP 推送時間有沒有更新。
// 用法:HQ_URL=… ADMIN_TOKEN=… node scripts/hq-trigger-test.mjs     (兩個值在總部專案的本機設定檔,不進 repo)
import { db } from './lib/fire-admin.mjs';
const HQ = (process.env.HQ_URL || '').replace(/\/$/, ''), TK = process.env.ADMIN_TOKEN || '';
if (!HQ || !TK) { console.error('缺 HQ_URL / ADMIN_TOKEN'); process.exit(1); }
const hb = async () => {
  const d = await (await fetch(HQ + '/api/summary', { headers: { Authorization: 'Bearer ' + TK } })).json();
  const hs = d.heartbeats || {};   // 總部回的是 { 產品: {…} } 的物件(也相容陣列)
  const h = Array.isArray(hs) ? hs.find((x) => x.product === 'stayjp' && x.source === 'push') : hs.stayjp;
  return h ? String(h.last_ok_at || '') : '';
};
const before = await hb();
const ref = db.collection('reports').doc('_hq_trigger_test');
await ref.set({ status: 'test', kind: 'test', created_at: new Date() });
await new Promise((r) => setTimeout(r, 1500));
await ref.delete();
let after = before;
for (let i = 0; i < 12 && after === before; i++) { await new Promise((r) => setTimeout(r, 5000)); after = await hb(); }
console.log('總部上次收到 StayJP 推送:', before || '(沒有紀錄)', '→', after || '(沒有紀錄)');
if (after !== before) { console.log('✓ 觸發有通:回饋有變動,總部一分鐘內就收到'); process.exit(0); }
console.log('✗ 60 秒內總部沒有收到新的推送'); process.exit(1);
