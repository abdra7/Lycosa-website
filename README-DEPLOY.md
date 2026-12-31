# موقع Lycosa: الرفع على Cloudflare Pages

صفحة ثابتة (HTML وCSS وJavaScript) بدون build. لتحديث الموقع بعد كل إصدار من التطبيق اقرأ `WEBSITE_SYNC.md`.

## الملفات

- `site/`: الموقع نفسه. **هذا المجلد فقط هو الذي يُنشر.**
  - `index.html`: الصفحة، وفيها كتلة البيانات **LYCOSA DATA** (الإصدار، الأرقام، البطاقات، الأسئلة، محتوى الديمو)
  - `assets/shots/`: لقطات التطبيق الحقيقية
  - `assets/app/`: ستايل التطبيق وأيقوناته (تصنعها الأداة، لا تعدّلها يدويًا)
  - `assets/spider/` و`assets/vendor/`: العنكبوت وملفات Three.js وDraco، كلها من ملفاتنا وليست من CDN. الجهاز القوي يعرض عنكبوتًا بشعر حقيقي (`spider-fur.bin`)، والجهاز الضعيف والجوال يعرضان النسخة الخفيفة
  - `assets/site.js` و`demo.js` و`spider.js`: برمجة الصفحة والديمو والعنكبوت
  - `_headers`: هيدرز الأمان والكاش
- `wrangler.toml`: إعدادات المشروع
- `tools/`: أدوات التحديث
- `source-images/`: الشعار ولوحة العنكبوت الأصلية
- `PROMPT_FOR_CLAUDE.txt`: الطلب الأصلي

## تجربة الموقع على جهازك

```bash
npx serve site
```

ثم افتح العنوان الذي يظهر. فتح `index.html` بالنقر المزدوج يعمل أيضًا، لكن بدون العنكبوت ثلاثي الأبعاد.

## الطريقة الأولى: من GitHub (تحديث تلقائي)

1. ارفع محتويات هذا المجلد إلى ريبو `Lycosa-website`
2. Cloudflare ← Workers & Pages ← Create ← Pages ← Connect to Git ← اختر الريبو
3. Build command: اتركه فارغًا. **Build output directory: `site`**
4. بعدها كل push إلى الفرع الرئيسي ينشر الموقع تلقائيًا

## الطريقة الثانية: السحب والإفلات

1. dash.cloudflare.com ← Workers & Pages ← Create ← Pages ← Upload assets
2. سمِّ المشروع `lycosa`
3. اسحب مجلد `site` فقط، ثم Deploy

## الطريقة الثالثة: Wrangler

```bash
npx wrangler pages deploy
```

يأخذ اسم المشروع والمجلد من `wrangler.toml`. أول مرة يطلب تسجيل دخول Cloudflare في المتصفح.

## الدومين المخصص

Pages ← مشروعك ← Custom domains ← أضف الدومين.

## بعد الرفع

- افتح `site/index.html` وابحث عن `SHARE PICTURE`، واكتب عنوان الموقع كاملًا قبل `assets/share.jpg`. بدون عنوان كامل لا تظهر صورة المشاركة في X وواتساب.
- ضع رابط الموقع في خانة Website في ريبو Lycosa على GitHub.
