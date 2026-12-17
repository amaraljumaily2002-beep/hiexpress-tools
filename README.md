نظام سكربتاتي (Hi-Express):
- في Tampermonkey سكربت واحد فقط اسمه "HX All" (ملف hx-all.user.js).
- هو يحمّل الوحدات من مستودع GitHub: amaraljumaily2002-beep/hiexpress-tools (فرع main).
- الوحدات هي ملفات .js عادية بدون رأس ==UserScript==:
  call.js, copy.js, paste.js, ticket.js, ticketTab.js, notify-bg.js,
  hx-paste-image.js, hx-whatsapp.user.js, reject-logger.js, ocr.user.js
- الملفات التي يحمّلها المحمّل المطلوب أن يبدأ سطرها الأول بـ /* HX_OK */ (call, copy, paste, ticket, ticketTab).
- الوحدات تعمل داخل new Function وتستقبل: GM_xmlhttpRequest, GM_getValue, GM_setValue,
  GM_deleteValue, GM_addValueChangeListener, GM_removeValueChangeListener, GM_openInTab,
  GM_registerMenuCommand, GM_setClipboard, unsafeWindow, window, XMLHttpRequest, HX.
- التشغيل والإيقاف من control.json.
- الرابط والسر الخاصان بشيت المخالفات غير مكتوبين في الكود، بل يحفظهما كل موظف عبر GM_setValue.
- الموقع: admin.hi-express.co (واجهة MUI، عربي RTL).
المطلوب: عدّل الوحدة التالية فقط، وأعطني الملف كاملاً جاهزاً للنسخ، دون تغيير بقية الملفات.
