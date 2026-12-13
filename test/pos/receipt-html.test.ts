/**
 * buildReceiptHtml — regression tests for the extracted POS receipt builder.
 * The builder moved out of the 2.4k-line pos/page.tsx; these lock its
 * escaping, totals math, and conditional rows so future edits can't break
 * what merchants print.
 */
import { buildReceiptHtml } from '../../apps/dashboard-web/app/dashboard/(main)/pos/receipt-html';

const baseInput = {
  shop: { name: 'متجر النيل', phone: '01001234567', city: 'القاهرة', address: 'شارع التحرير' },
  cart: [
    { name: 'منتج أول', quantity: 2, price: 50 },
    { name: '<b>ثقيل</b>', quantity: 1, price: 120 },
  ],
  subtotal: 220,
  vatAmount: 11,
  vatRatePct: 5,
  total: 231,
  discountAmount: 0,
  paymentMethod: 'cash',
  customerName: 'أحمد & الزوجة',
  customerPhone: '01122334455',
  receiptTheme: { currency: 'ج.م', paperWidth: '80mm' } as any,
  usingSplitPayment: false,
  splitPayments: [],
  loyaltyRedeemValue: 0,
  giftCardAmount: 0,
  taxExempt: false,
  tipAmount: 0,
  loyaltyCfg: { enabled: false } as any,
  earnedPoints: 0,
  selectedTableId: '',
  tables: [],
  shiftOwnerName: 'محمد',
  activeShift: null,
};

describe('buildReceiptHtml', () => {
  it('renders RTL document with shop info and line items', () => {
    const html = buildReceiptHtml(baseInput);
    expect(html).toContain('direction:rtl');
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('متجر النيل');
    expect(html).toContain('منتج أول');
    expect(html).toContain('2x');
    expect(html).toContain('100.00'); // 2 × 50
    expect(html).toContain('120.00');
  });

  it('escapes hostile customer names and product names', () => {
    const html = buildReceiptHtml({
      ...baseInput,
      customerName: '<script>alert(1)</script>',
      cart: [{ name: '"عليه & بين" <x>', quantity: 1, price: 5 }],
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&quot;عليه &amp; بين&quot; &lt;x&gt;');
  });

  it('shows tax row when VAT applies, exemption row when tax exempt', () => {
    const withVat = buildReceiptHtml(baseInput);
    expect(withVat).toContain('ضريبة 5%');
    expect(withVat).toContain('11.00');

    const exempt = buildReceiptHtml({ ...baseInput, taxExempt: true, vatRatePct: 5 });
    expect(exempt).toContain('إعفاء ضريبي');
    expect(exempt).not.toContain('ضريبة 5%');
  });

  it('includes discount, tip, gift card and loyalty rows only when nonzero', () => {
    const plain = buildReceiptHtml(baseInput);
    expect(plain).not.toContain('خصم');
    expect(plain).not.toContain('إكرامية');
    expect(plain).not.toContain('قسيمة');

    const full = buildReceiptHtml({
      ...baseInput,
      discountAmount: 20,
      tipAmount: 5,
      giftCardAmount: 30,
      loyaltyCfg: { enabled: true } as any,
      earnedPoints: 12,
    });
    expect(full).toContain('خصم');
    expect(full).toContain('- ج.م 20.00');
    expect(full).toContain('إكرامية');
    expect(full).toContain('+ ج.م 5.00');
    expect(full).toContain('قسيمة');
    expect(full).toContain('نقاط مكتسبة');
    expect(full).toContain('12');
  });

  it('labels split payments and single payment methods in Arabic', () => {
    const split = buildReceiptHtml({
      ...baseInput,
      usingSplitPayment: true,
      splitPayments: [
        { method: 'cash', amount: 100 } as any,
        { method: 'card', amount: 131 } as any,
      ],
    });
    expect(split).toContain('تقسيم: كاش 100.00 + بطاقة 131.00');

    expect(buildReceiptHtml(baseInput)).toContain('كاش');
    expect(buildReceiptHtml({ ...baseInput, paymentMethod: 'wallet' })).toContain('محفظة');
  });

  it('prints the grand total', () => {
    const html = buildReceiptHtml(baseInput);
    expect(html).toContain('الإجمالي');
    expect(html).toContain('231.00');
  });

  it('shows table name when a table is selected', () => {
    const html = buildReceiptHtml({
      ...baseInput,
      selectedTableId: 't1',
      tables: [{ id: 't1', name: 'طاولة 5' } as any],
    });
    expect(html).toContain('الطاولة');
    expect(html).toContain('طاولة 5');
  });
});
