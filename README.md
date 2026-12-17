# أدوات Hi-Express (HX All)

> **إلى Claude أو أي مساعد يقرأ هذا الملف:** هذا وصف كامل لنظام سكربتاتي. اقرأه كاملاً، ثم اقرأ الملفات التي تحتاجها بنفسك من الروابط الواردة هنا (Raw) ولا تطلب مني لصقها إلا إذا فشلت القراءة. لا تسألني عما يمكن استنتاجه من هذا الملف أو من الكود. عدّل الملف المطلوب فقط، وأعطني **الملف كاملاً جاهزاً للنسخ واللصق**، دون تعديل غير مطلوب وبدون شرح طويل.

## 1. الفكرة العامة

- في Tampermonkey عند كل موظف **سكربت واحد فقط اسمه `HX All`** (الملف `hx-all.user.js`).
- هذا السكربت يحمّل **الوحدات** (ملفات `.js` عادية بلا رأس UserScript) من هذا المستودع تلقائياً.
- **التحديث يتم عبر الرابط (GitHub)**: أي تعديل على ملف وحدة يصل للموظفين تلقائياً عند فتح الصفحة التالية، دون أي تثبيت أو إرسال رابط. لا حاجة لرفع رقم نسخة للوحدات.
- المستودع: `amaraljumaily2002-beep/hiexpress-tools` (فرع `main`، **Public**).
- رابط Raw الأساسي: `https://raw.githubusercontent.com/amaraljumaily2002-beep/hiexpress-tools/main/`
- الموقع المستهدف: `https://admin.hi-express.co/*` (واجهة MUI، عربي RTL) وكذلك `https://web.whatsapp.com/*` لوحدة واتساب.

## 2. الملفات

| الملف | الوظيفة | مسجّل باسم | ملاحظة |
|---|---|---|---|
| `hx-all.user.js` | المحمّل الوحيد المثبّت في Tampermonkey | - | يحتوي قائمة `MODULES` وصلاحيات `@grant/@connect` |
| `control.json` | تشغيل/إيقاف الوحدات عن بعد | - | الصيغة الحالية بسيطة (انظر 4) |
| `call.js` | الضغط على رقم الزبون للاتصال عبر MicroSIP (`sip:`) | call | أول سطر `/* HX_OK */` |
| `copy.js` | أزرار "نص فقط" و"صورة فقط" في نافذة مراجعة الحالة (ينسخ بيانات الطلب من API) | copy | أول سطر `/* HX_OK */` |
| `paste.js` | لصق صورة من الحافظة في حقول رفع الصور | paste | أول سطر `/* HX_OK */` |
| `ticket.js` | زر "توجيه للعميل" وما يخص التذاكر في المراجعة | ticket | أول سطر `/* HX_OK */` |
| `ticketTab.js` | Ctrl/Middle click على "عرض التذكرة" يفتحها بتبويب جديد | ticketTab | يعترض XHR/fetch عبر `unsafeWindow` |
| `notify-bg.js` | Ctrl+Click على إشعار يفتحه بتبويب خلفي | notify | يستخدم `GM_openInTab` |
| `hx-paste-image.js` | زر "لصق صورة" وCtrl+V لرفع لقطة شاشة كصورة للحالة | pasteImage | |
| `hx-whatsapp.user.js` | زر "عميل واتساب" (يعمل على الموقعين) | whatsapp | `wa: true` |
| `reject-logger.js` | زر "📋 رفع مخالفة مندوب" يسجّل في ورقة `Log` | reject | يطلب Webhook والسر مرة واحدة |
| `agent-complaints.js` | زر "📝 رفع مخالفة وكيل" بجانب حالة الطلب (صفحة `/orders/`) ونافذة حقول، يسجّل في ورقة `Agents` | agentComplaints | |
| `ocr.user.js` | Alt+Q فوق صورة ينسخ النص منها (ocr.space) | ocr | |
| `hx-phone-icons.js` | أيقونات واتساب/اتصال بجانب رقم الزبون | غير مسجّلة | معطّلة عمداً، لا تُفعَّل إلا بطلب |

## 3. كيف تعمل الوحدات داخل HX All

