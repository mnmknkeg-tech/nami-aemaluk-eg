// ---------------------------------------------------------------------------
// codeDiagnostics.ts — live static checks for the code editor
//
// The publish pipeline validates code server-side (mode policies, size
// limits, dangerous patterns — see gobackend builder_security.go). Until
// publish, though, a merchant types blind: nothing tells them their JS has
// a syntax error or their base64 images blew past the 256KB HTML limit.
// This analyzer runs the SAME critical checks client-side while typing, so
// problems surface in the editor — not at publish time.
//
// Pure module (no React/JSX) so jest can import it directly.
// ---------------------------------------------------------------------------

/** Byte limits mirrored from publishValidation.ts / builder_security.go. */
export const SIZE_LIMITS: Record<string, number> = {
  html: 256 * 1024,
  css: 64 * 1024,
  javascript: 64 * 1024,
};

export interface DiagnosticIssue {
  level: 'error' | 'warn' | 'info';
  title: string;
  detail: string;
}

export interface ContractChecklist {
  found: string[];
  missing: string[];
}

export interface FileDiagnostics {
  bytes: number;
  limit: number | null;
  /** bytes / limit — 0 when the file type has no limit. */
  usage: number;
  issues: DiagnosticIssue[];
  /** Non-null when the file looks like a full-site integration (big HTML with script+style). */
  contract: ContractChecklist | null;
}

