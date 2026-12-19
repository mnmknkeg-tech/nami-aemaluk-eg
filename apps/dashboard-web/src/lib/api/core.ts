/**
 * Unified API core for dashboard-web.
 *
 * One implementation replaces the two parallel refresh/401 code paths that
 * lived in lib/auth.tsx and lib/api/client.ts:
 *  - cookie-first auth (HttpOnly ray_access / ray_session) plus an optional
 *    one-way "bridge" Bearer handed over by /auth/callback;
 *  - structured 401 detection (error code first, message regex fallback);
 *  - a single module-level single-flight refresh shared by every caller;
 *  - one retry per request, then a single guarded session-expired event;
 *  - GET cache (30s TTL) + in-flight dedup keyed by path;
 *  - access-token expiry tracking so auth-scheduler can refresh proactively.
 *
 * Signatures match the old apiRequest/apiRequestWithMeta, so the 674
 * existing call sites keep working untouched.
 */
import { clearToken, readToken, writeUserJSON } from '../session-keys';

const API_BASE = '/api/v1';
const APP_SCOPE = 'dashboard';
const GET_TTL_MS = 30_000;
const GET_ERROR_TTL_MS = 1_000;

/** Endpoints that own auth themselves and must never trigger a refresh retry. */
const AUTH_PATHS = [
  '/auth/refresh',
  '/auth/login',
  '/auth/signup',
  '/auth/logout',
  '/auth/password',
  '/auth/verify-email',
  '/auth/resend-verification',
  '/auth/2fa',
];

/** Structured codes the Go backend returns on expired credentials
 *  (envelope: { success:false, error:<code>, message }). */
const EXPIRED_CODES = new Set([
  'invalid_token',
  'invalid_refresh_token',
  'session_expired',
  'session_error',
  'missing_refresh_token',
  'missing_auth',
  'unauthenticated',
  'token_expired',
  'http_401',
]);

/** Legacy fallback: message-text detection (pre structured-code backends). */
const EXPIRED_MSG_RE = /expired|invalid token|invalid_token/i;

export interface CoreResult<T> {
  data: T;
  meta: any;
  raw: any;
}

// ---------------------------------------------------------------------------
// Access-expiry tracking (feeds the proactive scheduler)
// ---------------------------------------------------------------------------
let accessExpiresAt = 0;
const expiryListeners = new Set<(expiresAt: number) => void>();

function normalizeExpiry(value: unknown): number {
  if (typeof value === 'number') return value > 1e12 ? value : value * 1000;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

let sessionExpiredDispatched = false;

/** Records auth success: re-arms the guarded expired flag and publishes the
 *  new access-token deadline to the scheduler. */
export function noteAuthSuccess(expiresAt?: unknown): void {
  sessionExpiredDispatched = false;
  const ms = normalizeExpiry(expiresAt);
  if (ms) {
    accessExpiresAt = ms;
    for (const cb of expiryListeners) {
      try {
        cb(ms);
      } catch {
        /* listener errors must never break auth */
      }
    }
  }
}

export function getAccessExpiresAt(): number {
  return accessExpiresAt;
}

/** Subscribe to access-expiry changes (used by auth-scheduler). */
export function onAccessExpiry(cb: (expiresAt: number) => void): () => void {
  expiryListeners.add(cb);
  return () => expiryListeners.delete(cb);
}

// ---------------------------------------------------------------------------
// Guarded session-expired event — at most one per dead session
// ---------------------------------------------------------------------------
export function dispatchSessionExpired(): void {
  if (sessionExpiredDispatched) return;
  sessionExpiredDispatched = true;
  accessExpiresAt = 0;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('ray-session-expired'));
  }
}

/** Test helper: allows the next expiry to dispatch again. */
export function resetSessionExpiredGuard(): void {
  sessionExpiredDispatched = false;
}

function getCsrf(): string {
  if (typeof document === 'undefined') return '';
  return document.cookie.match(/ray_csrf=([^;]+)/)?.[1] || '';
}

