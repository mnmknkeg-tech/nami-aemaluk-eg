// العقد العام لـ NodeView — الواجهات والـ scope المشترك بين كل الملفات المستخرجة.

import * as React from 'react';
import type {
  BuilderPage,
  ComponentNode,
  SiteBookingService,
  SiteProduct,
  SiteShopContext,
  SiteSubscriptionPlan,
  ViewportBreakpoint,
  Website,
} from '../types';
import type { resolveTheme } from '../theme';

/** Payload a published-site form sends to the host app when the visitor submits. */
export interface SiteFormBookingPayload {
  itemName: string;
  customerName: string;
  customerPhone: string;
  notes?: string;
  bookingActivityType?: 'APPOINTMENT' | 'QUOTE';
}

/** Result the host app returns after persisting the booking. */
export interface SiteBookingSubmitResult {
  bookingNumber?: string;
}

export interface SiteAuthenticationPayload {
  mode: 'login' | 'register';
  phone: string;
  name?: string;
  password?: string;
  challenge?: string;
  code?: string;
}

export interface SiteAuthenticationResult {
  requires2FA?: boolean;
  challenge?: string;
}

export interface NodeViewContext {
  website: Website;
  viewport: ViewportBreakpoint;
  activePage: BuilderPage;
  theme: ReturnType<typeof resolveTheme>;
  shop: SiteShopContext;
  /** Real products from the shop catalog — bound into products/grid sections. */
  realProducts: SiteProduct[];
  /** Real bookable services — bound into services-grid sections with real booking CTAs. */
  realServices?: SiteBookingService[];
  /** Real subscription plans from the shop memberships system. */
  realSubscriptionPlans?: SiteSubscriptionPlan[];
  /** Switch the published site to another page (client-side navigation). */
  onNavigatePage: (pageId: string) => void;
  /** Build an order/WhatsApp link for a product or general inquiry (null if no phone). */
  waLink: (text: string) => string | null;
  /** Add a catalog product to the host app's unified cart (optional — sites without cart support fall back to WhatsApp ordering). */
  onAddToCart?: (product: SiteProduct) => void;
  /** Open the host app's cart drawer (optional). */
  onOpenCart?: () => void;
  /** Trigger the subscription modal for a specific plan or pricing tier. */
  onSubscribePlan?: (
    plan: Partial<SiteSubscriptionPlan> & {
      title?: string;
      price?: number | string;
      period?: string;
      features?: string[];
    }
  ) => void;
  /** Current unified-cart item count (for badges on mobile footer / cart buttons). */
  cartCount?: number;
  /** Prevents checkout and other real-world actions in an isolated template preview. */
  previewMode?: boolean;
  /** Authenticate a customer through the host app's real auth API. */
  onAuthenticate?: (payload: SiteAuthenticationPayload) => Promise<SiteAuthenticationResult | void>;
  /** Real booking submit for site forms — host app persists via POST /bookings/guest
   *  and shows a real success state instead of the legacy WhatsApp hand-off. */
  onSubmitBooking?: (payload: SiteFormBookingPayload) => Promise<SiteBookingSubmitResult | void>;
  /** Builds a tracking URL for a returned booking number (optional). */
  bookingTrackHref?: (bookingNumber: string) => string;
}

/**
 * النطاق الذي تُمرَّر به كل الحالات المستخرجة — يُبنى مرة واحدة داخل
 * NodeViewInner ويتضمن كل ما كان المتغيرات المحلية تغطيه سابقًا.
 * الـ hooks تبقى في المكوّن الأب (قواعد الـ hooks) وتُمرَّر قيمها/مُحدِّثاتها هنا.
 */
export interface NodeViewScope {
  ctx: NodeViewContext;
  node: ComponentNode;
  website: Website;
  viewport: ViewportBreakpoint;
  activePage: BuilderPage;
  theme: ReturnType<typeof resolveTheme>;
  shop: SiteShopContext;
  isCompactHeader: boolean;
  isNavNode: boolean;
  isActiveLink: boolean;
  boundProducts: SiteProduct[];
  getComputedStyles: () => React.CSSProperties;
  renderChildren: () => React.ReactNode;
  interactiveClick: (e: React.MouseEvent) => void;
  realProducts: SiteProduct[];
  realServices?: SiteBookingService[];
  realSubscriptionPlans?: SiteSubscriptionPlan[];
  onNavigatePage: (pageId: string) => void;
  waLink: (text: string) => string | null;
  onAddToCart?: (product: SiteProduct) => void;
  onOpenCart?: () => void;
  onSubscribePlan?: (
    plan: Partial<SiteSubscriptionPlan> & {
      title?: string;
      price?: number | string;
      period?: string;
      features?: string[];
    }
  ) => void;
  cartCount?: number;
  previewMode?: boolean;
  onAuthenticate?: (payload: SiteAuthenticationPayload) => Promise<SiteAuthenticationResult | void>;
  onSubmitBooking?: (payload: SiteFormBookingPayload) => Promise<SiteBookingSubmitResult | void>;
  bookingTrackHref?: (bookingNumber: string) => string;
  openDropdown: boolean;
  setOpenDropdown: React.Dispatch<React.SetStateAction<boolean>>;
  faqOpen: boolean;
  setFaqOpen: React.Dispatch<React.SetStateAction<boolean>>;
  formSubmitted: boolean;
  setFormSubmitted: React.Dispatch<React.SetStateAction<boolean>>;
  inputValues: Record<string, string>;
  setInputValues: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  formBookingNumber: string | null;
  setFormBookingNumber: React.Dispatch<React.SetStateAction<string | null>>;
  formSubmitting: boolean;
  setFormSubmitting: React.Dispatch<React.SetStateAction<boolean>>;
  formError: string | null;
  setFormError: React.Dispatch<React.SetStateAction<string | null>>;
  isMobileMenuDrawerOpen: boolean;
  setIsMobileMenuDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  filterCategory: string;
  setFilterCategory: React.Dispatch<React.SetStateAction<string>>;
}
