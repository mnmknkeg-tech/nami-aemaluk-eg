# نَمي أعمالك EG — منصة السوق والتجّار (nami-aemaluk-eg)

منصة تجارة مصرية: **سوق عام** للعملاء، **لوحة تحكم** للتجّار (نقاط بيع، حجوزات، فورما، عملاء)، و**متاجر مستقلة** لكل تاجر — مع باكند Go موحّد وقاعدة بيانات Supabase (Postgres).

## الروابط الحية (Production)

| الخدمة                   | الرابط                                                                              | مكان النشر                          |
| ------------------------ | ----------------------------------------------------------------------------------- | ----------------------------------- |
| السوق (Marketplace)      | https://nami-aemaluk-marketplace-eg.vercel.app                                      | Vercel — `apps/marketplace-next`    |
| لوحة التاجر (Dashboard)  | https://nami-aemaluk-eg-dashboard-web.vercel.app                                    | Vercel — `apps/dashboard-web`       |
| تطبيق الأعمال (Business) | https://nami-aemaluk-eg.vercel.app                                                  | Vercel — `apps/business`            |
| API (Go backend)         | https://ray-backend-go-production.up.railway.app                                    | Railway — `gobackend`               |
| فحص صحة الـ API          | `/monitoring/health` على رابط الـ API                                               | —                                   |
| متاجر التجّار            | `https://nami-aemaluk-eg-fib3.vercel.app/{slug}` (مشروع متوقف — انظر ملاحظات النشر) | Vercel — `apps/merchant-storefront` |

## هيكل المستودع

```
├── apps/
│   ├── marketplace-next/     # السوق العام — Next.js (Vercel)
│   ├── dashboard-web/        # لوحة التاجر — Next.js (Vercel)
│   ├── business/             # تطبيق الأعمال — Next.js (Vercel)
│   └── merchant-storefront/  # متجر التاجر المستقل — Next.js
├── gobackend/                # الـ API بالـ Go (Fiber + pgx) — Railway
│   ├── internal/domains/     # دومينات الأعمال (auth, products, bookings, …)
│   ├── internal/platform/    # db, cache, storage, middleware, telemetry
│   └── migrations/           # ترحيلات SQL (تتنفذ عند الإقلاع)
├── packages/shared/          # كود مشترك (booking, builder, merchant URLs)
├── docs/                     # أدلة مرقّمة (01→10) + تقارير في docs/reports/
├── scripts/                  # أدوات التشغيل والصيانة
│   ├── oneoff/               # سكريبتات صيانة استُخدمت مرة واحدة (أرشيف)
│   └── dev/                  # أدوات تطوير
├── deploy/                   # Docker/Caddy للـ worker والـ self-host
└── test/                     # اختبارات تكامل على مستوى المستودع
```

## التشغيل المحلي

```bash
npm install            # تثبيت حزم الـ workspaces
npm run dev:all        # الباكند + السوق + اللوحة + الأعمال معاً
# أو كل تطبيق وحده:
npm run dev:marketplace
npm run dev:dashboard-web
npm run dev:business
npm run go:backend:dev # gobackend على 127.0.0.1:4000
```

- إعدادات الباكند: انسخ `gobackend/.env.production.example` واملأ قيم `CHANGE_ME` — الملف موثّق ومُولَّد من `config.go` ويغطي كل المتغيرات (91 متغيراً).
- الفرونتات تقرأ `NEXT_PUBLIC_BACKEND_URL` (أو `BACKEND_URL`) وتعمل rewrite لـ `/api/*` نحو الباكند — لا حاجة لأي CORS في التطوير المحلي.

## اختبار شامل E2E (يُنصح قبل أي نشر كبير)

```bash
node scripts/e2e-merchant.mjs
# يسجل تاجراً كاملاً: signup → shop → upload → product → dashboard login
```

## النشر

- **Railway**: مشروع `beneficial-art` — خدمتان: `nami-aemaluk-eg` (الـ API) و `Redis` (داخلي عبر `redis.railway.internal`). المتغيرات في `gobackend/.env.production.example`.
- **Vercel**: كل مشروع له `Root Directory` مختلف داخل نفس المستودع، وكل تعديل على `main` يعمل deploy تلقائياً.
- قواعد مهمة:
  1. أي تغيير في دومين الـ backend يجب تحديثه في **متغيرات Vercel** (`NEXT_PUBLIC_BACKEND_URL`) **ومتغيرات Railway** (`BACKEND`، `CORS_ORIGIN`) معاً — ثم إعادة نشر الطرفين.
  2. لا تضع قيم دومينات كـ hardcoded في الكود — الأسماء تتغير مع إعادة إنشاء المشاريع.

## قواعد الأمان (إلزامية)

- **ممنوع نهائياً** رفع أي `.env` حقيقي أو كلمات مرور أو توكنات إلى git — يُكتفى بـ `.env.example` بقيم وهمية.
- ملفات اختبار كلمات المرور (مثل `test-pw*.ps1` السابقة) حُذفت من المستودع؛ لا تُعاد بأي شكل. لاحظ أنها ما زالت في **تاريخ git** القديم — راجع `docs/reports/` لخطة التدوير.
- راجع `docs/09-troubleshooting.md` قبل فتح تذكرة عند أي عطل.

## الأدلة التفصيلية

`docs/01-project-overview.md` → `docs/10-frontend-structure-refactor.md` تغطي المعمارية، الباكند، الفرونت، قاعدة البيانات، النشر واستكشاف الأخطاء. التقارير الفنية السابقة في `docs/reports/`.
