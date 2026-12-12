/* HX_OK */
(function () {
  'use strict';
  console.log('[HX-PH] build 2');

  const JOB = 'hx_ph_job', ACK = 'hx_ph_ack';

  // =====================================================================
  // جهة واتساب ويب: تستقبل رقمًا وتفتح محادثته في نفس النافذة المفتوحة
  // =====================================================================
  if (location.host === 'web.whatsapp.com') {
    let lastId = null;

    // نحاول فتح المحادثة داخل واتساب نفسه (بدون إعادة تحميل) عبر رابط wa.me
    // يرجع true إن التقط واتساب الرابط، و false إن لم يلتقطه
    function openInApp(phone) {
      const a = document.createElement('a');
      a.href = 'https://wa.me/' + phone;
      a.style.display = 'none';
      document.body.appendChild(a);
      let reached = false, wasPrevented = false;
      const h = e => {
        if (e.target !== a) return;
        reached = true;
        wasPrevented = e.defaultPrevented;
        if (!e.defaultPrevented) e.preventDefault();      // نمنع الانتقال إن لم يلتقطه واتساب
      };
      window.addEventListener('click', h);
      a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      window.removeEventListener('click', h);
      a.remove();
      return !reached || wasPrevented;
    }

    function handle(job) {
      if (!job || !job.phone || job.id === lastId) return;
      if (Date.now() - job.ts > 15000) return;
      lastId = job.id;
      GM_deleteValue(JOB);
      GM_setValue(ACK, job.id);                           // نخبر لوحة hi-express أننا استلمنا فورًا
      let ok = false;
      try { ok = openInApp(job.phone); } catch (e) { console.log('[HX-PH]', e); }
      if (!ok) location.href = 'https://web.whatsapp.com/send?phone=' + job.phone;   // احتياط
    }

    GM_addValueChangeListener(JOB, (n, o, v, remote) => { if (remote) handle(v); });
    handle(GM_getValue(JOB, null));
    return;
  }

  // =====================================================================
  // جهة لوحة hi-express: أيقونتان ثابتتان بجانب رقم الزبون
  // =====================================================================
  // 'sip:' أو 'tel:'  (يجب أن يكون MicroSIP هو البرنامج الافتراضي لهذا النوع من الروابط)
  const CALL_SCHEME = 'sip:';

  const toEn = s => (s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

  function toast(msg, ok = true, ms = 3000) {
    if (!document.body) return;
    const t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;bottom:30px;left:50%;transform:translateX(-50%);z-index:999999;' +
      'padding:10px 20px;border-radius:8px;color:#fff;font:14px sans-serif;max-width:90%;text-align:center;white-space:pre-line;' +
      'background:' + (ok ? '#25a37b' : '#d9534f');
    document.body.appendChild(t);
    setTimeout(() => t.remove(), ms);
  }

  // رقم هاتف عراقي فقط: 0xxxxxxxxx أو +964... أو 00964...
  // (لا نقبل 964 بدون + حتى لا نخلط بينه وبين أرقام الطلبات)
  const PHONE_RE = /^(?:0\d{9,10}|(?:\+|00)964\d{9,10})$/;
  const normPhone = el => toEn(el.textContent).replace(/\s+/g, '');

  function intl(p) {                       // 9647xxxxxxxxx
    let d = p.replace(/\D/g, '');
    if (d.startsWith('00')) d = d.slice(2);
    if (d.startsWith('964')) return d;
    if (d.startsWith('0')) return '964' + d.slice(1);
    return d;
  }
  const local = p => '0' + intl(p).slice(3);   // 07xxxxxxxxx

  function openWhatsApp(p) {
    const phone = intl(p);
    const id = Date.now() + '';
    let acked = false, timer = null, lid = null;

    lid = GM_addValueChangeListener(ACK, (n, o, v) => {
      if (v !== id || acked) return;
      acked = true;
      clearTimeout(timer);
      GM_removeValueChangeListener(lid);
      toast('تم إرسال الرقم إلى تبويب واتساب، انتقل إليه');
    });
    GM_setValue(JOB, { id, phone, ts: Date.now() });

    // إن لم يردّ أي تبويب واتساب مفتوح خلال ثانية، نفتح واحدًا جديدًا
    timer = setTimeout(() => {
      if (acked) return;
      GM_removeValueChangeListener(lid);
      GM_deleteValue(JOB);
      GM_openInTab('https://web.whatsapp.com/send?phone=' + phone, { active: true });
      toast('لا يوجد تبويب واتساب مفعّل، جاري فتح واحد جديد', false);
    }, 1000);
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

  function mkIcon(emoji, bg, title, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = emoji;
    b.title = title;
    b.style.cssText = 'width:22px;height:22px;border-radius:50%;border:0;cursor:pointer;font-size:12px;' +
      'line-height:22px;padding:0;color:#fff;background:' + bg;
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); onClick(); });
    return b;
  }

  function makeIcons(phoneEl) {
    const w = document.createElement('span');
    w.setAttribute('data-hx-ph', '1');
    w.style.cssText = 'display:inline-flex;gap:5px;margin:0 8px;vertical-align:middle;';
    w.appendChild(mkIcon('💬', '#25D366', 'واتساب', () => openWhatsApp(normPhone(phoneEl))));
    w.appendChild(mkIcon('📞', '#1c7ed6', 'اتصال (MicroSIP)', () => callNumber(normPhone(phoneEl))));
    return w;
  }

  function leafPhones(dlg) {
    return [...dlg.querySelectorAll('a, span, p, div, td')].filter(el =>
      el.children.length === 0 && !el.closest('[data-hx-ph]') &&
      el.textContent.length <= 20 && PHONE_RE.test(normPhone(el)));
  }

  function inject() {
    if (!document.body) return;
    document.querySelectorAll('[role="dialog"]').forEach(dlg => {
      if (!dlg.textContent.includes('مراجعة الحالة')) return;
      const phones = leafPhones(dlg);
      // نزيل الأيقونات التي لم يعد رقمها موجودًا (عند التنقل بين الطلبات)
      dlg.querySelectorAll('[data-hx-ph]').forEach(w => {
        const prev = w.previousElementSibling;
        if (!prev || !phones.includes(prev)) w.remove();
      });
      phones.forEach(el => {
        const nx = el.nextElementSibling;
        if (nx && nx.hasAttribute('data-hx-ph')) return;
        el.insertAdjacentElement('afterend', makeIcons(el));
      });
    });
  }

  let timer;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(inject, 150); })
    .observe(document.documentElement, { childList: true, subtree: true });
})();
