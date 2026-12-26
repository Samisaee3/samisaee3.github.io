# التشغيل على Windows

جُرّب `run-windows.bat` على جهاز Windows بتاريخ 2026-12-25 وعمل. بقية الأوامر (البناء والاختبارات) جُرّبت على Linux فقط.

## المتطلبات

- Windows 10 أو 11 (‏64-bit)
- Node.js 22.18 أو أحدث من https://nodejs.org (يأتي معه npm). يستعمل المشروع الأصلي Node 26 في اختباراته الآلية
- إنترنت في أول تشغيل فقط، لتنزيل الاعتماديات
- لا تحتاج حسابات إعلانية ولا مفاتيح ولا بطاقة دفع

## الطريقة السريعة

1. فك ضغط الملف في مجلد قصير المسار، مثل `C:\paperbid`
2. انقر مرتين على `run-windows.bat`
3. أول مرة، وبعد كل تحديث للكود، يجهّز المنصة بضع دقائق. بعدها يفتح المتصفح وحده على http://localhost:3000/home، والتشغيل التالي أسرع بكثير
4. للإيقاف: اضغط `Ctrl+C` في النافذة السوداء، ثم `Y` إن سألك

## نسخة تبقى شغالة دائماً

1. انقر مرتين على `always-on.bat` مرة واحدة. أول تجهيز يأخذ بضع دقائق
2. افتح الاختصار `Paperbid Jordan` من سطح المكتب

بعدها تعمل المنصة في الخلفية بلا نافذة، وتعود وحدها عند كل دخول إلى Windows وعند توقفها أو تجمّدها. إن تغيّر الكود تُبنى النسخة الجديدة جانباً وتُجرّب، ولا تحل محل القديمة إلا إن عملت. إن فشلت تبقى القديمة.

| الأمر | الغرض |
|---|---|
| `always-on-stop.bat` | إيقافها وإزالتها من بدء التشغيل |
| `node scripts\live.mjs --status` | هل تعمل الآن؟ |
| `.live\live.log` | سجل ما حدث |

تتوقف إن أُطفئ الجهاز أو دخل في السكون، وتعود معه. ولا يصل إليها إلا هذا الجهاز.

## الطريقة اليدوية (Command Prompt)

```bat
cd /d C:\paperbid
node --version
npm ci
npm run dev
```

في PowerShell، إن ظهر خطأ عن منع تشغيل السكربتات، فاكتب `npm.cmd` بدل `npm`.

| الرابط | ماذا يفتح |
|---|---|
| http://localhost:3000/home | الصفحة الرئيسية |
| http://localhost:3000/academy | الدروس العربية: ابدأ من هنا |
| http://localhost:3000/seo | مختبر SEO |
| http://localhost:3000/planner | مخطط المحتوى |
| http://localhost:3000/onboarding | إعداد نشاط تجاري جديد |
| http://localhost:3000/meta/adsmanager/manage/campaigns | محاكاة Meta Ads |
| http://localhost:3000/google/aw/campaigns | محاكاة Google Ads |

تُحفظ البيانات داخل المتصفح (IndexedDB). مسح بيانات الموقع يحذفها، ويمكن تصديرها من Settings.

## أوامر أخرى

| الأمر | الغرض |
|---|---|
| `npm run build` ثم `npm start` | نسخة إنتاجية، أسرع من وضع التطوير |
| `npm run local` | يحفظ البيانات في مجلد المستخدم `.paperbid` ويفتح REST وMCP محلياً |
| `npm run typecheck` | فحص الأنواع |
| `npm run lint` | فحص الأسلوب |
| `npm test` | كل اختبارات المحرك والواجهة (6 إلى 12 دقيقة) |
| `node --test packages/engine/src/plans/jordan.test.ts` | اختبارات الأردن وحدها (ثوانٍ) |
| `npx playwright install chromium` ثم `npm run test:e2e` | اختبارات المتصفح (نحو نصف ساعة) |

كانت `npm run local` و`npm run build:local` تستعمل صيغة `VAR=value` التي لا يفهمها cmd.exe، فصارت تمر عبر `scripts/with-env.mjs`.

## مشاكل شائعة

- **المنفذ 3000 مشغول:** `npm run dev -- --port 3010` ثم افتح http://localhost:3010
- **فشل `npm ci`:** احذف مجلد `node_modules` وأعد الأمر
- **أول صفحة بطيئة:** يحدث مع `npm run dev` فقط. استعمل `run-windows.bat`
- **حدّثت الملفات ولم يتغير شيء:** أغلق النافذة السوداء وشغّل `run-windows.bat` من جديد
