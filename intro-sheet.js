// intro-sheet.js — 整頁介紹(2026-12-17,Mia:「一開始那個說明、新功能提示弄得像 StayTW 一樣,漂亮一點、有動畫」)
// 從下面滑上來的整頁:每頁上半是會動的示意、下半一句標題+說明,左右滑換頁(跟著手指走),底下點點+一顆大按鈕,關掉時滑下去。
// 母本是 stay-tw-notes/whatsnew.js(12/15 重做的那版),這裡抽成共用元件,給兩個地方用:
//   ・hub-guide.js intro():第一次進引導版首頁的「照三步走」/老用戶的「首頁改版了」
//   ・whatsnew.js:新功能上線提示
// 用法:
//   IntroSheet.open({
//     title: '新功能',                         // 最上面那行小標
//     pages: [{ demo: IntroSheet.demo.steps([...]), h: '標題', b: '說明' }, ...],   // demo 是一段 HTML(用下面 demo 裡的產生器)
//     next: '下一步', done: '知道了', close: '關閉',   // 按鈕字(呼叫的人自己帶語言)
//     cta2: { label: '去考模擬考', fn() {} },   // 最後一頁的第二顆按鈕,可以不給
//     onDone() {},                             // 最後一頁按主要按鈕(先關再叫)
//     onClose(how) {},                         // 任何方式關掉都會叫:how = 'done' | 'cta2' | 'x'
//   })
// 規矩:只動 transform / opacity;滿版用 fixed+inset:0+height:100%(不用 dvh);不放 emoji、不用原生 alert;
//       系統開「減少動態效果」就不播循環動畫。注入的 <style> id 是 introSheetCss(全站唯一)。
const IntroSheet = (() => {
  const esc = (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const ic = (name, size) => { try { if (typeof window.icon === 'function') return window.icon(name, { size: size || 18 }); } catch (e) {} return ''; };
  const IMG = 'images/mascot/';

  const CSS = `
.isx{position:fixed;inset:0;z-index:100000;display:flex;align-items:flex-end;justify-content:center;background:rgba(20,16,12,0);transition:background .32s ease;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.isx.in{background:rgba(20,16,12,.42)}
.isx-sheet{position:relative;width:100%;max-width:520px;height:100%;background:var(--bg);color:var(--tx);display:flex;flex-direction:column;overflow:hidden;transform:translate3d(0,100%,0);transition:transform .52s cubic-bezier(.32,.72,0,1);will-change:transform}
.isx.in .isx-sheet{transform:none}
.isx.out .isx-sheet{transform:translate3d(0,100%,0);transition-duration:.36s;transition-timing-function:cubic-bezier(.4,0,.8,.4)}
@media(min-width:560px){.isx{align-items:center}.isx-sheet{height:min(820px,92%);border-radius:28px;box-shadow:0 30px 80px rgba(0,0,0,.25)}}
.isx-top{flex:none;position:relative;display:flex;align-items:center;justify-content:center;gap:6px;min-height:28px;padding:calc(env(safe-area-inset-top) + 18px) 56px 6px;font-size:15px;font-weight:800;color:var(--tx);letter-spacing:.04em}
.isx-top>svg{width:15px;height:15px;color:var(--ac);animation:isxTwinkle 2.6s ease-in-out infinite}
.isx-x{position:absolute;right:10px;top:calc(env(safe-area-inset-top) + 8px);width:44px;height:44px;padding:0;border:0;background:none;color:var(--tx2);display:flex;align-items:center;justify-content:center;cursor:pointer;border-radius:50%}
.isx-x:active{opacity:.5}
.isx-view{flex:1;min-height:0;overflow:hidden;touch-action:pan-y}
.isx-track{display:flex;height:100%;will-change:transform;transition:transform .5s cubic-bezier(.22,1,.36,1)}
.isx-track.drag{transition:none}
.isx-page{flex:0 0 100%;min-width:0;height:100%;display:flex;flex-direction:column;overflow:hidden}
.isx-stage{flex:1;min-height:0;position:relative;display:flex;align-items:center;justify-content:center;padding:10px 24px 6px}
.isx-stage::before{content:"";position:absolute;left:50%;top:50%;width:min(340px,92%);aspect-ratio:1;max-height:100%;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(closest-side,rgba(var(--ac-rgb),.16),rgba(var(--ac-rgb),.05) 62%,rgba(var(--ac-rgb),0));pointer-events:none}
.isx-txt{flex:none;padding:10px 26px 12px;box-sizing:border-box}
.isx-h{margin:0;font-size:22px;line-height:1.35;font-weight:900;color:var(--tx);letter-spacing:.01em;overflow-wrap:anywhere}
.isx-b{margin:10px 0 0;font-size:14.5px;line-height:1.75;color:var(--tx2);overflow-wrap:anywhere;white-space:pre-line}
.isx-page .isx-h,.isx-page .isx-b{opacity:0;transform:translate3d(0,10px,0);transition:opacity .45s ease,transform .5s cubic-bezier(.22,1,.36,1)}
.isx-page.on .isx-h{opacity:1;transform:none;transition-delay:.12s}
.isx-page.on .isx-b{opacity:1;transform:none;transition-delay:.2s}
.isx-dots{flex:none;display:flex;justify-content:center;gap:6px;padding:6px 0 16px}
.isx-dots i{display:block;height:6px;width:6px;border-radius:3px;background:var(--bd);transition:width .38s cubic-bezier(.22,1,.36,1),background .3s ease}
.isx-dots i.on{width:20px;background:var(--ac)}
.isx-dots.one{visibility:hidden}
.isx-foot{flex:none;padding:0 22px calc(env(safe-area-inset-bottom) + 18px)}
.isx-btn{display:block;width:100%;min-height:54px;padding:8px 16px;box-sizing:border-box;border:0;border-radius:27px;background:var(--ac);color:#fff;font:inherit;font-size:16px;font-weight:900;letter-spacing:.04em;cursor:pointer;box-shadow:0 10px 22px -10px rgba(var(--ac-rgb),.9);transition:transform .18s cubic-bezier(.3,1.4,.6,1),opacity .18s ease}
.isx-btn:active{transform:scale(.965);opacity:.9}
.isx-btn span{display:inline-block;transition:opacity .16s ease,transform .22s cubic-bezier(.22,1,.36,1)}
.isx-btn.sw span{opacity:0;transform:translate3d(0,6px,0)}
.isx-btn2{display:block;width:100%;min-height:44px;margin-top:8px;padding:6px 16px;box-sizing:border-box;border:0;background:none;color:var(--tx2);font:inherit;font-size:14.5px;font-weight:700;cursor:pointer;opacity:0;pointer-events:none;transition:opacity .25s ease}
.isx-btn2.on{opacity:1;pointer-events:auto}
.isx-btn2:active{opacity:.5}
@keyframes isxTwinkle{0%,100%{transform:scale(1) rotate(0)}50%{transform:scale(1.22) rotate(18deg)}}
html[data-fs=large] .isx-h{font-size:24px}html[data-fs=large] .isx-b{font-size:16px}
html[data-fs=xlarge] .isx-h{font-size:26px}html[data-fs=xlarge] .isx-b{font-size:17.5px}

/* ── 示意共用 ── */
.isx-demo{position:relative;width:min(280px,76%);aspect-ratio:5/6;max-height:100%}
@supports not (aspect-ratio:1){.isx-demo{height:300px}}
.isx-page .isx-demo{opacity:0;transform:translate3d(0,14px,0) scale(.96);transition:opacity .45s ease,transform .6s cubic-bezier(.22,1,.36,1)}
.isx-page.on .isx-demo{opacity:1;transform:none}
.isx-card{background:var(--bg2);border:1px solid var(--bd);border-radius:22px;box-shadow:0 14px 34px rgba(60,40,20,.12),0 2px 6px rgba(60,40,20,.06);box-sizing:border-box;overflow:hidden}
.isx-fill{position:absolute;inset:0;display:flex;flex-direction:column}

/* ① 打招呼:狸太郎上下浮,旁邊三張小卡飄 */
.isx-hello{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
.isx-hello img{width:74%;height:auto;max-height:86%;object-fit:contain;filter:drop-shadow(0 12px 14px rgba(60,40,20,.16))}
.isx-hello b{position:absolute;display:flex;align-items:center;justify-content:center;min-width:44px;height:44px;padding:0 10px;box-sizing:border-box;border-radius:14px;background:var(--bg2);border:1px solid var(--bd);box-shadow:0 8px 18px rgba(60,40,20,.12);font-size:18px;font-weight:900;color:var(--ac)}
.isx-hello b:nth-of-type(1){left:0;top:12%}
.isx-hello b:nth-of-type(2){right:0;top:22%;color:var(--tx)}
.isx-hello b:nth-of-type(3){left:6%;bottom:10%;font-size:14px;color:var(--tx)}
.isx-hello i{position:absolute;color:var(--ac);display:flex}
.isx-hello i:nth-of-type(1){right:14%;top:4%}
.isx-hello i:nth-of-type(2){right:4%;bottom:20%;opacity:.6}
.isx-page.on .isx-hello img{animation:isxBob 3.2s ease-in-out infinite}
.isx-page.on .isx-hello b{animation:isxFloat 4s ease-in-out infinite}
.isx-page.on .isx-hello b:nth-of-type(2){animation-delay:-1.3s}
.isx-page.on .isx-hello b:nth-of-type(3){animation-delay:-2.6s}
.isx-page.on .isx-hello i{animation:isxTwinkle 2.4s ease-in-out infinite}
.isx-page.on .isx-hello i:nth-of-type(2){animation-delay:-1.2s}
@keyframes isxBob{0%,100%{transform:translate3d(0,0,0) rotate(-1.5deg)}50%{transform:translate3d(0,-9px,0) rotate(1.5deg)}}
@keyframes isxFloat{0%,100%{transform:translate3d(0,0,0) rotate(-4deg)}50%{transform:translate3d(0,-10px,0) rotate(4deg)}}

/* ② 每天三步:上面主卡的「開始」在跳,下面三列一列一列打勾 */
.isx-steps{padding:12px;gap:9px}
.isx-steps .hero{flex:none;position:relative;height:30%;min-height:64px;border-radius:15px;background:var(--ac);overflow:hidden}
.isx-steps .hero img{position:absolute;right:6px;bottom:-4px;height:84%;width:auto}
.isx-steps .hero u{position:absolute;left:12px;top:14px;display:flex;gap:4px;text-decoration:none}
.isx-steps .hero u s{display:block;width:16px;height:5px;border-radius:3px;background:rgba(255,255,255,.4)}
.isx-steps .hero em{position:absolute;left:12px;bottom:12px;display:flex;align-items:center;gap:4px;height:28px;padding:0 13px;border-radius:14px;background:#fff;color:var(--ac);font-style:normal;font-size:12.5px;font-weight:900;white-space:nowrap}
.isx-steps .row{flex:1;min-height:0;display:flex;align-items:center;gap:10px;padding:0 10px;border-radius:14px;border:1.5px solid var(--bd);background:var(--bg2)}
.isx-steps .row>span{flex:none;width:32px;height:32px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:rgba(var(--ac-rgb),.13);color:var(--ac)}
.isx-steps .row>b{flex:1;min-width:0;font-size:13px;font-weight:800;color:var(--tx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.isx-steps .row>i{flex:none;width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--correct-bd,#16a34a);color:#fff;opacity:0;transform:scale(.3)}
.isx-page.on .isx-steps .hero em{animation:isxPulse 1.6s ease-in-out infinite}
.isx-page.on .isx-steps .row{animation:isxRow 6.6s ease infinite}
.isx-page.on .isx-steps .row>i{animation:isxTick 6.6s cubic-bezier(.3,1.5,.6,1) infinite}
.isx-page.on .isx-steps .hero u s{animation:isxDot 6.6s ease infinite}
.isx-page.on .isx-steps .row:nth-of-type(3),.isx-page.on .isx-steps .row:nth-of-type(3)>i,.isx-page.on .isx-steps .hero u s:nth-child(2){animation-delay:1.5s}
.isx-page.on .isx-steps .row:nth-of-type(4),.isx-page.on .isx-steps .row:nth-of-type(4)>i,.isx-page.on .isx-steps .hero u s:nth-child(3){animation-delay:3s}
@keyframes isxPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}
@keyframes isxRow{0%,4%{border-color:var(--bd);transform:none}9%,20%{border-color:var(--ac);transform:scale(1.03)}26%,100%{border-color:var(--bd);transform:none}}
@keyframes isxTick{0%,18%{opacity:0;transform:scale(.3)}25%,90%{opacity:1;transform:scale(1)}97%,100%{opacity:0;transform:scale(.3)}}
@keyframes isxDot{0%,18%{background:rgba(255,255,255,.4)}25%,90%{background:#fff}97%,100%{background:rgba(255,255,255,.4)}}

/* ③ 探索:六格功能一格一格跳出來,下面導覽列第二顆在亮 */
.isx-exp{padding:12px 12px 0;gap:10px}
.isx-exp .grid{flex:1;min-height:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:8px}
.isx-exp .grid span{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-width:0;border-radius:14px;background:rgba(var(--c),.13);color:rgb(var(--c));font-size:11px;font-weight:800;opacity:0;transform:scale(.6)}
.isx-exp .grid span small{max-width:100%;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--tx)}
.isx-exp .nav{flex:none;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));height:50px;margin:0 -12px;border-top:1px solid var(--bd);background:var(--bg2)}
.isx-exp .nav span{position:relative;display:flex;align-items:center;justify-content:center;color:var(--tx3)}
.isx-exp .nav span.cur{color:var(--ac)}
.isx-exp .nav span.cur::before{content:"";position:absolute;width:38px;height:38px;border-radius:50%;background:rgba(var(--ac-rgb),.16)}
.isx-exp .nav span svg{position:relative}
.isx-page.on .isx-exp .grid span{animation:isxPop 6s cubic-bezier(.3,1.4,.6,1) infinite}
.isx-page.on .isx-exp .grid span:nth-child(2){animation-delay:.14s}
.isx-page.on .isx-exp .grid span:nth-child(3){animation-delay:.28s}
.isx-page.on .isx-exp .grid span:nth-child(4){animation-delay:.42s}
.isx-page.on .isx-exp .grid span:nth-child(5){animation-delay:.56s}
.isx-page.on .isx-exp .grid span:nth-child(6){animation-delay:.7s}
.isx-page.on .isx-exp .nav span.cur::before{animation:isxRing 1.8s ease-out infinite}
@keyframes isxPop{0%,6%{opacity:0;transform:scale(.6)}14%,88%{opacity:1;transform:scale(1)}96%,100%{opacity:0;transform:scale(.6)}}
@keyframes isxRing{0%{transform:scale(.7);opacity:1}100%{transform:scale(1.25);opacity:0}}

/* ④ 進度都還在:狸太郎+四顆打勾的膠囊 */
.isx-keep{align-items:center;justify-content:center;gap:12px;padding:14px}
.isx-keep img{flex:1;min-height:0;max-width:62%;object-fit:contain}
.isx-keep div{flex:none;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%}
.isx-keep div span{display:flex;align-items:center;gap:6px;min-width:0;padding:8px 10px;border-radius:999px;background:var(--bg);border:1px solid var(--bd);font-size:12px;font-weight:800;color:var(--tx);opacity:0;transform:translate3d(0,8px,0)}
.isx-keep div span svg{flex:none;color:var(--correct-bd,#16a34a)}
.isx-keep div span small{min-width:0;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.isx-page.on .isx-keep img{animation:isxBob 3.2s ease-in-out infinite}
.isx-page.on .isx-keep div span{animation:isxRise 6s cubic-bezier(.22,1,.36,1) infinite}
.isx-page.on .isx-keep div span:nth-child(2){animation-delay:.2s}
.isx-page.on .isx-keep div span:nth-child(3){animation-delay:.4s}
.isx-page.on .isx-keep div span:nth-child(4){animation-delay:.6s}
@keyframes isxRise{0%,5%{opacity:0;transform:translate3d(0,8px,0)}13%,90%{opacity:1;transform:none}97%,100%{opacity:0;transform:translate3d(0,8px,0)}}

/* ⑤ 考試計畫:倒數+每天的份量條 */
.isx-plan{padding:12px;gap:18px;justify-content:center}
.isx-plan .cd{flex:none;display:flex;align-items:center;gap:10px;padding:12px;border-radius:15px;background:var(--ac);color:#fff}
.isx-plan .cd>span{flex:none;width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.22)}
.isx-plan .cd p{margin:0;min-width:0;display:flex;flex-direction:column;line-height:1.25}
.isx-plan .cd small{font-size:11px;font-weight:700;opacity:.85}
.isx-plan .cd b{font-size:22px;font-weight:900;font-variant-numeric:tabular-nums}
.isx-plan .q{flex:none;display:flex;flex-direction:column;gap:7px;padding:0 4px}
.isx-plan .q p{margin:0;display:flex;align-items:baseline;justify-content:space-between;font-size:13px;font-weight:800;color:var(--tx)}
.isx-plan .q p em{font-style:normal;font-size:17px;font-weight:900;color:var(--ac);font-variant-numeric:tabular-nums}
.isx-plan .q u{display:block;height:8px;border-radius:4px;background:var(--prog-empty,var(--bd));overflow:hidden}
.isx-plan .q u s{display:block;height:100%;border-radius:4px;background:var(--ac);transform-origin:0 50%;transform:scaleX(0)}
.isx-page.on .isx-plan .cd>span{animation:isxPulse 1.8s ease-in-out infinite}
.isx-page.on .isx-plan .q u s{animation:isxBar 5.4s cubic-bezier(.22,1,.36,1) infinite}
.isx-page.on .isx-plan .q:nth-of-type(3) u s{animation-delay:.35s}
@keyframes isxBar{0%,6%{transform:scaleX(0)}30%,88%{transform:scaleX(var(--w,1))}97%,100%{transform:scaleX(0)}}

/* ⑥ 模擬考弱點:四條錯誤率長出來,最弱的三條上色 */
.isx-weak{padding:14px 14px 12px;justify-content:space-around;gap:6px}
.isx-weak p{margin:0;display:flex;flex-direction:column;gap:5px}
.isx-weak p span{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:800;color:var(--tx)}
.isx-weak p span b{flex:none;width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--ac);color:#fff;font-size:11px;font-weight:900;opacity:0;transform:scale(.3)}
.isx-weak p span em{margin-left:auto;font-style:normal;font-size:12px;color:var(--tx2);font-variant-numeric:tabular-nums}
.isx-weak p u{display:block;height:10px;border-radius:5px;background:var(--prog-empty,var(--bd));overflow:hidden}
.isx-weak p u s{display:block;height:100%;border-radius:5px;background:var(--tx3);transform-origin:0 50%;transform:scaleX(0)}
.isx-weak p.hot u s{background:var(--ac)}
.isx-page.on .isx-weak p u s{animation:isxBar 5.4s cubic-bezier(.22,1,.36,1) infinite}
.isx-page.on .isx-weak p span b{animation:isxBadge 5.4s cubic-bezier(.3,1.5,.6,1) infinite}
.isx-page.on .isx-weak p:nth-child(2) u s{animation-delay:.15s}
.isx-page.on .isx-weak p:nth-child(3) u s{animation-delay:.3s}
.isx-page.on .isx-weak p:nth-child(4) u s{animation-delay:.45s}
@keyframes isxBadge{0%,30%{opacity:0;transform:scale(.3)}38%,88%{opacity:1;transform:scale(1)}97%,100%{opacity:0;transform:scale(.3)}}

/* ⑦ 沒有專屬示意時:一顆大圖示 */
.isx-spark{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
.isx-spark span{width:46%;aspect-ratio:1;border-radius:32%;display:flex;align-items:center;justify-content:center;background:var(--ac);color:#fff;box-shadow:0 16px 30px -10px rgba(var(--ac-rgb),.8)}
.isx-spark span svg{width:50%;height:50%}
.isx-page.on .isx-spark span{animation:isxBob 3.2s ease-in-out infinite}

/* 換朗讀聲音(2026-12-18):三個聲音輪流被選中,選到的那列聲波在跳 */
.isx-voice{padding:14px;justify-content:center;gap:10px}
.isx-voice p{margin:0;position:relative;display:flex;align-items:center;gap:10px;padding:11px 12px;border-radius:14px;border:1.5px solid var(--bd);background:var(--bg)}
.isx-voice p::before{content:"";position:absolute;inset:-1.5px;border-radius:14px;border:2px solid var(--ac);opacity:0}
.isx-voice p b{font-size:14px;font-weight:800;color:var(--tx)}
.isx-voice p small{font-size:11px;color:var(--tx2)}
.isx-voice p em{margin-left:auto;display:flex;align-items:center;gap:3px;height:18px}
.isx-voice p em i{display:block;width:3px;height:100%;border-radius:2px;background:var(--ac);transform:scaleY(.25);opacity:.35}
.isx-page.on .isx-voice p::before{animation:isxVSel 6s ease infinite}
.isx-page.on .isx-voice p em i{animation:isxVWave 6s ease infinite}
.isx-page.on .isx-voice p:nth-child(2)::before,.isx-page.on .isx-voice p:nth-child(2) em i{animation-delay:2s}
.isx-page.on .isx-voice p:nth-child(3)::before,.isx-page.on .isx-voice p:nth-child(3) em i{animation-delay:4s}
.isx-voice p em i:nth-child(2){animation-duration:6s;transform-origin:50% 50%}
@keyframes isxVSel{0%,2%{opacity:0}6%,30%{opacity:1}34%,100%{opacity:0}}
@keyframes isxVWave{0%,5%{transform:scaleY(.25);opacity:.35}9%{transform:scaleY(1);opacity:1}13%{transform:scaleY(.45)}17%{transform:scaleY(.9)}21%{transform:scaleY(.4)}25%{transform:scaleY(.8);opacity:1}32%,100%{transform:scaleY(.25);opacity:.35}}
/* ⑧ 改名:舊圖示滑進來 → 換成新圖示彈出來 + 名字牌 */
.isx-rn{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px}
.isx-rn .box{position:relative;width:58%;aspect-ratio:1}
.isx-rn .box img{position:absolute;inset:0;width:100%;height:100%;border-radius:23%;object-fit:cover}
.isx-rn .new{box-shadow:0 18px 34px -12px rgba(200,90,40,.55),0 2px 6px rgba(60,40,20,.08)}
.isx-rn .old{opacity:0}
.isx-rn .box::before{content:"";position:absolute;inset:-9%;border-radius:28%;border:2px solid rgba(var(--ac-rgb),.55);opacity:0}
.isx-rn em{font-style:normal;display:flex;align-items:center;gap:8px;padding:9px 16px;border-radius:999px;background:var(--bg2);border:1px solid var(--bd);box-shadow:0 8px 18px rgba(60,40,20,.1);font-size:17px;font-weight:900;letter-spacing:.02em;color:var(--tx)}
.isx-rn em svg{color:var(--ac)}
.isx-rn i{position:absolute;color:var(--ac);display:flex}
.isx-rn i:nth-of-type(1){right:10%;top:10%}
.isx-rn i:nth-of-type(2){left:9%;top:36%;opacity:.6}
.isx-page.on .isx-rn .old{animation:isxRnOld 7s cubic-bezier(.22,1,.36,1) infinite}
.isx-page.on .isx-rn .new{animation:isxRnNew 7s cubic-bezier(.3,1.45,.55,1) infinite}
.isx-page.on .isx-rn .box::before{animation:isxRnRing 7s ease-out infinite}
.isx-page.on .isx-rn em{animation:isxRnChip 7s cubic-bezier(.22,1,.36,1) infinite}
.isx-page.on .isx-rn i{animation:isxTwinkle 2.6s ease-in-out infinite}
@keyframes isxRnOld{0%{opacity:0;transform:scale(.8)}5%,15%{opacity:1;transform:scale(.86)}23%,100%{opacity:0;transform:scale(.55) rotate(-8deg)}}
@keyframes isxRnNew{0%,17%{opacity:0;transform:scale(.5) rotate(6deg)}28%,92%{opacity:1;transform:none}98%,100%{opacity:0;transform:scale(.9)}}
@keyframes isxRnRing{0%,22%{opacity:0;transform:scale(.8)}27%{opacity:1;transform:scale(.92)}42%,100%{opacity:0;transform:scale(1.22)}}
@keyframes isxRnChip{0%,26%{opacity:0;transform:translate3d(0,10px,0)}35%,92%{opacity:1;transform:none}98%,100%{opacity:0;transform:translate3d(0,10px,0)}}

/* ⑨ 有新版本:圖示輕輕浮動 + 版本徽章彈出 + 這版有什麼(一顆一顆浮上來) */
.isx-up{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px}
.isx-up .box{position:relative;width:42%;aspect-ratio:1;flex:none}
.isx-up .box img{width:100%;height:100%;border-radius:23%;display:block;box-shadow:0 18px 34px -12px rgba(200,90,40,.55),0 2px 6px rgba(60,40,20,.08)}
.isx-up .box b{position:absolute;right:-16%;top:-10%;display:flex;align-items:center;gap:4px;height:28px;padding:0 10px;border-radius:14px;background:var(--ac);color:#fff;font-size:12.5px;font-weight:900;box-shadow:0 8px 16px -6px rgba(var(--ac-rgb),.8);white-space:nowrap}
.isx-up .box b svg{width:12px;height:12px}
.isx-up .box::before{content:"";position:absolute;inset:-8%;border-radius:28%;border:2px solid rgba(var(--ac-rgb),.5);opacity:0}
.isx-up .chips{display:flex;flex-direction:column;gap:7px;width:100%;flex:none}
.isx-up .chips span{display:flex;align-items:center;gap:8px;min-width:0;padding:8px 12px;border-radius:14px;background:var(--bg2);border:1px solid var(--bd);font-size:13px;font-weight:800;color:var(--tx);opacity:0;transform:translate3d(0,8px,0)}
.isx-up .chips span svg{flex:none;color:var(--ac)}
.isx-up .chips span small{min-width:0;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.isx-up .chips{position:relative;z-index:1}
/* 上半示意區被文字擠矮時(小螢幕、大字、外語字長):圖示跟著縮,真的放不下就收掉下面那排(內文本來就有條列),不准蓋到標題 */
@supports (container-type:size){
  .isx-cq{container-type:size}
  .isx-up .box{width:min(44cqw,calc(100cqh - 184px))}
  .isx-rn .box{width:min(58cqw,calc(100cqh - 84px))}
  @container (max-height:255px){.isx-up .chips{display:none}.isx-up .box{width:min(42cqw,calc(100cqh - 34px))}}
  @container (max-height:150px){.isx-rn em,.isx-rn i{display:none}.isx-rn .box{width:min(58cqw,calc(100cqh - 26px))}}
  @container (max-height:110px){.isx-up .box b{display:none}}
}
@supports not (container-type:size){@media (max-height:640px){.isx-up .chips,.isx-rn em{display:none}}}
.isx-page.on .isx-up .box{animation:isxBob 3.4s ease-in-out infinite}
.isx-page.on .isx-up .box b{animation:isxUpBadge 6s cubic-bezier(.3,1.5,.55,1) infinite}
.isx-page.on .isx-up .box::before{animation:isxRing 2.2s ease-out infinite}
.isx-page.on .isx-up .chips span{animation:isxRise 6s cubic-bezier(.22,1,.36,1) infinite}
.isx-page.on .isx-up .chips span:nth-child(2){animation-delay:.18s}
.isx-page.on .isx-up .chips span:nth-child(3){animation-delay:.36s}
@keyframes isxUpBadge{0%,8%{opacity:0;transform:scale(.3)}16%,100%{opacity:1;transform:scale(1)}}
@media(prefers-reduced-motion:reduce){
  .isx *{animation:none!important}
  .isx-steps .row>i,.isx-exp .grid span,.isx-keep div span,.isx-weak p span b,.isx-up .chips span,.isx-up .box b{opacity:1;transform:none}
  .isx-rn .old{opacity:0}
  .isx-plan .q u s,.isx-weak p u s{transform:scaleX(var(--w,1))}
}
@media(max-height:620px){.isx-h{font-size:19px}.isx-b{font-size:13.5px;line-height:1.65;margin-top:7px}.isx-btn{min-height:50px}.isx-dots{padding-bottom:12px}}
/* 矮螢幕(iPhone SE 一代 App 內)+大字:字不要放到最大,示意內部收緊,不然上半會被擠到切掉 */
@media(max-height:620px){
  html[data-fs=large] .isx-h{font-size:20px}html[data-fs=large] .isx-b{font-size:14.5px}
  html[data-fs=xlarge] .isx-h{font-size:21px}html[data-fs=xlarge] .isx-b{font-size:15px;line-height:1.6}
  .isx-stage{padding:4px 24px 2px}
  .isx-plan{padding:9px;gap:8px}.isx-plan .cd{padding:8px 10px}.isx-plan .q{gap:4px}.isx-plan .q u{height:6px}
  .isx-weak{padding:8px 12px}.isx-weak p{gap:3px}.isx-weak p u{height:6px}.isx-weak p span{font-size:12px}
  .isx-steps{padding:9px;gap:6px}.isx-exp{padding:9px 9px 0;gap:7px}.isx-exp .nav{height:42px;margin:0 -9px}.isx-keep{padding:9px;gap:8px}
}
`;
  function css() {
    if (document.getElementById('introSheetCss')) return;
    const s = document.createElement('style'); s.id = 'introSheetCss'; s.textContent = CSS; document.head.appendChild(s);
  }

  // ── 上半的示意(回一段 HTML;裡面的字由呼叫的人帶,這裡不管語言)──
  const TILE = ['212,101,74', '74,127,212', '62,142,90', '176,120,40', '140,96,190', '40,150,160'];
  const demo = {
    // 狸太郎打招呼
    hello: (img) => '<div class="isx-demo"><div class="isx-hello"><img src="' + IMG + (img || 'tanuki-p08') + '.png" alt="">'
      + '<b>あ</b><b>日本</b><b>N5</b><i>' + ic('sparkle', 20) + '</i><i>' + ic('sparkle', 14) + '</i></div></div>',
    // 每天三步:rows = [[圖示, 字], …三列],start = 主卡按鈕的字
    steps: (rows, start) => '<div class="isx-demo isx-card"><div class="isx-fill isx-steps">'
      + '<div class="hero"><u><s></s><s></s><s></s></u><em>' + ic('play', 12) + esc(start) + '</em><img src="' + IMG + 'tanuki-p02.png" alt=""></div>'
      + rows.map((r) => '<div class="row"><span>' + ic(r[0], 17) + '</span><b>' + esc(r[1]) + '</b><i>' + ic('check', 14) + '</i></div>').join('')
      + '</div></div>',
    // 探索:tiles = [[圖示, 字], …六格]
    explore: (tiles) => '<div class="isx-demo isx-card"><div class="isx-fill isx-exp">'
      + '<div class="grid">' + tiles.map((t, i) => '<span style="--c:' + TILE[i % TILE.length] + '">' + ic(t[0], 22) + '<small>' + esc(t[1]) + '</small></span>').join('') + '</div>'
      + '<div class="nav"><span>' + ic('home', 20) + '</span><span class="cur">' + ic('compass', 20) + '</span><span>' + ic('refresh', 20) + '</span><span>' + ic('user', 20) + '</span></div>'
      + '</div></div>',
    // 進度都還在:chips = 四個字
    keep: (chips) => '<div class="isx-demo isx-card"><div class="isx-fill isx-keep"><img src="' + IMG + 'tanuki-p06.png" alt="">'
      + '<div>' + chips.map((c) => '<span>' + ic('check', 14) + '<small>' + esc(c) + '</small></span>').join('') + '</div></div></div>',
    // 角色聊天:三張角色圖排成扇形(名字是日文,各語言共用)
    chars: () => '<div class="isx-demo" style="display:flex;align-items:center;justify-content:center">'
      + [['koharu', -9, 0], ['aoi', 0, -14], ['ren', 9, 0]].map((c, i) => '<span style="position:relative;flex:none;width:36%;aspect-ratio:3/4.2;margin:0 -3%;border-radius:16px;overflow:hidden;border:3px solid #fff;box-shadow:0 8px 20px rgba(0,0,0,.18);transform:rotate(' + c[1] + 'deg) translateY(' + c[2] + 'px);z-index:' + (i === 1 ? 2 : 1) + '"><img src="images/chars/' + c[0] + '-bg.webp" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 14%"></span>').join('')
      + '</div>',
    // 首頁「今天做這個」(字都是日文,各語言共用)
    today3: () => demo.steps([['flag', '今日のステージ'], ['refresh', '復習'], ['target', 'JLPT 5 問']], 'スタート'),
    // 考試計畫(字都是日文,各語言共用)
    plan: () => '<div class="isx-demo isx-card"><div class="isx-fill isx-plan">'
      + '<div class="cd"><span>' + ic('calendar', 20) + '</span><p><small>JLPT N3</small><b>あと 86 日</b></p></div>'
      + '<div class="q"><p>単語<em>12</em></p><u><s style="--w:.72"></s></u></div>'
      + '<div class="q"><p>文法<em>3</em></p><u><s style="--w:.45"></s></u></div>'
      + '</div></div>',
    // 模擬考弱點(字都是日文,各語言共用)
    weak: () => '<div class="isx-demo isx-card"><div class="isx-fill isx-weak">'
      + [['読解', 58, 1], ['聴解', 46, 2], ['文法', 37, 3], ['文字・語彙', 18, 0]].map((r) =>
        '<p class="' + (r[2] ? 'hot' : '') + '"><span>' + (r[2] ? '<b>' + r[2] + '</b>' : '') + r[0] + '<em>' + r[1] + '%</em></span><u><s style="--w:' + (r[1] / 70).toFixed(2) + '"></s></u></p>').join('')
      + '</div></div>',
    // 換朗讀聲音:三個聲音輪流被選中(聲音名字各語言共用)
    voice: () => '<div class="isx-demo isx-card"><div class="isx-fill isx-voice">'
      + [['標準', '四国めたん'], ['Leda', 'Premium'], ['Charon', 'Premium']].map((r) =>
        '<p><b>' + r[0] + '</b><small>' + r[1] + '</small><em><i></i><i></i><i></i><i></i></em></p>').join('')
      + '</div></div>',
    // 改名:舊圖示 → 新圖示 + 名字牌(name 例:'StayJP')
    rename: (name) => '<div class="isx-demo isx-cq"><div class="isx-rn"><div class="box"><img class="old" src="images/brand/icon-old.png" alt=""><img class="new" src="stayjpplan.png?v=6" alt=""></div>'
      + '<em>' + ic('sparkle', 15) + esc(name || 'StayJP') + '</em><i>' + ic('sparkle', 20) + '</i><i>' + ic('sparkle', 14) + '</i></div></div>',
    // 有新版本:ver = 版本號,chips = 這版有什麼(最多三個短字)
    update: (ver, chips) => '<div class="isx-demo isx-cq"><div class="isx-up"><div class="box"><img src="stayjpplan.png?v=6" alt="">' + (ver ? '<b>' + ic('sparkle', 12) + esc(ver) + '</b>' : '') + '</div>'
      + '<div class="chips">' + (chips || []).slice(0, 3).map((c) => '<span>' + ic('check', 14) + '<small>' + esc(c) + '</small></span>').join('') + '</div></div></div>',
    // 通用:一顆大圖示
    spark: (name) => '<div class="isx-demo"><div class="isx-spark"><span>' + ic(name || 'sparkle', 48) + '</span></div></div>',
  };

  // ── 開/關 ──
  let el = null, idx = 0, total = 0, opt = null;
  function open(o) {
    if (el && !el.isConnected) { el = null; document.removeEventListener('keydown', onKey); }   // 節點被別人拔掉了:當作已關
    if (el || !o || !o.pages || !o.pages.length) return false;
    css();
    opt = o; total = o.pages.length; idx = 0;
    el = document.createElement('div');
    el.className = 'isx'; el.id = o.id || 'introSheet';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', o.title || '');
    el.setAttribute('data-nolang', '');   // 字都是呼叫的人照語言帶好的,不再過翻譯層
    el.innerHTML = '<div class="isx-sheet">'
      + '<div class="isx-top">' + esc(o.title || '') + ic('sparkle', 15)
        + '<button class="isx-x" type="button" aria-label="' + esc(o.close || 'Close') + '">' + ic('x', 18) + '</button></div>'
      + '<div class="isx-view"><div class="isx-track">' + o.pages.map((p) => '<section class="isx-page">'
        + '<div class="isx-stage">' + (p.demo || '') + '</div>'
        + '<div class="isx-txt"><h3 class="isx-h">' + esc(p.h) + '</h3>' + (p.b ? '<p class="isx-b">' + esc(p.b) + '</p>' : '') + '</div>'
        + '</section>').join('') + '</div></div>'
      + '<div class="isx-dots' + (total < 2 ? ' one' : '') + '">' + o.pages.map(() => '<i></i>').join('') + '</div>'
      + '<div class="isx-foot"><button class="isx-btn" type="button"><span></span></button>'
        + (o.cta2 && o.cta2.label ? '<button class="isx-btn2" type="button">' + esc(o.cta2.label) + '</button>' : '') + '</div>'
      + '</div>';
    document.body.appendChild(el);
    el.querySelector('.isx-x').addEventListener('click', () => close('x'));
    el.querySelector('.isx-btn').addEventListener('click', () => { if (idx < total - 1) go(idx + 1); else close('done'); });
    const b2 = el.querySelector('.isx-btn2'); if (b2) b2.addEventListener('click', () => close('cta2'));
    el.addEventListener('click', (e) => { if (e.target === el) close('x'); });
    swipe(el.querySelector('.isx-view'), el.querySelector('.isx-track'));
    document.addEventListener('keydown', onKey);
    paint(true);
    // 每頁的文字區取最高的那頁,換頁時上半的示意才不會上下跳
    try { let mx = 0; const tx = el.querySelectorAll('.isx-txt'); tx.forEach((t) => { mx = Math.max(mx, t.offsetHeight); }); tx.forEach((t) => { t.style.minHeight = mx + 'px'; }); } catch (e) {}
    // 兩格之後才加 .in,轉場才會跑
    requestAnimationFrame(() => requestAnimationFrame(() => { if (el) el.classList.add('in'); }));
    return true;
  }
  function onKey(e) { if (!el) return; if (e.key === 'Escape') close('x'); else if (e.key === 'ArrowRight') go(idx + 1); else if (e.key === 'ArrowLeft') go(idx - 1); }
  function paint(first) {
    if (!el) return;
    el.querySelector('.isx-track').style.transform = 'translate3d(' + (-idx * 100) + '%,0,0)';
    el.querySelectorAll('.isx-page').forEach((p, i) => p.classList.toggle('on', i === idx));
    el.querySelectorAll('.isx-dots i').forEach((d, i) => d.classList.toggle('on', i === idx));
    const last = idx >= total - 1;
    const b2 = el.querySelector('.isx-btn2'); if (b2) b2.classList.toggle('on', last);
    const btn = el.querySelector('.isx-btn'), sp = btn.firstElementChild, label = last ? (opt.done || 'OK') : (opt.next || 'Next');
    if (first || sp.textContent === label) { sp.textContent = label; return; }
    btn.classList.add('sw');
    setTimeout(() => { if (!el) return; sp.textContent = label; btn.classList.remove('sw'); }, 150);
  }
  function go(i) { if (!el) return; i = Math.max(0, Math.min(total - 1, i)); if (i === idx) { paint(); return; } idx = i; paint(); }
  function close(how) {
    if (!el) return;
    const dead = el, o = opt; el = null; opt = null;
    document.removeEventListener('keydown', onKey);
    dead.classList.remove('in'); dead.classList.add('out');
    setTimeout(() => { try { dead.remove(); } catch (e) {} }, 400);
    how = how || 'x';
    try { if (o.onClose) o.onClose(how); } catch (e) {}
    try { if (how === 'done' && o.onDone) o.onDone(); else if (how === 'cta2' && o.cta2 && o.cta2.fn) o.cta2.fn(); } catch (e) { try { console.error(e); } catch (e2) {} }
  }
  // 跟著手指左右滑;放開時看距離和速度決定換不換頁,頭尾有阻尼
  function swipe(view, track) {
    let x0 = 0, y0 = 0, dx = 0, t0 = 0, on = false, lock = '';
    const W = () => view.clientWidth || 1;
    view.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button !== 0) return; on = true; lock = ''; x0 = e.clientX; y0 = e.clientY; dx = 0; t0 = Date.now(); });
    view.addEventListener('pointermove', (e) => {
      if (!on) return;
      const mx = e.clientX - x0, my = e.clientY - y0;
      if (!lock) { if (Math.abs(mx) < 6 && Math.abs(my) < 6) return; lock = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; if (lock === 'x') { track.classList.add('drag'); try { view.setPointerCapture(e.pointerId); } catch (_) {} } }
      if (lock !== 'x') return;
      dx = mx;
      if ((idx === 0 && dx > 0) || (idx === total - 1 && dx < 0)) dx *= 0.3;
      track.style.transform = 'translate3d(calc(' + (-idx * 100) + '% + ' + dx + 'px),0,0)';
    });
    const end = () => {
      if (!on) return; on = false;
      if (lock !== 'x') return;
      track.classList.remove('drag');
      const v = Math.abs(dx) / Math.max(1, Date.now() - t0), far = Math.abs(dx) > W() * 0.22 || v > 0.45;
      go(far ? idx + (dx < 0 ? 1 : -1) : idx);
    };
    view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
  }
  const isOpen = () => !!(el && el.isConnected);

  return { open, close, go, isOpen, demo };
})();
if (typeof window !== 'undefined') window.IntroSheet = IntroSheet;   // const 不會自己掛到 window
