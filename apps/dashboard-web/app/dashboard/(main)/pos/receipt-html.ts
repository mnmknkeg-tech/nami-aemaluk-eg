/**
 * Pure receipt-HTML builder for the POS page.
 *
 * Extracted verbatim from page.tsx (was inside handlePrintReceipt) so the
 * layout can be unit-tested and the page component stays a thin orchestrator.
 * No React, no state, no DOM — input in, HTML string out.
 */
import type {
  ReceiptTheme,
  SplitPaymentEntry,
  LoyaltyConfig,
  RestaurantTable,
} from '../../../../src/lib/pos-utils';

export interface ReceiptHtmlInput {
  shop: { name?: string; phone?: string; city?: string; address?: string } | null | undefined;
  cart: readonly { name: unknown; quantity: number; price: number }[];
  subtotal: number;
  vatAmount: number;
  vatRatePct: number;
  total: number;
  discountAmount: number;
  paymentMethod: string;
  customerName: string;
  customerPhone: string;
  receiptTheme: ReceiptTheme;
  usingSplitPayment: boolean;
  splitPayments: readonly SplitPaymentEntry[];
  loyaltyRedeemValue: number;
  giftCardAmount: number;
  taxExempt: boolean;
  tipAmount: number;
  loyaltyCfg: LoyaltyConfig;
  earnedPoints: number;
  selectedTableId: string;
  tables: readonly RestaurantTable[];
  shiftOwnerName: string;
  activeShift: { openedAt?: string; opened_at?: string } | null | undefined;
}

