'use client';

/**
 * تتبع زيارات المتجر — جلسات حقيقية:
 * - الجلسة الواحدة تغطي كل تنقل الزائر (الرئيسية → المنتج → ...) = زيارة واحدة.
 * - كوكي جلسة بدون Max-Age: المتصفح بيمسحه لما يقفل نهائيًا → الرجوع = جلسة جديدة.
 * - نافذة خمول 30 دقيقة (نفس معيار Google Analytics): لو المتصفح فاتح ومفيش
 *   نشاط أكتر من نص ساعة، الرجوع بيتحسب جلسة جديدة برضه.
 * - source: 'site' = الموقع المنشور، 'app' = تطبيق العملاء.
 */

import { apiPath, APP_SCOPE } from '@/lib/api';

const SID_COOKIE = 'visit_sid';
const LAST_ACTIVE_KEY = 'visit_sid_last';
const IDLE_WINDOW_MS = 30 * 60 * 1000; // 30 دقيقة خمول = جلسة جديدة

function readCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const hit = document.cookie
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(name + '='));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : '';
}

function writeSessionCookie(name: string, value: string) {
  // بدون Max-Age/Expires → كوكي جلسة: يموت بإغلاق المتصفح بالكامل.
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; SameSite=Lax`;
}

function newSessionId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {}
  return 'sid-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

/** معرّف جلسة الزيارة الحالية — يفضل ثابت طول ما الجلسة شغالة. */
export function getVisitSessionId(): string {
  if (typeof window === 'undefined') return '';
  let sid = readCookie(SID_COOKIE);
  const last = Number(window.localStorage.getItem(LAST_ACTIVE_KEY) || 0);
  const idleTooLong = last > 0 && Date.now() - last > IDLE_WINDOW_MS;
  if (!sid || idleTooLong) {
    sid = newSessionId();
    writeSessionCookie(SID_COOKIE, sid);
  }
  try {
    window.localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
  } catch {}
  return sid;
}

/**
 * تسجيل زيارة متجر (مرة لكل جلسة — الباكند بيمنع التكرار بـ UNIQUE).
 * fire-and-forget: أي فشل لا يؤثر على الصفحة إطلاقًا.
 */
export function trackShopVisit(shopId: string, source: 'site' | 'app'): void {
  if (typeof window === 'undefined' || !shopId) return;
  try {
    const body = JSON.stringify({
      path: window.location.pathname,
      shop_id: shopId,
      session_id: getVisitSessionId(),
      source,
      device_type:
        typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)
          ? 'mobile'
          : 'desktop',
    });
    fetch(apiPath('/analytics/visits'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-App-Scope': APP_SCOPE },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {}
}
