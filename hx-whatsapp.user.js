/* HX_OK */
if (location.host !== 'web.whatsapp.com' && location.host !== 'admin.hi-express.co') { throw 0; }
(function () {
  'use strict';
  console.log('[HX-WA] build 6');

  if (location.host === 'web.whatsapp.com') { hxWhatsApp(); return; }

  const W = unsafeWindow;
  const clean = s => (s || '').replace(/\s+/g, ' ').trim();
  const log = (...a) => console.log('[HX-WA]', ...a);
  const waNorm = s => clean(s).normalize('NFC');
  const ck = s => waNorm(s).toLowerCase();

  // استثناءات اختيارية (اسم العميل -> اسم الكروب). يمكن تركها فارغة
  const WA_EXCEPTIONS = {};
  const WA_JOB_KEY = 'hx_wa_job', WA_ALIVE_KEY = 'hx_wa_alive', WA_MAP_KEY = 'hx_wa_map';
  const waMap = () => Object.assign({}, WA_EXCEPTIONS, GM_getValue(WA_MAP_KEY, {}));

  // ---------- التقاط التوكن ومعرّفات الطلبات ----------
  let AUTH = null;
  const idMap = {};

  function scan(o, depth) {
    depth = depth || 0;
    if (!o || typeof o !== 'object' || depth > 8) return;
    if (Array.isArray(o)) { o.forEach(x => scan(x, depth + 1)); return; }
    if (o.order_identifier) {
      if (o.id && String(o.id).length >= 5) idMap[o.order_identifier] = o.id;
      if (o.order_id) idMap[o.order_identifier] = o.order_id;
    }
    for (const k in o) scan(o[k], depth + 1);
  }

  const XP = W.XMLHttpRequest.prototype;
  const _open = XP.open, _setH = XP.setRequestHeader;
  XP.open = function (m, u) {
    this._hxUrl = String(u || '');
    this.addEventListener('load', () => {
      try {
        if (/api\.hi-express\.co/.test(this._hxUrl) && this.responseType !== 'blob' && this.responseType !== 'arraybuffer') {
          scan(this.responseType === 'json' ? this.response : JSON.parse(this.responseText));
        }
      } catch (e) {}
    });
    return _open.apply(this, arguments);
  };
  XP.setRequestHeader = function (k, v) {
    if (/^authorization$/i.test(k) && v) AUTH = v;
    return _setH.apply(this, arguments);
  };

  const _fetch = W.fetch;
  W.fetch = function (input, init) {
    try {
      const h = (init && init.headers) || (input && input.headers);
      if (h) {
        const a = typeof h.get === 'function' ? h.get('Authorization') : (h.Authorization || h.authorization);
        if (a) AUTH = a;
      }
    } catch (e) {}
    const p = _fetch.apply(this, arguments);
    try {
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      if (/api\.hi-express\.co/.test(url)) p.then(r => r.clone().json().then(scan).catch(() => {})).catch(() => {});
    } catch (e) {}
    return p;
  };

  function findToken() {
    if (AUTH) return AUTH;
    try {
      for (const store of [W.localStorage, W.sessionStorage]) {
        for (let i = 0; i < store.length; i++) {
          const v = store.getItem(store.key(i)) || '';
          const m = v.match(/eyJ[\w-]+\.[\w-]+\.[\w-]+/);
          if (m) return 'Bearer ' + m[0];
          if (/token/i.test(store.key(i)) && v.length > 20 && v.length < 3000) return 'Bearer ' + v.replace(/^"|"$/g, '');
        }
      }
    } catch (e) {}
    return null;
  }

  // ---------- قراءة الواجهة ----------
  function getValue(root, label) {
    for (const el of root.querySelectorAll('p, span, div, td, th, label')) {
      if (el.children.length === 0 && clean(el.textContent).replace(/[:：]$/, '') === label) {
        let sib = el.nextElementSibling;
        if (!sib && el.parentElement) sib = el.parentElement.nextElementSibling;
        if (sib) return clean(sib.textContent);
      }
    }
    return '';
  }
  const currentBtn = d => [...d.querySelectorAll('button')].find(b => /^[A-Z0-9]{3}\d{10,}$/.test(clean(b.textContent)));
  const getBgh = d => { const b = currentBtn(d); return b ? clean(b.textContent) : ''; };
  const getReason = d => getValue(d, 'السبب') || getValue(d, 'الحالة المبلغ عنها');

  function fiberOrderId(dialog) {
    const btn = currentBtn(dialog);
    if (!btn) return null;
    const key = Object.keys(btn).find(k => k.startsWith('__reactFiber$'));
    let f = key && btn[key], d = 0;
    while (f && d < 40) {
      const p = f.memoizedProps || {};
      for (const k in p) {
        const v = p[k];
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          if (v.order_id) return String(v.order_id);
          if (v.order && v.order.id) return String(v.order.id);
        }
      }
      if (p.orderId) return String(p.orderId);
      if (p.order_id) return String(p.order_id);
      f = f.return; d++;
    }
    return null;
  }

  function currentImgSrc(dialog) {
    const imgs = [...dialog.querySelectorAll('img')];
    const i = imgs.find(x => /amazonaws\.com/.test(x.src)) || imgs.sort((a, b) => b.naturalWidth - a.naturalWidth)[0];
    return i ? i.src : '';
  }

  // ---------- جلب الطلب والصورة ----------
  function gmGetJson(url, token) {
    return new Promise((resolve, reject) => {
      const headers = { Accept: 'application/json' };
      if (token) headers.Authorization = token;
      GM_xmlhttpRequest({
        method: 'GET', url, headers, withCredentials: true,
        onload: r => {
          if (r.status !== 200) return reject(new Error('HTTP' + r.status));
          try { resolve(JSON.parse(r.responseText)); } catch (e) { reject(new Error('JSON')); }
        },
        onerror: () => reject(new Error('NET'))
      });
    });
  }
  async function fetchOrder(id) {
    const j = await gmGetJson('https://api.hi-express.co/api/v2/order/' + id, findToken());
    return j && j.data && j.data[0];
  }

  async function getOrder(dialog, bgh) {
    const id = idMap[bgh] || fiberOrderId(dialog);
    if (!id) throw new Error('NOID');
    let o = await fetchOrder(id);
    if (!o) throw new Error('NODATA');
    if (o.order_identifier !== bgh) {
      const id2 = fiberOrderId(dialog);
      o = id2 && String(id2) !== String(id) ? await fetchOrder(id2) : null;
      if (!o || o.order_identifier !== bgh) throw new Error('MISMATCH');
    }
    return o;
  }

  const fmtMoney = n => Number(n || 0).toLocaleString('en-US') + ' د.ع';
  function formatOrder(o) {
    const L = [];
    if (o.order_identifier)  L.push(o.order_identifier);
    if (o.client_identifier) L.push(o.client_identifier);
    L.push('');
    L.push('الزبــــــــــون :');
    if (o.customer_name)   L.push(o.customer_name);
    if (o.customer_phone1) L.push(o.customer_phone1);
    if (o.customer_phone2) L.push(o.customer_phone2);
    L.push('');
    L.push('معلومات التوصيل');
    if (o.center_name) L.push('المركز: ' + o.center_name);
    const area = [o.governance_name, o.city_name].filter(Boolean).join(' / ');
    if (area) L.push('العنوان: ' + area);
    if (o.delivery_address) L.push(o.delivery_address);
    L.push('');
    L.push('قيمة الطلب: ' + fmtMoney(o.order_value));
    return L.join('\n');
  }

  function imageDataUrl(src) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET', url: src, responseType: 'blob',
        onload: r => {
          if (r.status !== 200) return reject(new Error('HTTP ' + r.status));
          const u = URL.createObjectURL(r.response);
          const img = new Image();
          img.onload = () => {
            const c = document.createElement('canvas');
            c.width = img.naturalWidth; c.height = img.naturalHeight;
            c.getContext('2d').drawImage(img, 0, 0);
            const d = c.toDataURL('image/png');
            URL.revokeObjectURL(u);
            resolve(d);
          };
          img.onerror = () => reject(new Error('img load'));
          img.src = u;
        },
        onerror: reject
      });
    });
  }

  // ---------- واجهة ----------
  function toast(msg, ok = true) {
    const t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;bottom:30px;left:50%;transform:translateX(-50%);z-index:999999;' +
      'padding:10px 20px;border-radius:8px;color:#fff;font:14px sans-serif;max-width:90%;text-align:center;white-space:pre-line;' +
      'background:' + (ok ? '#25a37b' : '#d9534f');
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  function errMsg(e) {
    const m = (e && e.message) || String(e);
    if (m === 'NOID') return 'لم أجد معرّف الطلب';
    if (m === 'NODATA') return 'فشل جلب بيانات الطلب';
    if (m === 'MISMATCH') return 'البيانات لا تطابق الطلب الظاهر، أعد الضغط';
    if (/^HTTP/.test(m)) return 'رفض الخادم (' + m + ')';
    return 'خطأ: ' + m;
  }

  function forgetClient(dialog) {
    const client = waNorm(getValue(dialog, 'العميل'));
    if (!client) return toast('لم أجد اسم العميل', false);
    const m = GM_getValue(WA_MAP_KEY, {});
    delete m[ck(client)];
    GM_setValue(WA_MAP_KEY, m);
    toast('تم نسيان كروب "' + client + '". سيُسأل عنه في المرة القادمة');
  }

  let sending = false;
  async function sendToWhatsApp(dialog) {
    if (sending) return toast('جاري التجهيز...', false);
    sending = true;
    try {
      const bgh = getBgh(dialog);
      if (!bgh) return toast('لم أجد رقم الطلب', false);
      const client = waNorm(getValue(dialog, 'العميل'));
      if (!client) return toast('لم أجد اسم العميل في المراجعة', false);
      const reason = getReason(dialog);
      const src = currentImgSrc(dialog);

      const o = await getOrder(dialog, bgh);
      if (getBgh(dialog) !== bgh) throw new Error('تغيّر الطلب الظاهر، أعد الضغط');
      const text = formatOrder(o) + (reason ? '\n\n' + reason : '');

      let img = null;
      if (src) { try { img = await imageDataUrl(src); } catch (e) { log('الصورة:', e.message); } }

      const group = waMap()[ck(client)] || '';
      GM_setValue(WA_JOB_KEY, { id: Date.now() + '-' + bgh, client, group, text, img, bgh, ts: Date.now() });

      const alive = Date.now() - GM_getValue(WA_ALIVE_KEY, 0) < 6000;
      if (alive) toast('أُرسل إلى تبويب واتساب، انتقل إليه ← ' + (group || client));
      else toast('لا يوجد تبويب واتساب نشط.\nحدّث (F5) تبويب واتساب المفتوح وسيُنفَّذ تلقائيًا', false);
    } catch (e) { log(e); toast(errMsg(e), false); }
    finally { sending = false; }
  }

  // نفس الشريط المشترك مع بقية السكربتات
  function getBar(dialog) {
    let bar = dialog.querySelector('[data-hx-bar]');
    if (bar) return bar;
    bar = document.createElement('div');
    bar.setAttribute('data-hx-bar', '1');
    bar.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:center;gap:8px;padding:4px 16px;direction:rtl;';
    const content = dialog.querySelector('.MuiDialogContent-root, [class*="DialogContent"]');
    if (content) content.prepend(bar);
    else if (dialog.firstElementChild) dialog.firstElementChild.appendChild(bar);
    else return null;
    return bar;
  }

  function inject() {
    if (!document.body) return;
    document.querySelectorAll('[role="dialog"]').forEach(dialog => {
      if (!dialog.textContent.includes('مراجعة الحالة')) return;
      const bar = getBar(dialog);
      if (!bar || bar.querySelector('button[data-hx-wa]')) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = '💬 عميل واتساب';
      b.title = 'كليك يمين: نسيان كروب هذا العميل';
      b.setAttribute('data-hx-wa', '1');
      b.style.cssText = 'margin:4px 0;padding:8px 14px;border:0;border-radius:6px;cursor:pointer;' +
        'color:#fff;font-size:14px;background:#1ea952;order:5';
      b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); sendToWhatsApp(dialog); });
      b.addEventListener('contextmenu', e => { e.preventDefault(); forgetClient(dialog); });
      bar.appendChild(b);
    });
  }

  let timer;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(inject, 200); })
    .observe(document.documentElement, { childList: true, subtree: true });

  // =====================================================================
  function hxWhatsApp() {
    const KEY = 'hx_wa_job', ALIVE = 'hx_wa_alive', MAP_KEY = 'hx_wa_map';
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const norm = s => (s || '').replace(/\s+/g, ' ').trim().normalize('NFC');
    const visible = el => !!(el && el.getClientRects().length);
    let busy = false, lastId = null;

    setTimeout(() => toast('HX-WA build 6 ✓', true, 2500), 1500);
    setInterval(() => GM_setValue(ALIVE, Date.now()), 2000);
    GM_setValue(ALIVE, Date.now());

    function toast(msg, ok = true, ms = 6000) {
      if (!document.body) return;
      const t = document.createElement('div');
      t.setAttribute('data-hx-toast', '1');
      t.textContent = msg;
      t.style.cssText = 'position:fixed;top:80px;left:50%;transform:translateX(-50%);z-index:999999;' +
        'padding:10px 20px;border-radius:8px;color:#fff;font:14px sans-serif;max-width:90%;text-align:center;white-space:pre-line;' +
        'background:' + (ok ? '#1ea952' : '#d9534f');
      document.body.appendChild(t);
      setTimeout(() => t.remove(), ms);
    }

    async function waitFor(fn, ms) {
      const end = Date.now() + (ms || 15000);
      while (Date.now() < end) { const r = fn(); if (r) return r; await sleep(150); }
      return null;
    }

    function searchBox() {
      const sels = [
        '#side [contenteditable="true"]', '#side input',
        'input[aria-label*="بحث"]', 'input[aria-label*="Search"]',
        'input[placeholder*="البحث"]', 'input[placeholder*="Search"]',
        '[contenteditable="true"][aria-label*="بحث"]', '[contenteditable="true"][aria-label*="البحث"]',
        '[contenteditable="true"][aria-label*="Search"]', '[contenteditable="true"][data-tab="3"]',
        '[role="textbox"][aria-label*="بحث"]', '[role="textbox"][aria-label*="البحث"]', '[role="textbox"][aria-label*="Search"]'
      ];
      for (const s of sels) {
        const el = [...document.querySelectorAll(s)].find(e => visible(e) && !e.closest('footer') && !e.closest('#main'));
        if (el) return el;
      }
      const all = [...document.querySelectorAll('input[type="text"], input:not([type]), [contenteditable="true"]')]
        .filter(e => visible(e) && !e.closest('footer') && !e.closest('#main'));
      all.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
      return all.find(e => e.getBoundingClientRect().top < 250) || null;
    }

    function composer() {
      const direct = document.querySelector('#main footer div[contenteditable="true"]') ||
                     document.querySelector('footer div[contenteditable="true"]') ||
                     document.querySelector('[data-testid="conversation-compose-box-input"]');
      if (direct && visible(direct)) return direct;
      // احتياط: أي خانة كتابة ظاهرة أسفل الصفحة خارج القائمة الجانبية
      const list = [...document.querySelectorAll('[contenteditable="true"]')]
        .filter(e => visible(e) && !e.closest('#side') && e.getBoundingClientRect().top > window.innerHeight * 0.55);
      return list[list.length - 1] || null;
    }

    // مفتاح مطابقة مرن: يتجاهل المسافات والرموز وحالة الأحرف
    const keyOf = x => (x || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

    // هل اسم المجموعة ظاهر في ترويسة المحادثة المفتوحة (أعلى الصفحة وخارج القائمة الجانبية)؟
    function chatOpenWith(name) {
      const k = keyOf(name);
      if (!k) return false;
      return [...document.querySelectorAll('span, div, h1, h2')].some(e => {
        if (e.closest('#side') || e.closest('[data-hx-toast]')) return false;
        const r = e.getBoundingClientRect();
        if (!r.width || r.top < 0 || r.top > 150) return false;
        const t = keyOf(e.getAttribute('title') || e.textContent);
        return t.includes(k) && t.length <= k.length + 6;
      });
    }

    function click(el) {
      ['mousedown', 'mouseup', 'click'].forEach(t =>
        el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true })));
    }

    function setSearch(el, text) {
      click(el);
      el.focus();
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
        const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
        setter.call(el, text);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        document.execCommand('selectAll');
        document.execCommand('delete');
        if (text) document.execCommand('insertText', false, text);
      }
    }

    function pasteInto(el, o) {
      el.focus();
      const dt = new DataTransfer();
      if (o.text) dt.setData('text/plain', o.text);
      if (o.file) dt.items.add(o.file);
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    }

    function dataUrlToFile(url, name) {
      const parts = url.split(',');
      const mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/png';
      const bin = atob(parts[1]), arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new File([arr], name, { type: mime });
    }

    const JUNK = new Set(['الكل', 'غير مقروء', 'المفضلة', 'المجموعات', 'all', 'unread', 'favorites', 'groups', 'مكالمة صوتية']);
    function resultItems() {
      const root = document.querySelector('#side') || document.body;
      const out = [], seen = new Set();
      root.querySelectorAll('span[title], span[dir="auto"]').forEach(sp => {
        if (!visible(sp) || sp.closest('#main') || sp.closest('footer')) return;
        let el = sp;
        while (el.parentElement && el.parentElement.tagName === 'SPAN') el = el.parentElement;
        const t = norm(el.getAttribute('title') || el.textContent);
        if (!t || t.length > 120 || seen.has(t) || JUNK.has(t.toLowerCase())) return;
        seen.add(t);
        out.push({ title: t, el });
      });
      return out;
    }
    function resultTitles() { return resultItems().map(x => x.title); }

    async function getSearchBox() {
      const sb = await waitFor(searchBox, 60000);
      if (!sb) {
        console.log('[HX-WA] لم أجد مربع البحث. جرّب Inspect عليه وأرسل الـ HTML');
        throw new Error('لم أجد مربع البحث (هل سجّلت الدخول لواتساب؟)');
      }
      return sb;
    }

    async function openChat(name) {
      if (chatOpenWith(name)) return true;
      const sb = await getSearchBox();
      setSearch(sb, name);
      const hit = await waitFor(() => { const r = resultItems().find(x => x.title === name); return r && r.el; }, 10000);
      if (!hit) throw new Error('لم أجد مجموعة باسم "' + name + '" بالضبط');
      click(hit.closest('[role="listitem"], [role="row"], [role="gridcell"]') || hit);
      const ok = await waitFor(() => chatOpenWith(name), 8000);
      if (ok) return true;
      console.log('[HX-WA] تعذر التحقق من ترويسة المحادثة للاسم:', name);
      if (!composer()) throw new Error('لم تُفتح المجموعة الصحيحة');
      return false;   // فُتحت محادثة لكن لم نستطع التأكد من اسمها
    }

    function choose(list, client) {
      return new Promise(resolve => {
        const box = document.createElement('div');
        box.style.cssText = 'position:fixed;top:60px;left:50%;transform:translateX(-50%);z-index:999999;' +
          'background:#fff;color:#111;border:2px solid #1ea952;border-radius:10px;padding:12px 14px;' +
          'font:14px sans-serif;max-width:420px;direction:rtl;box-shadow:0 6px 20px rgba(0,0,0,.35)';
        const h = document.createElement('div');
        h.style.cssText = 'font-weight:bold;margin-bottom:8px';
        h.textContent = 'اختر كروب العميل: ' + client;
        box.appendChild(h);
        const done = v => { box.remove(); resolve(v); };
        list.slice(0, 8).forEach(t => {
          const b = document.createElement('button');
          b.textContent = t;
          b.style.cssText = 'display:block;width:100%;margin:4px 0;padding:7px 10px;border:1px solid #ccc;' +
            'border-radius:6px;background:#f5f5f5;cursor:pointer;text-align:right;font-size:14px';
          b.onclick = () => done(t);
          box.appendChild(b);
        });
        const x = document.createElement('button');
        x.textContent = 'إلغاء';
        x.style.cssText = 'margin-top:6px;padding:5px 12px;border:0;border-radius:6px;background:#eee;cursor:pointer';
        x.onclick = () => done(null);
        box.appendChild(x);
        document.body.appendChild(box);
      });
    }

    // يبحث ثم ينتظر ظهور نتيجة تحتوي النص فعلًا (لا يكتفي بوجود أي عنصر قديم)
    async function searchAndCollect(sb, q) {
      setSearch(sb, q);
      const low = q.toLowerCase();
      const ok = await waitFor(() => resultTitles().some(t => t.toLowerCase().includes(low)), 6000);
      if (ok) await sleep(800);
      return resultTitles();
    }

    function askQuery(client) {
      return new Promise(resolve => {
        const box = document.createElement('div');
        box.style.cssText = 'position:fixed;top:60px;left:50%;transform:translateX(-50%);z-index:999999;' +
          'background:#fff;color:#111;border:2px solid #1ea952;border-radius:10px;padding:12px 14px;' +
          'font:14px sans-serif;width:380px;direction:rtl;box-shadow:0 6px 20px rgba(0,0,0,.35)';
        const h = document.createElement('div');
        h.style.cssText = 'font-weight:bold;margin-bottom:8px;white-space:pre-line';
        h.textContent = 'لم أجد كروبًا يطابق: ' + client + '\nاكتب كلمة للبحث عنه:';
        const inp = document.createElement('input');
        inp.value = client;
        inp.style.cssText = 'width:100%;padding:7px;border:1px solid #ccc;border-radius:6px;font-size:14px;box-sizing:border-box;direction:rtl';
        const row = document.createElement('div');
        row.style.cssText = 'margin-top:8px;display:flex;gap:8px';
        const done = v => { box.remove(); resolve(v); };
        const ok = document.createElement('button');
        ok.textContent = 'بحث';
        ok.style.cssText = 'padding:6px 16px;border:0;border-radius:6px;background:#1ea952;color:#fff;cursor:pointer';
        ok.onclick = () => done(inp.value.trim());
        const no = document.createElement('button');
        no.textContent = 'إلغاء';
        no.style.cssText = 'padding:6px 14px;border:0;border-radius:6px;background:#eee;cursor:pointer';
        no.onclick = () => done(null);
        inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') done(inp.value.trim()); });
        row.appendChild(ok); row.appendChild(no);
        box.appendChild(h); box.appendChild(inp); box.appendChild(row);
        document.body.appendChild(box);
        inp.focus(); inp.select();
      });
    }

    async function resolveGroup(job) {
      if (job.group) return job.group;
      const sb = await getSearchBox();

      // نجرّب الاسم الكامل ثم كل جزء منه (مثل: Digital Think / Feel22)
      const queries = [job.client];
      job.client.split(/[\/|\\\-–,]+/).map(s => s.trim()).filter(s => s.length >= 3)
        .forEach(s => { if (!queries.includes(s)) queries.push(s); });

      let pick = null;
      for (const q of queries) {
        const titles = await searchAndCollect(sb, q);
        const cands = titles.filter(t => t.toLowerCase().includes(q.toLowerCase()));
        if (cands.length === 1) { pick = cands[0]; break; }
        if (cands.length > 1) { pick = await choose(cands, job.client); break; }
      }

      // لم نجد شيئًا: نسأل المستخدم عن كلمة بحث أخرى (مثلًا اسم العميل في واتساب يختلف عن النظام)
      if (!pick) {
        const term = await askQuery(job.client);
        if (!term) throw new Error('لم يُحدَّد كروب');
        const titles = await searchAndCollect(sb, term);
        const cands = titles.filter(t => t.toLowerCase().includes(term.toLowerCase()));
        if (cands.length === 1) pick = cands[0];
        else if (cands.length > 1 || titles.length) pick = await choose(cands.length ? cands : titles, job.client);
        else throw new Error('لا توجد نتائج للبحث عن "' + term + '"');
      }
      if (!pick) throw new Error('لم يُحدَّد كروب');

      const m = GM_getValue(MAP_KEY, {});
      m[job.client.toLowerCase()] = pick;
      GM_setValue(MAP_KEY, m);
      return pick;
    }

    async function run(job) {
      toast('جاري تجهيز: ' + (job.group || job.client));
      const group = await resolveGroup(job);
      const verified = await openChat(group);
      const c = await waitFor(composer, 10000);
      if (!c) throw new Error('لم أجد خانة الكتابة');

      if (job.img) {
        pasteInto(c, { file: dataUrlToFile(job.img, 'status-' + Date.now() + '.png') });
        const cap = await waitFor(() =>
          [...document.querySelectorAll('div[contenteditable="true"]')]
            .find(e => !e.closest('#side') && !e.closest('footer') && e.offsetParent), 10000);
        if (!cap) throw new Error('لم تظهر نافذة الصورة');
        pasteInto(cap, { text: job.text });
        await sleep(200);
        if (!cap.textContent.trim()) { cap.focus(); document.execCommand('insertText', false, job.text); }
        cap.focus();
      } else {
        pasteInto(c, { text: job.text });
        await sleep(200);
        if (!c.textContent.trim()) { c.focus(); document.execCommand('insertText', false, job.text); }
        c.focus();
      }
      if (verified) toast('✅ ' + job.bgh + ' جاهز. اضغط Enter للإرسال');
      else toast('⚠️ ' + job.bgh + ' جاهز، لكن تأكد أن المحادثة هي: ' + group + '\nثم اضغط Enter', false, 12000);
    }

    async function handle(job) {
      if (!job || busy || job.id === lastId) return;
      if (Date.now() - job.ts > 90000) return;
      busy = true; lastId = job.id;
      try { await run(job); GM_deleteValue(KEY); }
      catch (e) { toast('تعذر: ' + e.message, false, 10000); }
      finally { busy = false; }
    }

    GM_addValueChangeListener(KEY, (n, o, v, remote) => { if (remote) handle(v); });
    handle(GM_getValue(KEY, null));
  }
})();
