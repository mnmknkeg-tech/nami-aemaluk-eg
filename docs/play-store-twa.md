# نشر تطبيق «من مكانك» على Google Play — دليل TWA (Trusted Web Activity)

التطبيق أصلاً **PWA كامل** (manifest + service worker + أيقونات + display: standalone)،
يعني النسخة المثبتة من المتصفح هي نفسها التطبيق. التغليف بـ TWA يلفّ نفس الموقع
في حزمة أندرويد أصلية للنشر على Google Play — بدون إعادة كتابة أي كود.

## 1) المتطلبات

- حساب Google Play Console (رسوم تسجيل لمرة واحدة ~25$).
- Node.js 18+ على جهاز التغليف.
- رابط الإنتاج: `https://nami-aemaluk-marketplace-eg.vercel.app` (أو الدومين النهائي).

## 2) التغليف بـ Bubblewrap (أداة جوجل الرسمية)

```bash
npm i -g @bubblewrap/cli
bubblewrap init --manifest https://nami-aemaluk-marketplace-eg.vercel.app/manifest.json
bubblewrap build
```

- `init` يولّد مشروع أندرويد + مفتاح توقيع (`android.keystore`) — **احتفظ بالمفتاح
  وبياناته في مكان آمن**، بدونه لا يمكن تحديث التطبيق.
- `build` ينتج `app-release-signed.apk` (للرفع) + `assetlinks.json` (للربط).

## 3) ربط الموقع بالحزمة (Digital Asset Links)

ارفع الملف الناتج `assetlinks.json` على الدومين:

```
https://<الدومين>/.well-known/assetlinks.json
```

المحتوى يحتوي SHA256 لبصمة مفتاح التوقيع (يطلعه `bubblewrap fingerprint listJSON`).
بدون هذا الملف، التطبيق يفتح داخل شريط متصفح بدل الشاشة الكاملة.

## 4) قبل الرفع على Play Console

1. **أيقونة 512×512** + **شعار الميزات 1024×500** + لقطات شاشة للموبايل (2 على الأقل).
2. سياسة الخصوصية على رابط عام (حقل إلزامي في Play Console).
3. تقييم المحتوى (IARC questionnaire) + تصنيف الجمهور.
4. من `manifest.json`: `name` و`short_name` و`theme_color` هي اللي هتظهر في المتجر.

## 5) تحديثات

أي تحديث للموقع يظهر تلقائيًا في التطبيق (TWA بيعرض الموقع لايف). إصدار نسخة
حزمة جديدة يلزم فقط عند تغيير الإعدادات (أيقونة/دومين):

```bash
bubblewrap update --versionCode <N>
bubblewrap build
```

## 6) App Store (iOS) — اختياري لاحقًا

iOS لا يدعم TWA؛ المسار المتعارف عليه تغليف بـ Capacitor أو خدمة مثل PWAAPI.
الـ manifest والـ service worker الحاليان يكفيان أساسهما، لكن هذا جهد منفصل —
ننصح بالبدء بـ Google Play لأنه جاهز الآن بالكامل.
