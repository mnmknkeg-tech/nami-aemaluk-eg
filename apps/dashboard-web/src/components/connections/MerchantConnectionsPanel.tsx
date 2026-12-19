'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, Link2, Loader2, Plus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { apiRequest } from '@/lib/auth';
import { useToast } from '../settings/ToastProvider';

type Connection = {
  id: string;
  label: string;
  hint: string;
  scopes: string[];
  expiresAt?: string | null;
  maxRequests?: number | null;
  requestCount: number;
  lastUsedAt?: string | null;
  createdAt: string;
  revokedAt?: string | null;
};

const SCOPE_OPTIONS = [
  {
    value: 'site.read',
    label: 'قراءة بيانات الموقع',
    description: 'قراءة الصفحات وإعدادات الموقع والإصدارات.',
  },
  { value: 'site.write', label: 'تعديل الموقع', description: 'حفظ التغييرات كمسودات.' },
  { value: 'site.publish', label: 'نشر الموقع', description: 'نشر المسودات على الموقع العام.' },
  {
    value: 'site.code.write',
    label: 'تعديل الكود الكامل',
    description: 'صلاحية متقدمة لا تمنحها إلا عند الضرورة.',
  },
];

export default function MerchantConnectionsTab() {
  const { toast } = useToast();
  const [items, setItems] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [label, setLabel] = useState('ChatGPT');
  const [scopes, setScopes] = useState<string[]>(['site.read']);
  const [expiryDays, setExpiryDays] = useState('90');
  const [maxRequests, setMaxRequests] = useState('');
  const [issued, setIssued] = useState<{ token: string; mcpUrl: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<Connection[]>('/shops/me/mcp/connections', {
        cache: 'no-store',
      });
      setItems(Array.isArray(data) ? data : []);
    } catch (error: any) {
      toast({ title: error?.message || 'تعذر تحميل الاتصالات', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    if (!label.trim()) {
      toast({ title: 'اكتب اسم الاتصال أولًا', variant: 'destructive' });
      return;
    }
    if (scopes.length === 0) {
      toast({ title: 'اختر صلاحية واحدة على الأقل', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const days = Number(expiryDays);
      const limit = maxRequests.trim() ? Number(maxRequests) : null;
      const payload = await apiRequest<{ connection: Connection; token: string; mcpUrl: string }>(
        '/shops/me/mcp/connections',
        {
          method: 'POST',
          body: JSON.stringify({
            label: label.trim(),
            scopes,
            expiresAt:
              Number.isFinite(days) && days > 0
                ? new Date(Date.now() + days * 86400000).toISOString()
                : null,
            maxRequests: limit,
          }),
        }
      );
      setIssued({ token: payload.token, mcpUrl: payload.mcpUrl });
      setLabel('');
      setMaxRequests('');
      setScopes(['site.read']);
      await load();
      toast({ title: 'تم إنشاء الاتصال', variant: 'success' });
    } catch (error: any) {
      toast({ title: error?.message || 'تعذر إنشاء الاتصال', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const revoke = async (id: string) => {
    if (!window.confirm('هل تريد إلغاء هذا الاتصال؟ لن يستطيع الشات استخدامه بعد ذلك.')) return;
    setRevoking(id);
    try {
      await apiRequest(`/shops/me/mcp/connections/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await load();
      toast({ title: 'تم إلغاء الاتصال', variant: 'success' });
    } catch (error: any) {
      toast({ title: error?.message || 'تعذر إلغاء الاتصال', variant: 'destructive' });
    } finally {
      setRevoking(null);
    }
  };

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: 'تم النسخ', variant: 'success' });
    } catch {
      toast({ title: 'تعذر النسخ من المتصفح', variant: 'destructive' });
    }
  };

  return (
    <div dir="rtl" className="space-y-6 text-right">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900">الاتصالات والتكاملات</h2>
          <p className="mt-1 text-sm text-slate-500">
            أنشئ اتصالًا آمنًا لربط متجرك بمساعد خارجي متوافق مع MCP.
          </p>
        </div>
        <button
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> تحديث
        </button>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="text-sky-600" size={20} />
          <h3 className="font-black text-slate-900">إنشاء اتصال جديد</h3>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-bold text-slate-700">
            اسم الاتصال
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              maxLength={80}
              placeholder="مثال: ChatGPT الخاص بالمتجر"
              className="w-full rounded-xl border border-slate-200 px-3 py-3 outline-none focus:border-sky-500"
            />
          </label>
          <label className="space-y-1 text-sm font-bold text-slate-700">
            مدة الصلاحية
            <select
              value={expiryDays}
              onChange={(e) => setExpiryDays(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-3"
            >
              <option value="30">30 يومًا</option>
              <option value="90">90 يومًا</option>
              <option value="180">180 يومًا</option>
              <option value="365">سنة</option>
              <option value="0">بدون انتهاء (غير موصى به)</option>
            </select>
          </label>
        </div>
        <label className="block space-y-1 text-sm font-bold text-slate-700">
          الحد الأقصى للطلبات (اختياري)
          <input
            type="number"
            min="1"
            max="1000000"
            value={maxRequests}
            onChange={(e) => setMaxRequests(e.target.value)}
            placeholder="اتركه فارغًا بدون حد"
            className="w-full rounded-xl border border-slate-200 px-3 py-3 outline-none focus:border-sky-500 sm:max-w-sm"
          />
        </label>
        <div className="space-y-2">
          <p className="text-sm font-black text-slate-800">الصلاحيات الممنوحة</p>
          {SCOPE_OPTIONS.map((scope) => (
            <label
              key={scope.value}
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-100 p-3 hover:bg-slate-50"
            >
              <input
                type="checkbox"
                checked={scopes.includes(scope.value)}
                onChange={(e) =>
                  setScopes((current) =>
                    e.target.checked
                      ? [...current, scope.value]
                      : current.filter((x) => x !== scope.value)
                  )
                }
                className="mt-1 h-4 w-4 accent-sky-600"
              />
              <span>
                <span className="block text-sm font-bold text-slate-800">{scope.label}</span>
                <span className="block text-xs text-slate-500">{scope.description}</span>
                <code className="mt-1 block text-[11px] text-slate-400">{scope.value}</code>
              </span>
            </label>
          ))}
        </div>
        <div className="rounded-xl bg-amber-50 p-3 text-xs leading-6 text-amber-800">
          الأفضل تبدأ بقراءة الموقع فقط. لا تمنح التعديل أو النشر أو تعديل الكود إلا عند الحاجة.
          التوكن سيظهر مرة واحدة بعد الإنشاء.
        </div>
        <button
          onClick={() => void create()}
          disabled={saving || loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-black text-white hover:bg-slate-700 disabled:opacity-50"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} إنشاء
          الاتصال
        </button>
      </section>

      {issued && (
        <section className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex items-center gap-2 font-black text-emerald-900">
            <ShieldCheck size={19} /> تم إنشاء الاتصال — احفظ بياناته الآن
          </div>
          <p className="text-xs leading-5 text-emerald-800">
            لن نعرض التوكن مرة أخرى. انسخه واحفظه في إعدادات عميل MCP الموثوق فقط، ولا تشاركه مع أي
            شخص.
          </p>
          <div className="flex gap-2">
            <input
              readOnly
              value={issued.token}
              className="min-w-0 flex-1 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-left text-xs"
              dir="ltr"
            />
            <button
              onClick={() => void copy(issued.token)}
              className="rounded-lg bg-white px-3 text-emerald-800"
            >
              <Copy size={16} />
            </button>
          </div>
          <div className="flex gap-2">
            <input
              readOnly
              value={issued.mcpUrl}
              className="min-w-0 flex-1 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-left text-xs"
              dir="ltr"
            />
            <button
              onClick={() => void copy(issued.mcpUrl)}
              className="rounded-lg bg-white px-3 text-emerald-800"
            >
              <Copy size={16} />
            </button>
          </div>
          <button
            onClick={() => setIssued(null)}
            className="text-xs font-bold text-emerald-800 underline"
          >
            أخفي التوكن بعد حفظه
          </button>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-slate-900">اتصالاتك</h3>
          <span className="text-xs text-slate-500">{items.length} اتصال</span>
        </div>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="animate-spin text-slate-400" />
          </div>
        ) : items.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">لا توجد اتصالات حتى الآن.</div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-3 rounded-xl border border-slate-100 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-black text-slate-800">{item.label}</span>
                  <span
                    className={`rounded-full px-2 py-1 text-[10px] font-bold ${item.revokedAt ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-700'}`}
                  >
                    {item.revokedAt ? 'ملغي' : 'نشط'}
                  </span>
                  <code className="text-xs text-slate-400">••••{item.hint}</code>
                </div>
                <p className="text-xs text-slate-500">
                  الصلاحيات: {item.scopes.join('، ') || 'لا توجد'} · الاستخدام: {item.requestCount}
                  {item.maxRequests ? ` / ${item.maxRequests}` : ''}
                </p>
                <p className="text-[11px] text-slate-400">
                  تاريخ الإنشاء: {new Date(item.createdAt).toLocaleString('ar-EG')}{' '}
                  {item.expiresAt
                    ? `· ينتهي: ${new Date(item.expiresAt).toLocaleDateString('ar-EG')}`
                    : ''}
                </p>
              </div>
              {!item.revokedAt && (
                <button
                  onClick={() => void revoke(item.id)}
                  disabled={revoking === item.id}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  {revoking === item.id ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Trash2 size={14} />
                  )}{' '}
                  إلغاء الاتصال
                </button>
              )}
            </div>
          ))
        )}
      </section>
      <p className="text-xs leading-5 text-slate-400">
        <Link2 size={13} className="ml-1 inline" />
        الاتصال الحالي يتيح أدوات الموقع الموجودة في النظام. أدوات المنتجات والطلبات ستضاف بعد
        اختبار هذه المرحلة.
      </p>
    </div>
  );
}