- كل وحدة تُنفَّذ عبر `new Function(...)` وتستقبل هذه المتغيرات جاهزة:
  `GM_xmlhttpRequest, GM_getValue, GM_setValue, GM_deleteValue, GM_addValueChangeListener, GM_removeValueChangeListener, GM_openInTab, GM_registerMenuCommand, GM_setClipboard, unsafeWindow, window (= unsafeWindow), XMLHttpRequest (= unsafeWindow.XMLHttpRequest), HX`
- لذلك **لا تكتب رأس `==UserScript==` داخل ملفات الوحدات**، فقط `(function(){ ... })();`
- الوحدات التي تحتاج التشغيل المبكر عليها `early: true` في `MODULES`، وغيرها يعمل بعد `load`.
- الوحدة تُخزَّن في Tampermonkey وتعمل من النسخة المخزنة أولاً ثم تُحدَّث للتحميل القادم، لذلك التعديل يظهر عادة **بعد إعادة تحميل الصفحة مرتين** (Ctrl+Shift+R).
- الملفات التي أولها `/* HX_OK */` (call, copy, paste, ticket, ticketTab) **أبقِ هذا السطر أولاً**.
- قائمة `MODULES` الحالية داخل `hx-all.user.js` (النسخة 2.1):
  call, copy, paste, ticket, ticketTab, notify, pasteImage, whatsapp (wa), reject, agentComplaints, ocr.

## 4. control.json (الصيغة الحالية)

```json
{
  "call": true,
  "copy": true,
  "ticket": true,
  "paste": true,
  "ticketTab": true
}
```

- المفتاح غير المكتوب = الوحدة **مفعّلة**. الإيقاف عن الجميع (خلال دقيقة): اكتب اسمها `"copy": false`.
- أسماء الوحدات: call, copy, paste, ticket, ticketTab, notify, pasteImage, whatsapp, reject, agentComplaints, ocr.
- ⚠️ لا تستخدم صيغة `{"modules":[...],"off":[]}`؛ جرّبناها (النسخة 2.0) فعطّلت كل شيء لأن HX All 2.1 يتوقع الصيغة البسيطة.

## 5. نظام الشيت (Google Sheets + Apps Script)

- شيت خاص اسمه "شكاوي المندوبين خاص"، مشروع Apps Script منشور كـ Web app (Execute as: Me، Access: Anyone).
- **رابط Webhook والسر غير مكتوبين في أي ملف هنا** (المستودع علني). كل موظف يدخلهما مرة واحدة عند أول ضغطة على أي زر رفع، ويُحفظان عبر `GM_setValue('webhook')` و`GM_setValue('secret')`. التغيير لاحقاً: قائمة Tampermonkey ← ⚙️ إعداد رفع المخالفات.
- `doPost` يستقبل JSON فيه `secret` وحقل `type`:
  - بدون `type` = مخالفة مندوب ← ورقة **`Log`**، الأعمدة: A اسم المندوب، B التاريخ، C رقم الطلب، D Source (شكوى من زبون)، E Reason (ارفاق سكرين غير صحيح)، F Detailed Reason، G اسم الموظف، H Action Taken (فارغ)، I GOV (المركز). يمنع تكرار رقم الطلب (يرد `duplicate`).
    الحقول المرسلة: `driver, order, center, employee`.
  - `type: 'agent'` = شكوى وكيل ← ورقة **`Agents`** (تُنشأ تلقائياً بعناوين برتقالية)، الأعمدة: A المركز، B رقم الطلب، C نوع المشكلة، D اسم الموظف، E تفاصيل المشكلة، F تاريخ التحديث، G الإجراء.
    الحقول المرسلة: `order, employee, center, kind, details, action`.
- الردود: `ok` / `duplicate` / `denied` / `error: ...`.
- **أي تعديل على Apps Script يحتاج:** Deploy ← Manage deployments ← ✏️ ← Version: **New version** ← Deploy (الرابط يبقى نفسه). لا تلصق نصاً عربياً من الشرح داخل المحرر.
- اسم الموظف يؤخذ تلقائياً من `header h6` (أول كلمتين). التاريخ بتوقيت `Asia/Baghdad`.

## 6. معلومات عن بنية صفحات الموقع (للقراءة من DOM)

