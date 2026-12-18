// 排程上架(2026-10):文章可帶 publish_at(ISO 8601 含時區,如 "2026-10-12T08:00:00+08:00"),
// 時間到才會出現在清單/首頁紅標/接著讀/測驗題庫,也開不了 deep link;一次 commit 多篇就能每週自動上一篇。
// 沒有 publish_at = 立即上架(既有文章不受影響);日期寫錯解析不了 = 不上架(寧可晚上不可誤上)。
// 本機預覽:只在 localhost/127.0.0.1 生效,網址加 ?artpreview=1 或 localStorage art_preview=1。
window.ArticleSchedule = (function () {
  function isPreview() {
    try {
      var h = location.hostname;
      if (h !== 'localhost' && h !== '127.0.0.1') return false;
      return /[?&]artpreview=1(&|$)/.test(location.search || '') || localStorage.getItem('art_preview') === '1';
    } catch (e) { return false; }
  }
  function isLive(a, now) {
    if (!a || !a.publish_at) return true;
    var t = Date.parse(a.publish_at);
    if (isNaN(t)) return false;
    return (now == null ? Date.now() : now) >= t;
  }
  function visible(arr, now, preview) {
    arr = arr || [];
    if (preview == null ? isPreview() : preview) return arr;
    return arr.filter(function (a) { return isLive(a, now); });
  }
  return { isLive: isLive, visible: visible, isPreview: isPreview };
})();
// 清單邏輯(純函式,無 DOM;scripts/test-article-list.cjs 直接測):
// 排序(最新在前)、等級篩選+隱藏已讀、日期標籤、首段預覽。輸入一律是已經過 ArticleSchedule.list() 的陣列。
window.ArticleList = (function () {
  function ts(a) { if (!a || !a.publish_at) return 0; var t = Date.parse(a.publish_at); return isNaN(t) ? 0 : t; }
  // 最新在前:有 publish_at 的照時間倒序;沒有的(舊文章)照陣列倒序(merge-articles.mjs 把新文章 append 在尾端)
  function sortNewest(arr) {
    return (arr || []).map(function (a, i) { return { a: a, i: i }; })
      .sort(function (x, y) { return (ts(y.a) - ts(x.a)) || (y.i - x.i); })
      .map(function (x) { return x.a; });
  }
  // o.level:'n5'…(空=全部);o.hideRead:隱藏已讀;o.read:已讀集合;o.keepId:讀到一半的那篇永遠保留(隱藏已讀也不藏)
  function apply(arr, o) {
    o = o || {}; var read = o.read || {};
    return (arr || []).filter(function (a) {
      if (o.level && a.level !== o.level) return false;
      if (o.hideRead && read[a.id] && a.id !== o.keepId) return false;
      return true;
    });
  }
  // 日期:只有 publish_at 才有(文章資料沒有其他日期欄);沒有就回空字串,不捏造
  function dateLabel(a, lang) {
    var t = ts(a); if (!t) return '';
    var d = new Date(t);
    if (lang === 'en') return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
  }
  // 首段預覽(日文原文,絕不過 cvt);n=最多字數,超過加「…」
  function preview(a, n) {
    var p = String((a && a.body) || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean)[0] || '';
    return (n && p.length > n) ? p.slice(0, n).replace(/[、。\s]+$/, '') + '…' : p;
  }
  // 讀到一半的文章:最近一次碰過的那篇,還沒讀完(進度 <95%)才算;最近那篇已讀完就沒有「繼續閱讀」
  function inProgress(prog, ids) {
    var best = null, bt = -1;
    Object.keys(prog || {}).forEach(function (id) {
      var e = prog[id]; if (!e || (ids && ids.indexOf(id) < 0)) return;
      if ((e.t || 0) > bt) { bt = e.t || 0; best = id; }
    });
    if (!best) return null;
    return (prog[best].p || 0) < 0.95 ? best : null;
  }
  return { ts: ts, sortNewest: sortNewest, apply: apply, dateLabel: dateLabel, preview: preview, inProgress: inProgress };
})();
// 文章閱讀 UI — Readle 式沉浸閱讀器:分頁(文章/測驗/單字/文法)、底部連播播放器、字級調整、大按鈕、手機優先。
// 重用 furiganaHTMLRich→自動 furigana + 即點即查;播音只用預錄 mp3(絕不瀏覽器語音)。純前端、零 API 成本。
window.Articles = (function () {
  'use strict';
  var LEVELS = ['n5', 'n4', 'n3', 'n2', 'n1'];
  var LVN = { n5: 'N5', n4: 'N4', n3: 'N3', n2: 'N2', n1: 'N1' };
  // 分級主題色(hero 漸層)
  var LVC = { n5: ['#34d399', '#059669'], n4: ['#22d3ee', '#0891b2'], n3: ['#60a5fa', '#2563eb'], n2: ['#a78bfa', '#7c3aed'], n1: ['#fb7185', '#e11d48'] };
  var furiOn = true, fsIdx = 1, curId = null, curBase = null, curTab = 'read';
  function posOn(){ try{ return localStorage.getItem('art_pos_off')!=='1'; }catch(e){ return true; } }
  function togglePos(){
    try{ localStorage.setItem('art_pos_off', posOn()?'1':'0'); }catch(e){}
    var mk=document.querySelector('.art-mask'); if(mk) mk.classList.toggle('pos-off', !posOn());
    var b=Array.from(document.querySelectorAll('.art-tbtn')).find(x=>x.textContent.indexOf('詞性')>=0||x.textContent.indexOf('POS')>=0);
    if(b) b.classList.toggle('on', posOn());
  }
  var FS = ['18px', '20px', '23px'];   // 字級三段
  function list(withVariants) { return window.ArticleSchedule.visible(window.ARTICLES || []).filter(function (a) { return withVariants || !a.variant_of; }); }   // 未到 publish_at 的不出現;改寫版(variant_of)不進清單,只在閱讀器切換
  // ── 三種難度(2026-10-20):同一篇文章的改寫版 = articles.js 裡帶 variant_of:<原文 id> 的文章(scripts/gen-article-variants.mjs 產)。
  // 已讀/額度/進度一律記在原文 id 上:免費版切難度不多扣額度、清單已讀勾勾也跟著原文走。
  var BAND = { n5: 'easy', n4: 'easy', n3: 'mid', n2: 'hard', n1: 'hard' };
  function bandName(lv) { var b = BAND[lv]; return b === 'easy' ? enOr('簡單', 'Easy') : b === 'mid' ? enOr('中等', 'Medium') : enOr('進階', 'Hard'); }
  function baseOf(a) { return a ? (a.variant_of || a.id) : null; }
  function family(a) {
    var b = baseOf(a);
    return list(true).filter(function (x) { return x.id === b || x.variant_of === b; })
      .sort(function (x, y) { return LEVELS.indexOf(x.level) - LEVELS.indexOf(y.level); });
  }
  function famSize(a) { return family(a).length; }
  function bandPref() { try { return localStorage.getItem('art_band') || ''; } catch (e) { return ''; } }
  // 三語:en→英文;zh-CN→OpenCC 轉簡(cvt);zh-TW→原樣繁體
  // 多語(見 docs/i18n-multilang.md):外語(en/ko/vi/id/th)硬編字串走 I18n.pick;中文走 cvt
  function enOr(zh, en) { try { if (typeof I18n !== 'undefined' && I18n.isForeign && I18n.isForeign()) return I18n.pick(zh, en); return (typeof cvt === 'function') ? cvt(zh) : zh; } catch (e) { return zh; } }
  function zc(s) { try { return (typeof cvt === 'function') ? cvt(s) : s; } catch (e) { return s; } }   // 中文內容(中譯/意思):簡中轉簡,其餘原樣
  // isEn = 「外語介面」:en 讀資料的 _en 欄;ko/vi/id/th 由下方 overlayArticlesL10n() 把 _en 欄就地覆蓋成目標語,所以同樣讀 _en 欄
  function isEn() { try { return !!((typeof I18n !== 'undefined' && I18n.isForeign) ? I18n.isForeign() : (['en', 'ko', 'vi', 'id', 'th'].indexOf(localStorage.getItem('ui_lang')) >= 0)); } catch (e) { return false; } }
  function Lc(zh, en) { return isEn() ? (en || zh) : zc(zh); }   // 內容多語:外語→_en 欄(ko 等已覆蓋成目標語);繁→原樣;簡→cvt
  // ko/vi/id/th:articles-<code>.js(window.ARTICLES_L10N[code] = {id:{title,topic,trans,vocab:[m],grammar:[{t,note}]}})
  // 把每篇的 title_en/topic_en/trans_en/vocab[].m_en/grammar[].t_en/note_en 覆蓋成目標語,渲染碼不用分語言。沒翻到的篇保留英文。
  function overlayArticlesL10n() {
    try {
      if (!(typeof I18n !== 'undefined' && I18n.isPacked && I18n.isPacked())) return;
      var L = window.ARTICLES_L10N && window.ARTICLES_L10N[I18n.getLang()]; if (!L) return;
      (window.ARTICLES || []).forEach(function (a) {
        var o = L[a.id]; if (!o || a.__l10n === I18n.getLang()) return;
        a.__l10n = I18n.getLang();
        if (o.title) a.title_en = o.title;
        if (o.topic) a.topic_en = o.topic;
        if (Array.isArray(o.trans) && o.trans.length === (a.trans || []).length) a.trans_en = o.trans;
        (a.vocab || []).forEach(function (v, i) { if (o.vocab && o.vocab[i]) v.m_en = o.vocab[i]; });
        (a.grammar || []).forEach(function (g, i) { var t = o.grammar && o.grammar[i]; if (t) { if (t.t) g.t_en = t.t; if (t.note) g.note_en = t.note; } });
      });
    } catch (e) {}
  }
  overlayArticlesL10n();
  window.overlayArticlesL10n = overlayArticlesL10n;
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function readSet() { try { return JSON.parse(localStorage.getItem('article_read')) || {}; } catch (e) { return {}; } }
  function markRead(id) { var s = readSet(); s[id] = Date.now(); localStorage.setItem('article_read', JSON.stringify(s)); if (typeof saveAllCloud === 'function') try { saveAllCloud(); } catch (e) {} }
  // 閱讀進度(2026-10 清單改版):art_prog = {id:{p:0~1, t:最後碰的時間}}。p 由閱讀器捲動位置算(捲到最後一段=1)、
  // 做完測驗也算 1。「已讀」仍沿用 article_read(開過=已讀,額度/統計都靠它);進度只拿來標「繼續閱讀」。
  function progSet() { try { return JSON.parse(localStorage.getItem('art_prog')) || {}; } catch (e) { return {}; } }
  function setProg(id, p) {
    try {
      var s = progSet(), cur = s[id] || { p: 0 };
      s[id] = { p: Math.max(cur.p || 0, Math.min(1, p || 0)), t: Date.now() };
      localStorage.setItem('art_prog', JSON.stringify(s));
    } catch (e) {}
  }
  function inProgressId() { return window.ArticleList.inProgress(progSet(), list().map(function (a) { return a.id; })); }
  function hideReadOn() { try { return localStorage.getItem('art_hide_read') === '1'; } catch (e) { return false; } }
  function fr(text) { return window.furiganaHTMLRich ? window.furiganaHTMLRich(text) : esc(text); }
  // ── 逐詞渲染(離線 kuromoji 斷詞)：任何內容詞都可點查，furigana 更準 ──
  function isKj(ch) { return /[一-鿿々]/.test(ch); }
  // 把「表層+讀音」對齊成 ruby：只在漢字段上假名，前後假名維持原樣；對不上就整詞上 ruby
  function rubyToken(surf, rd) {
    if (!rd || !/[一-鿿々]/.test(surf)) return esc(surf);
    var segs = surf.match(/[一-鿿々]+|[^一-鿿々]+/g) || [surf];
    var whole = '<ruby>' + esc(surf) + '<rt>' + esc(rd) + '</rt></ruby>';
    var out = '', ri = 0;
    for (var i = 0; i < segs.length; i++) {
      var seg = segs[i];
      if (!isKj(seg[0])) {                         // 假名段：需與讀音對應位置吻合
        if (rd.substr(ri, seg.length) === seg) { out += esc(seg); ri += seg.length; }
        else return whole;
      } else {
        var nx = segs[i + 1];
        if (nx && !isKj(nx[0])) {                   // 漢字段：讀到下一個假名段出現處
          var pos = rd.indexOf(nx, ri + 1);           // 漢字至少吃一個假名(否則 書か/かか、意味合い/いみあい 的 rt 會是空的)
          if (pos < 0) return whole;
          out += '<ruby>' + esc(seg) + '<rt>' + esc(rd.slice(ri, pos)) + '</rt></ruby>'; ri = pos;
        } else {                                    // 結尾漢字段：吃掉剩餘讀音
          out += '<ruby>' + esc(seg) + '<rt>' + esc(rd.slice(ri)) + '</rt></ruby>'; ri = rd.length;
        }
      }
    }
    return out;
  }
  // 文章逐句讀音更正:[句中片段, 詞的漢字開頭, 漢字部分的讀音]。片段寫成通則也可以(「何です」→ 何=なん)。
  // 2026-12-18 全文章對第三套斷詞字典比對後人工挑出來的;新文章有同型的錯直接加一列。
  var ART_READ_FIX = [
    ['何です', '何', 'なん'], ['何でしょう', '何', 'なん'], ['何回', '何', 'なん'], ['何番線', '何', 'なん'],
    ['保証会社', '会社', 'がいしゃ'], ['保険会社', '会社', 'がいしゃ'], ['分別', '分別', 'ぶんべつ'], ['日本人', '日本人', 'にほんじん'], ['日本', '日本', 'にほん'],   // 2026-12-19 音檔統一念にほん;斷詞資料裡是にっぽん,時間軸的拍數要跟著改
   
    ['連・相', '相', 'そう'], ['いて十分', '十分', 'じっぷん'], ['大勢', '大勢', 'おおぜい'], ['着がえ', '着', 'き'],
    ['を開く', '開', 'ひら'], ['つく間も', '間', 'ま'], ['て間もない', '間', 'ま'],
    ['宝物', '宝物', 'たからもの'], ['海の幸', '幸', 'さち'], ['山の幸', '幸', 'さち'], ['た後の', '後', 'あと'], ['た後に', '後', 'あと'], ['は後から', '後', 'あと'],
    ['入り口', '入り口', 'いりぐち'], ['実のところ', '実', 'じつ'], ['を築け', '築', 'きず'], ['なくても行って', '行', 'い'],
    ['軒を連ね', '軒', 'のき'], ['へ通って', '通', 'かよ'], ['長ければ', '長', 'なが'], ['何物', '物', 'もの'], ['毎日顔を', '顔', 'かお'],
    ['数週間', '数', 'すう'], ['数日', '数', 'すう'], ['数年', '数', 'すう'], ['数人', '数', 'すう'], ['数回', '数', 'すう'], ['数百', '数', 'すう'], ['数千', '数', 'すう'], ['数万', '数', 'すう'], ['数十', '数', 'すう'], ['数時間', '数', 'すう'], ['数分', '数', 'すう'], ['数か月', '数', 'すう'], ['数ヶ月', '数', 'すう'],
    // 對朗讀音檔比出來的(音檔念對、標音錯)
    ['九時', '九', 'く'], ['七時', '七', 'しち'], ['柄が少し', '柄', 'え'], ['が空いて', '空', 'す'], ['三千円', '千', 'ぜん'], ['人手不足', '不足', 'ぶそく'], ['外出日和', '日和', 'びより'],
    ['と一匹', '一', 'いっ'], ['一匹', '匹', 'ぴき'], ['一品ずつ', '一', 'いっ'], ['一品ずつ', '品', 'ぴん'], ['一か月', '一', 'いっ'], ['自転車で行った', '行', 'い']
  ];
  // 文章一句話的斷詞整理:合併複合詞、套逐句讀音更正,並給出每個詞該用的讀音(readOf)。標音(frTok)和羅馬拼音共用,兩邊讀音才會一致。
  function artPrep(clean, toks, noMerge) {   // noMerge:羅馬拼音用,不合併複合詞(合併會把助詞黏進去,分寫會亂)
    var look = window.furiLookup || function () { return null; };
    var NUMK = /^[一二三四五六七八九十百千万]+$/;   // 純數字漢字 token
    // 斷詞把複合名詞切開(駐車|場 → ちゅうしゃ+ば、今週|末 → こんしゅう+すえ;用戶回饋 2026-11-04):
    // 相鄰 2~3 個 token 接起來是字典裡的詞 → 合成一個 token,用字典讀音與釋義(駐車場=ちゅうしゃじょう)。
    var KJ = /[一-鿿々]/;
    var merged = [];
    for (var mi = 0; mi < toks.length; mi++) {
      var took = false;
      if (noMerge) { merged.push(toks[mi]); continue; }
      for (var ln = 3; ln >= 2; ln--) {
        if (mi + ln > toks.length) continue;
        var parts = toks.slice(mi, mi + ln);
        if (parts.some(function (p) { return p.b && p.b !== p.s; })) continue;   // 活用中的詞別併(降りて+…)
        var joined = parts.map(function (p) { return p.s; }).join('');
        if (!KJ.test(joined) || NUMK.test(joined)) continue;
        var je = look(joined), jr = (je && je.r) || (window.furiRead ? window.furiRead(joined) : null);
        if (jr) { merged.push({ s: joined, r: jr, k: true, merged: true }); mi += ln - 1; took = true; break; }
      }
      if (!took) merged.push(toks[mi]);
    }
    toks = merged;
    // 逐句讀音更正(ART_READ_FIX):句子裡出現某個片段 → 片段內那個詞的漢字部分改用指定讀音
    for (var fi = 0; fi < ART_READ_FIX.length; fi++) {
      var fx = ART_READ_FIX[fi], from = 0, at;
      while ((at = clean.indexOf(fx[0], from)) >= 0) {
        from = at + fx[0].length;
        for (var ti0 = 0, off = 0; ti0 < toks.length; off += toks[ti0].s.length, ti0++) {
          var tk = toks[ti0];
          if (off < at || off >= from || tk.s.indexOf(fx[1]) !== 0 || /[一-鿿々]/.test(tk.s.slice(fx[1].length))) continue;   // 後面還有漢字的詞(十分以内)不換,不然讀音裡會夾漢字
          var cp = {}; for (var kk in tk) cp[kk] = tk[kk];
          cp.r = fx[2] + tk.s.slice(fx[1].length); cp.fx = 1; toks[ti0] = cp; break;
        }
      }
    }
    // 這個詞的標音用哪個讀音:單字表的「單獨讀法」還是斷詞的「語境讀法」。
    // 單一漢字接在數字/漢字/片假名後面,就是複合詞的一部分(九時、五人、飲食店、ネット上、午前中),
    // 單字表的讀法(とき、ひと、みせ、うえ、なか)一定錯 → 用斷詞讀音。2026-12-18 全文章比對後改。
    function readOf(t, ti) {
      var surf = t.s, eSurf = look(surf);
      if (t.fx) return t.r;
      if (t.r && !t.merged && surf.length === 1 && KJ.test(surf)) {
        var pv = ti > 0 ? toks[ti - 1].s : '';
        if (/[一-鿿々ァ-ヶー0-9０-９]$/.test(pv)) return t.r;   // 只看「接在後面」:今|半分、数|多く 這種後面接漢字的,前面那個字是獨立的詞
      }
      return (eSurf && eSurf.r) || t.r || '';
    }
    return { toks: toks, readOf: readOf };
  }
  function frTok(s) {
    var clean = s.replace(/\s/g, '');
    var toks = window.ARTICLE_TOKENS && window.ARTICLE_TOKENS[clean];
    if (!toks) return fr(s);                        // 無斷詞資料 → 退回既有引擎
    var look = window.furiLookup || function () { return null; };
    var NUMK = /^[一二三四五六七八九十百千万]+$/;   // 純數字漢字 token
    var PREP = artPrep(clean, toks), readOf = PREP.readOf;
    toks = PREP.toks;
    function rubyOf(t, ti) {                        // 單一 token 的讀音標註(合併塊裡的每個小段也用這個)
      var surf = t.s, eSurf = look(surf), isNum = NUMK.test(surf);
      var prevNum = ti > 0 && NUMK.test(toks[ti - 1].s), nextNum = ti + 1 < toks.length && NUMK.test(toks[ti + 1].s);
      var frd = isNum ? ((prevNum || nextNum) ? '' : (t.r || '')) : readOf(t, ti);
      return rubyToken(surf, frd);
    }
    function one(t, ti) {
      var surf = t.s, base = t.b || surf;
      var eSurf = look(surf);
      var isNum = NUMK.test(surf);
      // 數字漢字:單字表的「單獨讀法」(十=とお)會蓋掉語境讀音(十時=じゅう)→ 數字一律用斷詞讀音;
      // 連續數字串(二+十+四)逐字讀必錯(にとおよん)→ 整串不標注,寧可不標也不標錯
      var prevNum = ti > 0 && NUMK.test(toks[ti - 1].s), nextNum = ti + 1 < toks.length && NUMK.test(toks[ti + 1].s);
      var frd = isNum
        ? ((prevNum || nextNum) ? '' : (t.r || ''))
        : readOf(t, ti);        // furigana:VOCAB 人工讀音優先,否則 kuromoji 表層讀音;複合詞裡的單字與逐句更正見 readOf
      var inner = rubyToken(surf, frd);
      if (!t.k) {
        // 非內容詞(助詞/助動詞/語尾)：查機能語字典,有解釋就可點(回饋:初學者最想知道は、を、ます是什麼)
        var gd = window.JP_FUNC || {};
        var g = gd[surf] || (t.b && gd[t.b]);
        if (g) {
          return '<span class="aw jlk" role="button" tabindex="0" data-w="' + esc(surf) + '" data-r="' + esc(g.r || frd)
            + '" data-m="' + esc(Lc(g.m, g.e)) + '" data-c="' + esc(g.c || '') + '">' + inner + '</span>';
        }
        return '<span class="aw">' + inner + '</span>';
      }
      var e = KANA_FIX[surf] || look(base) || eSurf;   // 釋義：先查原形，再查表層
      if (!e && window.kanaLookup) e = window.kanaLookup(base) || window.kanaLookup(surf);   // 假名詞 fallback
      if (!e && window.dictExtra) e = window.dictExtra(base) || window.dictExtra(surf);      // 文章補充字典(未收錄詞根治)
      var w = (KANA_FIX[surf] || {}).w || base, r = (t.fx ? '' : (e && e.r)) || t.r || frd || '', m = e ? Lc(e.m, e.m_en) : '', c = (e && e.c) || '';
      var f = t.b ? enOr('活用形', 'conj.') : '';
      var posCls = /動/.test(c) ? ' pos-v' : (/形/.test(c) ? ' pos-a' : (/副/.test(c) ? ' pos-adv' : ''));
      return '<span class="aw jlk' + posCls + '" role="button" tabindex="0" data-w="' + esc(w) + '" data-r="' + esc(r)
        + '" data-m="' + esc(m) + '" data-c="' + esc(c) + '"' + (f ? ' data-f="' + esc(f) + '"' : '') + '>' + inner + '</span>';
    }
    // 動詞變化/句型合成一塊可點(誘わ+れ+た → 誘われた;ほう+が+いい → ほうがいい;分かり+やすく → 不再把やすい當「便宜」)。
    // 2026-11-23 用戶回饋。外層 .awg 是可點單位;裡面每個小段仍是 .aw —— 朗讀逐詞高亮靠 .aw 的數量對時間軸,不能少。
    if (!window.JP_CHUNK) return toks.map(one).join('');
    return window.JP_CHUNK(toks).map(function (c) {
      if (c.n === 1) return one(toks[c.i], c.i);
      var inner = '', surf = '';
      for (var k = c.i; k < c.i + c.n; k++) { inner += '<span class="aw">' + rubyOf(toks[k], k) + '</span>'; surf += toks[k].s; }
      if (c.type === 'phrase') {
        return '<span class="awg jlk" role="button" tabindex="0" data-w="' + esc(surf) + '" data-r="" data-m="' + esc(c.label)
          + '" data-c="' + esc(enOr('句型', 'pattern')) + '">' + inner + '</span>';
      }
      var h = toks[c.i], hb = h.b || h.s;
      var e = look(hb) || look(h.s);
      if (!e && window.kanaLookup) e = window.kanaLookup(hb) || window.kanaLookup(h.s);
      if (!e && window.dictExtra) e = window.dictExtra(hb) || window.dictExtra(h.s);
      var w = c.noun ? c.noun : hb, cc = c.noun ? enOr('動詞', 'verb') : ((e && e.c) || '');
      var pc = c.noun || /動/.test(cc) ? ' pos-v' : (/形/.test(cc) ? ' pos-a' : '');
      return '<span class="awg jlk' + pc + '" role="button" tabindex="0" data-w="' + esc(w) + '" data-r="' + esc((e && e.r) || h.r || '')
        + '" data-m="' + esc(e ? Lc(e.m, e.m_en) : '') + '" data-c="' + esc(cc) + '" data-f="' + esc(enOr('活用形', 'conj.'))
        + '" data-x="' + esc(surf + '＝' + c.label) + '">' + inner + '</span>';
    }).join('');
  }
  // N5:用課文原有的空格切詞塊(人工分詞)當高亮單位,塊內沿用既有引擎(furigana+可點),保留可讀空格
  // ── 每字可查:詞塊內若一個可點詞都沒有(N5 假名文最常見),整塊嘗試解析讓初學者點什麼都有答案 ──
  var GODAN_MASU = { 'き': 'く', 'ぎ': 'ぐ', 'し': 'す', 'ち': 'つ', 'に': 'ぬ', 'び': 'ぶ', 'み': 'む', 'り': 'る', 'い': 'う' };
  // て形/た形/たり形 → 辞書形候選（あらって→あらう、でて→でる、さんぽしたり→さんぽ(する)）
  var CONJ_TAIL = [
    ['ったり', ['う', 'つ', 'る']], ['んだり', ['ぬ', 'ぶ', 'む']], ['いたり', ['く']], ['したり', ['す', 'する', '']], ['たり', ['る']],
    ['って', ['う', 'つ', 'る']], ['んで', ['ぬ', 'ぶ', 'む']], ['いて', ['く']], ['いで', ['ぐ']], ['して', ['す', 'する', '']],
    ['った', ['う', 'つ', 'る']], ['んだ', ['ぬ', 'ぶ', 'む']], ['いた', ['く']], ['いだ', ['ぐ']], ['した', ['す', 'する', '']],
    ['て', ['る']], ['た', ['る']]
  ];
  // 假名同音詞:文章裡寫成假名的「ぶん」都是「分」(ともだちの ぶん=朋友的份、その ぶん=相對地),
  // 直接查假名會撞到「文」(句子)(2026-12-02 用戶回饋)
  var KANA_FIX = { 'ぶん': { w: '分', r: 'ぶん', m: '份、部分；「その分」＝相對地', m_en: 'share, portion; その分 = to that extent', c: '名' } };
  function unitData(u) {
    var gd = window.JP_FUNC || {};
    var kl = window.kanaLookup || function () { return null; };
    var fl = window.furiLookup || function () { return null; };
    function hit(word, extra) {
      if (!word) return null;
      var g = gd[word];
      if (g) return { w: word, r: g.r || '', m: Lc(g.m, g.e), c: g.c || '', f: extra || '' };
      var kf = KANA_FIX[word];
      if (kf) return { w: kf.w, r: kf.r, m: Lc(kf.m, kf.m_en), c: kf.c, f: extra || '' };
      var e = fl(word);                              // 漢字詞(ENTRY)
      if (e && e.m) return { w: word, r: e.r || '', m: zc(e.m), c: e.c || '', f: extra || '' };
      var ke = kl(word);                             // 假名詞/讀音
      if (ke) return { w: ke.w, r: ke.r || word, m: zc(ke.m), c: ke.c || '', f: extra || '' };
      var xe = window.dictExtra && window.dictExtra(word);   // 文章補充字典
      if (xe) return { w: word, r: xe.r || '', m: zc(xe.m), c: xe.c || '', f: extra || '' };
      if ((word[0] === 'お' || word[0] === 'ご') && word.length > 2) {   // 美化語接頭:おひる→ひる
        var p = hit(word.slice(1), extra);
        if (p) { p.f = (p.f ? p.f + ' ' : '') + '＋' + word[0]; return p; }
      }
      // 時間/數量詞（六時、七時半、十一時、三十分…）：字典沒有,規則給意思
      var tm = word.match(/^[0-9０-９〇一二三四五六七八九十百]+(時半|時|分|月|年|円|歳|回|人|日)$/);
      if (tm) {
        var TIME = { '時': '～點(時間)', '時半': '～點半', '分': '～分(鐘)', '月': '～月', '年': '～年', '円': '～日圓', '歳': '～歲', '回': '～次', '人': '～(個)人', '日': '～日(日期/天數)' };
        return { w: word, r: '', m: zc(TIME[tm[1]]), c: enOr('時間・數量', 'time/counter'), f: extra || '' };
      }
      return null;
    }
    function stems(word, extraBase) {
      // N5 假名文的同音詞:「うち に かえって」是 帰る 的て形,直接查假名會撞到 N3 副詞 かえって(却って,反而)。
      // 這裡只給 N5 的空格詞塊用,N5 文章不會出現「反而」→ 一律當 帰る(2026-11-29 用戶回報)
      var HOMO = { 'かえって': '帰る' };
      if (HOMO[word]) { var hh = hit(HOMO[word], enOr('活用形', 'conjugated')); if (hh) return hh; }
      var d0 = hit(word, extraBase);
      if (d0) return d0;
      // ます形還原：たべます→たべる(一段)、いきます→いく(五段)
      var mm = word.match(/^(.+?)(ます|ました|ません|ましょう)$/);
      if (mm) {
        var stem = mm[1], last = stem.slice(-1);
        var cands = [stem + 'る'];
        if (GODAN_MASU[last]) cands.push(stem.slice(0, -1) + GODAN_MASU[last]);
        var fla = enOr('ます形', 'polite form');
        for (var i = 0; i < cands.length; i++) { var h = hit(cands[i], fla); if (h) return h; }
      }
      // て/た/たり形還原
      for (var t = 0; t < CONJ_TAIL.length; t++) {
        var tail = CONJ_TAIL[t][0];
        if (word.length > tail.length && word.slice(-tail.length) === tail) {
          var st = word.slice(0, -tail.length), reps = CONJ_TAIL[t][1];
          var flb = enOr('活用形', 'conjugated');
          for (var r2 = 0; r2 < reps.length; r2++) {
            var cand = reps[r2] === '' ? st : st + reps[r2];
            var h2 = hit(cand, flb);
            if (h2) return h2;
          }
        }
      }
      // 去 copula 尾:毎日ですが→毎日、うれしいです→うれしい(長尾優先,含が/ね/よ組合)
      var CP = ['でしたが', 'でしょうか', 'ですが', 'でしょう', 'でしたね', 'ですね', 'ですよ', 'でした', 'です'];
      for (var cp = 0; cp < CP.length; cp++) {
        var ct = CP[cp];
        if (word.length > ct.length && word.slice(-ct.length) === ct) {
          var hcp = hit(word.slice(0, -ct.length), '＋' + ct);
          if (hcp) return hcp;
        }
      }
      // 去尾助詞：1 字優先(しごとは→しごと)、避免 2 字的「とは」誤切；最多兩層(へも)
      var P1 = ['は', 'が', 'を', 'に', 'で', 'へ', 'と', 'も', 'の', 'や', 'か', 'ね', 'よ'];
      var P2 = ['から', 'まで', 'では', 'には', 'へは', 'でも', 'にも', 'とは'];
      var l1 = word.slice(-1), l2 = word.slice(-2);
      if (word.length > 1 && P1.indexOf(l1) >= 0) {
        var w1 = word.slice(0, -1);
        var ha = hit(w1, '＋' + l1); if (ha) return ha;
        var l1b = w1.slice(-1);
        if (w1.length > 1 && P1.indexOf(l1b) >= 0) { var hb = hit(w1.slice(0, -1), '＋' + l1b + l1); if (hb) return hb; }
      }
      if (word.length > 2 && P2.indexOf(l2) >= 0) { var hc = hit(word.slice(0, -2), '＋' + l2); if (hc) return hc; }
      return null;
    }
    var core = u.replace(/[、。！？!?，,\s]/g, '');
    if (!core) return null;
    // 先剝敬體/斷定語尾（おいしいです→おいしい、九時からです→九時から）
    var COP = ['ですか', 'でした', 'です', 'だった'];
    for (var c2 = 0; c2 < COP.length; c2++) {
      var cop = COP[c2];
      if (core.length > cop.length && core.slice(-cop.length) === cop) {
        var dc = stems(core.slice(0, -cop.length), '＋' + cop);
        if (dc) return dc;
      }
    }
    return stems(core, '');
  }
  function frUnit(s) {
    var units = s.split(/\s+/).filter(Boolean);
    if (!units.length) return fr(s);
    return units.map(function (u) {
      var h = fr(u);
      if (h.indexOf('jlk') >= 0) return '<span class="aw">' + h + '</span>';
      // 整塊沒有可點詞 → 以標點細分,每個子塊各自解析（「あらって、あさごはんを」→ あらって / あさごはんを）
      var chunks = u.match(/[^、。！？!?，,]+|[、。！？!?，,]+/g) || [u];
      return chunks.map(function (ck) {
        if (/^[、。！？!?，,]+$/.test(ck)) return esc(ck);
        var d = unitData(ck);
        var ch = fr(ck);
        if (d) {
          var pc = /動/.test(d.c||'') ? ' pos-v' : (/形/.test(d.c||'') ? ' pos-a' : (/副/.test(d.c||'') ? ' pos-adv' : ''));
          return '<span class="aw jlk' + pc + '" role="button" tabindex="0" data-w="' + esc(d.w) + '" data-r="' + esc(d.r)
            + '" data-m="' + esc(d.m) + '" data-c="' + esc(d.c) + '"' + (d.f ? ' data-f="' + esc(d.f) + '"' : '') + '>' + ch + '</span>';
        }
        return '<span class="aw">' + ch + '</span>';
      }).join('');
    }).join(' ');
  }
  // 「看過清單」記錄:用來算「有幾篇新文章」(開過清單就清紅標,非侵入式提醒)
  function seenSet() { try { return JSON.parse(localStorage.getItem('article_seen')) || {}; } catch (e) { return {}; } }
  function markSeen() { var s = {}; list().forEach(function (a) { s[a.id] = 1; }); localStorage.setItem('article_seen', JSON.stringify(s)); }
  function ensureEntryCss() {
    if (document.getElementById('artEntryCss')) return;
    var st = document.createElement('style'); st.id = 'artEntryCss';
    st.textContent = [
      // 面板的「文章」橫向條(Toko 式):標題列 + 可橫滑的封面卡;卡寬固定、封面 16:10,文字不疊圖(小卡疊字看不清)
      '.art-strip{margin:0}',   // 外層 .hub-art 已有 18px 下距
      '.art-strip-h{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 2px 10px}',
      '.art-strip-t{display:inline-flex;align-items:center;gap:7px;font-size:15px;font-weight:800;color:var(--tx,#2c2c2c)}',
      '.art-strip-t i{color:var(--ac,#d4654a)}',
      '.art-strip-sch{font-size:11px;font-weight:600;color:var(--tx3,#999)}',
      '.art-strip-new{font-size:11px;font-weight:800;color:#fff;background:#ef4444;border-radius:20px;padding:1px 8px;line-height:1.6}',
      '.art-strip-all{border:none;background:none;color:var(--ac,#d4654a);font-weight:700;font-size:13.5px;cursor:pointer;padding:6px 2px 6px 8px;font-family:inherit;white-space:nowrap}',
      '.art-strip-sc{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x proximity;padding:2px 2px 10px;margin:0 -2px;scrollbar-width:none;-webkit-overflow-scrolling:touch}',
      '.art-strip-sc::-webkit-scrollbar{display:none}',
      '@media (max-width:600px){.art-strip-sc{margin:0 -12px;padding:2px 12px 10px;scroll-padding:0 12px}}',   // 手機:滑到底貼齊螢幕邊、左右留 12px gutter
      '.art-sc{flex:0 0 150px;width:150px;scroll-snap-align:start;background:var(--bg2,#fff);border:1px solid var(--bd,#e8e5e0);border-radius:14px;overflow:hidden;cursor:pointer;text-align:left;padding:0;color:var(--tx,#2c2c2c);font-family:inherit;box-shadow:0 1px 3px rgba(0,0,0,.04);transition:transform .12s}',
      '.art-sc:active{transform:scale(.98)}',
      '.art-sc-img{position:relative;aspect-ratio:16/10;background:linear-gradient(135deg,#fb7185,#e11d48);overflow:hidden;color:#fff}',
      '.art-sc-img .art-th-e{font-size:28px}',
      '.art-sc-img img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(.82) brightness(1.05) contrast(.9) sepia(.12)}',
      '.art-sc-b{padding:9px 11px 11px}',
      '.art-sc-t{font-size:13.5px;font-weight:700;line-height:1.4;font-family:"Hiragino Mincho ProN","Noto Serif JP",serif;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:2.8em}',
      '.art-sc-m{font-size:11.5px;color:var(--tx2,#888);margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      // 等級小牌(封面左上)與已讀勾(封面右上):清單/hero/橫條共用
      '.art-lvb{position:absolute;top:8px;left:8px;font-size:11px;font-weight:800;padding:2px 8px;border-radius:20px;color:#fff;background:rgba(0,0,0,.5);backdrop-filter:blur(3px);letter-spacing:.04em;line-height:1.6;z-index:1}',
      '.art-rdb{position:absolute;top:8px;right:8px;width:22px;height:22px;border-radius:50%;background:rgba(255,255,255,.92);color:#16a34a;display:inline-flex;align-items:center;justify-content:center;z-index:1}',
      '.art-rdb i{width:14px;height:14px}'
    ].join('');
    document.head.appendChild(st);
  }
  // 面板的文章入口(2026-10 改成橫向封面條,最新 6 篇;「顯示全部 ›」進清單)
  function entryCardHtml() {
    var arts = list(); if (!arts.length) return '';
    ensureEntryCss();
    var read = readSet(), seen = seenSet(), en = isEn();
    var newN = arts.filter(function (a) { return !seen[a.id]; }).length;
    var badge = newN > 0 ? '<span class="art-strip-new">' + newN + ' ' + enOr('新', 'new') + '</span>' : '';
    var top = window.ArticleList.sortNewest(arts).slice(0, 6);
    var cards = top.map(function (a) {
      var g = LVC[a.level] || LVC.n5;
      var dt = window.ArticleList.dateLabel(a, en ? 'en' : 'zh');
      return '<button type="button" class="art-sc" onclick="Articles.read(\'' + a.id + '\')">' +
        '<div class="art-sc-img" style="background:linear-gradient(135deg,' + g[0] + ',' + g[1] + ')"><span class="art-th-e">' + topicEmoji(a.topic + a.title) + '</span>' +
        '<img src="' + imgUrl(a.id) + '" alt="" width="400" height="400" loading="lazy" decoding="async" onerror="this.remove()">' +
        '<span class="art-lvb">' + LVN[a.level] + '</span>' + (read[a.id] ? '<span class="art-rdb"><i data-ic=check></i></span>' : '') + '</div>' +
        '<div class="art-sc-b"><div class="art-sc-t">' + esc(a.title) + '</div>' +
        '<div class="art-sc-m">' + esc(dt || Lc(a.title_zh, a.title_en)) + '</div></div></button>';
    }).join('');
    return '<div class="art-strip">' +
      '<div class="art-strip-h"><span class="art-strip-t"><i data-ic=book></i> ' + enOr('文章', 'Articles') + badge + '<span class="art-strip-sch">' + enOr('每週一更新', 'New every Mon') + '</span></span>' +
      '<button type="button" class="art-strip-all" onclick="Articles.open()">' + enOr('顯示全部', 'See all') + ' ›</button></div>' +
      '<div class="art-strip-sc">' + cards + '</div></div>';
  }
  // 固定更新:每週一 08:00(台灣時間)上架 2 篇。回傳下一個週一的 'M/D'
  function nextDropLabel() {
    var tw = new Date(Date.now() + 8 * 3600e3), add = (8 - tw.getUTCDay()) % 7;
    if (add === 0 && tw.getUTCHours() >= 8) add = 7;
    var d = new Date(Date.UTC(tw.getUTCFullYear(), tw.getUTCMonth(), tw.getUTCDate() + add));
    return (d.getUTCMonth() + 1) + '/' + d.getUTCDate();
  }
  function imgUrl(id) { return 'images/articles/' + id + '.jpg'; }   // 封面圖(CC0/公共領域);載入失敗自動退回漸層＋emoji
  function hasTts(t) { return !!(window.__TTS && window.__TTS[t]); }
  function ttsPath(t) { return window.ttsUrl ? window.ttsUrl(window.__TTS[t]) : 'audio/tts/' + window.__TTS[t] + '.mp3'; }
  function topicEmoji(t) {
    t = t || '';
    var map = [['電車|交通|通勤', '<i data-ic=train></i>'], ['京都|旅|観光|旅行', '⛩️'], ['一人|暮|生活|家', '<i data-ic=home></i>'], ['銭湯|風呂|温泉', '♨️'], ['少子|人口|社会', '👶'], ['飲み|酒|會社|会社|仕事|職場', '🍶'], ['空気|人間関係', '<i data-ic=chat></i>'], ['報連相|ビジネス', '<i data-ic=clipboard></i>'], ['AI|学び|勉強|技術', '🤖'], ['観光|公害|環境', '<i data-ic=globe></i>'], ['食|料理|ご飯', '🍚'], ['天気|季節', '🌤️'], ['一日|朝|日課', '<i data-ic=clock></i>']];
    for (var i = 0; i < map.length; i++) if (new RegExp(map[i][0]).test(t)) return map[i][1];
    return '<i data-ic=book></i>';
  }

  function ensureCss() {
    if (document.getElementById('artCss')) return;
    var st = document.createElement('style'); st.id = 'artCss';
    st.textContent = [
      '.art-mask{position:fixed;inset:0;z-index:9000;background:var(--bg,#faf9f6);overflow-y:auto;-webkit-overflow-scrolling:touch}',
      '.art-wrap{max-width:640px;margin:0 auto;padding:0 0 120px}',
      '.art-pbreak{flex-basis:100%;height:0;margin:0}',
      'body.art-reading #quotaBadge{bottom:calc(118px + env(safe-area-inset-bottom))!important}',
      '.art-pb.art-mode{gap:4px}',
      '.art-pb.art-radio.on{background:var(--ac,var(--ac));color:#fff;opacity:1}',
      // top bar
      '.art-top{position:sticky;top:0;background:var(--bg,#faf9f6);display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--bd,#e8e5e0);z-index:5;min-height:54px}',
      '.art-top .tt{font-size:16px;font-weight:800;margin:0 auto 0 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.art-ic{border:none;background:none;cursor:pointer;font-size:19px;color:var(--tx2,#888);width:42px;height:42px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center}',
      '.art-ic:active{background:var(--bd,#eee)}',
      // 返回鍵:大箭頭+文字,清楚好按
      '.art-back{display:inline-flex;align-items:center;gap:3px;border:none;background:none;cursor:pointer;color:var(--ac,#d4654a);font-size:15px;font-weight:700;padding:8px 12px 8px 6px;min-height:44px;border-radius:12px;font-family:inherit}',
      '.art-back:active{background:rgba(var(--ac-rgb),.1)}',
      '.art-back svg{width:22px;height:22px;stroke:currentColor;stroke-width:2.4;fill:none;stroke-linecap:round;stroke-linejoin:round}',
      // list
      '.art-lwrap{padding:14px 16px}',
      '.art-sub{color:var(--tx2,#888);font-size:13.5px;margin:2px 0 6px;line-height:1.6}',
      '.art-weekly{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--tx2,#666);background:var(--bg2,#f6f4ef);border:1px solid var(--bd,#e5e1d8);border-radius:10px;padding:9px 13px;margin:8px 0 10px}',
      '.art-weekly b{color:var(--tx,#2c2c2c)}',
      '.art-weekly i{flex:none}',
      '.art-trial{background:var(--brand-soft,#f6e3dd);color:var(--ac,#d4654a);font-weight:700;font-size:13px;border-radius:10px;padding:9px 13px;margin:8px 0 4px}',
      '.art-lv{font-size:12px;font-weight:800;color:var(--tx3,#aaa);letter-spacing:.1em;margin:22px 0 10px}',
      '.art-card{display:flex;gap:15px;align-items:center;background:var(--bg2,#fff);border:1px solid rgba(0,0,0,.04);border-radius:18px;padding:14px;margin-bottom:12px;cursor:pointer;transition:transform .12s ease,box-shadow .15s ease;box-shadow:0 1px 2px rgba(30,25,20,.04),0 6px 16px rgba(30,25,20,.05)}',
      '.art-card:active{transform:scale(.985)}',
      '.art-card:hover{transform:translateY(-2px);box-shadow:0 2px 4px rgba(30,25,20,.06),0 12px 26px rgba(30,25,20,.1)}',
      '.art-thumb{width:92px;height:92px;border-radius:16px;flex-shrink:0;position:relative;overflow:hidden;color:#fff;box-shadow:inset 0 0 0 1px rgba(0,0,0,.04)}',
      '.art-th-e{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:40px}',
      // 日系濾鏡:降飽和+微暖+提亮+柔對比,清新不豔;縮圖與 hero 共用
      '.art-th-i{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(.82) brightness(1.06) contrast(.9) sepia(.12)}',
      '.art-th-badge{position:absolute;top:5px;left:5px;font-size:10px;font-weight:800;padding:2px 7px;border-radius:20px;color:#fff;background:rgba(0,0,0,.55);backdrop-filter:blur(3px);letter-spacing:.02em}',
      '.art-card-b{min-width:0;flex:1}',
      '.art-card-t{font-size:17px;font-weight:700;color:var(--tx,#2c2c2c);font-family:"Hiragino Mincho ProN","Noto Serif JP",serif;line-height:1.35;display:flex;align-items:center;gap:6px}',
      '.art-done{color:#16a34a;font-size:15px;flex-shrink:0}',
      '.art-sched{font-size:11px;font-weight:800;color:#fff;background:#f59e0b;border-radius:20px;padding:1px 8px;line-height:1.6;flex-shrink:0}',   // 本機預覽:未上架文章的預定日
      '.art-top-n{margin-left:auto;margin-right:8px;font-size:12.5px;color:var(--tx3,#aaa);font-variant-numeric:tabular-nums}',
      '.art-next{display:flex;gap:14px;align-items:center;background:var(--bg2,#fff);border:2px solid var(--ac,var(--ac));border-radius:18px;padding:12px 14px;margin:6px 0 14px;cursor:pointer;position:relative}',
      '.art-next .art-next-l{font-size:11.5px;font-weight:800;color:var(--ac,var(--ac));letter-spacing:.06em;margin-bottom:2px}.art-next-go{margin-left:auto;font-size:22px;color:var(--tx3,#aaa)}',
      '.art-chips{display:flex;gap:6px;flex-wrap:wrap;margin:2px 0 6px;position:sticky;top:0;background:var(--bg,#faf9f6);padding:8px 0;z-index:2}',
      '.art-chip{border:1px solid var(--bd,#e5e5e5);background:var(--bg2,#fff);color:var(--tx,#333);border-radius:999px;padding:6px 12px;font-size:13px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:5px}.art-chip.on{background:var(--tx,#2C2C2C);color:var(--bg2,#fff);border-color:var(--tx,#2C2C2C)}',
      '.art-chip small{font-size:11px;background:var(--ac,var(--ac));color:#fff;border-radius:999px;padding:1px 6px;font-weight:700}.art-chip.on small{background:var(--bg2,#fff);color:var(--tx,#2C2C2C)}.art-chip i{width:12px;height:12px;color:#16a34a}.art-chip.eh i{color:inherit}',
      '.art-card.is-read{opacity:.72}',
      '.art-readfold{margin:4px 0 6px}.art-readfold summary{cursor:pointer;list-style:none;display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--tx3,#aaa);padding:6px 10px;border:1px dashed var(--bd,#ddd);border-radius:999px;margin-bottom:10px}.art-readfold summary::-webkit-details-marker{display:none}.art-readfold summary i{width:12px;height:12px;color:#16a34a}',
      '.art-card-z{font-size:13px;color:var(--tx2,#888);margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.art-lwrap{padding:16px 16px 4px}',
      '.art-lv{font-size:12px;font-weight:800;color:var(--tx3,#aaa);letter-spacing:.12em;margin:22px 2px 12px}',
      // ── 2026-10 清單改版(Readle 式):最新文章 hero 大封面 → 分級 chips + 隱藏已讀 → 直列大封面卡 ──
      '.art-sec{display:flex;align-items:center;gap:7px;font-size:13px;font-weight:800;color:var(--tx2,#888);letter-spacing:.04em;margin:18px 2px 10px}',
      '.art-sec:first-child{margin-top:4px}',
      '.art-sec i{color:var(--ac,#d4654a)}',
      '.art-sec-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:22px 0 10px}.art-sec-row .art-sec{margin:0 2px}',
      // 隱藏已讀切換(藥丸):開啟時填色
      '.art-hide{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--bd,#e5e5e5);background:var(--bg2,#fff);color:var(--tx2,#777);border-radius:999px;padding:6px 12px;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap;min-height:34px}',
      '.art-hide i{width:14px;height:14px}.art-hide.on{background:var(--tx,#2c2c2c);color:var(--bg2,#fff);border-color:var(--tx,#2c2c2c)}',
      // hero 卡:封面 16:11,文字疊在底部漸層上(標題/中譯/首段預覽/日期)
      '.art-hc{position:relative;display:block;aspect-ratio:16/11;border-radius:20px;overflow:hidden;cursor:pointer;color:#fff;box-shadow:0 2px 4px rgba(30,25,20,.06),0 12px 28px rgba(30,25,20,.12);transition:transform .12s}',
      '.art-hc:active{transform:scale(.99)}',
      '.art-hc .art-th-e{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:56px;opacity:.9}',
      '.art-hc img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(.82) brightness(1.04) contrast(.9) sepia(.12)}',
      '.art-hc-ov{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.08) 0%,rgba(0,0,0,.18) 35%,rgba(0,0,0,.74) 100%)}',
      '.art-hc .art-lvb{top:12px;left:12px;font-size:12px;padding:3px 10px}.art-hc .art-rdb{top:12px;right:12px}',
      '.art-hc-txt{position:absolute;left:0;right:0;bottom:0;padding:0 16px 16px}',
      '.art-hc-t{font-size:21px;font-weight:800;font-family:"Hiragino Mincho ProN","Noto Serif JP",serif;line-height:1.35;text-shadow:0 1px 2px rgba(0,0,0,.35)}',
      '.art-hc-z{font-size:13px;opacity:.92;margin-top:3px}',
      '.art-hc-p{font-size:13px;line-height:1.6;opacity:.88;margin-top:8px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-family:"Hiragino Mincho ProN","Noto Serif JP",serif}',
      '.art-hc-m{font-size:12px;opacity:.85;margin-top:8px;display:flex;align-items:center;gap:6px;font-variant-numeric:tabular-nums}',
      // 直列大封面卡:封面 16:10 在上,文字在下(不疊圖)
      '.art-bc{display:block;background:var(--bg2,#fff);border:1px solid var(--bd,#e8e5e0);border-radius:18px;overflow:hidden;margin:0 0 14px;cursor:pointer;box-shadow:0 1px 2px rgba(30,25,20,.04),0 6px 16px rgba(30,25,20,.05);transition:transform .12s}',
      '.art-bc:active{transform:scale(.99)}',
      '.art-bc.is-read .art-bc-img img{filter:saturate(.5) brightness(1.02) contrast(.9) sepia(.12)}.art-bc.is-read .art-bc-t{color:var(--tx2,#777)}',
      '.art-bc-img{position:relative;aspect-ratio:16/10;overflow:hidden;color:#fff}',
      '.art-bc-img .art-th-e{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:48px}',
      '.art-bc-img img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(.82) brightness(1.06) contrast(.9) sepia(.12)}',
      '.art-bc-b{padding:13px 15px 15px}',
      '.art-bc-t{font-size:17px;font-weight:700;color:var(--tx,#2c2c2c);font-family:"Hiragino Mincho ProN","Noto Serif JP",serif;line-height:1.4}',
      '.art-bc-z{font-size:13px;color:var(--tx2,#888);margin-top:3px}',
      '.art-bc-p{font-size:13.5px;line-height:1.7;color:var(--tx2,#777);margin-top:8px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-family:"Hiragino Mincho ProN","Noto Serif JP",serif}',
      '.art-bc-m{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:12px;color:var(--tx3,#aaa);font-variant-numeric:tabular-nums}',
      '.art-bc-m .art-done{margin-left:auto;display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:700}',
      // 「繼續閱讀」標記:封面左下藥丸 + 封面底部細進度條
      '.art-cont{position:absolute;left:10px;bottom:12px;display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:800;color:#fff;background:var(--ac,#d4654a);border-radius:20px;padding:4px 10px;z-index:1;box-shadow:0 2px 6px rgba(0,0,0,.25)}',
      '.art-cont i{width:13px;height:13px}',
      '.art-cont-bar{position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(255,255,255,.35);z-index:1}.art-cont-bar b{display:block;height:100%;background:var(--ac,#d4654a)}',
      '.art-empty{text-align:center;color:var(--tx3,#aaa);padding:36px 16px;font-size:14px;line-height:1.7}',
      '.art-empty button{margin-top:12px;border:1px solid var(--bd,#ddd);background:var(--bg2,#fff);color:var(--ac,#d4654a);border-radius:999px;padding:8px 16px;font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit}',
      '.art-chips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;position:static;padding:0 0 2px;margin:0 0 14px;gap:7px}.art-chips::-webkit-scrollbar{display:none}.art-chip{flex-shrink:0;min-height:34px;padding:6px 13px;font-size:13.5px}',
      // hero
      '.art-hero{padding:22px 18px 18px;color:#fff;position:relative;overflow:hidden;min-height:150px;display:flex;flex-direction:column;justify-content:flex-end}',
      '.art-hero-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(.82) brightness(1.04) contrast(.9) sepia(.12)}',
      '.art-hero-ov{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.12) 0%,rgba(0,0,0,.32) 55%,rgba(0,0,0,.62) 100%)}',
      '.art-hero-in{position:relative}',
      '.art-hero .he{font-size:40px;line-height:1}',
      '.art-hero .hb{display:inline-block;font-size:11px;font-weight:800;padding:2px 9px;border-radius:20px;background:rgba(0,0,0,.35);backdrop-filter:blur(2px);margin:0 0 6px}',
      '.art-hero .ht{font-size:25px;font-weight:800;font-family:"Hiragino Mincho ProN","Noto Serif JP",serif;line-height:1.35;margin:2px 0}',
      '.art-hero .ht rt{font-size:.5em;opacity:.85;font-weight:400}',
      '.art-hero .hz{font-size:14px;opacity:.9;margin-top:4px}',
      // toolbar
      '.art-tools{display:flex;gap:8px;align-items:center;padding:10px 14px;border-bottom:1px solid var(--bd,#e8e5e0);flex-wrap:wrap}',
      '.art-lvsw{display:flex;gap:6px;align-items:stretch;padding:12px 14px;border-bottom:1px solid var(--bd,#e8e5e0)}',
      '.art-lvsw-l{align-self:center;font-size:12.5px;font-weight:700;color:var(--tx3,#999);margin-right:2px;white-space:nowrap}',
      '.art-lvsw-b{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:1px;padding:7px 4px;border:1.5px solid var(--bd,#e8e5e0);border-radius:12px;background:var(--bg2,#fff);color:var(--tx2,#666);font:inherit;cursor:pointer}',
      '.art-lvsw-b b{font-size:14px;font-weight:800}',
      '.art-lvsw-b span{font-size:11px;opacity:.75}',
      '.art-lvsw-b.on{border-color:var(--ac,#c6553b);background:var(--ac,#c6553b);color:#fff;cursor:default}',
      '.art-lvsw-b:not(.on):active{transform:scale(.97)}',
      '.art-tbtn{border:1px solid var(--bd,#ddd);background:var(--bg2,#fff);color:var(--tx2,#666);border-radius:22px;padding:8px 15px;font-size:13.5px;font-weight:600;cursor:pointer;min-height:38px}',
      '.art-tbtn:active{transform:scale(.96)}',
      '.art-tbtn.on{background:var(--ac2,#e8734a);color:#fff;border-color:var(--ac2,#e8734a)}',
      // tabs
      '.art-tabs{position:sticky;top:57px;background:var(--bg,#faf9f6);display:flex;gap:6px;padding:10px 14px;border-bottom:1px solid var(--bd,#e8e5e0);z-index:4;overflow-x:auto}',
      '.art-tab{flex:1;min-width:72px;border:none;background:none;color:var(--tx2,#888);border-radius:11px;padding:9px 6px;font-size:14px;font-weight:700;cursor:pointer;white-space:nowrap}',
      '.art-tab.on{background:var(--ac2,#e8734a);color:#fff}',
      // content
      '.art-cnt{padding:16px 18px}',
      '.art-para{line-height:2.25;color:var(--tx,#2c2c2c);margin:0 0 6px;font-family:"Hiragino Mincho ProN","Noto Serif JP",serif}',
      '.art-para rt{font-size:.5em;color:var(--tx2,#8a8a8a);font-weight:400}',
      '.art-para .jlk{cursor:pointer;color:#e8734a;border-bottom:1px dashed rgba(var(--ac-rgb),.35)}',
      '.art-para .jlk rt{color:var(--tx2,#8a8a8a)}',
      // 每句一個區塊(句子+羅馬拼音+中譯一組),句首有明確的 ▶ 播放鈕——
      // 使用者回饋:單字都可點查字典,想「播這一句」反而沒地方點
      '.art-s{display:block;position:relative;border-radius:10px;padding:4px 8px;margin:0 0 14px;min-height:30px;line-height:2.05;letter-spacing:.012em;cursor:pointer;transition:background .2s,box-shadow .2s}',
      // 正在唸的那句整句框起來(2026-10-24 探長J 回饋:照 PollyTalk,不要每行一顆 ▶,框起來比較直覺);
      // 問小狸的小圖示也只在這句出現,其他行保持乾淨
      '.art-s.on{background:rgba(var(--ac-rgb),.07);box-shadow:0 0 0 1.5px rgba(var(--ac-rgb),.42)}',
      '.art-s .art-sq{display:none}.art-s.on .art-sq{display:inline-flex}',
      '.art-para{margin-bottom:20px}',
      // 繪本插圖:每段上方一張方圖,與上一段之間留白+細線分頁
      '.art-pic{position:relative;max-width:380px;margin:8px auto 18px;border-radius:18px;overflow:hidden;aspect-ratio:1/1;background:var(--bg3,#efece5);box-shadow:0 2px 10px rgba(0,0,0,.08)}',
      '.art-para + .art-pic,.art-tr + .art-pic{margin-top:30px}',
      '.art-pic img{display:block;width:100%;height:100%;object-fit:cover}',
      '.art-pic-n{position:absolute;right:10px;bottom:10px;font:700 11.5px/1.6 -apple-system,sans-serif;color:#fff;background:rgba(0,0,0,.45);border-radius:999px;padding:1px 9px}',
      '.art-sub{line-height:1.75}',
      // 詞性淡底(可關):動詞=暖橘、形容詞=淡綠、副詞=淡紫;名詞不上色,保持乾淨
      '.art-mask .pos-v{background:rgba(var(--ac-rgb),.16);border-radius:4px}',
      '.art-mask .pos-a{background:rgba(64,160,90,.17);border-radius:4px}',
      '.art-mask .pos-adv{background:rgba(140,110,220,.18);border-radius:4px}',
      // 深色模式:底色加亮一階+底線提示,字色不動(維持主題亮字,對比不打折)
      '[data-theme="dark"] .art-mask .pos-v{background:rgba(var(--ac-rgb),.26);box-shadow:inset 0 -2px 0 rgba(var(--ac-rgb),.55)}',
      '[data-theme="dark"] .art-mask .pos-a{background:rgba(74,222,128,.20);box-shadow:inset 0 -2px 0 rgba(74,222,128,.5)}',
      '[data-theme="dark"] .art-mask .pos-adv{background:rgba(167,139,250,.22);box-shadow:inset 0 -2px 0 rgba(167,139,250,.5)}',
      '.art-mask.pos-off .pos-v,.art-mask.pos-off .pos-a,.art-mask.pos-off .pos-adv{background:none}',
      '.art-romaji{display:block;font-size:.72em;color:var(--tx3,#9a9a9a);letter-spacing:.01em;margin:-4px 0 10px 36px;line-height:1.5}',
      '.art-tr-s{margin-left:36px}',
      // 逐詞高亮:依 VOICEVOX 每拍時長,橘框只框「正在唸的那個詞」(對齊實際發音)
      '.aw{border-radius:5px;padding:0 1px;transition:background .1s linear}',
      '.art-s.on .aw.cur{background:rgba(var(--ac-rgb),.85);color:#fff;box-shadow:0 0 0 2px rgba(var(--ac-rgb),.5)}',
      '.art-s.on .aw.cur rt{color:rgba(255,255,255,.85)}',
      // 無逐詞時間軸的句子(N5/少數對不齊):退回整句淡底
      '.art-s.on.flat{background:rgba(var(--ac-rgb),.16)}',
      // 高亮中的句子:可點單字(.jlk)本來是橘字,疊在橘底上看不清 → 改深色文字,保留虛線底線的可點提示
      '.art-s.on .jlk{color:var(--tx,#2c2c2c);border-bottom-color:var(--tx3,#9a9a9a)}',
      '.art-nofuri rt{display:none}',
      '.art-tr{font-size:14px;line-height:1.85;color:var(--tx2,#8a8a8a);margin:2px 0 16px;padding-left:12px;border-left:3px solid var(--bd,#e5e5e5)}',
      '.art-tr-s{display:block;font-size:13px;margin:2px 0 12px;padding-left:12px;border-left:3px solid var(--bd,#e5e5e5)}',
      // vocab / grammar lists
      '.art-v{display:flex;align-items:center;gap:10px;padding:13px 8px;border-bottom:1px solid var(--bd,#eee);border-radius:10px}',
      '.art-v:last-child{border-bottom:none}',
      '.art-v-click{cursor:pointer}',
      '.art-v-click:active{background:rgba(var(--ac-rgb),.1)}',
      '.art-v-click:hover{background:rgba(var(--ac-rgb),.05)}',
      '.art-v-spk{border:none;background:rgba(var(--ac-rgb),.14);color:#e8734a;width:38px;height:38px;border-radius:50%;font-size:16px;cursor:pointer;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center}',
      '.art-v-spk:active{transform:scale(.9)}',
      '.art-v-w{font-weight:700;font-family:"Hiragino Mincho ProN","Noto Serif JP",serif;color:var(--tx,#2c2c2c);font-size:17px}',
      '.art-v-r{font-size:12.5px;color:#e8734a;margin-top:1px}',
      '.art-v-m{color:var(--tx2,#777);margin-left:auto;text-align:right;font-size:14px;padding-left:8px}',
      '.art-g{padding:13px 14px;margin-bottom:10px;border-radius:12px;background:rgba(37,99,235,.05);border:1px solid rgba(37,99,235,.16);border-left:4px solid #2563eb}',
      '.art-g-t{font-size:17px;font-family:"Hiragino Mincho ProN","Noto Serif JP",serif;font-weight:700}',
      '.art-g-t b{color:#2563eb}',
      '.art-g-n{font-size:14.5px;color:var(--tx,#3a3a3a);line-height:1.85;margin-top:5px}',
      // 文章 tab 底部內嵌文法區
      '.art-inline-v{margin-top:26px;padding-top:16px;border-top:2px solid rgba(var(--ac-rgb),.4)}',
      '.art-iv-h{font-size:15px;font-weight:800;color:#e8734a;margin-bottom:2px}',
      '.art-inline-g{margin-top:24px;padding-top:16px;border-top:2px solid rgba(37,99,235,.4)}',
      '.art-ig-h{font-size:15px;font-weight:800;color:#2563eb;margin-bottom:12px}',
      '.art-gd-btn{margin-top:10px;background:none;border:1px solid var(--bd,#ddd);color:var(--ac2,#e8734a);border-radius:10px;padding:9px 15px;font-size:13.5px;font-weight:600;cursor:pointer;min-height:40px}',
      '.art-gd-body.art-hidden{display:none}',
      // quiz
      '.aq{padding:8px 4px}',
      '.aq-q{font-size:15px;color:var(--tx2,#888);margin-bottom:6px}',
      '.aq-w{font-size:30px;font-weight:800;font-family:"Hiragino Mincho ProN","Noto Serif JP",serif;text-align:center;margin:14px 0 6px;color:var(--tx,#2c2c2c)}',
      '.aq-r{display:block;width:100%;border:none;background:none;font:inherit;text-align:center;font-size:14px;color:var(--ac2,#e8734a);margin-bottom:22px;padding:6px 0;cursor:pointer}',
      '.aq-opts{display:grid;gap:11px}',
      '.aq-opt{border:1px solid var(--bd,#ddd);background:var(--bg2,#fff);color:var(--tx,#333);border-radius:14px;padding:16px;font-size:16px;font-weight:600;cursor:pointer;text-align:left;min-height:56px}',
      '.aq-opt:active{transform:scale(.98)}',
      '.aq-opt.ok{background:#16a34a;color:#fff;border-color:#16a34a}',
      '.aq-opt.ng{background:#ef4444;color:#fff;border-color:#ef4444}',
      '.aq-prog{font-size:13px;color:var(--tx3,#aaa);text-align:center;margin-bottom:10px}',
      // bottom player
      '.art-player{position:fixed;left:0;right:0;bottom:0;z-index:20;display:flex;justify-content:center;pointer-events:none;padding:0 12px calc(14px + env(safe-area-inset-bottom)) 12px}',
      '.art-player.hide{display:none}',
      // 播放列 9 個元件(廣播/從頭/播放/進度/減速/倍速/加速/循環/單句)放不下就換行,不要硬擠破版
      // (2026-09-20 Mia 回饋;英文版「1 sent.」更寬,固定單行必爆)
      '.art-pbar{pointer-events:auto;display:flex;flex-wrap:wrap;justify-content:center;row-gap:5px;align-items:center;gap:4px;background:#2c2c2e;color:#fff;border:1px solid transparent;border-radius:40px;padding:6px 10px;box-shadow:0 6px 24px rgba(0,0,0,.28);max-width:440px;width:100%}',
      '[data-theme="dark"] .art-pbar{background:#2e2d33;border-color:rgba(255,255,255,.12);box-shadow:0 6px 24px rgba(0,0,0,.55)}',
      // flex-shrink:0 防壓扁(bar 元件多時主播放鈕被壓成橢圓、「單句」被壓成直排)
      '.art-pb{flex-shrink:0;white-space:nowrap;border:none;background:none;color:#fff;cursor:pointer;width:40px;height:40px;border-radius:50%;font-size:17px;display:inline-flex;align-items:center;justify-content:center}',
      '.art-pb.main{width:46px;height:46px;background:#e8734a;font-size:19px}',
      '.art-pb.art-mode{width:auto;min-width:40px;padding:0 9px;font-size:13px;border-radius:20px;opacity:.65}',
      '.art-pb.art-mode.on{opacity:1;background:rgba(255,255,255,.25);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.7)}',
      '.art-ptext{flex-shrink:0}',
      '.art-pb.main{background:var(--ac,#d4654a);width:50px;height:50px;font-size:22px}',
      '.art-pb:active{transform:scale(.92)}',
      '.art-prate{background:rgba(255,255,255,.16);color:#fff;border-radius:20px;padding:0 10px;height:34px;font-size:13px;font-weight:700;min-width:50px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;font-variant-numeric:tabular-nums}',
      // 窄螢幕(手機直立):全元件 flex-shrink:0 會讓總寬爆出去、「單句」被切——整條壓縮一號
      '@media (max-width:430px){' +
        '.art-pbar{gap:2px;row-gap:4px;padding:6px 7px;border-radius:22px}' +
        '.art-pb{width:36px;height:36px;font-size:15px}' +
        '.art-pb.main{width:44px;height:44px;font-size:18px}' +
        '.art-prate{min-width:42px;padding:0 5px;height:30px;font-size:12px}' +
        '.art-ptext{min-width:44px;margin:0 2px}' +
        '.art-rstep{width:32px;height:32px;font-size:19px}' +
        '.art-ptext{font-size:12px}' +
        '.art-pb.art-mode{min-width:32px;padding:0 7px;font-size:12px}' +
      '}',
      '.art-rstep{width:38px;height:38px;font-size:22px;font-weight:700;flex-shrink:0}',
      '.art-ptext{font-size:12.5px;opacity:.85;margin:0 6px 0 4px;min-width:66px;font-variant-numeric:tabular-nums}',
      // done
      '.art-done-btn{display:block;width:100%;margin-top:24px;border:none;background:var(--ac,#d4654a);color:#fff;border-radius:14px;padding:15px;font-size:16px;font-weight:700;cursor:pointer;min-height:52px}'
    ].join('');
    document.head.appendChild(st);
  }

  function close() { stopPlay(); var m = document.getElementById('artMask'); if (m) m.remove(); document.body.classList.remove('art-reading'); }

  // ─────────── 清單 ───────────
  // 資料檔(articles.js)還在下載時開清單會是空的 → 顯示載入中並自動重試,
  // 不要讓使用者看到「一片空白」(用戶回報:文章沒出現/很晚出現)。
  var _waitTries = 0;
  function open() {
    if (!list().length && _waitTries < 40) {
      _waitTries++;
      ensureCss();
      var m = document.getElementById('artMask');
      if (!m) {
        var d0 = document.createElement('div');
        d0.innerHTML = '<div class="art-mask" id="artMask"><div class="art-wrap">'
          + '<div class="art-top"><span class="tt"><i data-ic=book></i> ' + enOr('文章閱讀', 'Reading') + '</span>'
          + '<button class="art-ic" onclick="Articles.close()"><i data-ic=x></i></button></div>'
          + '<div class="art-lwrap"><div style="text-align:center;color:var(--tx3,#aaa);padding:60px 0;font-size:14px">'
          + enOr('文章載入中…', 'Loading articles…') + '</div></div></div></div>';
        document.body.appendChild(d0.firstChild);
        try { if (window.hydrateIcons) hydrateIcons(document.getElementById('artMask')); } catch (e) {}
      }
      setTimeout(open, 250);
      return;
    }
    _waitTries = 0;
    ensureCss(); close();
    var all = list(), read = readSet(), total = all.length, readN = all.filter(function (a) { return read[a.id]; }).length;
    var gated = window.ToolQuota && window.ToolQuota.shouldGate && window.ToolQuota.shouldGate();
    // 2026-10 清單改版(KOL 看 Readle/Toko):最新文章 hero 大封面 → 分級 chips + 隱藏已讀 → 直列大封面卡(封面/標題/首段預覽/等級+日期)
    var h = '<div class="art-mask" id="artMask"><div class="art-wrap">' +
      '<div class="art-top"><span class="tt"><i data-ic=book></i> ' + enOr('文章閱讀', 'Reading') + '</span><span class="art-top-n">' + readN + ' / ' + total + '</span><button class="art-ic" onclick="Articles.close()" aria-label="' + enOr('關閉', 'Close') + '"><i data-ic=x></i></button></div>' +
      '<div class="art-lwrap">';
    if (gated) h += '<div class="art-trial"><i data-ic=lock></i> ' + enOr('免費版每天可試讀 1 篇,升級後無限暢讀。', 'Free: 1 article/day. Upgrade for unlimited.') + '</div>';
    h += '<div class="art-weekly"><i data-ic=calendar></i><span>' + enOr('每週一 08:00 上架 2 篇新文章(入門＋進階)· 下次 <b>' + nextDropLabel() + '(一)</b>', '2 new articles every Monday 08:00 (Taiwan) · next <b>Mon ' + nextDropLabel() + '</b>') + '</span></div>';
    h += heroHtml(all, read);
    h += '<div class="art-sec-row"><div class="art-sec"><i data-ic=grid></i> ' + enOr('分級閱讀', 'By level') + '</div>' +
      '<button type="button" class="art-hide' + (hideReadOn() ? ' on' : '') + '" id="artHideBtn" onclick="Articles.toggleHideRead()" aria-pressed="' + (hideReadOn() ? 'true' : 'false') + '"><i data-ic=eye></i> ' + enOr('隱藏已讀', 'Hide read') + '</button></div>' +
      '<div class="art-chips" id="artChips"></div><div id="artList"></div>';
    h += '</div></div></div>';
    var d = document.createElement('div'); d.innerHTML = h; document.body.appendChild(d.firstChild);
    renderList();
    markSeen();   // 開過清單 → 清掉首頁「N 新」紅標
    try { if (typeof track === 'function') track('article_open', {}); } catch (e) {}
  }
  // 最新文章:publish_at 最新的那篇(沒有就取最後 append 的);未到時間的本來就不在 list() 裡
  function newest(all) { return window.ArticleList.sortNewest(all)[0] || null; }
  function metaHtml(a) {
    var dt = window.ArticleList.dateLabel(a, isEn() ? 'en' : 'zh');
    var fs = famSize(a);
    var parts = [fs > 1 ? LVN[a.level] + ' · ' + enOr(fs + ' 種難度', fs + ' levels') : LVN[a.level]];
    if (dt) parts.push(dt);
    parts.push(Lc(a.topic, a.topic_en));
    if (a.publish_at && !window.ArticleSchedule.isLive(a)) parts.push(enOr('預定 ', 'Scheduled ') + a.publish_at.slice(5, 10));   // 本機預覽才會看到
    return parts.map(esc).join('<span aria-hidden="true">·</span>');
  }
  function contHtml(a, prog) {
    var e = prog[a.id]; var pct = e ? Math.round((e.p || 0) * 100) : 0;
    return '<span class="art-cont"><i data-ic=play></i> ' + enOr('繼續閱讀', 'Continue') + (pct > 0 ? ' · ' + pct + '%' : '') + '</span>' +
      '<div class="art-cont-bar"><b style="width:' + Math.max(4, pct) + '%"></b></div>';
  }
  function coverImg(a, eager) {
    return '<img src="' + imgUrl(a.id) + '" alt="" width="400" height="400" decoding="async"' + (eager ? ' fetchpriority="high"' : ' loading="lazy"') + ' onerror="this.remove()">';
  }
  function heroHtml(all, read) {
    var a = newest(all); if (!a) return '';
    var g = LVC[a.level] || LVC.n5, prog = progSet(), cont = inProgressId() === a.id;
    return '<div class="art-sec"><i data-ic=sparkle></i> ' + enOr('最新文章', 'Latest') + '</div>' +
      '<div class="art-hc" role="button" tabindex="0" onclick="Articles.read(\'' + a.id + '\')" style="background:linear-gradient(135deg,' + g[0] + ',' + g[1] + ')">' +
      '<span class="art-th-e">' + topicEmoji(a.topic + a.title) + '</span>' + coverImg(a, true) + '<div class="art-hc-ov"></div>' +
      '<span class="art-lvb">' + LVN[a.level] + '</span>' + (read[a.id] && !cont ? '<span class="art-rdb"><i data-ic=check></i></span>' : '') +
      '<div class="art-hc-txt"><div class="art-hc-t">' + esc(a.title) + '</div><div class="art-hc-z">' + esc(Lc(a.title_zh, a.title_en)) + '</div>' +
      '<div class="art-hc-p">' + esc(window.ArticleList.preview(a, 90)) + '</div>' +
      '<div class="art-hc-m">' + metaHtml(a) + (cont ? '<span style="margin-left:auto;font-weight:800"><i data-ic=play></i> ' + enOr('繼續閱讀', 'Continue') + '</span>' : '') + '</div></div></div>';
  }
  function cardHtml(a, read, prog, contId) {
    var g = LVC[a.level] || LVC.n5, cont = a.id === contId, isRead = !!read[a.id];
    return '<div class="art-bc' + (isRead && !cont ? ' is-read' : '') + '" role="button" tabindex="0" onclick="Articles.read(\'' + a.id + '\')">' +
      '<div class="art-bc-img" style="background:linear-gradient(135deg,' + g[0] + ',' + g[1] + ')"><span class="art-th-e">' + topicEmoji(a.topic + a.title) + '</span>' + coverImg(a) +
      '<span class="art-lvb">' + LVN[a.level] + '</span>' + (isRead && !cont ? '<span class="art-rdb"><i data-ic=check></i></span>' : '') + (cont ? contHtml(a, prog) : '') + '</div>' +
      '<div class="art-bc-b"><div class="art-bc-t">' + esc(a.title) + '</div><div class="art-bc-z">' + esc(Lc(a.title_zh, a.title_en)) + '</div>' +
      '<div class="art-bc-p">' + esc(window.ArticleList.preview(a, 90)) + '</div>' +
      '<div class="art-bc-m">' + metaHtml(a) + (isRead && !cont ? '<span class="art-done"><i data-ic=check></i> ' + enOr('已讀', 'Read') + '</span>' : '') + '</div></div></div>';
  }
  // chips + 卡片清單:換等級/切隱藏已讀只重畫這一段,不整頁重建(視窗不跳回頂端)
  function renderList() {
    var chips = document.getElementById('artChips'), box = document.getElementById('artList'); if (!chips || !box) return;
    var all = list(), read = readSet(), prog = progSet(), hide = hideReadOn(), contId = inProgressId();
    var byLv = {}; all.forEach(function (a) { (byLv[a.level] = byLv[a.level] || []).push(a); });
    var filt = ''; try { filt = localStorage.getItem('art_filter') || ''; } catch (e) {}
    var hasEhon = all.some(function (a) { return a.ehon; });
    if (filt && !(filt === 'ehon' ? hasEhon : byLv[filt])) filt = '';
    var ch = '<button class="art-chip' + (filt ? '' : ' on') + '" onclick="Articles.filter(\'\')">' + enOr('全部', 'All') + '</button>';
    // 繪本故事(2026-10 用戶建議):每頁一張插圖的短故事,放在等級前面
    if (hasEhon) ch += '<button class="art-chip eh' + (filt === 'ehon' ? ' on' : '') + '" onclick="Articles.filter(\'ehon\')"><i data-ic=sparkle></i> ' + enOr('繪本', 'Picture books') + '</button>';
    LEVELS.forEach(function (lv) {
      var arr = byLv[lv] || []; if (!arr.length) return;
      var un = arr.filter(function (a) { return !read[a.id]; }).length;
      // 不放未讀數字(六顆 chips 在 390px 要一排放得下;數字在頂欄「已讀/總數」已有);整級讀完才掛勾
      ch += '<button class="art-chip' + (filt === lv ? ' on' : '') + '" onclick="Articles.filter(\'' + lv + '\')">' + LVN[lv] + (un ? '' : ' <i data-ic=check></i>') + '</button>';
    });
    chips.innerHTML = ch;
    var hero = newest(all);
    var rows = window.ArticleList.apply(window.ArticleList.sortNewest(all), { level: filt === 'ehon' ? '' : filt, hideRead: hide, read: read, keepId: contId })
      .filter(function (a) { return filt !== 'ehon' || a.ehon; })
      .filter(function (a) { return filt === 'ehon' || !hero || a.id !== hero.id; });   // hero 已在上面,清單不重複(繪本分頁不管 hero)
    if (filt === 'ehon') rows.sort(function (x, y) { return (LEVELS.indexOf(x.level) - LEVELS.indexOf(y.level)) || (x.id < y.id ? -1 : 1); });   // 繪本:簡單的(N5)排前面   // hero 已在上面,清單不重複
    // 讀到一半的那篇排最前面(回來一眼看到接著讀)
    if (contId) { var ci = rows.findIndex(function (a) { return a.id === contId; }); if (ci > 0) rows.unshift(rows.splice(ci, 1)[0]); }
    var hb = document.getElementById('artHideBtn'); if (hb) { hb.classList.toggle('on', hide); hb.setAttribute('aria-pressed', hide ? 'true' : 'false'); }
    if (!rows.length) {
      box.innerHTML = '<div class="art-empty">' + (hide
        ? enOr('這裡的文章都讀過了。', 'You have read everything here.') + '<br><button type="button" onclick="Articles.toggleHideRead()">' + enOr('顯示已讀文章', 'Show read articles') + '</button>'
        : enOr('這個等級目前還沒有文章。', 'No articles at this level yet.')) + '</div>';
      return;
    }
    box.innerHTML = rows.map(function (a) { return cardHtml(a, read, prog, contId); }).join('');
  }
  function toggleHideRead() { try { localStorage.setItem('art_hide_read', hideReadOn() ? '0' : '1'); } catch (e) {} renderList(); }

  // ─────────── 閱讀器 ───────────
  function read(id, opt) {
    ensureCss();
    var a = list(true).find(function (x) { return x.id === id; }); if (!a) return;
    // 從清單點進來:有選過難度就直接開那個難度(切換鈕按的 opt.exact 不套)
    if (!(opt && opt.exact)) { var pb = bandPref(); if (pb && BAND[a.level] !== pb) { var alt = family(a).find(function (x) { return BAND[x.level] === pb; }); if (alt) a = alt; } }
    id = a.id; var bid = baseOf(a);
    // 逐詞/時間軸/字典是延後載入的(見 app.html 的大型資料檔載入器):還沒到就先等,
    // 不然這篇會變成沒有點字查詢、朗讀也對不齊。已載入時 Promise 立即 resolve,感覺不到延遲。
    if (window.ensureArticleData && !window.ARTICLE_TOKENS) { window.ensureArticleData().then(function () { read(id, { exact: true }); }); return; }
    // 語音對照表也是 load 後才抓(app.html ensureTTS):deep link/剛開 App 就點文章時還沒到 → 句子對不到音檔、播放鈕沒反應(「— / —」)。
    // 先等它;只等一次(載入失敗就照常開,不無限重試)
    if (window.ensureTTS && !window.__TTS_READY && !(opt && opt.ttsWaited)) { window.ensureTTS().then(function () { read(id, { exact: true, ttsWaited: true }); }); return; }
    if (!readSet()[bid] && window.ToolQuota && window.ToolQuota.shouldGate && window.ToolQuota.shouldGate()) {
      if (!window.ToolQuota.canUse('article')) { window.ToolQuota.showPaywall('article'); return; }
      window.ToolQuota.consume('article');
    }
    markRead(bid);   // 進入即標記已讀(<i data-ic=check></i>);之後重看免計額度
    if (window.furiAddEntries) window.furiAddEntries(a.vocab);   // 讓本篇重點單字(含漢字者)在內文也可點查
    close();        // 先移除清單那層 overlay,避免兩層 artMask 疊著(內文被蓋成空白)
    curId = id; curBase = bid; curTab = 'read';
    pl.idx = -1;   // 換文章/換難度一律從第 1 句開始(以前會沿用上一篇停下的句數,切難度時聽起來像還在播舊版)
    var g = LVC[a.level] || LVC.n5;
    var h = '<div class="art-mask" id="artMask"><div class="art-wrap">' +
      '<div class="art-top"><button class="art-back" onclick="Articles.open()"><svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>返回</button>' +
      '<span class="tt">' + esc(Lc(a.title_zh,a.title_en)) + '</span>' +
      '<button class="art-ic" onclick="Articles.close()"><i data-ic=x></i></button></div>' +
      '<div class="art-hero" style="background:linear-gradient(135deg,' + g[0] + ',' + g[1] + ')">' +
      (a.ehon ? '' : '<img class="art-hero-bg" src="' + imgUrl(bid) + '" alt="" width="400" height="400" decoding="async" onerror="this.remove()">') +
      '<div class="art-hero-ov"></div>' +
      '<div class="art-hero-in">' +
      '<div class="hb">' + LVN[a.level] + '　' + esc(Lc(a.topic,a.topic_en)) + '</div>' +
      '<div class="ht">' + fr(a.title) + '</div>' +
      '<div class="hz">' + esc(Lc(a.title_zh,a.title_en)) + '</div></div></div>' +
      lvSwitchHtml(a) +
      // toolbar
      '<div class="art-tools">' +
      '<button class="art-tbtn on" id="artFuriBtn" onclick="Articles.toggleFuri()">あ ' + enOr('假名', 'Kana') + '</button>' +
      '<button class="art-tbtn" id="artZhBtn" onclick="Articles.toggleZh()">译 ' + enOr('中譯', 'CN') + '</button>' +
      '<button class="art-tbtn' + (romaOn ? ' on' : '') + '" id="artRomaBtn" onclick="Articles.toggleRomaji()">Aa ' + enOr('羅馬拼音', 'Romaji') + '</button>' +
      '<button class="art-tbtn' + (posOn() ? ' on' : '') + '" onclick="Articles.togglePos()" title="' + enOr('動詞橘・形容詞綠・副詞紫', 'Verb orange · Adj green · Adv purple') + '">🎨 ' + enOr('詞性色', 'POS colors') + '</button>' +
      '<button class="art-tbtn" id="artFsBtn" onclick="Articles.cycleFs()">Aa</button>' +
      '</div>' +
      // tabs
      '<div class="art-tabs">' +
      tabBtn('read', '<i data-ic=book></i> ' + enOr('文章·單字·文法', 'Text')) +
      tabBtn('quiz', '<i data-ic=edit></i> ' + enOr('測驗', 'Quiz')) +
      '</div>' +
      '<div class="art-cnt" id="artContent"></div>' +
      '</div>' +
      // bottom player
      '<div class="art-player" id="artPlayer"><div class="art-pbar">' +
      '<button class="art-pb" onclick="Articles.playFrom(0)" title="' + enOr('從頭', 'Restart') + '">⏮</button>' +
      '<button class="art-pb main" id="artPlayBtn" onclick="Articles.togglePlay()">▶</button>' +
      '<span class="art-ptext" id="artPText">— / —</span>' +
      '<button class="art-pb art-rstep" onclick="Articles.stepRate(-1)" title="' + enOr('慢一點', 'Slower') + '" aria-label="' + enOr('慢一點', 'Slower') + '">−</button>' +
      '<span class="art-prate" id="artRate">' + (pl.rate.toFixed(2).replace(/0$/, '')) + '×</span>' +
      '<button class="art-pb art-rstep" onclick="Articles.stepRate(1)" title="' + enOr('快一點', 'Faster') + '" aria-label="' + enOr('快一點', 'Faster') + '">＋</button>' +
      // 強制換行:上排=播放控制,下排=模式(廣播/循環/單句)。9 個元件擠一排在手機一定破版
      '<span class="art-pbreak"></span>' +
      '<button class="art-pb art-mode art-radio' + (radioOn() ? ' on' : '') + '" id="artRadioBtn" onclick="Articles.toggleRadio()" title="' + enOr('廣播模式:一篇接一篇連續播', 'Radio: play articles back to back') + '"><i data-ic=headphones></i> ' + enOr('廣播', 'Radio') + '</button>' +
      '<button class="art-pb art-mode" id="artRepBtn" onclick="Articles.toggleRepeat()" title="' + enOr('循環播放:這一句 → 整篇', 'Loop: one line → whole article') + '">↻</button>' +
      '<button class="art-pb art-mode" id="artSingleBtn" onclick="Articles.toggleSingle()" title="' + enOr('只播這一句就停', 'Play one sentence') + '">' + enOr('單句', '1 sent.') + '</button>' +
      '</div></div>' +
      '</div>';
    var d = document.createElement('div'); d.innerHTML = h; document.body.appendChild(d.firstChild);
    document.getElementById('artMask').scrollTop = 0;
    document.body.classList.add('art-reading');   // 讓額度小牌避開底部播放列
    renderTab('read');
    setProg(bid, 0); bindProgress(bid);   // 進度:碰過就記時間;捲動更新(清單「繼續閱讀」用)
    try { if (typeof track === 'function') track('article_read', { id: bid, level: a.level, variant: a.variant_of ? 1 : 0 }); } catch (e) {}
    preloadSent(0); preloadSent(1);   // 開文章先載前兩句,按播放零等待
    var _mk=document.querySelector('.art-mask'); if(_mk) _mk.classList.toggle('pos-off', !posOn());
  }
  // 閱讀進度:依捲動位置算(第一段頂 → 最後一段底 = 0~1),捲到底=1;只在文章 tab 計,換到測驗不算
  function bindProgress(id) {
    var mk = document.getElementById('artMask'); if (!mk) return;
    var raf = 0;
    function calc() {
      raf = 0;
      if (curBase !== id || curTab !== 'read' || !document.body.contains(mk)) return;
      var ps = mk.querySelectorAll('#artContent .art-para'); if (!ps.length) return;
      var top = ps[0].getBoundingClientRect().top, bot = ps[ps.length - 1].getBoundingClientRect().bottom, vh = mk.clientHeight;
      var span = bot - top; if (span <= 0 || !vh) return;
      setProg(id, Math.max(0, Math.min(1, (vh - top) / span)));
    }
    mk.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(calc); }, { passive: true });
    setTimeout(calc, 300);
  }
  function filter(lv) {
    try { if (lv) localStorage.setItem('art_filter', lv); else localStorage.removeItem('art_filter'); } catch (e) {}
    if (document.getElementById('artList')) { renderList(); return; }
    open();
    // 從「繪本故事」入口進來:直接捲到分類列,不要停在最上面的最新文章
    if (lv === 'ehon') setTimeout(function () { var c = document.getElementById('artChips'), m = document.getElementById('artMask'); if (c && m) m.scrollTop = Math.max(0, c.getBoundingClientRect().top - m.getBoundingClientRect().top + m.scrollTop - 56); }, 60);
  }
  function tabBtn(k, label) { return '<button class="art-tab' + (curTab === k ? ' on' : '') + '" data-tab="' + k + '" onclick="Articles.tab(\'' + k + '\')">' + label + '</button>'; }

  function tab(k) {
    if (k !== 'read') stopPlay();
    curTab = k;
    [].forEach.call(document.querySelectorAll('.art-tab'), function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === k); });
    var pl = document.getElementById('artPlayer'); if (pl) pl.classList.toggle('hide', k !== 'read');
    renderTab(k);
    var c = document.getElementById('artContent'); if (c) c.scrollIntoView({ block: 'start' });
    document.getElementById('artMask').scrollTop = 0;
  }

  function curArticle() { return list(true).find(function (x) { return x.id === curId; }); }
  // 難度切換列(只有一個版本的文章不顯示)
  function lvSwitchHtml(a) {
    var fam = family(a); if (fam.length < 2) return '';
    return '<div class="art-lvsw" role="tablist" aria-label="' + enOr('難度', 'Level') + '"><span class="art-lvsw-l">' + enOr('難度', 'Level') + '</span>' + fam.map(function (x) {
      var on = x.id === a.id;
      return '<button type="button" role="tab" aria-selected="' + on + '" class="art-lvsw-b' + (on ? ' on' : '') + '"' + (on ? '' : ' onclick="Articles.switchLv(\'' + x.id + '\')"') + '><b>' + bandName(x.level) + '</b><span>' + LVN[x.level] + '</span></button>';
    }).join('') + '</div>';
  }
  function switchLv(id) {
    var from = curArticle(), to = list(true).find(function (x) { return x.id === id; }); if (!to) return;
    var wasPlaying = pl.playing;
    stopPlay();
    try { localStorage.setItem('art_band', BAND[to.level]); } catch (e) {}
    try { if (typeof track === 'function') track('article_level_switch', { id: baseOf(to), from: from ? from.level : '', to: to.level }); } catch (e) {}
    read(id, { exact: true });
    if (wasPlaying) setTimeout(function () { try { if (curId === id) playFrom(0); } catch (e) {} }, 300);   // 切換前在播 → 新難度從頭播
  }

  function renderTab(k) {
    var a = curArticle(), c = document.getElementById('artContent'); if (!a || !c) return;
    if (k === 'read') return renderRead(a, c);
    if (k === 'quiz') return renderQuiz(a, c);
    if (k === 'vocab') return renderVocab(a, c);
    if (k === 'grammar') return renderGrammar(a, c);
  }

  // 文章 tab:逐句 span(可點播、連播高亮)+ 逐段中譯
  var sentSeq = [];   // [{text, i}] 有 TTS 的句子序列
  // 文章閱讀也算進「今日目標」:每篇每天只計一次(重複開同一篇不重複加)
  function logArticleReadActivity(id) {
    try {
      var today = DayKey.today();   // 本地日曆日,與 study_log 同一套(day-key.js)
      var d; try { d = JSON.parse(localStorage.getItem('article_activity_day')) || {}; } catch (e) { d = {}; }
      if (d.date !== today) d = { date: today, ids: [] };
      if (d.ids.indexOf(id) < 0) {
        d.ids.push(id); localStorage.setItem('article_activity_day', JSON.stringify(d));
        if (typeof Calendar !== 'undefined' && Calendar.logActivity) Calendar.logActivity('vocab');
      }
    } catch (e) {}
  }
  // 句尾小狸鈕:點了把這句丟給小狸助教逐詞拆解(tutor.js 沒載的頁面不顯示)
  function askBtn(sentence, a) {
    if (!window.Tutor) return '';
    return '<button type="button" class="art-sq" title="' + enOr('問小狸:拆解這句', 'Ask tutor: break down this sentence') + '" onclick="event.stopPropagation();Tutor.askSentence(this.getAttribute(\'data-s\'),this.getAttribute(\'data-t\'),this.getAttribute(\'data-l\'))" data-s="' + esc(sentence) + '" data-t="' + esc(a.title) + '" data-l="' + esc(a.level) + '"><img src="images/mascot/tanuki-think.png" alt=""></button>';
  }
  function renderRead(a, c) {
    logArticleReadActivity(baseOf(a));
    var paras = String(a.body).split('\n').filter(function (p) { return p.trim(); });
    var trans = a.trans || [];
    sentSeq = []; var si = 0;
    // N4↑ 用離線斷詞逐詞可點；N5 用課文空格切的詞塊(人工分詞,保留空格)
    var frFn = (a.level === 'n5') ? frUnit : frTok;
    var body = paras.map(function (p, pi) {
      var sents = p.match(/[^。！？]+[。！？]?/g) || [p];
      // 逐句對照:翻譯句數能跟日文句數對上 → 每句日文下面直接放自己的翻譯
      // (回饋:初學者開翻譯後不知道哪句對哪句);對不上就退回原本的整段翻譯
      var trWhole = trans[pi] ? String(Lc(trans[pi], (a.trans_en || [])[pi])) : '';
      var trParts = null;
      if (trWhole && sents.length > 1) {
        var parts = trWhole.match(/[^。．.!！?？]+[。．.!！?？]?/g) || [];
        if (parts.length === sents.length) trParts = parts;
      }
      var inner = sents.map(function (s, sj) {
        var clean = s.replace(/\s/g, '');
        var sp;
        if (hasTts(clean)) {
          var idx = si++; sentSeq.push({ text: clean, i: idx });
          // 點句子(單字以外的地方)= 從這句播、再點一次暫停;正在唸的句子整句框起來。原本句首的 ▶ 拿掉(畫面太多按鈕)
          sp = '<span class="art-s" id="artS' + idx + '" onclick="Articles.spTap(' + idx + ')">' +
            frFn(s) + askBtn(clean, a) + '</span>';
        } else {
          sp = '<span class="art-s">' + frFn(s) + askBtn(clean, a) + '</span>';
        }
        var rj = romajiForSentence(clean);
        var rjS = rj ? '<span class="art-romaji" style="display:' + (romaOn ? 'block' : 'none') + '">' + esc(rj) + '</span>' : '';
        var trS = trParts ? '<span class="art-tr art-tr-s" style="display:' + (zhOn ? 'block' : 'none') + '">' + esc(trParts[sj].trim()) + '</span>' : '';
        return sp + rjS + trS;
      }).join('');
      var trHtml = (!trParts && trWhole) ? '<div class="art-tr" style="display:' + (zhOn ? 'block' : 'none') + '">' + esc(trWhole) + '</div>' : '';
      var pic = a.ehon ? '<figure class="art-pic"><img src="images/ehon/' + a.id + '-' + (pi + 1) + '.webp" alt="" width="600" height="600" decoding="async"' + (pi > 1 ? ' loading="lazy"' : '') + '><span class="art-pic-n">' + (pi + 1) + ' / ' + paras.length + '</span></figure>' : '';
      return pic + '<div class="art-para" style="font-size:' + FS[fsIdx] + '">' + inner + '</div>' + trHtml;
    }).join('');
    // 讀完往下:重點單字(橘) + 本篇文法(藍),同一頁對照,不用切分頁
    if (a.vocab && a.vocab.length) {
      body += '<div class="art-inline-v"><div class="art-iv-h"><i data-ic=book></i> ' + enOr('重點單字', 'Key words') + '</div>' + vocabCardsHtml(a) + '</div>';
    }
    if (a.grammar && a.grammar.length) {
      body += '<div class="art-inline-g"><div class="art-ig-h"><i data-ic=tools></i> ' + enOr('本篇文法', 'Grammar') + '</div>' + grammarCardsHtml(a) + '</div>';
    }
    c.className = 'art-cnt' + (furiOn ? '' : ' art-nofuri');
    c.innerHTML = body;
    setPText();
  }

  function vocabCardsHtml(a) {
    return (a.vocab || []).map(function (v) {
      var key = v.r || v.w, playable = hasTts(key);
      var spk = playable ? '<span class="art-v-spk"><i data-ic=volume></i></span>' : '<span style="width:38px;flex-shrink:0"></span>';
      // 整行可點播放(不只喇叭);沒預錄音檔的行不綁 onclick、不上手指游標
      var clk = playable ? ' art-v-click" onclick="Articles.say(\'' + esc(key) + '\')' : '';
      return '<div class="art-v' + clk + '">' + spk + '<div style="min-width:0"><div class="art-v-w">' + esc(v.w) + '</div><div class="art-v-r">' + esc(v.r) + '</div></div><div class="art-v-m">' + esc(Lc(v.m,v.m_en)) + '</div></div>';
    }).join('');
  }
  function renderVocab(a, c) {
    if (!a.vocab || !a.vocab.length) { c.innerHTML = emptyMsg(enOr('這篇沒有重點單字', 'No key words')); return; }
    c.className = 'art-cnt';
    c.innerHTML = vocabCardsHtml(a);
  }

  function grammarCardsHtml(a) {
    return (a.grammar || []).map(function (gm) {
      var deep = (gm.id && (/^n[1-5]-\d+$/.test(gm.id) || (window.GRAMMAR_DETAIL && window.GRAMMAR_DETAIL[gm.id]))) ?   // 382 筆都有詳解;還沒載到的級別,點開時再載
        '<button class="art-gd-btn" onclick="Articles.gd(this,\'' + gm.id + '\')"><i data-ic=book></i> ' + enOr('看完整詳解', 'Full explanation') + ' ▾</button><div class="art-gd-body art-hidden"></div>' : '';
      return '<div class="art-g"><div class="art-g-t"><b>' + esc(Lc(gm.t,gm.t_en)) + '</b></div><div class="art-g-n">' + esc(Lc(gm.note,gm.note_en)) + '</div>' + deep + '</div>';
    }).join('');
  }
  function renderGrammar(a, c) {
    if (!a.grammar || !a.grammar.length) { c.innerHTML = emptyMsg(enOr('這篇沒有文法重點', 'No grammar')); return; }
    c.className = 'art-cnt';
    c.innerHTML = grammarCardsHtml(a);
  }

  // 測驗 tab:單字快測(看詞→選中文意思),干擾項來自本篇其他單字,不足補其他文章
  var quiz = { list: [], idx: 0, score: 0, wrongs: [] };
  function renderQuiz(a, c) {
    var vocab = (a.vocab || []).filter(function (v) { return v.w && v.m; });
    if (vocab.length < 4) { c.innerHTML = emptyMsg(enOr('這篇單字太少,無法出測驗', 'Not enough words to quiz')); return; }
    quiz.list = shuffle(vocab.slice()).slice(0, Math.min(8, vocab.length)); quiz.idx = 0; quiz.score = 0; quiz.wrongs = [];
    renderQuizItem(c, a);
  }
  function pool() { var o = []; list().forEach(function (a) { (a.vocab || []).forEach(function (v) { if (v.m) o.push(v); }); }); return o; }
  function vm(x) { return Lc(x.m, x.m_en); }   // 測驗選項的意思(依語言)
  function renderQuizItem(c, a) {
    c.className = 'art-cnt';
    if (quiz.idx >= quiz.list.length) {
      setProg(a.id, 1);   // 做完測驗=這篇讀完(清單不再標「繼續閱讀」)
      // 結束畫面:附「錯題複習」——列出答錯的字(讀音+意思+🔊),看完知道該補哪裡
      var wrongHtml = '';
      if (quiz.wrongs.length) {
        wrongHtml = '<div style="text-align:left;max-width:420px;margin:18px auto 0;border-top:1px solid var(--bd,#e5e5e5);padding-top:14px">' +
          '<div style="font-weight:800;font-size:14px;margin-bottom:8px"><i data-ic=book></i> ' + enOr('這幾個字再看一眼', 'Review these') + '</div>' +
          quiz.wrongs.map(function (v) {
            var spk = hasTts(v.r || v.w) ? ' <button style="border:none;background:none;cursor:pointer;font-size:14px" onclick="Articles.say(\'' + esc(v.r || v.w) + '\')"><i data-ic=volume></i></button>' : '';
            return '<div style="padding:7px 0;border-bottom:1px dashed var(--bd,#eee);font-size:14.5px"><b>' + esc(v.w) + '</b> <span style="color:var(--ac,#d4654a)">' + esc(v.r || '') + '</span>' + spk + '<br><span style="color:var(--tx2,#888);font-size:13px">' + esc(vm(v)) + '</span></div>';
          }).join('') + '</div>';
      }
      try { if (window.RatePrompt && quiz.list.length && quiz.score / quiz.list.length >= 0.8) RatePrompt.moment('result_80'); } catch (e) {}   // 開心時刻 → 評分提醒(rate-prompt.js 自己延遲+判資格)
      c.innerHTML = '<div class="aq" style="text-align:center;padding:30px 0">' +
        '<div style="font-size:52px">' + (quiz.score >= quiz.list.length - 1 ? '' : quiz.score >= quiz.list.length / 2 ? '' : '') + '</div>' +
        '<div style="font-size:24px;font-weight:800;margin:10px 0">' + quiz.score + ' / ' + quiz.list.length + '</div>' +
        wrongHtml +
        '<button class="art-gd-btn" style="margin:18px auto 0;display:inline-block" onclick="Articles.tab(\'quiz\')">' + enOr('再測一次', 'Again') + '</button></div>';
      return;
    }
    var v = quiz.list[quiz.idx];
    var correct = vm(v);   // 選項用當前語言的意思(en→英文;簡中→簡體)
    var others = shuffle(pool().filter(function (x) { return vm(x) !== correct; }));
    var seen = {}, distinct = []; for (var i = 0; i < others.length && distinct.length < 3; i++) { var m = vm(others[i]); if (!seen[m]) { seen[m] = 1; distinct.push(m); } }
    var opts = shuffle([correct].concat(distinct));
    c.innerHTML = '<div class="aq"><div class="aq-prog">' + (quiz.idx + 1) + ' / ' + quiz.list.length + '　·　' + enOr('答對 ', 'Score ') + quiz.score + '</div>' +
      '<div class="aq-q" style="text-align:center">' + enOr('這個字是什麼意思?', 'What does this mean?') + '</div>' +
      '<div class="aq-w" onclick="Articles.say(\'' + esc(v.r || v.w) + '\')">' + esc(v.w) + '</div>' +
      // 讀音列整個可按(含喇叭):之前只有上面的大字有 onclick,喇叭圖示按了沒聲音(2026-10-05 Mia 回報)
      (hasTts(v.r || v.w)
        ? '<button class="aq-r" type="button" onclick="Articles.say(\'' + esc(v.r || v.w) + '\')" aria-label="' + enOr('播放讀音', 'Play reading') + '">' + esc(v.r) + ' <i data-ic=volume></i></button>'
        : '<div class="aq-r">' + esc(v.r) + '</div>') +
      '<div class="aq-opts">' + opts.map(function (o) { return '<button class="aq-opt" onclick="Articles.answer(this,\'' + esc(o).replace(/'/g, "\\'") + '\',\'' + esc(correct).replace(/'/g, "\\'") + '\')">' + esc(o) + '</button>'; }).join('') + '</div></div>';
  }
  function answer(btn, chosen, correct) {
    var opts = btn.parentElement.querySelectorAll('.aq-opt');
    [].forEach.call(opts, function (o) { o.onclick = null; if (o.textContent === correct) o.classList.add('ok'); });
    var v = quiz.list[quiz.idx];
    var ok = chosen === correct;
    if (ok) quiz.score++; else { btn.classList.add('ng'); quiz.wrongs.push(v); }
    say(v.r || v.w);   // 對錯都自動唸這個字:字+聲再加深一次(回饋:早上只加到單字測驗,文章測驗漏了)
    if (typeof Calendar !== 'undefined' && Calendar.logActivity) Calendar.logActivity('quiz');   // 文章測驗答題算進今日目標
    if (ok) {
      setTimeout(function () { quiz.idx++; renderQuizItem(document.getElementById('artContent'), curArticle()); }, 750);
    } else {
      // 答錯不自動跳:讓使用者看清正解(可再按 🔊 複習),自己按下一題才走
      var aq = btn.closest('.aq');
      if (aq) aq.insertAdjacentHTML('beforeend',
        '<div style="text-align:center;margin-top:14px">' +
        '<button style="border:none;background:none;cursor:pointer;font-size:14px;color:var(--ac,#d4654a);margin-right:14px" onclick="Articles.say(\'' + esc(v.r || v.w) + '\')"><i data-ic=volume></i> ' + enOr('再聽一次', 'Replay') + '</button>' +
        '<button class="art-gd-btn" style="display:inline-block" onclick="Articles.quizNext()">' + enOr('下一題 →', 'Next →') + '</button></div>');
    }
  }
  function quizNext() { quiz.idx++; renderQuizItem(document.getElementById('artContent'), curArticle()); }

  function emptyMsg(t) { return '<div style="text-align:center;color:var(--tx3,#aaa);padding:40px 0;font-size:14px">' + t + '</div>'; }
  function shuffle(arr) { for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor((typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 : Math.random()) * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }

  // ─────────── 羅馬拼音(Readle 對齊:初學者還不熟假名時的輔助)───────────
  // 假名→黑本式羅馬字。長音直接展開母音(ou/aa),ん 在母音/や行前加 ',促音疊子音。
  var ROMA = { 'きゃ':'kya','きゅ':'kyu','きょ':'kyo','しゃ':'sha','しゅ':'shu','しょ':'sho','ちゃ':'cha','ちゅ':'chu','ちょ':'cho','にゃ':'nya','にゅ':'nyu','にょ':'nyo','ひゃ':'hya','ひゅ':'hyu','ひょ':'hyo','みゃ':'mya','みゅ':'myu','みょ':'myo','りゃ':'rya','りゅ':'ryu','りょ':'ryo','ぎゃ':'gya','ぎゅ':'gyu','ぎょ':'gyo','じゃ':'ja','じゅ':'ju','じょ':'jo','びゃ':'bya','びゅ':'byu','びょ':'byo','ぴゃ':'pya','ぴゅ':'pyu','ぴょ':'pyo','ふぁ':'fa','ふぃ':'fi','ふぇ':'fe','ふぉ':'fo','うぃ':'wi','うぇ':'we','てぃ':'ti','でぃ':'di','ヴ':'vu',
    'あ':'a','い':'i','う':'u','え':'e','お':'o','か':'ka','き':'ki','く':'ku','け':'ke','こ':'ko','さ':'sa','し':'shi','す':'su','せ':'se','そ':'so','た':'ta','ち':'chi','つ':'tsu','て':'te','と':'to','な':'na','に':'ni','ぬ':'nu','ね':'ne','の':'no','は':'ha','ひ':'hi','ふ':'fu','へ':'he','ほ':'ho','ま':'ma','み':'mi','む':'mu','め':'me','も':'mo','や':'ya','ゆ':'yu','よ':'yo','ら':'ra','り':'ri','る':'ru','れ':'re','ろ':'ro','わ':'wa','を':'o','ん':'n','が':'ga','ぎ':'gi','ぐ':'gu','げ':'ge','ご':'go','ざ':'za','じ':'ji','ず':'zu','ぜ':'ze','ぞ':'zo','だ':'da','ぢ':'ji','づ':'zu','で':'de','ど':'do','ば':'ba','び':'bi','ぶ':'bu','べ':'be','ぼ':'bo','ぱ':'pa','ぴ':'pi','ぷ':'pu','ぺ':'pe','ぽ':'po','ぁ':'a','ぃ':'i','ぅ':'u','ぇ':'e','ぉ':'o','ゎ':'wa' };
  function kanaToRomaji(kana) {
    var s = String(kana).replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
    var out = '', i = 0;
    while (i < s.length) {
      var c = s[i];
      if (c === 'っ') {   // 促音:疊下一個子音
        var nx = ROMA[s.slice(i + 1, i + 3)] || ROMA[s[i + 1]] || '';
        out += nx ? (nx[0] === 'c' ? 't' : nx[0]) : '';
        i++; continue;
      }
      if (c === 'ー') {   // 長音記號:重複前一個母音
        var last = out.match(/[aiueo](?=[^aiueo]*$)/); out += last ? last[0] : ''; i++; continue;
      }
      var two = ROMA[s.slice(i, i + 2)];
      if (two) { out += (out.slice(-1) === 'n' && /^[aiueoy]/.test(two) ? "'" : '') + two; i += 2; continue; }
      var one = ROMA[c];
      if (one) { out += (out.slice(-1) === 'n' && /^[aiueoy]/.test(one) ? "'" : '') + one; i++; continue; }
      if (/[、。,!?！?]/.test(c)) out += (c === '、' ? ', ' : c === '。' ? '. ' : c + ' ');
      else out += c;   // 漢字等(理論上不會出現:輸入是讀音)
      i++;
    }
    return out;
  }
  // 句子→羅馬拼音:沿用 frTok 的讀音優先序(vocab 人工讀音 > kuromoji)。
  // 分寫規則(貼近教科書):內容詞・助詞之間空格;助動詞/語尾(ます/た/ない…)接前詞連寫;
  // 助詞變音:は→wa、へ→e、を→o。
  var PARTICLES = { 'は':'wa','へ':'e','を':'o','が':1,'に':1,'で':1,'と':1,'も':1,'や':1,'か':1,'ね':1,'よ':1,'な':1,'の':1,'から':1,'まで':1,'より':1,'だけ':1,'しか':1,'ばかり':1,'ほど':1,'くらい':1,'ぐらい':1,'など':1,'ずつ':1,'こそ':1,'さえ':1,'でも':1,'って':1,'ながら':1,'たり':1,'し':1,'ば':1,'ても':1,'のに':1,'ので':1 };
  function romajiForSentence(clean) {
    var toks = window.ARTICLE_TOKENS && window.ARTICLE_TOKENS[clean];
    if (!toks) return null;
    var PREP = artPrep(clean, toks, true); toks = PREP.toks;
    // 先按「詞組」聚合假名,整組一次轉羅馬字 → 促音/長音跨 token 不會斷(あらっ+て=aratte)
    var groups = [];   // {kana, fixed(助詞變音), p(助詞), punct(標點)}
    for (var gi = 0; gi < toks.length; gi++) {
      var t = toks[gi];
      if (/^[、。!?！?,.]+$/.test(t.s)) { groups.push({ punct: t.s }); continue; }
      if (!t.k && PARTICLES[t.s]) {
        groups.push(typeof PARTICLES[t.s] === 'string' ? { fixed: PARTICLES[t.s], p: true } : { kana: (t.r || t.s), p: true });
        continue;
      }
      // 讀音跟 frTok 同一套(數字用斷詞讀音、複合詞裡的單字用語境讀音、逐句更正表)
      var rd = /^[一二三四五六七八九十百千万]+$/.test(t.s) ? (t.r || t.s) : (PREP.readOf(t, gi) || t.s);
      var prev = groups[groups.length - 1];
      if (!t.k && prev && !prev.p && !prev.punct) { prev.kana += rd; continue; }   // 語尾(ます/た/て…)接前一個內容詞組
      groups.push({ kana: rd });
    }
    var out = '';
    groups.forEach(function (g) {
      var piece = g.fixed || (g.punct ? kanaToRomaji(g.punct).trim() : kanaToRomaji(g.kana || ''));
      if (!piece) return;
      if (g.punct) { out = out.replace(/\s+$/, '') + piece + ' '; return; }
      out += piece + ' ';
    });
    out = out.replace(/\s{2,}/g, ' ').trim();
    if (/[ぁ-ゖァ-ヶ㐀-鿿]/.test(out)) return null;   // 斷詞資料爛的句子:不硬顯示殘缺 romaji
    return out;
  }

  // ─────────── 工具列 ───────────
  var zhOn = false;
  var romaOn = (function () { try { return localStorage.getItem('art_romaji') === '1'; } catch (e) { return false; } })();
  function toggleRomaji() {
    romaOn = !romaOn;
    try { localStorage.setItem('art_romaji', romaOn ? '1' : '0'); } catch (e) {}
    var btn = document.getElementById('artRomaBtn'); if (btn) btn.classList.toggle('on', romaOn);
    [].forEach.call(document.querySelectorAll('#artMask .art-romaji'), function (t) { t.style.display = romaOn ? 'block' : 'none'; });
  }
  function toggleFuri() {
    furiOn = !furiOn;
    var c = document.getElementById('artContent'), btn = document.getElementById('artFuriBtn');
    if (c) c.classList.toggle('art-nofuri', !furiOn);
    if (btn) btn.classList.toggle('on', furiOn);
  }
  function toggleZh() {
    zhOn = !zhOn;
    var btn = document.getElementById('artZhBtn'); if (btn) btn.classList.toggle('on', zhOn);
    [].forEach.call(document.querySelectorAll('#artMask .art-tr'), function (t) { t.style.display = zhOn ? 'block' : 'none'; });
  }
  function cycleFs() {
    fsIdx = (fsIdx + 1) % FS.length;
    [].forEach.call(document.querySelectorAll('#artMask .art-para'), function (p) { p.style.fontSize = FS[fsIdx]; });
    var btn = document.getElementById('artFsBtn'); if (btn) btn.style.fontSize = [13, 15, 17][fsIdx] + 'px';
  }

  // ─────────── 底部連播播放器(自建 Audio 佇列,只播預錄 mp3)───────────
  // 朗讀速度:預設 0.85(使用者回饋 1.0 偏快、跟不上);記住上次選的。
  var _savedRate = parseFloat(typeof localStorage !== 'undefined' && localStorage.getItem('art_rate'));
  var _savedRep = (function () { try { return localStorage.getItem('art_repeat') || false; } catch (e) { return false; } })();
  var pl = { audio: null, idx: -1, playing: false, rate: (_savedRate > 0 ? _savedRate : 0.85), token: 0, pre: {}, repeat: (_savedRep === 'one' || _savedRep === 'all') ? _savedRep : false };
  // 預載句子 mp3:按播放才 new Audio 會先等下載(使用者回饋「按了好幾秒才播」)。
  // 開文章先載前兩句;播放中滾動預載 n+1/n+2 → 按下即播、句間無縫。
  function preloadSent(n) {
    var it = sentSeq[n]; if (!it) return;
    var k = it.text; if (pl.pre[k]) return;
    try { var a = new Audio(ttsPath(k)); a.preload = 'auto'; pl.pre[k] = a; } catch (e) {}
  }
  var RATES = [0.6, 0.75, 0.85, 1.0, 1.25, 1.5];
  function setPText() { var e = document.getElementById('artPText'); if (e) e.textContent = (pl.idx >= 0 ? (pl.idx + 1) : '—') + ' / ' + (sentSeq.length || '—'); }
  function highlight(i) {
    [].forEach.call(document.querySelectorAll('.art-s.on'), function (s) { s.classList.remove('on', 'flat'); });
    [].forEach.call(document.querySelectorAll('.aw.cur'), function (w) { w.classList.remove('cur'); });
    var el = document.getElementById('artS' + i);
    if (el) { el.classList.add('on'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }
  // 背景/鎖屏播放(使用者回饋:想關螢幕聽):把朗讀登記成系統媒體(Media Session),
  // 鎖屏與耳機鍵可播放/暫停/上下句;句子在 onended 裡接著播,螢幕關掉也會繼續。
  // App 端另需 iOS UIBackgroundModes=audio(stayjp-app app.json 已加,下次 build 生效)。
  var _msBound = false;
  function setMediaSession(n) {
    try {
      if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
      var ttlEl = document.querySelector('#artMask .ht') || document.querySelector('.ht');
      var ttl = (ttlEl && ttlEl.textContent.trim()) || 'StayJP';
      navigator.mediaSession.metadata = new MediaMetadata({ title: sentSeq[n] ? sentSeq[n].text : ttl, artist: ttl, album: 'StayJP · ' + (n + 1) + ' / ' + sentSeq.length });
      navigator.mediaSession.playbackState = 'playing';
      if (_msBound) return; _msBound = true;
      var H = function (k, f) { try { navigator.mediaSession.setActionHandler(k, f); } catch (e) {} };
      H('play', function () { if (!pl.playing) togglePlay(); });
      H('pause', function () { if (pl.playing) togglePlay(); });
      H('stop', function () { stopPlay(); });
      H('nexttrack', function () { if (pl.idx + 1 < sentSeq.length) playFrom(pl.idx + 1); });
      H('previoustrack', function () { playFrom(Math.max(0, pl.idx - 1)); });
    } catch (e) {}
  }
  function msState(st) { try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = st; } catch (e) {} }
  // ── 廣播模式(2026-09-20 回饋:「是否可以有像聽廣播或 podcast 的區域」)──
  // 播完一篇自動接下一篇(依目前清單的順序,優先沒讀過的),螢幕關著也會繼續;鎖屏控制沿用既有 mediaSession。
  function radioOn() { try { return localStorage.getItem('art_radio') === '1'; } catch (e) { return false; } }
  function setRadio(on) {
    try { localStorage.setItem('art_radio', on ? '1' : ''); } catch (e) {}
    var b = document.getElementById('artRadioBtn'); if (b) b.classList.toggle('on', !!on);
    var t = document.getElementById('artRadioTip'); if (t) t.textContent = on ? enOr('播完這篇會自動接下一篇', 'Auto-continues to the next article') : '';
  }
  function toggleRadio() { var on = !radioOn(); setRadio(on); if (on && !pl.playing) playFrom(pl.idx >= 0 ? pl.idx : 0); }
  function nextArticle() {
    var all = list(), read = readSet();
    var i = all.findIndex(function (a) { return a.id === curBase; });
    // 先找後面沒讀過的,沒有就順著往下,再沒有就回到第一篇
    var nx = null;
    for (var k = i + 1; k < all.length; k++) { if (!read[all[k].id]) { nx = all[k]; break; } }
    if (!nx && i + 1 < all.length) nx = all[i + 1];
    if (!nx) nx = all[0];
    if (!nx || nx.id === curBase) { pl.playing = false; pl.idx = -1; setBtn(); setPText(); return; }
    read2(nx.id, { autoplay: true });
  }
  // 開啟某篇並自動從第一句播(廣播模式用)
  function read2(id, opt) {
    read(id);
    if (opt && opt.autoplay) setTimeout(function () { try { playFrom(0); } catch (e) {} }, 420);
  }
  function playFrom(i) {
    if (!sentSeq.length) return;
    stopPlay();
    var myToken = ++pl.token;
    function step(n) {
      if (n >= sentSeq.length) {
        if (pl.repeat === 'all') { step(0); return; }   // 整篇循環:播完自動從頭
        if (radioOn()) { nextArticle(); return; }       // 廣播模式:接著播下一篇(使用者回饋:想要像聽廣播/podcast)
        pl.playing = false; pl.idx = -1; setBtn(); highlight(-1); setPText(); return;
      }
      pl.idx = n; highlight(n); setPText(); setBtn();
      var _key = sentSeq[n].text;
      var au = pl.pre[_key] || new Audio(ttsPath(_key));
      delete pl.pre[_key];
      try { au.currentTime = 0; } catch (e) {}
      au.playbackRate = pl.rate; pl.audio = au;
      setMediaSession(n);
      preloadSent(n + 1); preloadSent(n + 2);
      // 逐詞高亮:依 VOICEVOX 時間軸,把 .cur 框移到目前唸到的詞(對齊實際發音);無時間軸則整句淡底即可
      var el = document.getElementById('artS' + n);
      var tm = window.ARTICLE_TIMINGS && window.ARTICLE_TIMINGS[sentSeq[n].text];
      if (window.ttsIsG && window.ttsIsG()) tm = null;   // Premium 自然語音(Google)沒有 VOICEVOX 的逐詞時間軸 → 整句淡底
      var aws = el ? el.querySelectorAll('.aw') : [];
      var useWord = tm && aws.length === tm.length;
      if (!useWord && el) el.classList.add('flat');   // 無逐詞時間軸 → 整句淡底(有指示、不會誤導)
      var wi = 0, lastWi = -1;
      au.ontimeupdate = function () {
        if (pl.token !== myToken || !useWord) return;
        var ct = au.currentTime;
        while (wi < tm.length - 1 && ct >= tm[wi]) wi++;
        if (wi !== lastWi) {
          [].forEach.call(el.querySelectorAll('.aw.cur'), function (w) { w.classList.remove('cur'); });
          if (aws[wi]) aws[wi].classList.add('cur');
          lastWi = wi;
        }
      };
      au.onended = function () {
        if (pl.token !== myToken) return;
        if (aws[lastWi]) aws[lastWi].classList.remove('cur');
        // 播放模式(測試者回饋:像 Readle 的單句/重複):🔁=同句循環;單句=播完當句就停(再按▶重播當句)
        if (pl.repeat === 'one') { step(n); return; }   // 同句循環
        if (pl.single) { pl.playing = false; pl.audio = null; setBtn(); return; }
        step(n + 1);
      };
      au.play().catch(function () { if (pl.token === myToken) step(n + 1); });
    }
    pl.playing = true; setBtn(); step(i);
  }
  function togglePlay() {
    if (!sentSeq.length) return;
    if (pl.playing && pl.audio) { pl.audio.pause(); pl.playing = false; setBtn(); msState('paused'); return; }
    if (!pl.playing && pl.audio && pl.idx >= 0) { pl.audio.play(); pl.playing = true; setBtn(); msState('playing'); return; }
    playFrom(pl.idx >= 0 ? pl.idx : 0);
  }
  function stopPlay() { pl.token++; if (pl.audio) { try { pl.audio.pause(); pl.audio.src = ''; } catch (e) {} pl.audio = null; } pl.playing = false; setBtn(); msState('none'); }
  function setBtn() {
    var b = document.getElementById('artPlayBtn'); if (b) b.textContent = pl.playing ? '❚❚' : '▶';
    // 單句 icon 跟主播放鈕同步:正在播的那句顯示 ⏸,其他都是 ▶(使用者回饋:只有下排會切換)
    var sps = document.querySelectorAll('.art-sp');
    for (var i = 0; i < sps.length; i++) sps[i].textContent = (pl.playing && i === pl.idx) ? '❚❚' : '▶';
  }
  // 點句子旁的播放鈕:同句=暫停/續播;異句=從那句開始播
  function spTap(i) {
    if (pl.idx === i && pl.audio) { togglePlay(); return; }
    playFrom(i);
  }
  // 速度 −/＋ 步進(取代原本「點一下循環」,不用點一整圈才回到最慢)。記住選擇。
  function stepRate(dir) {
    var i = RATES.indexOf(pl.rate);
    if (i < 0) { i = 0; for (var k = 1; k < RATES.length; k++) if (Math.abs(RATES[k] - pl.rate) < Math.abs(RATES[i] - pl.rate)) i = k; }
    i = Math.max(0, Math.min(RATES.length - 1, i + dir));
    pl.rate = RATES[i];
    var b = document.getElementById('artRate'); if (b) b.textContent = pl.rate.toFixed(2).replace(/0$/, '') + '×';
    try { localStorage.setItem('art_rate', pl.rate); } catch (e) {}
    if (pl.audio) pl.audio.playbackRate = pl.rate;
  }
  // 播放模式切換:🔁 重複當句 / 單句播完即停(互斥:開一個關另一個)
  // 循環模式三段切換:關 → 這一句循環 → 整篇循環(使用者要求:工作時一直重聽整篇)
  function toggleRepeat() {
    pl.repeat = pl.repeat === 'one' ? 'all' : (pl.repeat === 'all' ? false : 'one');
    if (pl.repeat) pl.single = false;
    try { localStorage.setItem('art_repeat', pl.repeat || ''); } catch (e) {}
    setModeBtns();
  }
  function toggleSingle() {
    pl.single = !pl.single; if (pl.single) pl.repeat = false;
    try { localStorage.setItem('art_repeat', ''); } catch (e) {}
    setModeBtns();
  }
  function setModeBtns() {
    var r = document.getElementById('artRepBtn'), s = document.getElementById('artSingleBtn');
    if (r) {
      r.classList.toggle('on', !!pl.repeat);
      r.innerHTML = pl.repeat === 'all'
        ? '<span style="font-size:12px;font-weight:800">↻ ' + enOr('全篇', 'All') + '</span>'
        : (pl.repeat === 'one' ? '<span style="font-size:12px;font-weight:800">↻ 1</span>' : '↻');
      r.title = pl.repeat === 'all' ? enOr('整篇循環播放中(再按關閉)', 'Looping whole article — tap to turn off')
        : (pl.repeat === 'one' ? enOr('這一句循環中(再按改成整篇循環)', 'Repeating this line — tap for whole-article loop')
        : enOr('循環播放:這一句 → 整篇', 'Loop: one line → whole article'));
    }
    if (s) s.classList.toggle('on', !!pl.single);
  }
  // 單字/測驗單點發音(用預錄)
  function say(t) { if (hasTts(t) && typeof speak === 'function') speak(t); }

  function gd(btn, id) {
    var body = btn.nextElementSibling; var hidden = body.classList.toggle('art-hidden');
    // 詳解檔是延後載入的(app.html 大型資料檔載入器):還沒到就先載,載完再把內容填進已展開的區塊
    if (!hidden && !body.innerHTML && !(window.GRAMMAR_DETAIL && window.GRAMMAR_DETAIL[id]) && window.ensureGrammarDetail) {
      window.ensureGrammarDetail(String(id).split('-')[0]).then(function () {   // 詳解每級一檔,依 id 的級別載
        if (body.classList.contains('art-hidden') || body.innerHTML) return;   // 使用者已收合/內容已填 → 不動
        var d = window.gdFor ? window.gdFor(id) : (window.GRAMMAR_DETAIL && window.GRAMMAR_DETAIL[id]);
        if (!d) return;
        var inner2 = (typeof grammarDetailHTML === 'function') ? grammarDetailHTML(d) : d;
        body.innerHTML = '<div class="gd-body" style="display:block;margin-top:10px">' + inner2 + '</div>';
      });
    }
    if (!hidden && !body.innerHTML && window.GRAMMAR_DETAIL && window.GRAMMAR_DETAIL[id]) {
      var _gd = window.gdFor ? window.gdFor(id) : window.GRAMMAR_DETAIL[id];   // 外語優先給翻譯版(app.html gdFor)
      var inner = (typeof grammarDetailHTML === 'function') ? grammarDetailHTML(_gd) : _gd;
      body.innerHTML = '<div class="gd-body" style="display:block;margin-top:10px">' + inner + '</div>';
    }
    btn.textContent = hidden ? '' + enOr('看完整詳解', 'Full explanation') + ' ▾' : enOr('收合', 'Hide') + ' ▴';
  }
  function done() { if (curBase) markRead(curBase); }

  return {
    filter: filter, toggleHideRead: toggleHideRead,
    open: open, close: close, read: read, switchLv: switchLv, tab: tab, entryCardHtml: entryCardHtml,
    toggleFuri: toggleFuri, toggleZh: toggleZh, toggleRomaji: toggleRomaji, cycleFs: cycleFs,
    playFrom: playFrom, togglePlay: togglePlay, stepRate: stepRate, say: say, spTap: spTap, togglePos: togglePos,
    toggleRepeat: toggleRepeat, toggleSingle: toggleSingle, toggleRadio: toggleRadio,
    answer: answer, quizNext: quizNext, gd: gd, done: done
  };
})();
