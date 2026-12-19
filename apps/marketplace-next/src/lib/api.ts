const RAW_BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://ray-backend-go-production.up.railway.app'
    : 'http://localhost:4000');

const DEFAULT_API_TIMEOUT_MS = 15_000;
const API_TIMEOUT_MS = parsePositiveInteger(
  process.env.NEXT_PUBLIC_API_TIMEOUT_MS,
  DEFAULT_API_TIMEOUT_MS
);

function parsePositiveInteger(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function mergeSignals(timeoutSignal: AbortSignal, requestSignal?: AbortSignal): AbortSignal {
  if (!requestSignal) return timeoutSignal;

  const controller = new AbortController();
  const abort = () => controller.abort();

  if (timeoutSignal.aborted || requestSignal.aborted) {
    controller.abort();
    return controller.signal;
  }

  timeoutSignal.addEventListener('abort', abort, { once: true });
  requestSignal.addEventListener('abort', abort, { once: true });

  return controller.signal;
}

// Identifies the calling app so the backend scopes auth cookies per product
// (ray_session-market / ray_session-dashboard) — a dashboard login and a
// marketplace login then coexist instead of overwriting each other.
/** Scope header the backend needs to resolve THIS app's cookie names. */
export const APP_SCOPE = 'market';

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit & { next?: { revalidate?: number | false; tags?: string[] } } = {}
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  const headers = new Headers(init.headers);
  if (!headers.has('X-App-Scope')) {
    headers.set('X-App-Scope', APP_SCOPE);
  }

  try {
    return await fetch(input, {
      ...init,
      headers,
      signal: mergeSignals(controller.signal, init.signal ?? undefined),
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`API request timed out after ${API_TIMEOUT_MS}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

// Strip invisible characters (BOM, zero-width, RTL/LTR marks) that sneak in
// via copy-paste from rich-text sources and break fetch silently.
const BACKEND_URL = RAW_BACKEND_URL.replace(
  /[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g,
  ''
).replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function apiPath(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return normalized.startsWith('/api') ? normalized : `/api/v1${normalized}`;
}

function extractErrorMessage(
  body: unknown,
  fallback: string
): { message: string; code?: string; details?: unknown } {
  if (!body || typeof body !== 'object') return { message: fallback };

  const record = body as Record<string, unknown>;
  const data =
    record.data && typeof record.data === 'object'
      ? (record.data as Record<string, unknown>)
      : undefined;
  const message =
    (typeof record.message === 'string' && record.message) ||
    (typeof record.error === 'string' && record.error) ||
    (typeof data?.error === 'string' && data.error) ||
    fallback;
  const code =
    (typeof record.code === 'string' && record.code) ||
    (typeof data?.code === 'string' && data.code) ||
    undefined;

  return { message, code, details: record.details ?? data?.details };
}

/**
 * Normalizes an unknown thrown value into a user-facing message. Replaces
 * the old `catch (err: any)` + `err?.message || fallback` idiom so no catch
 * block needs an implicit-any binding.
 */
export function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.message || fallback;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/**
 * رسالة ودية لسطح المستخدم — أخطاء المصادقة (401) بتتحول لرسالة جلسة واضحة
 * بدل الرسالة الخام من الباك إند (زي «missing token») اللي بتبهر المستخدم.
 * الصفحات المحمية بتستخدمها في الـ catch بتاعها.
 */
export function friendlyError(err: unknown, fallback: string): string {
  if (err instanceof ApiError && err.status === 401) {
    return 'انتهت مدة الجلسة — سجّل الدخول من جديد';
  }
  return errorMessage(err, fallback);
}

export function backendApiUrl(path: string): string {
  return `${BACKEND_URL}${apiPath(path)}`;
}

/**
 * Pull the array out of a backend list response, whatever envelope it wears.
 *
 * Endpoints are inconsistent: some return a bare array, some
 * `{data: [...]}`, some paginated `{data: null, meta: {total: 0}}` (an
 * EMPTY page — `data` is null, not `[]`). Naive `res?.data ?? res ?? []`
 * chains fall through `null` and hand the whole envelope to `.map`/
 * `.filter`, which crashes the page (the "حدث خطأ غير متوقع" boundary).
 * This always returns a real array.
 */
export function extractList<T = unknown>(res: unknown): T[] {
  const r = res as Record<string, any> | undefined | null;
  if (Array.isArray(res)) return res as T[];
  if (Array.isArray(r?.data)) return r.data as T[];
  if (Array.isArray(r?.data?.items)) return r.data.items as T[];
  if (Array.isArray(r?.data?.orders)) return r.data.orders as T[];
  if (Array.isArray(r?.data?.bookings)) return r.data.bookings as T[];
  if (Array.isArray(r?.items)) return r.items as T[];
  if (Array.isArray(r?.orders)) return r.orders as T[];
  if (Array.isArray(r?.bookings)) return r.bookings as T[];
  return [];
}

export function backendOrigin(): string {
  return new URL(BACKEND_URL).origin;
}

// ── Session state (cookie-first) ────────────────────────────────────────────
// The HttpOnly ray_access/ray_session cookies are the real credential. What
// remains in localStorage is:
//   - a NON-secret UI flag saying "this browser has an active session", and
//   - a legacy access token (read-only) kept only as a header fallback for
//     pre-migration users; it is retired on the first successful refresh.
const TOKEN_KEY = 'ray_market_token';
const LEGACY_TOKEN_KEYS = ['ray_token', 'token'] as const;
const SESSION_ACTIVE_KEY = 'ray_market_session';

export function getStoredAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  const scoped = localStorage.getItem(TOKEN_KEY);
  if (scoped) return scoped;
  // Read-only legacy lookup — never re-written (no new localStorage writes
  // on the auth path; cookies are the primary credential).
  for (const key of LEGACY_TOKEN_KEYS) {
    const legacy = localStorage.getItem(key);
    if (legacy) return legacy;
  }
  return null;
}

/** Sync "logged in?" gate for UI (checkout guest detection, profile
 *  redirects, navbar). Cookie-first; a legacy stored token also counts so
 *  pre-migration users aren't bounced before their first refresh. */
export function isSessionActive(): boolean {
  if (typeof window === 'undefined') return false;
  if (localStorage.getItem(SESSION_ACTIVE_KEY) === '1') return true;
  return !!getStoredAuthToken();
}

/** Marks the UI session active after a successful login/refresh. */
export function markSessionActive(): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SESSION_ACTIVE_KEY, '1');
  window.dispatchEvent(new Event('ray-market-session-start'));
}

/** Removes ONLY the legacy bridge token (session flag stays). */
function retireStoredToken(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_KEY);
  for (const key of LEGACY_TOKEN_KEYS) localStorage.removeItem(key);
}

/** Full logout: local state + the server-side cookie session. Clearing
 *  localStorage alone would leave a live HttpOnly session behind on a
 *  shared machine. */
export function clearStoredAuthToken() {
  retireStoredToken();
  if (typeof window === 'undefined') return;
  localStorage.removeItem(SESSION_ACTIVE_KEY);
  window.dispatchEvent(new Event('ray-market-session-ended'));
  // /auth/logout is CSRF-exempt by design, so no X-CSRF-Token needed here.
  void fetch(apiPath('/auth/logout'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', 'X-App-Scope': APP_SCOPE },
    body: '{}',
  }).catch(() => {});
}

/** Double-submit CSRF token (ray_csrf is deliberately readable by JS). */
export function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  return document.cookie.match(/ray_csrf=([^;]+)/)?.[1] || null;
}

// ── Silent access-token refresh ──────────────────────────────────────────────
// The access token is short-lived; the session lives in the ray_session
// cookie. When a call comes back 401 we refresh once (single-flight so
// concurrent failures share one request) and retry with the new token.

let refreshInFlight: Promise<string | null> | null = null;
let lastRefreshAt = 0;
/** In-memory marker of the last successful refresh (never persisted). */
let lastFreshAccessToken: string | null = null;
/** Fires ray-session-expired at most once per dead session. */
let sessionExpiredDispatched = false;
let lastRefreshDefinitive = false;
const DEFINITIVE_REFRESH_CODES = new Set([
  'invalid_refresh_token',
  'session_expired',
  'missing_refresh_token',
]);
/** Paths that must never trigger a refresh retry (they manage auth themselves). */
const AUTH_PATHS = ['/auth/refresh', '/auth/login', '/auth/signup', '/auth/logout'];

function dispatchSessionExpiredOnce() {
  if (sessionExpiredDispatched) return;
  sessionExpiredDispatched = true;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('ray-session-expired'));
  }
}

export async function refreshAccessToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  if (refreshInFlight) return refreshInFlight;
  // A refresh that succeeded less than 10s ago — callers only need a truthy
  // "session is fresh" marker (they re-read the stored token themselves
  // when building headers), so serve it from memory instead of refetching.
  if (Date.now() - lastRefreshAt < 10_000) {
    return lastFreshAccessToken || (isSessionActive() ? 'session-active' : null);
  }

  refreshInFlight = (async () => {
    lastRefreshDefinitive = false;
    try {
      const res = await fetchWithTimeout(apiPath('/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const errorBody = await res.json().catch(() => null);
        const code = String(
          errorBody?.error ||
          errorBody?.code ||
          errorBody?.data?.error ||
          errorBody?.data?.code ||
          ''
        );
        lastRefreshDefinitive = DEFINITIVE_REFRESH_CODES.has(code);
        if (lastRefreshDefinitive) {
          retireStoredToken();
          localStorage.removeItem(SESSION_ACTIVE_KEY);
          dispatchSessionExpiredOnce();
        }
        return null;
      }
      const body = await res.json().catch(() => null);
      const accessToken =
        body?.data?.token?.accessToken ||
        body?.data?.accessToken ||
        body?.token?.accessToken ||
        null;
      const expiresAt =
        body?.data?.token?.expiresAt ||
        body?.token?.expiresAt ||
        body?.data?.expiresAt ||
        body?.expiresAt ||
        null;

      // Cookie-first SessionResponse intentionally omits tokens from JSON.
      // A successful authenticated response means the backend has already
      // rotated the HttpOnly cookies; don't mistake that for refresh failure.
      const cookieSessionRenewed =
        body?.data?.authenticated === true ||
        body?.authenticated === true ||
        Boolean(expiresAt);
      if (!accessToken && !cookieSessionRenewed) return null;

      retireStoredToken();
      localStorage.setItem(SESSION_ACTIVE_KEY, '1');
      lastFreshAccessToken = accessToken || 'cookie-session-active';
      lastRefreshAt = Date.now();
      sessionExpiredDispatched = false;
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('ray-market-auth-refreshed', { detail: { expiresAt } })
        );
      }
      return lastFreshAccessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

/**
 * True when the request failed with credentials we can try to renew.
 * Cookie-only sessions (no stored Bearer — the post-upgrade default) are
 * covered too: any 401 outside the auth endpoints earns exactly one
 * refresh+retry (the retry flag lives at the call site, so no loops).
 */
function isRefreshableAuthFailure(status: number, path: string): boolean {
  return status === 401 && !AUTH_PATHS.some((p) => path.includes(p));
}

async function tryRefresh(): Promise<string | null> {
  const token = await refreshAccessToken();
  if (!token && lastRefreshDefinitive) {
    // Only a definitive server rejection ends the local session. Network,
    // timeout and 5xx failures are transient and must not log the customer out.
    retireStoredToken();
    if (typeof window !== 'undefined') {
      localStorage.removeItem(SESSION_ACTIVE_KEY);
    }
    dispatchSessionExpiredOnce();
  }
  return token;
}

export async function jsonRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const send = async (): Promise<Response> => {
    const token = getStoredAuthToken();
    const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
    const headers = new Headers(init.headers);
    if (!isFormData && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    // Cookie-authenticated mutations must satisfy the double-submit check
    // (Bearer is exempt, cookies are not).
    const method = (init.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      const csrf = getCsrfToken();
      if (csrf && !headers.has('X-CSRF-Token')) headers.set('X-CSRF-Token', csrf);
    }
    return fetchWithTimeout(apiPath(path), {
      ...init,
      headers,
      credentials: init.credentials ?? 'include',
    });
  };

  let res = await send();

  // Access token expired (or cookie-only session) — renew once, retry once.
  if (isRefreshableAuthFailure(res.status, path)) {
    const fresh = await tryRefresh();
    if (fresh) {
      res = await send();
    }
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const fallback = `API Error: ${res.status} ${res.statusText}`;
    const error = extractErrorMessage(data, fallback);
    throw new ApiError(error.message, res.status, error.code, error.details);
  }
  return data?.data !== undefined ? data.data : data;
}

export interface ApiOptions {
  revalidate?: number;
  tags?: string[];
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

// Client-side GET cache + in-flight dedup. `next.revalidate` only applies to
// server-side fetches, so in the browser every navigation re-fired every
// request. A short TTL collapses repeat GETs; any non-GET clears the cache.
const CLIENT_GET_TTL_MS = 30_000;
const clientGetCache = new Map<string, { at: number; data: unknown }>();
const inflightGets = new Map<string, Promise<unknown>>();

async function apiFetch<T>(
  path: string,
  options?: ApiOptions & { method?: string; body?: unknown }
): Promise<T> {
  const method = (options?.method || 'GET').toUpperCase();

  if (typeof window !== 'undefined') {
    if (method !== 'GET') {
      clientGetCache.clear();
    } else if (options?.revalidate !== 0) {
      const hit = clientGetCache.get(path);
      if (hit && Date.now() - hit.at < CLIENT_GET_TTL_MS) {
        return hit.data as T;
      }
      const pending = inflightGets.get(path);
      if (pending) {
        return pending as Promise<T>;
      }
      const exec = apiFetchUncached<T>(path, options)
        .then((data) => {
          clientGetCache.set(path, { at: Date.now(), data });
          return data;
        })
        .finally(() => {
          inflightGets.delete(path);
        });
      inflightGets.set(path, exec);
      return exec;
    }
  }

  return apiFetchUncached<T>(path, options);
}

async function apiFetchUncached<T>(
  path: string,
  options?: ApiOptions & { method?: string; body?: unknown }
): Promise<T> {
  const send = async (): Promise<Response> => {
    const url = typeof window === 'undefined' ? backendApiUrl(path) : apiPath(path);

    let token: string | null = null;
    if (typeof window !== 'undefined') {
      token = getStoredAuthToken();
    }

    const isFormData = typeof FormData !== 'undefined' && options?.body instanceof FormData;
    const headers = new Headers(options?.headers);
    if (!isFormData && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    // Cookie-authenticated mutations must satisfy the double-submit check
    // (Bearer is exempt, cookies are not).
    const method = (options?.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      const csrf = getCsrfToken();
      if (csrf && !headers.has('X-CSRF-Token')) headers.set('X-CSRF-Token', csrf);
    }

    return fetchWithTimeout(url, {
      method: options?.method || 'GET',
      headers,
      body: options?.body
        ? isFormData
          ? (options.body as BodyInit)
          : JSON.stringify(options.body)
        : undefined,
      next: {
        revalidate: options?.revalidate ?? 3600,
        tags: options?.tags,
      },
      cache: options?.revalidate === 0 ? 'no-store' : undefined,
      signal: options?.signal,
    });
  };

  let res = await send();

  // Client-side 401 — renew from the session cookie once and retry once.
  if (typeof window !== 'undefined' && isRefreshableAuthFailure(res.status, path)) {
    const fresh = await tryRefresh();
    if (fresh) {
      res = await send();
    }
  }

  if (!res.ok) {
    // Handle 401 gracefully - don't throw for unauthorized on public endpoints
    if (res.status === 401) {
      const errorBody = await res.json().catch(() => null);
      const error = extractErrorMessage(errorBody, 'Unauthorized');
      throw new ApiError(error.message, 401, error.code || 'unauthorized', error.details);
    }
    const message = `API Error: ${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      const error = extractErrorMessage(body, message);
      throw new ApiError(error.message, res.status, error.code, error.details);
    } catch (error) {
      if (error instanceof ApiError) throw error;
    }
    throw new ApiError(message, res.status);
  }

  return res.json();
}

export const api = {
  get: <T>(path: string, options?: ApiOptions) => apiFetch<T>(path, options),
  post: <T>(path: string, body: unknown, options?: ApiOptions) =>
    apiFetch<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body: unknown, options?: ApiOptions) =>
    apiFetch<T>(path, { ...options, method: 'PATCH', body }),
  put: <T>(path: string, body: unknown, options?: ApiOptions) =>
    apiFetch<T>(path, { ...options, method: 'PUT', body }),
  delete: <T>(path: string, options?: ApiOptions) =>
    apiFetch<T>(path, { ...options, method: 'DELETE' }),
};

export { BACKEND_URL, API_TIMEOUT_MS };
