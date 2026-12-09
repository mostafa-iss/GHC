# تشغيل GHC Academy

العملة ريال سعودي. حساب واحد. البداية بدون حسابات أو مراكز تكلفة أو قيود أو أرصدة.

## 1. Supabase الجديد

المشروع المخصص: `fbvxkxfqoqqqbhgxmuho`.

1. افتح SQL Editor في المشروع الجديد وشغّل **supabase/ghc-fresh-install.sql** كاملًا مرة واحدة. الملف يتحقق من وجود المستخدم المصرح له، وينشئ الجداول وسياسات RLS والتخزين الخاص وسجل التدقيق، ويضيف عضويته. يرفض التشغيل إذا كان جدول البيانات موجودًا بالفعل؛ لا يصفّر بيانات قائمة.
2. المستخدم المصرح له UID: `526918f2-5859-4b08-a1d4-97a44fb783a7`. البريد: `mostafaaaamohamedddd0555@gmail.com`. كلمة المرور تبقى عند صاحب الحساب.
3. عطّل Allow new users to sign up من إعدادات Authentication. تأكد أن البريد مؤكد.
4. **لا تشغّل schema.sql أو migration 002 على مشروع GHC.** هذه ملفات النسخة السابقة ومرجع اختبارات التوافق. استخدم ملف GHC فقط.

تسجيل الدخول بالبريد الإلكتروني وكلمة المرور التي اخترتها، وليس باسم ghaith. أضف الحسابات الرئيسية ثم الحسابات الفرعية يدويًا؛ القيود تسجّل على الحسابات الفرعية.

## 2. إعداد الواجهة

متغيرا البناء (المفتاح public publishable فقط؛ لا تستخدم service_role أو secret):

```
VITE_SUPABASE_URL=https://fbvxkxfqoqqqbhgxmuho.supabase.co
VITE_SUPABASE_ANON_KEY=<public publishable key>
```

محليًا: ضع القيم في `.env.local`، ثم `npm ci` و`npm run dev`. يجب إعادة تشغيل Vite بعد تغيير المتغيرات. لا ترفع `.env.local` إلى Git.

## 3. Cloudflare Pages مستقل

أنشئ مشروع Pages جديدًا باسم مثل `ghc-academy`، واربط مستودع GHC وفرع النشر. Root directory هو جذر المشروع، Build command: `npm run build`، Output directory: `dist`، وإصدار Node 22 أو أحدث. أضف متغيري Supabase في إعدادات Build لكل بيئة مطلوب ربطها. اترك Preview معزولة عن قاعدة الإنتاج أو بدون المتغيرات.

هذه نسخة Static على Pages ولا تحتاج VPS. ملف wrangler.jsonc مخصص لمن يختار Workers Assets بدل Pages؛ اسمه مستقل ghc-academy. لا تنشر فوق مشروع غيث القديم.

بعد حصولك على نطاق Pages أضفه إلى Supabase Authentication → URL Configuration كـ Site URL، واضبط روابط إعادة التوجيه عند الحاجة. ثم أعد البناء بعد أي تعديل في متغيرات Vite.

## 4. التحقق بعد النشر

سجّل بالبريد المصرح له، تأكد من شجرة فاضية، أضف حساباتك، ثم اختبر قيدًا متوازنًا ومرفقًا من حسابك. راجع ظهوره من متصفح ثانٍ وقائمة الدخل الشهرية وExcel والنسخة الاحتياطية. لا تعتبر اختبارات التخزين المحلية تأكيدًا لاتصال Supabase الحقيقي.

## التطوير والاختبارات

`npm test`، `npm run build`، `npm run test:e2e -- --workers=2`، `npm run test:storage -- --workers=2`.

اختبارات المتصفح تعزل Supabase. الاختبارات القديمة تستخدم بيانات محاسبية مخصصة للاختبار فقط؛ التطبيق نفسه يبدأ فاضيًا. بروتوكول ZIP القديم محفوظ للتوافق مع النسخ الاحتياطية السابقة؛ اسم العلامة والملفات الجديدة GHC Academy.

## إضافة شجرة GHC الأساسية لاحقًا

بعد تشغيل المشروع، شغّل `supabase/ghc-add-basic-chart.sql` مرة واحدة في SQL Editor لإضافة الشجرة المطلوبة. لا تشغّل ملف التأسيس مرة ثانية. تفاصيل الحسابات واختلاف التجميعي عن الفرعي في [GHC-CHART.md](GHC-CHART.md). يلزم آخر إصدار من الواجهة لدعم الحسابات التجميعية الفارغة.

## صلاحيات الحسابات ومتابعة الأجهزة

بعد التأسيس وإضافة الشجرة، فعّل [ترقية الحسابات والجلسات](ACCESS-SETUP.md) باستخدام `supabase/migrations/003_roles_and_sessions.sql`. الحساب الحالي أدمن، وحساب المحاسبين يسجل ويرحّل ويعدّل المسودات دون الحذف أو الاسترجاع. تحديث GitHub وحده لا يطبّق SQL على Supabase.

## تحديث المشروع القائم

بعد ترقية [سجل النشاط 004](ACTIVITY-SETUP.md)، شغّل في SQL Editor بقاعدة GHC بالترتيب:

1. [005_office_attachments.sql](supabase/migrations/005_office_attachments.sql) لإضافة أنواع الملفات إلى قائمة المرفقات المسموحة.
2. [006_edit_posted_journals.sql](supabase/migrations/006_edit_posted_journals.sql) لحفظ تعديل القيد المُرحّل بنفس رقمه وتسجيله في سجل النشاط.
3. [007_journal_precision.sql](supabase/migrations/007_journal_precision.sql) لدعم ست منازل عشرية في مبالغ القيود.
4. انشر الواجهة على مشروع Cloudflare الخاص بالأكاديمية.
