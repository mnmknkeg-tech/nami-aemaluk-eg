import { getMerchantStorefrontUrl } from '@ray-eg/shared/merchant/siteUrls';
import { Dispatch, SetStateAction, useEffect } from 'react';
import { Tenant, Website } from '../../types/builder';
import { apiRequest } from '../../../../lib/api/client';
import { readUserId } from '../../../../lib/session-keys';
import { getHomePageId, localBuilderSiteKey, normalizeWebsite } from '../builderUtils';
import { normalizeCatalogProduct } from '@ray-eg/shared/builder';

export interface BuilderBootstrapDeps {
  initialPreviewSnapshot?: { shopId: string; shopName?: string } | null;
  setBuilderShopId: (id: string) => void;
  setBuilderShopSlug: (slug: string) => void;
  setBuilderShopName: (name: string) => void;
  setShopProducts: (items: any[]) => void;
  setCurrentTenant: Dispatch<SetStateAction<Tenant>>;
  setIsInitializing: (v: boolean) => void;
  setLocalDraftRecovery: (w: Website | null) => void;
  setWebsite: (w: Website) => void;
  setActivePageId: (id: string) => void;
  setAutosaveStatus: (status: 'saved' | 'saving' | 'unsaved' | 'error') => void;
  setTemplateError: (error: string | null) => void;
  builderShopIdRef: { current: string };
  hasPersistedWebsiteRef: { current: boolean };
  websiteLoadFailedRef: { current: boolean };
  draftVersionRef: { current: number };
}

/**
 * The builder's mount-time bootstrap: resolves the shop (or the preview
 * snapshot's shop), loads the persisted builder config draft, applies the
 * shop's brand logo, reconciles local recovery/backup snapshots against the
 * server draft and fetches the shop's products. All React state owners stay
 * in BuilderProvider — this hook only orchestrates the async flow.
 */
