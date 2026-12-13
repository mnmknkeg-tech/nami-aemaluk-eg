'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Blocks, ExternalLink, LayoutGrid, Power, Puzzle, RefreshCw, Trash2 } from 'lucide-react';
import { appsApi, DashboardApp, ShopApp } from '@/lib/api/apps';

// ---------------------------------------------------------------------------
// صفحة التطبيقات — أول بوابة تطبيقات حقيقية داخل اللوحة.
// التطبيقات الداخلية ميزات مدمجة؛ الخارجية تُفتح بتبويب جديد عبر توكن دخول
// موحد قصير العمر (SSO) فيتفتح التطبيق المنفصل من غير تسجيل دخول تاني.
// ---------------------------------------------------------------------------

const APP_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  tables: Blocks,
};

export default function AppsPage() {
  const [apps, setApps] = useState<DashboardApp[]>([]);
  const [installed, setInstalled] = useState<Record<string, ShopApp>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [launchingKey, setLaunchingKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [catalog, mine] = await Promise.all([
        appsApi.list().catch(() => [] as DashboardApp[]),
        appsApi.myApps().catch(() => [] as ShopApp[]),
      ]);
      setApps(Array.isArray(catalog) ? catalog : []);
      const map: Record<string, ShopApp> = {};
      for (const sa of Array.isArray(mine) ? mine : []) {
        const k = sa.appKey || (sa as any).key;
        if (k) map[k] = sa;
      }
      setInstalled(map);
    } catch (e: any) {
      setError(e?.message || 'تعذر تحميل التطبيقات');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const installedKeys = useMemo(() => new Set(Object.keys(installed)), [installed]);

  const act = async (key: string, fn: () => Promise<void>, message?: string) => {
    setBusyKey(key);
    setError('');
    setNotice('');
    try {
      await fn();
      if (message) setNotice(message);
      await load();
    } catch (e: any) {
      setError(e?.message || 'فشل تنفيذ العملية');
    } finally {
      setBusyKey(null);
    }
  };

  const openApp = async (key: string) => {
    setLaunchingKey(key);
    setError('');
    setNotice('');
    try {
      const info = await appsApi.launch(key);
      if (!info?.url || !info?.token) {
        setError('لم يتم ضبط رابط التطبيق بعد');
        return;
      }
      const sep = info.url.includes('?') ? '&' : '?';
      window.open(`${info.url}${sep}token=${encodeURIComponent(info.token)}`, '_blank', 'noopener');
    } catch (e: any) {
      setError(e?.message || 'تعذر فتح التطبيق');
    } finally {
      setLaunchingKey(null);
    }
  };

  return (
    <div dir="rtl" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
      {/* الترويسة */}
      <div className="flex items-center justify-between gap-3 flex-wrap mb-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-violet-100 text-violet-600 flex items-center justify-center">
            <Puzzle className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">التطبيقات</h1>
            <p className="text-sm text-slate-500">
              أضف قدرات جديدة لمتجرك — التطبيقات الخارجية تُفتح مباشرة من غير تسجيل دخول إضافي
            </p>
          </div>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          تحديث
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold px-4 py-3">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-bold px-4 py-3">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-slate-100 bg-white p-5 animate-pulse">
              <div className="h-10 w-10 rounded-xl bg-slate-100 mb-3" />
              <div className="h-4 w-1/2 bg-slate-100 rounded mb-2" />
              <div className="h-3 w-3/4 bg-slate-100 rounded mb-6" />
              <div className="h-9 w-full bg-slate-100 rounded-xl" />
            </div>
          ))}
        </div>
      ) : apps.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-slate-500 font-bold">
          لا توجد تطبيقات متاحة بعد
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {apps.map((app) => {
            const shopApp = installed[app.key];
            const isInstalled = installedKeys.has(app.key) && shopApp?.status === 'INSTALLED';
            const isActive = Boolean(shopApp?.isActive);
            const external = app.kind === 'external';
            const Icon = APP_ICONS[app.key] || LayoutGrid;
            const busy = busyKey === app.key;

            return (
              <div
                key={app.key}
                className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-extrabold text-slate-900 truncate">{app.name}</h3>
                      <span className="text-[11px] font-bold text-slate-400 bg-slate-50 border border-slate-100 rounded-full px-2 py-0.5">
                        v{app.version}
                      </span>
                      {external && (
                        <span className="text-[11px] font-bold text-violet-600 bg-violet-50 border border-violet-100 rounded-full px-2 py-0.5">
                          تطبيق خارجي
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-500 mt-2 leading-relaxed line-clamp-3">
                      {app.description || '—'}
                    </p>
                  </div>
                  <div
                    className={`shrink-0 w-11 h-11 rounded-xl flex items-center justify-center ${
                      isActive ? 'bg-violet-100 text-violet-600' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                </div>

                {/* حالة التثبيت */}
                <div className="text-xs font-bold mb-3">
                  {isInstalled ? (
                    isActive ? (
                      <span className="text-emerald-600">● مثبت ويعمل</span>
                    ) : (
                      <span className="text-amber-600">● مثبت — معطل</span>
                    )
                  ) : (
                    <span className="text-slate-400">○ غير مثبت</span>
                  )}
                </div>

                <div className="mt-auto flex items-center gap-2 flex-wrap">
                  {!isInstalled ? (
                    <button
                      onClick={() =>
                        act(app.key, () => appsApi.install(app.key), `تم تثبيت «${app.name}»`)
                      }
                      disabled={busy}
                      className="rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-bold px-4 py-2"
                    >
                      تثبيت التطبيق
                    </button>
                  ) : (
                    <>
                      {external && (
                        <button
                          onClick={() => openApp(app.key)}
                          disabled={!isActive || launchingKey !== null || busy || !app.launchUrl}
                          title={app.launchUrl ? undefined : 'رابط التطبيق لم يُضبط بعد'}
                          className="inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold px-4 py-2"
                        >
                          <ExternalLink className="w-4 h-4" />
                          {launchingKey === app.key ? 'جارٍ الفتح…' : 'فتح التطبيق'}
                        </button>
                      )}
                      <button
                        onClick={() =>
                          isActive
                            ? act(app.key, () => appsApi.disable(app.key), `تم تعطيل «${app.name}»`)
                            : act(app.key, () => appsApi.enable(app.key), `تم تفعيل «${app.name}»`)
                        }
                        disabled={busy}
                        className="inline-flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 hover:bg-amber-100 disabled:opacity-50 text-sm font-bold px-3 py-2"
                      >
                        <Power className="w-4 h-4" />
                        {isActive ? 'تعطيل' : 'تفعيل'}
                      </button>
                      <button
                        onClick={() =>
                          act(app.key, () => appsApi.uninstall(app.key), `تم إزالة «${app.name}»`)
                        }
                        disabled={busy}
                        className="inline-flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 disabled:opacity-50 text-sm font-bold px-3 py-2"
                      >
                        <Trash2 className="w-4 h-4" />
                        إزالة
                      </button>
                    </>
                  )}
                </div>

                {isInstalled && external && isActive && !app.launchUrl && (
                  <p className="text-xs text-slate-400 mt-3">
                    رابط التطبيق لم يُضبط بعد — يُضبط من لوحة الإدارة.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
