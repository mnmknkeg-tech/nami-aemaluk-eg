'use client';

/**
 * إعدادات التطبيق — هوية المتجر داخل تطبيق «من مكانك» (الماركت).
 *
 * لوجو التطبيق + بنر التطبيق + وصف قصير خاص بالتطبيق.
 * الافتراضي: «تفعيل لوجو الموقع» و«تفعيل بنر الموقع» شغالين، فالتطبيق يعرض
 * نفس صور الموقع بدون رفع مرتين. لما التاجر يطفي التفعيل يقدر يرفع صورة
 * مختلفة للتطبيق، وأي صورة ناقصة بترجع لصورة الموقع بدل الأيقونة العامة.
 *
 * الحفظ داخل layoutConfig.app (نفس نمط باقي الأقسام: getLayoutBase/
 * commitLayoutWrite + register-save-handler) — الباكند يقبل layoutConfig
 * في PATCH /shops/me بدون أي تغيير في قاعدة البيانات.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Smartphone, Loader2 } from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
  Label,
  Button,
  Switch,
} from '../ui';
import { useToast } from '../ToastProvider';
import { apiRequest } from '@/lib/auth';
import { uploadMediaFile } from '@/lib/api/upload';
import { getLayoutBase, commitLayoutWrite } from '../layoutConfigDraft';

interface AppSettingsTabProps {
  shop: any;
  onSaved: () => void;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const MAX_LOGO_SIZE = 5 * 1024 * 1024;
const MAX_BANNER_SIZE = 8 * 1024 * 1024;
const MAX_BIO = 160;

function readAppConfig(shop: any): {
  useSiteLogo: boolean;
  useSiteBanner: boolean;
  appBio: string;
  appLogoUrl: string;
  appBannerUrl: string;
} {
  const layout =
    shop?.layoutConfig && typeof shop.layoutConfig === 'object' ? shop.layoutConfig : {};
  const app = layout.app && typeof layout.app === 'object' ? layout.app : {};
  return {
    useSiteLogo: app.useSiteLogo !== false,
    useSiteBanner: app.useSiteBanner !== false,
    appBio: typeof app.appBio === 'string' ? app.appBio : '',
    appLogoUrl: typeof app.logoUrl === 'string' ? app.logoUrl : '',
    appBannerUrl: typeof app.bannerUrl === 'string' ? app.bannerUrl : '',
  };
}

export default function AppSettingsTab({ shop, onSaved }: AppSettingsTabProps) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);

  const initial = useMemo(() => readAppConfig(shop), [shop]);
  const [useSiteLogo, setUseSiteLogo] = useState(initial.useSiteLogo);
  const [useSiteBanner, setUseSiteBanner] = useState(initial.useSiteBanner);
  const [appBio, setAppBio] = useState(initial.appBio);
  const [appLogoUrl, setAppLogoUrl] = useState(initial.appLogoUrl);
  const [appBannerUrl, setAppBannerUrl] = useState(initial.appBannerUrl);

  useEffect(() => {
    setUseSiteLogo(initial.useSiteLogo);
    setUseSiteBanner(initial.useSiteBanner);
    setAppBio(initial.appBio);
    setAppLogoUrl(initial.appLogoUrl);
    setAppBannerUrl(initial.appBannerUrl);
  }, [initial]);

  // صور الموقع (نفس ملفات الموقع المنشور) — تُعرض عند التفعيل
  const siteLogo = String(shop?.logoUrl || shop?.logo_url || '');
  const siteBanner = String(shop?.bannerUrl || shop?.banner_url || '');

  // رفع لوجو التطبيق
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState('');
  const [logoBusy, setLogoBusy] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (!logoFile) {
      setLogoPreviewUrl('');
      return;
    }
    const previewUrl = URL.createObjectURL(logoFile);
    setLogoPreviewUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [logoFile]);

  // رفع بنر التطبيق
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState('');
  const [bannerBusy, setBannerBusy] = useState(false);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (!bannerFile) {
      setBannerPreviewUrl('');
      return;
    }
    const previewUrl = URL.createObjectURL(bannerFile);
    setBannerPreviewUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [bannerFile]);

  // أحدث قيم الفورم والصور لمعالج الحفظ (نفس نمط formRef في إعدادات المتجر)
  const stateRef = useRef({ useSiteLogo, useSiteBanner, appBio });
  useEffect(() => {
    stateRef.current = { useSiteLogo, useSiteBanner, appBio };
  }, [useSiteLogo, useSiteBanner, appBio]);
  const mediaRef = useRef({ appLogoUrl, appBannerUrl });
  useEffect(() => {
    mediaRef.current = { appLogoUrl, appBannerUrl };
  }, [appLogoUrl, appBannerUrl]);

  const changesCount =
    (useSiteLogo !== initial.useSiteLogo ? 1 : 0) +
    (useSiteBanner !== initial.useSiteBanner ? 1 : 0) +
    (appBio.trim() !== initial.appBio.trim() ? 1 : 0);

  useEffect(() => {
    try {
      window.dispatchEvent(
        new CustomEvent('merchant-settings-section-changes', {
          detail: { sectionId: 'app_settings', count: changesCount },
        })
      );
    } catch {}
  }, [changesCount]);

  const buildLayout = useCallback(
    (
      overrides?: Partial<{
        useSiteLogo: boolean;
        useSiteBanner: boolean;
        appLogoUrl: string;
        appBannerUrl: string;
      }>
    ) => {
      const layout = getLayoutBase(shop);
      const app = layout.app && typeof layout.app === 'object' ? { ...layout.app } : {};
      const snap = stateRef.current;
      const media = mediaRef.current;
      app.useSiteLogo = overrides?.useSiteLogo ?? snap.useSiteLogo;
      app.useSiteBanner = overrides?.useSiteBanner ?? snap.useSiteBanner;
      app.appBio = snap.appBio.trim();
      app.logoUrl = overrides?.appLogoUrl ?? media.appLogoUrl;
      app.bannerUrl = overrides?.appBannerUrl ?? media.appBannerUrl;
      layout.app = app;
      return layout;
    },
    [shop]
  );

  const saveAppSettings = useCallback(
    async (opts?: { silent?: boolean }) => {
      setSaving(true);
      try {
        const layout = buildLayout();
        commitLayoutWrite(layout);
        await apiRequest('/shops/me', {
          method: 'PATCH',
          body: JSON.stringify({ layoutConfig: layout }),
        });
        if (!opts?.silent)
          toast({ title: 'تم الحفظ', description: 'تم حفظ إعدادات التطبيق بنجاح' });
        onSaved();
        return true;
      } catch (e: any) {
        toast({
          title: 'خطأ',
          description: e?.message || 'فشل حفظ إعدادات التطبيق',
          variant: 'destructive',
        });
        throw e;
      } finally {
        setSaving(false);
      }
    },
    [buildLayout, onSaved, toast]
  );

  useEffect(() => {
    try {
      window.dispatchEvent(
        new CustomEvent('merchant-settings-register-save-handler', {
          detail: { sectionId: 'app_settings', handler: saveAppSettings },
        })
      );
    } catch {}
  }, [saveAppSettings]);

  const pickFile = (
    event: React.ChangeEvent<HTMLInputElement>,
    maxSize: number,
    onError: (title: string, description: string) => void,
    setFile: (file: File) => void
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      onError('صيغة غير مدعومة', 'اختر صورة بصيغة PNG أو JPG أو WebP أو AVIF');
      return;
    }
    if (file.size > maxSize) {
      onError('حجم الصورة كبير', `الحد الأقصى ${Math.round(maxSize / (1024 * 1024))} ميجابايت`);
      return;
    }
    setFile(file);
  };

  const handleSaveAppLogo = async () => {
    if (!logoFile || !shop?.id) return;
    setLogoBusy(true);
    try {
      const uploadedUrl = await uploadMediaFile(logoFile, String(shop.id), 'app_logo');
      if (!uploadedUrl || /^data:/i.test(uploadedUrl)) {
        throw new Error('تعذّر رفع الصورة إلى التخزين، حاول مرة أخرى');
      }
      const layout = buildLayout({
        useSiteLogo: false,
        appLogoUrl: uploadedUrl,
      });
      commitLayoutWrite(layout);
      await apiRequest('/shops/me', {
        method: 'PATCH',
        body: JSON.stringify({ layoutConfig: layout }),
      });
      setAppLogoUrl(uploadedUrl);
      setUseSiteLogo(false);
      setLogoFile(null);
      toast({
        title: 'تم الحفظ',
        description: 'تم تحديث لوجو التطبيق — تم إيقاف «تفعيل لوجو الموقع» تلقائيًا',
      });
      onSaved();
    } catch (e: any) {
      toast({
        title: 'خطأ',
        description: e?.message || 'فشل رفع لوجو التطبيق',
        variant: 'destructive',
      });
    } finally {
      setLogoBusy(false);
    }
  };

  const handleRemoveAppLogo = async () => {
    if (!appLogoUrl || !shop?.id) return;
    setLogoBusy(true);
    try {
      const layout = buildLayout({ appLogoUrl: '' });
      commitLayoutWrite(layout);
      await apiRequest('/shops/me', {
        method: 'PATCH',
        body: JSON.stringify({ layoutConfig: layout }),
      });
      setAppLogoUrl('');
      setLogoFile(null);
      toast({ title: 'تم التحديث', description: 'تمت إزالة لوجو التطبيق' });
      onSaved();
    } catch (e: any) {
      toast({
        title: 'خطأ',
        description: e?.message || 'فشل إزالة لوجو التطبيق',
        variant: 'destructive',
      });
    } finally {
      setLogoBusy(false);
    }
  };

  const handleSaveAppBanner = async () => {
    if (!bannerFile || !shop?.id) return;
    setBannerBusy(true);
    try {
      const uploadedUrl = await uploadMediaFile(bannerFile, String(shop.id), 'app_banner');
      if (!uploadedUrl || /^data:/i.test(uploadedUrl)) {
        throw new Error('تعذّر رفع الصورة إلى التخزين، حاول مرة أخرى');
      }
      const layout = buildLayout({
        useSiteBanner: false,
        appBannerUrl: uploadedUrl,
      });
      commitLayoutWrite(layout);
      await apiRequest('/shops/me', {
        method: 'PATCH',
        body: JSON.stringify({ layoutConfig: layout }),
      });
      setAppBannerUrl(uploadedUrl);
      setUseSiteBanner(false);
      setBannerFile(null);
      toast({
        title: 'تم الحفظ',
        description: 'تم تحديث بنر التطبيق — تم إيقاف «تفعيل بنر الموقع» تلقائيًا',
      });
      onSaved();
    } catch (e: any) {
      toast({
        title: 'خطأ',
        description: e?.message || 'فشل رفع بنر التطبيق',
        variant: 'destructive',
      });
    } finally {
      setBannerBusy(false);
    }
  };

  const handleRemoveAppBanner = async () => {
    if (!appBannerUrl || !shop?.id) return;
    setBannerBusy(true);
    try {
      const layout = buildLayout({ appBannerUrl: '' });
      commitLayoutWrite(layout);
      await apiRequest('/shops/me', {
        method: 'PATCH',
        body: JSON.stringify({ layoutConfig: layout }),
      });
      setAppBannerUrl('');
      setBannerFile(null);
      toast({ title: 'تم التحديث', description: 'تمت إزالة بنر التطبيق' });
      onSaved();
    } catch (e: any) {
      toast({
        title: 'خطأ',
        description: e?.message || 'فشل إزالة بنر التطبيق',
        variant: 'destructive',
      });
    } finally {
      setBannerBusy(false);
    }
  };

  const effectiveLogo = logoPreviewUrl || (useSiteLogo ? siteLogo : '') || appLogoUrl;
  const effectiveBanner = bannerPreviewUrl || (useSiteBanner ? siteBanner : '') || appBannerUrl;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0284C7] to-[#00B4D8] text-white flex items-center justify-center shrink-0">
          <Smartphone size={20} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">إعدادات التطبيق</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            شكل متجرك داخل تطبيق «من مكانك» — اللوجو والبنر والوصف القصير
          </p>
        </div>
      </div>

      {/* ─── لوجو التطبيق ─── */}
      <Card>
        <CardHeader>
          <CardTitle>لوجو التطبيق</CardTitle>
          <CardDescription>
            يظهر كأيقونة المتجر في كروت الماركت والبحث وصفحة المتجر.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="space-y-1">
              <Label>تفعيل لوجو الموقع</Label>
              <p className="text-xs text-slate-500 max-w-md leading-relaxed">
                {useSiteLogo
                  ? 'التطبيق بيعرض نفس لوجو موقعك — من غير رفع الصورة تاني.'
                  : 'التطبيق بيعرض لوجو مرفوع خصيصًا للتطبيق (أو لوجو الموقع لو مفيش بديل مرفوع).'}
              </p>
            </div>
            <Switch checked={useSiteLogo} onCheckedChange={setUseSiteLogo} />
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center" dir="rtl">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
              {effectiveLogo ? (
                <img
                  src={effectiveLogo}
                  alt={`لوجو التطبيق — ${shop?.name || 'المتجر'}`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="px-2 text-center text-xs text-slate-400">لا يوجد لوجو</span>
              )}
            </div>
            <div className="space-y-3">
              <p className="text-sm text-slate-600">
                {useSiteLogo
                  ? siteLogo
                    ? 'اللوجو الحالي في التطبيق = لوجو الموقع.'
                    : 'مفيش لوجو موقع لسه — ارفعه من «خطة وإعدادات المتجر» أو ارفع لوجو خاص بالتطبيق هنا.'
                  : 'ارفع لوجو مختلف للتطبيق (مربع وواضح أفضل).'}
              </p>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/avif"
                onChange={(e) =>
                  pickFile(
                    e,
                    MAX_LOGO_SIZE,
                    (title, description) => toast({ title, description, variant: 'destructive' }),
                    setLogoFile
                  )
                }
                className="sr-only"
                aria-label="اختيار صورة لوجو التطبيق"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={logoBusy}
                  onClick={() => logoInputRef.current?.click()}
                >
                  {logoFile ? 'اختيار صورة أخرى' : 'اختيار صورة'}
                </Button>
                {logoFile && (
                  <>
                    <Button type="button" onClick={handleSaveAppLogo} disabled={logoBusy}>
                      {logoBusy ? 'جاري الرفع...' : 'حفظ لوجو التطبيق'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={logoBusy}
                      onClick={() => setLogoFile(null)}
                    >
                      إلغاء
                    </Button>
                  </>
                )}
                {!logoFile && appLogoUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={logoBusy}
                    onClick={handleRemoveAppLogo}
                  >
                    إزالة لوجو التطبيق
                  </Button>
                )}
              </div>
              <p className="text-xs text-slate-500">
                PNG أو JPG أو WebP أو AVIF، بحد أقصى 5 ميجابايت.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ─── بنر التطبيق ─── */}
      <Card>
        <CardHeader>
          <CardTitle>بنر التطبيق</CardTitle>
          <CardDescription>
            الغلاف اللي بيظهر أعلى كرت متجرك وصفحته في تطبيق «من مكانك».
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="space-y-1">
              <Label>تفعيل بنر الموقع</Label>
              <p className="text-xs text-slate-500 max-w-md leading-relaxed">
                {useSiteBanner
                  ? 'التطبيق بيعرض نفس بنر موقعك — من غير رفع الصورة تاني.'
                  : 'التطبيق بيعرض بنر مرفوع خصيصًا للتطبيق (أو بنر الموقع لو مفيش بديل مرفوع).'}
              </p>
            </div>
            <Switch checked={useSiteBanner} onCheckedChange={setUseSiteBanner} />
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-start" dir="rtl">
            <div className="w-full max-w-xs shrink-0 aspect-[16/9] overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
              {effectiveBanner ? (
                <img
                  src={effectiveBanner}
                  alt={`بنر التطبيق — ${shop?.name || 'المتجر'}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center">
                  <span className="px-2 text-center text-xs text-slate-400">لا يوجد بنر</span>
                </div>
              )}
            </div>
            <div className="space-y-3">
              <p className="text-sm text-slate-600">
                {useSiteBanner
                  ? siteBanner
                    ? 'البنر الحالي في التطبيق = بنر الموقع.'
                    : 'مفيش بنر موقع لسه — ارفعه من موقعك أو ارفع بنر خاص بالتطبيق هنا.'
                  : 'ارفع بنر مختلف للتطبيق (مقاس مناسب 16:9).'}
              </p>
              <input
                ref={bannerInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/avif"
                onChange={(e) =>
                  pickFile(
                    e,
                    MAX_BANNER_SIZE,
                    (title, description) => toast({ title, description, variant: 'destructive' }),
                    setBannerFile
                  )
                }
                className="sr-only"
                aria-label="اختيار صورة بنر التطبيق"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={bannerBusy}
                  onClick={() => bannerInputRef.current?.click()}
                >
                  {bannerFile ? 'اختيار صورة أخرى' : 'اختيار صورة'}
                </Button>
                {bannerFile && (
                  <>
                    <Button type="button" onClick={handleSaveAppBanner} disabled={bannerBusy}>
                      {bannerBusy ? 'جاري الرفع...' : 'حفظ بنر التطبيق'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={bannerBusy}
                      onClick={() => setBannerFile(null)}
                    >
                      إلغاء
                    </Button>
                  </>
                )}
                {!bannerFile && appBannerUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={bannerBusy}
                    onClick={handleRemoveAppBanner}
                  >
                    إزالة بنر التطبيق
                  </Button>
                )}
              </div>
              <p className="text-xs text-slate-500">
                PNG أو JPG أو WebP أو AVIF، بحد أقصى 8 ميجابايت.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ─── وصف التطبيق ─── */}
      <Card>
        <CardHeader>
          <CardTitle>وصف المتجر في التطبيق</CardTitle>
          <CardDescription>
            سطر قصير بيظهر تحت اسم متجرك في كروت الماركت. لو سيبه فاضي هينزل وصف المتجر العادي.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <textarea
            value={appBio}
            onChange={(e) => setAppBio(e.target.value.slice(0, MAX_BIO))}
            rows={3}
            dir="rtl"
            placeholder="مثال: مشويات على الفحم وكشري بلدي — توصيل سريع داخل ديرب نجم"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284C7]/30 focus:border-[#0284C7] resize-none"
          />
          <div className="flex justify-between text-xs text-slate-400">
            <span>
              {appBio.length}/{MAX_BIO} حرف
            </span>
          </div>
        </CardContent>
      </Card>

      {/* ─── حفظ ─── */}
      <Card>
        <CardFooter className="flex justify-end gap-2">
          <Button
            type="button"
            onClick={() => saveAppSettings()}
            disabled={saving || changesCount === 0}
          >
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                جاري الحفظ...
              </>
            ) : (
              'حفظ إعدادات التطبيق'
            )}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