- نافذة "مراجعة الحالة": `[role="dialog"]` وفيها نص "مراجعة الحالة". انتبه: قد يوجد dialog آخر مخفي (نعم/لا)، فلا تعتمد على أول `[role="dialog"]`؛ ابحث عن الأزرار نفسها.
- أزرار الشريط العلوي في المراجعة: توجيه للعميل، نص فقط، صورة فقط، حالة مرفوضة، عميل واتساب، لصق صورة (تضيفها وحدات هذا المستودع).
- الحقول في المراجعة: عنوان `span.MuiTypography-caption` (السائق، المركز، الطلب، العميل، الزبون...) تتبعه قيمة `p` أو `button`. حقل "الطلب" يحوي رقماً داخلياً + رقم الطلب كزر/رابط (مثل `KRP...` أو `BGH...`)؛ **رقم الطلب هو نص الرابط وليس الرقم الداخلي**.
- أزرار القبول/الرفض: "قبول (A)" و"رفض (R)" وفيها اختصارات A/R/→/←.
- اسم الموظف المسجّل: `header h6`.
- صفحة الطلب: `/orders/<id>`، رقم الطلب بخط كبير وبجانبه شارة الحالة (مثل "فشل التوصيل").
- API: `https://api.hi-express.co/api/v2/order/<id>` بترويسة Authorization (Bearer) تلتقطها `copy.js` من الطلبات.
- التذاكر: `tickets?` في الـ API، والصف `[role="row"][data-id]`، والزر `aria-label="عرض التذكرة"`.
- الإشعارات: صفحة `/notifications` وبطاقات `.MuiCard-root`.

## 7. تاريخ ما أُنجز

1. زر رفع مخالفة المندوب (Apps Script + Tampermonkey) يملأ ورقة `Log` بنفس ترتيب شيت الإدارة.
2. جُمعت السكربتات المتفرقة في سكربت واحد `HX All` يقرأ من GitHub.
3. أُضيف `reject-logger.js` وبعده `agent-complaints.js` (ورقة `Agents`).
4. صارت إضافة وحدة جديدة = ملف جديد + سطر في `MODULES` + رفع `@version` في `hx-all.user.js`.
5. حوادث وتجنّبها: تغيير `control.json` و`hx-all.user.js` معاً عطّل كل شيء، فلا تغيّرهما معاً. وحدتا `notify-bg.js` و`ticketTab.js` تعطّلتا حتى استُبدل ملفاهما (يجب تعديل الملف الموجود وليس إنشاء جديد).
6. سكربتات Tampermonkey القديمة (Click to Call، Open Ticket، Ctrl+Click، HX Loader × 4، لصق صورة، عميل واتساب، أيقونات رقم الزبون، Reject Logger القديم) **معطّلة وتُحذف لاحقاً**؛ لا تعدّل عليها. المستودع القديم `hiexpress-tools` هو نفسه المستخدم الآن.

## 8. كيف تعدّل (قواعد لك يا Claude)

- **تعديل وحدة موجودة:** اقرأ ملفها من Raw، أعطني الملف كاملاً بعد التعديل. لا حاجة لرفع نسخة. أنا أفتح الملف في GitHub ← ✏️ ← أستبدل الكل ← Commit.
- **وحدة جديدة:** أعطني (1) ملف الوحدة كاملاً بلا رأس UserScript، (2) السطر الذي يُضاف في `MODULES` داخل `hx-all.user.js` وأين بالضبط، (3) `hx-all.user.js` كاملاً بعد التعديل مع رفع `@version` (النسخة الحالية 2.1)، وإن لزم تعديل Apps Script فأعطني الكود كاملاً وخطوات النشر.
- **صلاحيات جديدة** (`@grant/@connect`): تُضاف في رأس `hx-all.user.js` فقط.
- لا تضع في أي ملف الرابط أو السر الخاصين بالشيت.
- اكتب بالعربية، باختصار، خطوات قصيرة، وكود جاهز للنسخ دون أن أعدّل فيه شيئاً. وإن احتجت لقطة شاشة للصفحة فاطلبها مني بدل التخمين.
- اختبر التغيير أولاً على جهازي قبل تعميمه، وأخبرني كيف أرجع للنسخة السابقة (GitHub ← History).
