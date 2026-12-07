/**
 * اختبارات عقد لوحة الصفحات — المرحلة 4 من خطة التبسيط.
 * البيانات النية المشتركة (الافتراضيات، توليد المسار، أوصاف المواضع)
 * التي تعتمد عليها قائمة الصفحات ومعالج الإضافة الثلاثي ونافذة الإعدادات.
 */
import {
  DEFAULT_PAGE_PLACEMENT,
  slugFromName,
  describePlacement,
  PLACEMENT_OPTIONS,
  PAGE_TEMPLATE_OPTIONS,
} from '../apps/dashboard-web/src/components/website-builder/components/sidebar/pages-panel/pagePanelUtils';

describe('عقد لوحة الصفحات (المرحلة 4)', () => {
  it('كل صفحة جديدة تظهر في الهيدر تلقائيًا (افتراضي الموضع = رابط بالهيدر)', () => {
    expect(DEFAULT_PAGE_PLACEMENT).toBe('header_direct');
  });

  it('slugFromName يولد المسار من الاسم بنفس القاعدة القديمة', () => {
    expect(slugFromName('عروض 2025')).toBe('عروض-2025');
    expect(slugFromName('  About Us  ')).toBe('about-us');
    expect(slugFromName('Multi   Space')).toBe('multi-space');
  });

  it('describePlacement يغطي الأنماط الأربعة بنفس نصوص الشارات القديمة', () => {
    expect(describePlacement('header_direct')).toBe('رابط بالهيدر');
    expect(describePlacement('standalone')).toBe('صفحة مستقلة');
    expect(describePlacement('header_and_footer')).toBe('هيدر وفوتر');
    expect(describePlacement('header_dropdown')).toBe('منسدلة');
    expect(describePlacement('header_dropdown', 'الأقسام')).toBe('منسدلة (الأقسام)');
    // المجهول يتصرف كرابط هيدر (تسامح مع المستندات القديمة)
    expect(describePlacement(undefined)).toBe('رابط بالهيدر');
  });

  it('أنماط الموضع والقوالب مكتملة وبلا تكرار', () => {
    const modes = PLACEMENT_OPTIONS.map((option) => option.mode);
    expect(new Set(modes).size).toBe(4);
    expect(modes).toEqual(
      expect.arrayContaining([
        'header_direct',
        'header_dropdown',
        'standalone',
        'header_and_footer',
      ])
    );
    const templateIds = PAGE_TEMPLATE_OPTIONS.map((option) => option.id);
    expect(new Set(templateIds).size).toBe(templateIds.length);
    expect(templateIds).toContain('landing_page');
    expect(templateIds).toContain('blank');
  });

  it('القوالب المقترحة تحمل اسمًا ومسارًا جاهزين (landing/login/register)', () => {
    const landing = PAGE_TEMPLATE_OPTIONS.find((option) => option.id === 'landing_page');
    expect(landing?.presetName).toBe('عرض ترويجي خاص');
    expect(landing?.presetSlug).toBe('promo');
    expect(slugFromName(landing?.presetName || '')).toBeTruthy();
  });
});
