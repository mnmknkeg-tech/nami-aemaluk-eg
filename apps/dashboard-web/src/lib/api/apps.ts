import { apiRequest } from './client';

// ---------------------------------------------------------------------------
// Apps marketplace client — كاتلوج التطبيقات + التثبيت لكل متجر + الدخول
// الموحد للتطبيقات الخارجية (تيبلز، تطبيق الخريطة...).
// ---------------------------------------------------------------------------

export type DashboardApp = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  version: string;
  kind: 'internal' | 'external';
  launchUrl?: string;
  permissions?: string[];
  createdAt: string;
};

export type ShopApp = {
  id: string;
  shopId: string;
  status: 'INSTALLED' | 'UNINSTALLED';
  isActive: boolean;
  installedAt: string;
  appKey?: string;
  appName?: string;
  appVersion?: string;
};

export type LaunchInfo = { token: string; expiresIn: number; url: string };

// يعيد فك الغلاف ({success, data}) أو المصفوفة كما هي حسب شكل الاستجابة.
function unwrap<T>(res: any): T {
  if (res && typeof res === 'object' && 'data' in res && !Array.isArray(res)) {
    return res.data as T;
  }
  return res as T;
}

export const appsApi = {
  async list(): Promise<DashboardApp[]> {
    return unwrap<DashboardApp[]>(await apiRequest<any>('/apps'));
  },
  async myApps(): Promise<ShopApp[]> {
    return unwrap<ShopApp[]>(await apiRequest<any>('/apps/me'));
  },
  async install(key: string): Promise<void> {
    await apiRequest(`/apps/${encodeURIComponent(key)}/install`, { method: 'POST' });
  },
  async uninstall(key: string): Promise<void> {
    await apiRequest(`/apps/${encodeURIComponent(key)}/uninstall`, { method: 'POST' });
  },
  async enable(key: string): Promise<void> {
    await apiRequest(`/apps/${encodeURIComponent(key)}/enable`, { method: 'POST' });
  },
  async disable(key: string): Promise<void> {
    await apiRequest(`/apps/${encodeURIComponent(key)}/disable`, { method: 'POST' });
  },
  async launch(key: string): Promise<LaunchInfo> {
    return unwrap<LaunchInfo>(
      await apiRequest<any>(`/apps/${encodeURIComponent(key)}/launch`, { method: 'POST' })
    );
  },
};
