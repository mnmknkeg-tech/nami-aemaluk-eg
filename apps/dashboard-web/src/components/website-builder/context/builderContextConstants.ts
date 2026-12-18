import { TEMPLATE_SCHEMA_VERSIONS, type FullWebsiteTemplateEntry } from '../data/registry';
import { BLANK_WEBSITE } from './builderUtils';
import type { Tenant } from '../types/builder';

// ─── Blank "start from scratch" template ────────────────────────────────
// Not a catalog template — built in. Before this entry existed,
// `?template=blank` from the themes gallery threw "تعذر تطبيق القالب"
// because the registry had no 'blank' id.
export const BLANK_TEMPLATE_ENTRY: FullWebsiteTemplateEntry = {
  id: 'blank',
  category: 'full-website',
  displayName: 'موقع فارغ جديد',
  version: '1',
  dataSource: 'built-in',
  schemaVersion: TEMPLATE_SCHEMA_VERSIONS.fullWebsite,
  capabilities: { preview: false, apply: true },
  metadata: {
    id: 'blank',
    tenantId: 'blank',
    name: 'موقع فارغ جديد',
    category: 'عام',
    icon: '⬜',
    badge: 'ابدأ من الصفر',
    themeKey: '',
    primaryColor: '#0f172a',
    description: 'صفحة بيضاء تمامًا — أضف الأقسام بنفسك خطوة بخطوة.',
    tags: ['فارغ', 'من الصفر'],
  },
  website: BLANK_WEBSITE,
};

export const EMPTY_TENANT: Tenant = {
  id: '',
  name: '',
  ownerEmail: '',
  businessActivity: 'general',
  plan: 'starter',
  createdAt: '',
  businessInfo: {
    brandName: '',
    phone: '',
    email: '',
    address: '',
    whatsappNumber: '',
    currency: 'EGP',
    logoUrl: '',
  },
  dataSources: { productsCount: 0, servicesCount: 0, testimonialsCount: 0 },
};
