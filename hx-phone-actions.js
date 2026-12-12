/* HX_OK */
(function () {
  'use strict';
  console.log('[HX-PH] build 1');

  const JOB = 'hx_ph_job', ALIVE = 'hx_ph_alive';

  // =====================================================================
  // جهة واتساب ويب: تستقبل رقمًا وتفتح محادثته في نفس التبويب
  // =====================================================================
  if (location.host === 'web.whatsapp.com') {
    setInterval(() => GM_setValue(ALIVE, Date.now()), 2000);
    GM_setValue(ALIVE, Date.now());

    const handle = job => {
      if (!job || !job.url || Date.now() - job.ts > 15000) return;
      GM_deleteValue(JOB);            // نحذف المهمة أولًا حتى لا تتكرر بعد إعادة التحميل
      location.href = job.url;
    };
    GM_addValueChangeListener(JOB, (n, o, v, remote) => { if (remote) handle(v); });
    handle(GM_getValue(JOB, null));
    return;
  }

  // =====================================================================
  // جهة لوحة hi-express: النقر على رقم الزبون يظهر أيقونتين
  // =====================================================================
  // 'sip:' أو 'tel:'  (يجب أن يكون MicroSIP هو البرنامج الافتراضي لهذا النوع من الروابط)
  const CALL_SCHEME = 'sip:';

  const toEn = s => (s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

  function toast(msg, ok = true, ms = 3500) {
    if (!document.body) return;
    const t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;bottom:30px;left:50%;transform:translateX(-50%);z-index:999999;' +
      'padding:10px 20px;border-radius:8px;color:#fff;font:14px sans-serif;max-width:90%;text-align:center;white-space:pre-line;' +
      'background:' + (ok ? '#25a37b' : '#d9534f');
    document.body.appendChild(t);
    setTimeout(() => t.remove(), ms);
  }

  const reviewDialog = el => {
    const d = el.closest && el.closest('[role="dialog"]');
    return d && d.textContent.includes('مراجعة الحالة') ? d : null;
  };

  // رقم هاتف عراقي فقط: 07xxxxxxxxx أو 0xxxxxxxxx أو +964... أو 00964...
  // (لا نقبل 964 بدون + حتى لا نخلط بينه وبين أرقام الطلبات)
  const PHONE_RE = /^(?:0\d{9,10}|(?:\+|00)964\d{9,10})$/;

  function phoneOf(el) {
    for (let i = 0; i < 3 && el && el !== document.body; i++, el = el.parentElement) {
      const t = toEn(el.textContent).replace(/\s+/g, '');
      if (t.length <= 16 && PHONE_RE.test(t)) return t;
    }
    return null;
  }

  function intl(p) {                       // 9647xxxxxxxxx
    let d = p.replace(/\D/g, '');
    if (d.startsWith('00')) d = d.slice(2);
    if (d.startsWith('964')) return d;
    if (d.startsWith('0')) return '964' + d.slice(1);
    return d;
  }
  const local = p => '0' + intl(p).slice(3);   // 07xxxxxxxxx

  function openWhatsApp(p) {
    const url = 'https://web.whatsapp.com/send?phone=' + intl(p);
    const alive = Date.now() - GM_getValue(ALIVE, 0) < 6000;
    if (alive) {
      GM_setValue(JOB, { id: Date.now() + '', url, ts: Date.now() });
      toast('أُرسل الرقم إلى تبويب واتساب، انتقل إليه');
    } else {
      GM_openInTab(url, { active: true });
      toast('جاري فتح واتساب...');
    }
  }

  function callNumber(p) {
    const a = document.createElement('a');
    a.href = CALL_SCHEME + local(p);
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('جاري الاتصال: ' + local(p));
  }

  // ===== النافذة الصغيرة (أيقونتان) =====
  let pop = null;
  function closePop() { if (pop) { pop.remove(); pop = null; } }

  function mkIcon(emoji, bg, title, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = emoji;
    b.title = title;
    b.style.cssText = 'width:40px;height:40px;border-radius:50%;border:0;cursor:pointer;font-size:20px;' +
      'line-height:40px;padding:0;color:#fff;box-shadow:0 2px 6px rgba(0,0,0,.3);background:' + bg;
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); closePop(); onClick(); });
    return b;
  }

  function showPop(x, y, phone) {
    closePop();
    pop = document.createElement('div');
    pop.style.cssText = 'position:fixed;z-index:1000000;display:flex;gap:8px;padding:6px 8px;' +
      'background:#fff;border:1px solid #ddd;border-radius:24px;box-shadow:0 4px 14px rgba(0,0,0,.3);';
    pop.appendChild(mkIcon('💬', '#25D366', 'واتساب: ' + local(phone), () => openWhatsApp(phone)));
    pop.appendChild(mkIcon('📞', '#1c7ed6', 'اتصال (MicroSIP): ' + local(phone), () => callNumber(phone)));
    document.body.appendChild(pop);
    const r = pop.getBoundingClientRect();
    const left = Math.max(8, Math.min(x - r.width / 2, window.innerWidth - r.width - 8));
    const top = Math.max(8, Math.min(y + 14, window.innerHeight - r.height - 8));
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }

  document.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;     // Ctrl/Shift = السلوك الأصلي
    if (pop && pop.contains(e.target)) return;
    if (!reviewDialog(e.target)) return;
    const phone = phoneOf(e.target);
    if (!phone) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    showPop(e.clientX, e.clientY, phone);
  }, true);

  document.addEventListener('mousedown', e => { if (pop && !pop.contains(e.target)) closePop(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); }, true);
  window.addEventListener('scroll', closePop, true);
})();
