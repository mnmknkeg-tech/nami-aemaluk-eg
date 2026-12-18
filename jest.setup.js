/**
 * jest setupFiles (لكل مشروع في jest.config.js).
 *
 * كتالوج القوالب أصبح chunk كسولًا خلف dynamic import في السجل، لكن عدة
 * مجموعات اختبار تبني تثبيتاتها (fixtures) على مستوى الوحدة عبر موصلات السجل
 * المتزامنة — وتقييم الوحدة يجري قبل أي حد غير متزامن. هذا الملف يهيّئ السجل
 * مزامنةً لبيئة الاختبار فقط؛ لا علاقة له بحزمة الإنتاج.
 */
const { bootstrapTemplatesSync } = require('./apps/dashboard-web/src/components/website-builder/data/registry');
const canonical = require('./apps/dashboard-web/src/components/website-builder/data/registry/canonicalTemplates');

bootstrapTemplatesSync(canonical);
