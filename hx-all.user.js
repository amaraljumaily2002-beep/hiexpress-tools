// ==UserScript==
// @name         HX All
// @namespace    hi-express
// @version      2.0
// @description  سكربت واحد يحمّل كل أدوات Hi-Express من GitHub
// @match        https://admin.hi-express.co/*
// @match        https://web.whatsapp.com/*
// @run-at       document-start
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_addValueChangeListener
// @grant        GM_removeValueChangeListener
// @grant        GM_openInTab
// @grant        GM_registerMenuCommand
// @grant        GM_setClipboard
// @grant        unsafeWindow
// @connect      raw.githubusercontent.com
// @connect      api.hi-express.co
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      api.ocr.space
// @connect      *
// @updateURL    https://raw.githubusercontent.com/amaraljumaily2002-beep/hiexpress-tools/main/hx-all.user.js
// @downloadURL  https://raw.githubusercontent.com/amaraljumaily2002-beep/hiexpress-tools/main/hx-all.user.js
// ==/UserScript==

(function () {
  'use strict';
  const BASE = 'https://raw.githubusercontent.com/amaraljumaily2002-beep/hiexpress-tools/main/';
  const IS_WA = location.host === 'web.whatsapp.com';

  function get(f) {
    return new Promise((res, rej) => GM_xmlhttpRequest({
      method: 'GET', url: BASE + f + '?t=' + Date.now(),
      headers: { 'Cache-Control': 'no-cache' }, timeout: 15000,
      onload: r => (r.status === 200 ? res(r.responseText) : rej(new Error('HTTP ' + r.status))),
      onerror: () => rej(new Error('NET')), ontimeout: () => rej(new Error('TIMEOUT'))
    }));
  }

  const NAMES = ['GM_xmlhttpRequest', 'GM_getValue', 'GM_setValue', 'GM_deleteValue',
    'GM_addValueChangeListener', 'GM_removeValueChangeListener', 'GM_openInTab',
    'GM_registerMenuCommand', 'GM_setClipboard', 'unsafeWindow', 'window', 'XMLHttpRequest', 'HX'];
  const compile = src => new Function(...NAMES, src);

  let ctl = GM_getValue('ctl2', null) || { modules: [], off: [] };
  const on = n => !(ctl.off || []).includes(n);

  function run(m, src) {
    const HX = { on: () => on(m.n) };
    try {
      compile(src)(GM_xmlhttpRequest, GM_getValue, GM_setValue, GM_deleteValue,
        GM_addValueChangeListener, GM_removeValueChangeListener, GM_openInTab,
        GM_registerMenuCommand, GM_setClipboard, unsafeWindow, unsafeWindow,
        unsafeWindow.XMLHttpRequest, HX);
    } catch (e) { console.error('[HX All]', m.n, e); }
  }

  function ready(cb) {
    if (document.readyState === 'complete') cb();
    else window.addEventListener('load', cb);
  }

  const started = {};

  function launch(m, src) {
    if (started[m.n] || !on(m.n)) return;
    started[m.n] = true;
    m.early ? run(m, src) : ready(() => run(m, src));
  }

  function process(m) {
    if (IS_WA && !m.wa) return;
    const CK = 'code_' + m.n;
    const cached = GM_getValue(CK, '');
    if (cached) launch(m, cached);

    get(m.f).then(src => {
      try { compile(src); }
      catch (e) { console.error('[HX All] خطأ في', m.f, e); return; }
      if (src !== cached) GM_setValue(CK, src);
      if (!cached) launch(m, src);
    }).catch(() => {});
  }

  // نشغّل فوراً من النسخة المخزّنة، ثم نحدّث
  (ctl.modules || []).forEach(process);

  function refreshCtl() {
    return get('control.json').then(t => {
      const j = JSON.parse(t);
      ctl = j;
      GM_setValue('ctl2', j);
      (j.modules || []).forEach(m => { if (!started[m.n]) process(m); });
    }).catch(() => {});
  }

  refreshCtl();
  setInterval(refreshCtl, 60000);
  console.log('[HX All] 2.0');
})();