export function buildReceiptHtml({
  shop,
  cart,
  subtotal,
  vatAmount,
  vatRatePct,
  total,
  discountAmount,
  paymentMethod,
  customerName,
  customerPhone,
  receiptTheme,
  usingSplitPayment,
  splitPayments,
  loyaltyRedeemValue,
  giftCardAmount,
  taxExempt,
  tipAmount,
  loyaltyCfg,
  earnedPoints,
  selectedTableId,
  tables,
  shiftOwnerName,
  activeShift,
}: ReceiptHtmlInput): string {
  const escapeHtml = (value: any) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  const fmt = (n: any) => (Number.isFinite(Number(n)) ? Number(n).toFixed(2) : '0.00');
  const now = new Date();
  const dateLabel = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const shopName = escapeHtml(shop?.name || '');
  const phone = escapeHtml(shop?.phone || '');
  const city = escapeHtml(shop?.city || '');
  const address = escapeHtml(shop?.address || '');
  const customerNameEsc = escapeHtml(customerName);
  const customerPhoneEsc = escapeHtml(customerPhone);
  const currency = escapeHtml(receiptTheme.currency || 'ج.م');
  const paperWidth = receiptTheme.paperWidth || '80mm';
  const logoUrl = receiptTheme.logoUrl || '';
  const headerMsg = escapeHtml(receiptTheme.headerMessage || '');
  const footerMsg = escapeHtml(receiptTheme.footerMessage || '');
  const showCashier = receiptTheme.showCashier !== false;
  const showQr = receiptTheme.showQrCode || false;

  const linesHtml = cart
    .map(
      (i) => `
      <tr><td style="padding: 6px 0;">${escapeHtml(i.name)}</td>
      <td style="padding: 6px 0; text-align:left;">${i.quantity}x</td>
      <td style="padding: 6px 0; text-align:left;">${fmt(i.price * i.quantity)}</td></tr>`
    )
    .join('');

  const paymentLabel = usingSplitPayment
    ? 'تقسيم: ' +
      splitPayments
        .map(
          (p) =>
            `${p.method === 'cash' ? 'كاش' : p.method === 'card' ? 'بطاقة' : p.method === 'wallet' ? 'محفظة' : 'آجل'} ${fmt(p.amount)}`
        )
        .join(' + ')
    : paymentMethod === 'cash'
      ? 'كاش'
      : paymentMethod === 'card'
        ? 'بطاقة'
        : paymentMethod === 'wallet'
          ? 'محفظة'
          : 'آجل';

  return `<!doctype html><html><head><meta charset="utf-8"/><title>Receipt</title>
    <style>@page{margin:8mm}body{font-family:Arial,sans-serif;direction:rtl}.wrap{max-width:${paperWidth};margin:0 auto}h1{font-size:16px;text-align:center}.meta{font-size:11px;text-align:center;margin-bottom:10px}.sep{border-top:1px dashed #999;margin:10px 0}table{width:100%;border-collapse:collapse;font-size:12px}.row{display:flex;justify-content:space-between;padding:4px 0}.foot{font-size:11px;text-align:center;margin-top:10px}.logo{max-width:60mm;max-height:30mm;margin:0 auto 8px;display:block}</style>
    </head><body><div class="wrap">
    ${logoUrl ? `<img src="${escapeHtml(logoUrl)}" class="logo" alt="logo"/>` : ''}
    <h1>${shopName || 'Receipt'}</h1>
    ${headerMsg ? `<div class="meta" style="font-weight:700;margin-bottom:6px">${headerMsg}</div>` : ''}
    <div class="meta">${phone ? `<div>${phone}</div>` : ''}${city ? `<div>${city}</div>` : ''}${address ? `<div>${address}</div>` : ''}
    ${customerNameEsc || customerPhoneEsc ? `<div style="margin-top:6px;"><strong>العميل:</strong> ${customerNameEsc || '-'} ${customerPhoneEsc ? `- ${customerPhoneEsc}` : ''}</div>` : ''}
    ${selectedTableId ? `<div><strong>الطاولة:</strong> ${escapeHtml(tables.find((t) => t.id === selectedTableId)?.name || selectedTableId)}</div>` : ''}
    ${
      showCashier
        ? `<div style="margin-top:6px;"><strong>الكاشير / صاحب الوردية:</strong> ${escapeHtml(shiftOwnerName)}</div>${
            activeShift?.openedAt || activeShift?.opened_at
              ? `<div style="font-size:10px;color:#666;">الوردية مفتوحة من ${escapeHtml(
                  String(activeShift.openedAt || activeShift.opened_at)
                    .replace('T', ' ')
                    .slice(0, 16)
                )}</div>`
              : ''
          }`
        : ''
    }
    <div>${dateLabel}</div></div>
    <div class="sep"></div><table><tbody>${linesHtml}</tbody></table><div class="sep"></div>
    <div class="row"><span>المجموع الفرعي</span><span>${currency} ${fmt(subtotal)}</span></div>
    ${discountAmount > 0 ? `<div class="row" style="color:#dc2626;"><span>خصم</span><span>- ${currency} ${fmt(discountAmount)}</span></div>` : ''}
    ${loyaltyRedeemValue > 0 ? `<div class="row" style="color:#d97706;"><span>نقاط ولاء</span><span>- ${currency} ${fmt(loyaltyRedeemValue)}</span></div>` : ''}
    ${giftCardAmount > 0 ? `<div class="row" style="color:#059669;"><span>قسيمة</span><span>- ${currency} ${fmt(giftCardAmount)}</span></div>` : ''}
    ${vatRatePct > 0 && !taxExempt ? `<div class="row"><span>ضريبة ${vatRatePct}%</span><span>${currency} ${fmt(vatAmount)}</span></div>` : ''}
    ${taxExempt ? `<div class="row" style="color:#16a34a;font-size:10px;"><span>إعفاء ضريبي</span><span>${currency} 0.00</span></div>` : ''}
    ${tipAmount > 0 ? `<div class="row" style="color:#059669;"><span>إكرامية</span><span>+ ${currency} ${fmt(tipAmount)}</span></div>` : ''}
    <div class="row" style="font-weight:700;"><span>الإجمالي</span><span>${currency} ${fmt(total)}</span></div>
    <div class="row" style="font-size:11px;color:#666;margin-top:4px;"><span>الدفع</span><span>${paymentLabel}</span></div>
    ${loyaltyCfg.enabled && earnedPoints > 0 ? `<div class="row" style="font-size:10px;color:#d97706;"><span>نقاط مكتسبة</span><span>${earnedPoints}</span></div>` : ''}
    ${footerMsg ? `<div class="foot" style="margin-top:12px;font-weight:700">${footerMsg}</div>` : ''}
    ${showQr ? `<div style="text-align:center;margin-top:8px;font-size:9px;color:#999">█▀▀█ ▀▀█ ▀▀█ █▀█</div>` : ''}
    </div></body></html>`;
}