function isAuthPath(path: string): boolean {
  return AUTH_PATHS.some((p) => path.startsWith(p));
}

/** Media completion is best-effort: a finished object must not log the merchant
 * out when the bookkeeping request briefly loses auth or the API is restarting. */
function isMediaPath(path: string): boolean {
  return path.startsWith('/media/');
}

// ---------------------------------------------------------------------------
// Single-flight silent refresh
// ---------------------------------------------------------------------------
/** Structured refresh-failure codes that mean the token is definitively
 *  dead — retrying cannot help and only adds latency before the guarded
 *  logout. Anything else (network error, 5xx, session_error during a
 *  deploy) is treated as transient and may be retried once. */
const DEFINITIVE_REFRESH_CODES = new Set([
  'invalid_refresh_token',
  'session_expired',
  'missing_refresh_token',
]);

interface RefreshOutcome {
  token: string | null;
  /** True when the refresh endpoint structurally rejected the token. */
  definitive: boolean;
}

let refreshInFlight: Promise<RefreshOutcome> | null = null;

/**
 * Silently exchanges the ray_session cookie for a fresh access token.
 * Concurrent callers share one in-flight promise, so ten parallel 401s
 * produce exactly one POST /auth/refresh.
 */
function silentRefresh(): Promise<RefreshOutcome> {
  if (typeof window === 'undefined') {
    return Promise.resolve({ token: null, definitive: true });
  }
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async (): Promise<RefreshOutcome> => {
    try {
      const csrf = getCsrf();
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-App-Scope': APP_SCOPE,
          ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
        },
        body: '{}',
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        const code = String(errBody?.error || errBody?.data?.error || '');
        return { token: null, definitive: DEFINITIVE_REFRESH_CODES.has(code) };
      }
      const body = await res.json().catch(() => null);
      const accessToken: string | null =
        body?.data?.token?.accessToken || body?.token?.accessToken || null;

      // Cookie-first SessionResponse intentionally contains no token:
      // { user, authenticated, expiresAt }. The backend has already rotated
      // the HttpOnly cookies on this successful response, so absence of a
      // JS-readable token is NOT a refresh failure.
      const expiresAt =
        body?.data?.token?.expiresAt ||
        body?.token?.expiresAt ||
        body?.data?.expiresAt ||
        body?.expiresAt ||
        null;
      const cookieSessionRenewed =
        body?.data?.authenticated === true ||
        body?.authenticated === true ||
        Boolean(expiresAt);
      if (!accessToken && !cookieSessionRenewed) {
        return { token: null, definitive: false };
      }
      noteAuthSuccess(expiresAt);
      // Cookies are now the source of truth — retire the one-way bridge
      // token that /auth/callback may have planted in localStorage.
      clearToken();

      const user = body?.data?.user || body?.user;
      if (user && typeof window !== 'undefined') {
        writeUserJSON(JSON.stringify(user));
        window.dispatchEvent(new Event('ray-user-refreshed'));
      }
      return { token: accessToken || 'cookie-session-active', definitive: false };
    } catch {
      // Network-level failure: state unknown, never definitive.
      return { token: null, definitive: false };
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

/** Public wrapper — the plain access token (or null), as callers expect. */
export async function refreshSession(): Promise<string | null> {
  return (await silentRefresh()).token;
}

// ---------------------------------------------------------------------------
// 401/403 classification & recovery
// ---------------------------------------------------------------------------
/**
 * True when a failed response means "credentials expired/invalid/mismatched, refresh
 * and retry" — covers 401 (token expired/invalid) as well as 403 (insufficient role,
 * permission or shop mismatch that can be fixed by refreshing claims or clearing a
 * stale bridge token).
 */
export function isAuthExpired(status: number, body: any, path: string): boolean {
  if (status !== 401 && status !== 403) return false;
  if (isAuthPath(path)) return false;

  const code =
    (typeof body?.error === 'string' && body.error) ||
    (typeof body?.code === 'string' && body.code) ||
    '';
  const message = String(body?.message || body?.error || '').toLowerCase();

  if (status === 401) {
    if (code) return EXPIRED_CODES.has(code);
    return EXPIRED_MSG_RE.test(message);
  }

  // status === 403
  // If the user had a local bridge token, or the server rejected due to role/shop mismatch
  if (
    code === 'insufficient_role' ||
    code === 'insufficient_permissions' ||
    code.toLowerCase() === 'unauthorized' ||
    message.includes('unauthorized') ||
    message.includes('صلاحية') ||
    message.includes('غير مصرح') ||
    Boolean(readToken())
  ) {
    return true;
  }

  return false;
}

// ---------------------------------------------------------------------------
// Request body
// ---------------------------------------------------------------------------
function buildHeaders(options: RequestInit): Headers {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = new Headers(options.headers);
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('X-App-Scope')) {
    headers.set('X-App-Scope', APP_SCOPE);
  }
  const csrf = getCsrf();
  const method = (options.method || 'GET').toUpperCase();
  if (csrf && method !== 'GET' && method !== 'HEAD' && !headers.has('X-CSRF-Token')) {
    headers.set('X-CSRF-Token', csrf);
  }
  // Bridge Bearer: only while a callback-handwritten token exists. Normal
  // cookie sessions send no Authorization header at all.
  const bridge = readToken();
  if (bridge && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${bridge}`);
  }
  return headers;
}

async function performRequest(
  path: string,
  options: RequestInit
): Promise<{ res: Response; body: any }> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: buildHeaders(options),
    credentials: 'include',
  });
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  return { res, body };
}

function throwApiError(status: number, body: any): never {
  const message = String(body?.message || body?.error || 'Request failed');
  const err = new Error(message) as Error & { status?: number };
  err.status = status;
  throw err;
}

/**
 * Core request: fetch → (on auth-expired 401 or 403) single-flight refresh →
 * retry exactly once → guarded session-expired + throw. Never loops.
 */
async function execute(
  path: string,
  options: RequestInit,
  _retried: boolean
): Promise<{ res: Response; body: any }> {
  let result = await performRequest(path, options);

  if (isAuthExpired(result.res.status, result.body, path) && !_retried) {
    const hadBridgeToken = Boolean(readToken());
    // Clear any stale local bridge token immediately so retries rely on HttpOnly cookies
    clearToken();

    const first = await silentRefresh();
    if (first.token || hadBridgeToken) {
      result = await performRequest(path, options);
    } else if (result.res.status === 401 && !isMediaPath(path)) {
      // A structurally rejected token is dead — end the session right away.
      // A transient failure (network blip, 5xx, session_error mid-deploy)
      // must never end a live session: after a short wait, try the silent
      // refresh exactly one more time — never loops.
      if (!first.definitive) {
        await new Promise((resolve) => setTimeout(resolve, 700));
        const second = await silentRefresh();
        if (second.token) {
          result = await performRequest(path, options);
        }
      }
      if (!result.res.ok) {
        dispatchSessionExpired();
        const err = new Error('انتهت الجلسة، من فضلك سجل الدخول من جديد') as Error & {
          status?: number;
        };
        err.status = 401;
        throw err;
      }
    }
  }

  if (!result.res.ok) {
    throwApiError(result.res.status, result.body);
  }
  return result;
}

// ---------------------------------------------------------------------------
// GET cache + in-flight dedup
// ---------------------------------------------------------------------------
const getCache = new Map<string, { at: number; raw: any }>();
const inflightGets = new Map<string, { gen: number; promise: Promise<any> }>();
const failedGets = new Map<string, { at: number; error: unknown }>();

// The access/refresh tokens live in httpOnly cookies, so the CSRF cookie is
// the only session identity marker readable from JS. Cache keys are scoped
// by it and the whole cache is flushed when the value changes: a new login
// (new session, new CSRF) can never read the previous account's cached
// rows, even if some future auth path forgets to call clearApiCache().
let cacheScopeSeen: string | null = null;

function cacheScope(): string {
  if (typeof document === 'undefined') return '';
  return document.cookie.match(/ray_csrf=([^;]+)/)?.[1] || '';
}

/**
 * Cache generation — bumps on every non-GET mutation (clearApiCache).
 * GETs that STARTED before a mutation must never publish their
 * (pre-mutation) response into the post-mutation cache, and must never be
 * deduped onto by post-mutation callers. That race poisoned the cache after
 * every toggle: PATCH /shops/me cleared the cache, an in-flight GET
 * completed right after and re-wrote the OLD shop config into it, and the
 * modal's post-save refetch then got served the stale body — the toggle
 * visually reverted and only a manual refresh showed the saved state.
 */
let cacheGen = 0;

export function clearApiCache(): void {
  getCache.clear();
  failedGets.clear();
  inflightGets.clear();
  cacheGen += 1;
}

function cachedGet(path: string, options: RequestInit): Promise<any> {
  const scope = cacheScope();
  if (scope !== cacheScopeSeen) {
    // Identity changed under us (re-login, account switch) — nothing from
    // the old identity may be served.
    cacheScopeSeen = scope;
    clearApiCache();
  }
  const key = scope ? `${scope}|${path}` : path;
  const genAtStart = cacheGen;
  if (options.cache === 'no-store') {
    getCache.delete(key);
    failedGets.delete(key);
    return execute(path, options, false).then(({ body }) => body);
  }
  const hit = getCache.get(key);
  if (hit && Date.now() - hit.at < GET_TTL_MS) {
    return Promise.resolve(hit.raw);
  }
  const failed = failedGets.get(key);
  if (failed && Date.now() - failed.at < GET_ERROR_TTL_MS) {
    return Promise.reject(failed.error);
  }
  if (failed) failedGets.delete(key);
  const pending = inflightGets.get(key);
  // Dedup only onto an in-flight GET from the SAME generation — a promise
  // started before the last mutation carries pre-mutation data.
  if (pending && pending.gen === genAtStart) return pending.promise;
  if (pending) inflightGets.delete(key);

  const promise = execute(path, options, false)
    .then((result) => {
      failedGets.delete(key);
      if (cacheGen === genAtStart) {
        getCache.set(key, { at: Date.now(), raw: result.body });
      }
      return result.body;
    })
    .catch((error: unknown) => {
      if (cacheGen === genAtStart) {
        failedGets.set(key, { at: Date.now(), error });
      }
      throw error;
    })
    .finally(() => {
      // Remove the entry only if it is still ours (a newer generation may
      // have registered its own in-flight GET for the same key meanwhile).
      const current = inflightGets.get(key);
      if (current && current.promise === promise) inflightGets.delete(key);
    });
  inflightGets.set(key, { gen: genAtStart, promise });
  return promise;
}

function unwrap(body: any): any {
  return body && typeof body === 'object' && 'data' in body ? body.data : body;
}

// ---------------------------------------------------------------------------
// Public API — signatures identical to the legacy implementations
// ---------------------------------------------------------------------------

/** Returns the payload (same unwrapping the old apiRequest did). */
export async function apiRequest<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();

  if (method !== 'GET') {
    clearApiCache();
    const { body } = await execute(path, options, false);
    return unwrap(body) as T;
  }

  const body = await cachedGet(path, options);
  return unwrap(body) as T;
}

/** Same as apiRequest but keeps meta/paging information for table views. */
export async function apiRequestWithMeta<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<CoreResult<T>> {
  const method = (options.method || 'GET').toUpperCase();

  let body: any;
  if (method !== 'GET') {
    // Full clear (incl. in-flight dedup + generation bump), same as apiRequest.
    clearApiCache();
    ({ body } = await execute(path, options, false));
  } else {
    body = await cachedGet(path, options);
  }
  if (body && typeof body === 'object' && 'data' in body) {
    return { data: body.data as T, meta: body.meta || null, raw: body };
  }
  return { data: body as T, meta: null, raw: body };
}
