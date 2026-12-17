/* HX_OK */
(function () {
  'use strict';

  const W = unsafeWindow;
  if (W.__hxTicketTabLoaded) return;
  W.__hxTicketTabLoaded = true;

  const BASE_URL = 'https://admin.hi-express.co/orders/';
  const TICKETS_API = /(^|\/)tickets\?/;
  const VIEW_LABEL = 'عرض التذكرة';
  const ticketOrders = new Map();

  function collect(json) {
    try {
      const list = json && Array.isArray(json.data) ? json.data : null;
      if (!list) return;
      for (const item of list) {
        if (item && item.id != null && item.order_id != null) {
          ticketOrders.set(String(item.id), String(item.order_id));
        }
      }
    } catch (e) {}
  }

  const XP = W.XMLHttpRequest.prototype;
  const origOpen = XP.open;
  XP.open = function (method, url) {
    try { this.__ttUrl = String(url); } catch (e) { this.__ttUrl = ''; }
    if (this.__ttUrl && TICKETS_API.test(this.__ttUrl)) {
      this.addEventListener('load', function () {
        try {
          const data = this.responseType === 'json' ? this.response : JSON.parse(this.responseText);
          collect(data);
        } catch (e) {}
      });
    }
    return origOpen.apply(this, arguments);
  };

  const origFetch = W.fetch;
  W.fetch = function (input) {
    const p = origFetch.apply(this, arguments);
    try {
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      if (TICKETS_API.test(url)) p.then(r => r.clone().json().then(collect).catch(() => {})).catch(() => {});
    } catch (e) {}
    return p;
  };

  function handle(e, isMiddle) {
    const btn = e.target && e.target.closest
      ? e.target.closest('button[aria-label="' + VIEW_LABEL + '"]') : null;
    if (!btn) return;
    if (!isMiddle && !(e.ctrlKey || e.metaKey)) return;
    const row = btn.closest('[role="row"]');
    const ticketId = row ? row.getAttribute('data-id') : null;
    if (!ticketId) return;
    const orderId = ticketOrders.get(String(ticketId));
    if (!orderId) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    W.open(BASE_URL + orderId + '?scrollto=' + ticketId, '_blank');
  }

  document.addEventListener('click', e => handle(e, false), true);
  document.addEventListener('auxclick', e => { if (e.button === 1) handle(e, true); }, true);
})();
