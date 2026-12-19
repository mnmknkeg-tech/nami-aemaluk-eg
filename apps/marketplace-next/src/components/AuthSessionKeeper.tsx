'use client';

import { useEffect } from 'react';
import { isSessionActive, refreshAccessToken } from '@/lib/api';

const REFRESH_LEAD_MS = 90_000;
const FALLBACK_ACCESS_LIFETIME_MS = 15 * 60_000;

function toExpiry(value: unknown): number {
  if (typeof value === 'number') {
    return value > 1e12 ? value : value * 1000;
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

/**
 * Keeps marketplace cookie sessions alive while the customer is active.
 * The backend remains authoritative: this only schedules calls to the
 * dedicated refresh endpoint and never stores credentials in JavaScript.
 */
export function AuthSessionKeeper() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let scheduledExpiry = 0;
    let stopped = false;

    const clearTimer = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      scheduledExpiry = 0;
    };

    const schedule = (rawExpiry?: unknown) => {
      clearTimer();
      const expiry = toExpiry(rawExpiry) || Date.now() + FALLBACK_ACCESS_LIFETIME_MS;
      scheduledExpiry = expiry;
      const delay = Math.max(1_000, expiry - REFRESH_LEAD_MS - Date.now());
      timer = setTimeout(() => {
        timer = null;
        void refreshAccessToken().then((token) => {
          // Retry transient network/5xx failures without signing the customer
          // out. Definitive auth failures clear the active marker in the API.
          if (!token && isSessionActive() && !stopped) {
            timer = setTimeout(() => {
              timer = null;
              void refreshAccessToken();
            }, 30_000);
          }
        });
      }, delay);
    };

    const onRefreshed = (event: Event) => {
      const detail = (event as CustomEvent<{ expiresAt?: unknown }>).detail;
      schedule(detail?.expiresAt);
    };

    const renewIfNeeded = () => {
      if (stopped || !isSessionActive()) return;
      // If the page slept through the refresh window, renew immediately.
      if (!scheduledExpiry || Date.now() >= scheduledExpiry - REFRESH_LEAD_MS) {
        if (timer !== null) clearTimeout(timer);
        timer = null;
        scheduledExpiry = 0;
        void refreshAccessToken();
      }
    };

    const onSessionStart = () => {
      if (isSessionActive()) void refreshAccessToken();
    };

    const onSessionEnd = () => clearTimer();

    window.addEventListener('ray-market-auth-refreshed', onRefreshed);
    window.addEventListener('ray-market-session-start', onSessionStart);
    window.addEventListener('ray-market-session-ended', onSessionEnd);
    window.addEventListener('ray-session-expired', onSessionEnd);
    window.addEventListener('focus', renewIfNeeded);
    document.addEventListener('visibilitychange', renewIfNeeded);

    // Restore an existing cookie session after a reload. Public visitors do
    // not hit /auth/refresh because they have no active-session marker.
    if (isSessionActive()) void refreshAccessToken();

    return () => {
      stopped = true;
      clearTimer();
      window.removeEventListener('ray-market-auth-refreshed', onRefreshed);
      window.removeEventListener('ray-market-session-start', onSessionStart);
      window.removeEventListener('ray-market-session-ended', onSessionEnd);
      window.removeEventListener('ray-session-expired', onSessionEnd);
      window.removeEventListener('focus', renewIfNeeded);
      document.removeEventListener('visibilitychange', renewIfNeeded);
    };
  }, []);

  return null;
}
