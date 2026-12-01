// pick-submit.js — 做題規則共用(Mia):點選項只是「選取」,按「送出」才判對錯。
// 用法:選項 onclick="PickSubmit.pick(this,function(b){ 原本的判題(…) })",選項容器後面接 PickSubmit.btnHtml()。
// 判題函式完全不用改;已判過(選項 disabled)就不會再進來。2026-11-30 闖關小測/刷題/文法/敬語/聽力/閱讀統一用這支。
(function () {
  function label() {
    try { if (typeof I18n !== 'undefined' && I18n.t) { var s = I18n.t('ty_submit'); if (s && s !== 'ty_submit') return s; } } catch (e) {}
    return '送出';
  }
  function css() {
    if (document.getElementById('pickSubmitCss')) return;
    var s = document.createElement('style'); s.id = 'pickSubmitCss';
    s.textContent = '.ps-sel{border-color:var(--ac)!important;box-shadow:0 0 0 2px var(--ac) inset!important;font-weight:700}'
      + '.ps-submit{display:block;width:100%;margin-top:14px;padding:14px;border:0;border-radius:12px;background:var(--ac);color:#fff;font:inherit;font-size:16px;font-weight:700;cursor:pointer}'
      + '.ps-submit:disabled{opacity:.4;cursor:default}.ps-submit:active{transform:scale(.985)}';
    document.head.appendChild(s);
  }
  function btnHtml() { css(); return '<button type="button" class="ps-submit" disabled>' + label() + '</button>'; }
  function pick(btn, fn) {
    if (!btn || btn.disabled) return;
    css();
    var box = btn.parentNode;
    for (var i = 0; i < box.children.length; i++) box.children[i].classList.remove('ps-sel');
    btn.classList.add('ps-sel');
    var sb = box.nextElementSibling;
    if (!sb || !sb.classList || !sb.classList.contains('ps-submit')) {
      sb = document.createElement('button'); sb.type = 'button'; sb.className = 'ps-submit'; sb.textContent = label();
      box.insertAdjacentElement('afterend', sb);
    }
    sb.disabled = false;
    sb.onclick = function () {
      if (sb.parentNode) sb.parentNode.removeChild(sb);
      btn.classList.remove('ps-sel');
      fn(btn);
    };
  }
  window.PickSubmit = { pick: pick, btnHtml: btnHtml };
})();
