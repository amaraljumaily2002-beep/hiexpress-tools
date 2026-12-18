// ==UserScript==
// @name         HX All
// @namespace    hi-express
// @version      2.2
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
// @connect      hi-express.s3.eu-central-1.amazonaws.com
// @connect      amazonaws.com
// @connect      *
// @require      https://raw.githubusercontent.com/amaraljumaily2002-beep/hiexpress-tools/main/hx-whatsapp.user.js
// @updateURL    https://raw.githubusercontent.com/amaraljumaily2002-beep/hiexpress-tools/main/hx-all.user.js
// @downloadURL  https://raw.githubusercontent.com/amaraljumaily2002-beep/hiexpress-tools/main/hx-all.user.js
// ==/UserScript==

(function () {
  'use strict';
  // واتساب ويب يمنع eval، ووحدته تُحمَّل عبر @require أعلاه، فلا نشغّل شيئاً هنا
  if (location.host === 'web.whatsapp.com') { console.log('[HX All] 2.2 (wa)'); return; }

  const BASE = 'https://raw.githubusercontent.com/amaraljumaily2002-beep/hiexpress-tools/main/';

  const MODULES = [
    { n: 'call',            f: 'call.js',              early: true },
    { n: 'copy',            f: 'copy.js',              early: true },
    { n: 'paste',           f: 'paste.js',             early: true },
    { n: 'ticket',          f: 'ticket.js',            early: true },
    { n: 'ticketTab',       f: 'ticketTab.js',         early: true },
    { n: 'notify',          f: 'notify-bg.js',         early: true },
    { n: 'pasteImage',      f: 'hx-paste-image.js' },
    { n: 'reject',          f: 'reject-logger.js' },
    { n: 'agentComplaints', f: 'agent-complaints.js' },
    { n: 'ocr',             f: 'ocr.user.js' }
  ];

  function get(f) {
    return new Promise((res, rej) => GM_xmlhttpRequest({
      method: 'GET', url: BASE + f + '?t=' + Date.now(),
      headers: { 'Cache-Control': 'no-cache' }, timeout: 15000,
      onload: r => (r.status === 200 ? res(r.responseText) : rej(new Error('HTTP ' + r.status))),
      onerror: () => rej(new Error('NET')), ontimeout: () => rej(new Error('TIMEOUT'))
    }));
  }

  let ctl = GM_getValue('ctl', {}) || {};
  const on = n => ctl[n] !== false;
  const refreshCtl = () => get('control.json')
    .then(t => { ctl = JSON.parse(t); GM_setValue('ctl', ctl); }).catch(() => {});

  const NAMES = ['GM_xmlhttpRequest', 'GM_getValue', 'GM_setValue', 'GM_deleteValue',
    'GM_addValueChangeListener', 'GM_removeValueChangeListener', 'GM_openInTab',
    'GM_registerMenuCommand', 'GM_setClipboard', 'unsafeWindow', 'window', 'XMLHttpRequest', 'HX'];
  const compile = src => new Function(...NAMES, src);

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

  const ctlReady = refreshCtl();

  MODULES.forEach(m => {
    const CK = 'code_' + m.n;
    const cached = GM_getValue(CK, '');
    const start = src => { if (on(m.n)) (m.early ? run(m, src) : ready(() => run(m, src))); };

    if (cached) start(cached);

    Promise.all([ctlReady, get(m.f).catch(() => null)]).then(([, src]) => {
      if (!src) return;
      try { compile(src); }
      catch (e) { console.error('[HX All] خطأ في', m.f, e); return; }
      if (src !== cached) {
        GM_setValue(CK, src);
        if (!cached) start(src);
      }
    });
  });

  setInterval(refreshCtl, 60000);
  console.log('[HX All] 2.2');
})();