export const useBuilderBootstrap = ({
  initialPreviewSnapshot,
  setBuilderShopId,
  setBuilderShopSlug,
  setBuilderShopName,
  setShopProducts,
  setCurrentTenant,
  setIsInitializing,
  setLocalDraftRecovery,
  setWebsite,
  setActivePageId,
  setAutosaveStatus,
  setTemplateError,
  builderShopIdRef,
  hasPersistedWebsiteRef,
  websiteLoadFailedRef,
  draftVersionRef,
}: BuilderBootstrapDeps): void => {
  // Fetch shop & load builder config on mount
  useEffect(() => {
    let cancelled = false;
    if (initialPreviewSnapshot) {
      const shopId = initialPreviewSnapshot.shopId;
      setBuilderShopId(shopId);
      builderShopIdRef.current = shopId;
      setBuilderShopName(initialPreviewSnapshot.shopName || '');
      setIsInitializing(false);
      apiRequest(`/products?shopId=${encodeURIComponent(shopId)}&surface=site&limit=100`)
        .then((res: any) => {
          if (cancelled || !res) return;
          const items = Array.isArray(res) ? res : res.data || res.items || [];
          setShopProducts(
            items.map((item: any, index: number) => normalizeCatalogProduct(item, index))
          );
        })
        .catch(() => undefined);
      return () => {
        cancelled = true;
      };
    }

    setIsInitializing(true);
    (async () => {
      try {
        const shop = await apiRequest('/shops/me').catch(() => null);
        if (!shop || cancelled) return;

        const shopId = shop.id;
        setBuilderShopId(shopId);
        builderShopIdRef.current = shopId;
        if (shop.slug) setBuilderShopSlug(shop.slug);
        if (shop.name) {
          setBuilderShopName(shop.name);
          setCurrentTenant((prev) => ({
            ...prev,
            id: shopId,
            name: shop.name,
            businessInfo: {
              ...prev.businessInfo,
              brandName: shop.name,
              logoUrl: shop.logoUrl || shop.logo || prev.businessInfo.logoUrl,
            },
            // The merchant's REAL public storefront URL (was a fabricated host).
            customDomain: getMerchantStorefrontUrl(shop.slug || 'shop'),
          }));
        }

        // Fetch real active inventory products for this shop to bind to the website
        apiRequest(`/products?shopId=${shopId}&surface=site&limit=100`)
          .then((res: any) => {
            if (!cancelled && res) {
              const items = Array.isArray(res) ? res : res.data || res.items || [];
              setShopProducts(
                items.map((item: any, index: number) => normalizeCatalogProduct(item, index))
              );
            }
          })
          .catch(() => undefined);

        let config: any = null;
        try {
          config = await apiRequest(`/builder/${shopId}/config`);
          websiteLoadFailedRef.current = false;
        } catch (error) {
          websiteLoadFailedRef.current = true;
          console.error('[WebsiteBuilder] Could not load the current website draft.', error);
          setTemplateError('تعذر تحميل مسودة الموقع الحالية. أعد تحميل المحرر قبل تطبيق أي قالب.');
        }
        const recoveryKey = `ray_builder_site_${shopId}_recovery`;
        let recoveredLocalWebsite: Website | null = null;
        try {
          const rawRecovery = localStorage.getItem(recoveryKey);
          const parsedRecovery = rawRecovery ? JSON.parse(rawRecovery) : null;
          if (
            Array.isArray(parsedRecovery?.pages) &&
            parsedRecovery.pages.length > 0 &&
            parsedRecovery.components &&
            typeof parsedRecovery.components === 'object'
          ) {
            recoveredLocalWebsite = normalizeWebsite(parsedRecovery as Website);
            setLocalDraftRecovery(recoveredLocalWebsite);
          } else if (rawRecovery) {
            localStorage.removeItem(recoveryKey);
          }
        } catch {}
        if (!cancelled && config?.website?.pages?.length && config?.website?.components) {
          hasPersistedWebsiteRef.current = true;
          draftVersionRef.current = Number.isSafeInteger(config.draftVersion)
            ? config.draftVersion
            : 0;
          const loadedWebsite = normalizeWebsite(config.website as Website);
          const shopLogo = shop.logoUrl || shop.logo || '';
          // هوية العلامة تُحقن قبل أي مقارنة مع النسخ المحلية: كاش الجلسة
          // السابقة حُفظ وهو يحمل اللوجو، فمقارنة بلا لوجو كانت تُنتج تنبيه
          // "استعادة النسخة المحلية" في كل فتح للمنشئ حتى بلا أي تعديل حقيقي.
          const applyBranding = (w: Website): Website => {
            if (!shopLogo) return w;
            w.settings = {
              ...(w.settings || {}),
              branding: {
                ...((w.settings as any)?.branding || {}),
                logoUrl: shopLogo,
              },
            } as any;
            return w;
          };
          applyBranding(loadedWebsite);
          if (
            recoveredLocalWebsite &&
            JSON.stringify(applyBranding(recoveredLocalWebsite)) === JSON.stringify(loadedWebsite)
          ) {
            localStorage.removeItem(recoveryKey);
            recoveredLocalWebsite = null;
            setLocalDraftRecovery(null);
          }
          try {
            const rawBackup = localStorage.getItem(`ray_builder_site_${shopId}`);
            const backup = rawBackup ? JSON.parse(rawBackup) : null;
            if (
              backup &&
              Array.isArray(backup.pages) &&
              backup.pages.length > 0 &&
              backup.components &&
              typeof backup.components === 'object'
            ) {
              const localWebsite = applyBranding(normalizeWebsite(backup as Website));
              if (JSON.stringify(localWebsite) === JSON.stringify(loadedWebsite)) {
                // Local backup matches server exactly — clean it up so we don't prompt needlessly
                localStorage.removeItem(`ray_builder_site_${shopId}`);
              } else if (!recoveredLocalWebsite) {
                localStorage.setItem(recoveryKey, JSON.stringify(localWebsite));
                setLocalDraftRecovery(localWebsite);
                // Keep the server draft as the initial view, but preserve the local version
                // separately so a failed or stale autosave can be restored intentionally.
                localStorage.setItem(`ray_builder_site_${shopId}`, JSON.stringify(loadedWebsite));
              }
            }
          } catch {
            // Invalid or inaccessible local backups are ignored, never trusted.
          }
          setWebsite(loadedWebsite);
          setActivePageId(getHomePageId(loadedWebsite) || 'page_home');
        } else if (!cancelled) {
          try {
            const parsed = JSON.parse(localStorage.getItem(`ray_builder_site_${shopId}`) || '');
            if (Array.isArray(parsed?.pages) && parsed.pages.length && parsed?.components) {
              const recovered = normalizeWebsite(parsed);
              hasPersistedWebsiteRef.current = true;
              setWebsite(recovered);
              setActivePageId(getHomePageId(recovered) || 'page_home');
              setAutosaveStatus('unsaved');
            }
          } catch (e) {
            console.error('[builder] failed to parse local recovery snapshot', e);
          }
        }
      } catch {
        // Recover only this shop's backup; never scan arbitrary merchant keys.
        if (typeof window !== 'undefined' && !cancelled) {
          try {
            const uid = readUserId();
            // بلا معرف مستخدم لا تُستعاد أي نسخة محلية — لا مفتاح مشترك بين التجار.
            const key = builderShopIdRef.current
              ? `ray_builder_site_${builderShopIdRef.current}`
              : localBuilderSiteKey();
            const parsed = uid ? JSON.parse(localStorage.getItem(key) || '') : null;
            if (Array.isArray(parsed?.pages) && parsed.pages.length && parsed?.components) {
              hasPersistedWebsiteRef.current = true;
              setWebsite(normalizeWebsite(parsed));
              setAutosaveStatus('unsaved');
            }
          } catch (e) {
            console.error('[builder] failed to parse local shop backup', e);
          }
        }
      } finally {
        // Also release the gate when /shops/me fails or the shop has no config.
        if (!cancelled) setIsInitializing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialPreviewSnapshot, setAutosaveStatus, setTemplateError, setWebsite]);
};