const BASE64_RE = /data:(?:image|font)\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g;
const INSECURE_RESOURCE_RE = /(?:src|href)\s*=\s*["']http:\/\/(?!localhost|127\.0\.0\.1)/i;
const SCRIPT_OPEN_RE = /<script\b/gi;
const SCRIPT_CLOSE_RE = /<\/script\b/gi;
const STYLE_OPEN_RE = /<style\b/gi;
const STYLE_CLOSE_RE = /<\/style\b/gi;

/**
 * Markers the full-site runtime bridges to (packages/shared fullSiteRuntime).
 * A merchant wiring their site to live products/orders needs MOST of these;
 * the checklist explains what each missing piece breaks.
 */
const CONTRACT_MARKERS: Array<{ label: string; re: RegExp; why: string }> = [
  {
    label: 'window.cart',
    re: /\bwindow\s*\.\s*cart\b|\bwindow\[["']cart["']\]/,
    why: 'السلة نفسها — من غيرها الطلبات الحقيقية مش هتوصل للمنصة',
  },
  { label: 'saveCart()', re: /\bsaveCart\b/, why: 'حفظ السلة — من غيره الطلب بيضيع مع أي refresh' },
  { label: 'renderCart()', re: /\brenderCart\b/, why: 'إعادة رسم السلة بعد الإضافة أو التعديل' },
  { label: 'closeCart()', re: /\bcloseCart\b/, why: 'المنصة بتقفله بعد نجاح الطلب' },
  {
    label: 'findDish()',
    re: /\bfindDish\b/,
    why: 'البحث عن منتج بالـid لما زرار اللوحة يضيف للسلة',
  },
  { label: 'toast()', re: /\btoast\b/, why: 'رسائل المنصة («تمت الإضافة للطلب»…)' },
  {
    label: '#checkoutBtn',
    re: /checkoutBtn/,
    why: 'زر إتمام الطلب — المنصة بتوصّله بنافذة الطلبات الحقيقية تلقائيًا',
  },
  {
    label: 'window.DISHES',
    re: /\bDISHES\b/,
    why: 'قائمة الأطباق — المنصة بتستبدلها بمنتجات لوحتك الحقيقية',
  },
  {
    label: 'renderMenuGrid()',
    re: /\brenderMenuGrid\b/,
    why: 'إعادة رسم شبكة المنيو بعد حقن المنتجات الحقيقية',
  },
  {
    label: 'renderHomeDishes()',
    re: /\brenderHomeDishes\b/,
    why: 'إعادة رسم الأطباق المميزة في الرئيسية بعد الحقن',
  },
];

function utf8Bytes(text: string): number {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text).length;
  return text.length; // node/test fallback without TextEncoder
}

/** Analyze one editor file. Cheap regex passes — safe to run per keystroke batch. */
export function analyzeCodeFile(path: string, language: string, content: string): FileDiagnostics {
  const text = String(content || '');
  const bytes = utf8Bytes(text);
  const limit = SIZE_LIMITS[language] ?? null;
  const usage = limit ? bytes / limit : 0;
  const issues: DiagnosticIssue[] = [];

  // ── size vs publish limits ────────────────────────────────────────────────
  if (limit && bytes > limit) {
    issues.push({
      level: 'error',
      title: `حجم الملف ${bytes.toLocaleString('en-US')} بايت — عدّى الحد (${Math.round(limit / 1024)}KB)`,
      detail:
        'النشر هيرفض الملف (خطأ html_too_large/css_too_large/js_too_large). قلّل الصور المدمجة base64 أو قسّم الكود على ملفات/مكوّنات.',
    });
  } else if (limit && usage >= 0.8 && bytes > 0) {
    issues.push({
      level: 'warn',
      title: `الحجم وصل ${Math.round(usage * 100)}% من الحد المسموح`,
      detail: 'خلي بالك قبل ما تضيف صور مدمجة أو كود كبير — الحد النهائي للنشر قريب.',
    });
  }

  // ── base64 payloads (the #1 cause of blowing the HTML limit) ──────────────
  let dataUriCount = 0;
  let dataUriBytes = 0;
  try {
    for (const m of text.matchAll(BASE64_RE)) {
      dataUriCount += 1;
      dataUriBytes += m[0].length;
    }
  } catch {
    // matchAll unsupported — skip the check rather than break the editor
  }
  if (dataUriCount > 0 && dataUriBytes > 100 * 1024) {
    issues.push({
      level: 'warn',
      title: `${dataUriCount} صورة/خط مدمج base64 (~${Math.round(dataUriBytes / 1024)}KB)`,
      detail:
        'الصور المدمجة بتاكل من حد 256KB بسرعة. ارفع الصور على اللوحة واستخدم روابطها بدل base64.',
    });
  }

  // ── insecure resources ────────────────────────────────────────────────────
  if (INSECURE_RESOURCE_RE.test(text)) {
    issues.push({
      level: 'warn',
      title: 'روابط http:// غير مؤمّنة',
      detail:
        'المتصفحات بتحجب الموارد المختلطة على صفحات https — استخدم https:// في كل الصور والسكربتات.',
    });
  }

  // ── per-language checks ───────────────────────────────────────────────────
  if (language === 'json' && text.trim()) {
    try {
      JSON.parse(text);
    } catch (e) {
      issues.push({
        level: 'error',
        title: 'JSON مش صالح',
        detail: String((e as Error)?.message || e),
      });
    }
  }

  if (language === 'javascript' && text.trim()) {
    try {
      // Classic-script syntax check (no modules): compiling in a function
      // context catches unbalanced braces/broken tokens without executing.
       
      new Function(text);
    } catch (e) {
      issues.push({
        level: 'error',
        title: 'خطأ Syntax في الجافاسكريبت',
        detail: String((e as Error)?.message || e),
      });
    }
  }

  if (language === 'html') {
    const scriptOpen = (text.match(SCRIPT_OPEN_RE) || []).length;
    const scriptClose = (text.match(SCRIPT_CLOSE_RE) || []).length;
    if (scriptOpen !== scriptClose) {
      issues.push({
        level: 'error',
        title: `وسوم <script> مش متوازنة (${scriptOpen} فاتح / ${scriptClose} قافل)`,
        detail: 'سكربت مش متقفلة بيقص باقي الصفحة أو بيبوّظ المعاينة — راجع كل وسم script بقفله.',
      });
    }
    const styleOpen = (text.match(STYLE_OPEN_RE) || []).length;
    const styleClose = (text.match(STYLE_CLOSE_RE) || []).length;
    if (styleOpen !== styleClose) {
      issues.push({
        level: 'warn',
        title: `وسوم <style> مش متوازنة (${styleOpen} فاتح / ${styleClose} قافل)`,
        detail: 'ستايل مش متقفلة ممكن يسرّق على باقي الموقع.',
      });
    }
    // The iframe viewport trap — the single most common full-site bug.
    if (/position\s*:\s*fixed/i.test(text) || /\b100vh\b/.test(text)) {
      issues.push({
        level: 'info',
        title: 'position:fixed أو 100vh في الكود',
        detail:
          'الموقع بيتعرض جوه iframe والسكرول على الصفحة الأم، فالثبات والارتفاع الكامل مش هيتصرفوا صح. استخدم جسر الفيو بورت الرسمي: متغيرات --ray-top و--ray-vh، حدث ray:viewport، أو RaySite.viewport().',
      });
    }
  }

  // ── runtime-contract checklist (only for full-site-scale HTML) ────────────
  let contract: ContractChecklist | null = null;
  if (
    language === 'html' &&
    bytes > 2000 &&
    /<script[\s>]/i.test(text) &&
    /<style[\s>]/i.test(text)
  ) {
    const found: string[] = [];
    const missing: string[] = [];
    CONTRACT_MARKERS.forEach((m) => {
      if (m.re.test(text)) found.push(m.label);
      else missing.push(`${m.label} — ${m.why}`);
    });
    if (found.length > 0 || missing.length < CONTRACT_MARKERS.length) {
      contract = { found, missing };
    }
  }

  return { bytes, limit, usage, issues, contract };
}
