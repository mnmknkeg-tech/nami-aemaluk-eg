// ---------------------------------------------------------------------------
// fullSiteRuntime.ts — browser runtime injected into standalone full-site docs
//
// A merchant's full-site code is THEIR code; the platform must not rewrite it.
// Instead this runtime is appended to the standalone document (see
// buildFullSiteDocument) and connects the merchant page to the dashboard:
//
//  1. `window.__SITE_DATA__` (injected server-side) carries the shop profile
//     and the products the merchant published to their website surface.
//  2. When the merchant page exposes the classic menu engine (a global DISHES
//     array + renderMenuGrid/renderHomeDishes/dishCard functions), the runtime
//     replaces the hardcoded dishes with live dashboard products and rebuilds
//     the filter bar from real categories — the merchant's own render
//     functions, markup classes and click delegation keep working unchanged.
//  3. The checkout button stops being a WhatsApp deep-link and becomes a real
//     guest order: POST /orders/public (server prices the order, dashboard
//     sees it immediately under المبيعات/الطلبات).
//
// Everything is defensive: any missing piece means the runtime stays out of
// the way and the merchant page runs exactly as authored.
//
// NOTE: this is a plain string compiled verbatim — no backticks/`${}` inside,
// and never the literal sequence "</script" (it lives inside a <script> tag).
// ---------------------------------------------------------------------------

export const FULL_SITE_RUNTIME_JS = String.raw`
(function () {
  'use strict';
  if (window.__RAY_SITE_RUNTIME__) return;
  window.__RAY_SITE_RUNTIME__ = true;

  var DATA = window.__SITE_DATA__ || {};
  var SHOP = DATA.shop || {};
  var API_BASE = '/api/v1';
  var state = {
    products: (DATA.products && DATA.products.length ? DATA.products : null),
    fetched: false
  };

  /* ---------- أدوات عامة ---------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function say(msg) {
    try { if (typeof window.toast === 'function') { window.toast(msg); return; } } catch (e) {}
    try { console.log('[ray-site]', msg); } catch (e) {}
  }
  function money(n) { try { return Number(n || 0).toLocaleString('en-US'); } catch (e) { return String(n); } }

  /* ---------- فخ أخطاء التشغيل ----------
     كود الموقع بتاع التاجر — لما بيحصل خطأ وقت التشغيل بنسجّله في console
     برسالة واضحة، وفي وضع معاينة المحرر بس (__RAY_EDITOR_MODE__) بنبّه
     الكانفاس برسالة ray-site-error عشان المطوّر يشوف الخطأ فورًا جوه
     بيئة الكود بدل ما يكتشفه بعد النشر. المواقع المنشورة ما بتتأثرش. */
  function reportSiteError(kind, message, source, line) {
    try { console.error('[ray-site] ' + kind + ': ' + message + (source ? ' (' + source + ':' + line + ')' : '')); } catch (e) {}
    try {
      if (window.__RAY_EDITOR_MODE__ && window.parent && window.parent !== window) {
        window.parent.postMessage({
          type: 'ray-site-error',
          id: window.__RAY_EDITOR_NODE_ID__ || '',
          message: String(message || '').slice(0, 300),
          source: String(source || ''),
          line: Number(line) || 0
        }, '*');
      }
    } catch (e) {}
  }
  try {
    window.addEventListener('error', function (ev) {
      reportSiteError('خطأ تشغيل', ev && ev.message ? ev.message : 'خطأ غير معروف', ev && ev.filename ? ev.filename : '', ev && ev.lineno ? ev.lineno : 0);
    });
    window.addEventListener('unhandledrejection', function (ev) {
      var reason = ev && ev.reason;
      reportSiteError('وعد مرفوض بدون معالجة', reason && reason.message ? reason.message : String(reason || ''), '', 0);
    });
  } catch (e) {}

  /* ---------- جسر الفيو بورت الرسمي ----------
     الموقع بيتعرض جوه iframe والسكرول بيحصل على الصفحة الأم، فـ
     position:fixed و100vh وsticky مش بيتصرفوا صح جواه. الجسر ده بيقيس
     الجزء المرئي فعلًا ويوفّره للموقع بثلاث طرق:
       • CSS vars:  --ray-top (بداية الجزء المرئي من المستند)
                    --ray-vh  (ارتفاع الجزء المرئي)
       • حدث:      'ray:viewport' (detail: { top, height })
       • API:      RaySite.viewport()
     مثال — عنصر عايز يتثبت أسفل الشاشة المرئية جوه الموقع:
       position:absolute; top:calc(var(--ray-top) + var(--ray-vh) - 64px);
     بره الiframe (الموقع منشور كمستند مستقل) القيم بتكون 0 و100vh
     فنفس الكود بيشتغل في الحالتين من غير شروط. */
  var viewport = { top: 0, height: window.innerHeight || 800 };
  function computeViewport() {
    var h = window.innerHeight || 800;
    var top = 0;
    try {
      var p = window.parent;
      if (p && p !== window) {
        h = p.innerHeight || h;
        var fe = window.frameElement;
        if (fe) {
          var docTop = fe.getBoundingClientRect().top + (p.scrollY || 0);
          top = Math.max(0, (p.scrollY || 0) - docTop);
        }
      }
    } catch (e) {}
    return { top: top, height: h };
  }
  function applyViewport() {
    var v = computeViewport();
    if (Math.abs(v.top - viewport.top) < 1 && Math.abs(v.height - viewport.height) < 1) return;
    viewport = v;
    try {
      var de = document.documentElement;
      de.style.setProperty('--ray-top', Math.round(viewport.top) + 'px');
      de.style.setProperty('--ray-vh', Math.round(viewport.height) + 'px');
      var evt;
      if (typeof CustomEvent === 'function') {
        evt = new CustomEvent('ray:viewport', { detail: { top: viewport.top, height: viewport.height } });
      } else {
        evt = document.createEvent('CustomEvent');
        evt.initCustomEvent('ray:viewport', false, false, { top: viewport.top, height: viewport.height });
      }
      window.dispatchEvent(evt);
    } catch (e) {}
  }
  try {
    window.addEventListener('scroll', applyViewport, { passive: true });
    window.addEventListener('resize', applyViewport);
    var rayParent = window.parent;
    if (rayParent && rayParent !== window) {
      rayParent.addEventListener('scroll', applyViewport, { passive: true });
      rayParent.addEventListener('resize', applyViewport);
    }
  } catch (e) {}
  setInterval(applyViewport, 1200);
  applyViewport();

  /* ---------- حماية CSRF: توكن مزدوج (كوكي ray_csrf + هيدر X-CSRF-Token) ---------- */
  function readCookie(name) {
    var parts = String(document.cookie || '').split(/;\s*/);
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].indexOf(name + '=') === 0) {
        try { return decodeURIComponent(parts[i].slice(name.length + 1)); } catch (e) { return parts[i].slice(name.length + 1); }
      }
    }
    return '';
  }
  /* أول GET يولّد كوكي ray_csrf (بيتخزن في https) ويرجّع التوكن في هيدر الرد —
     فنقرأ الاثنين ونستخدم المتاح (الهيدر شغال حتى لو كوكي Secure اترفض محليًا). */
  function ensureCsrfToken(cb) {
    var existing = readCookie('ray_csrf');
    if (existing) { cb(existing); return; }
    var url = SHOP.id
      ? API_BASE + '/products?shopId=' + encodeURIComponent(SHOP.id) + '&surface=site&limit=1'
      : API_BASE + '/status';
    try {
      fetch(url, { headers: { 'Accept': 'application/json' } })
        .then(function (r) { cb(readCookie('ray_csrf') || r.headers.get('X-CSRF-Token') || ''); })
        .catch(function () { cb(readCookie('ray_csrf') || ''); });
    } catch (e) { cb(readCookie('ray_csrf') || ''); }
  }

  /* ---------- جلب منتجات اللوحة (لو مش محقونة من السيرفر) ---------- */
  function loadProducts(cb) {
    if (state.products && state.products.length) { cb(state.products); return; }
    if (state.fetched) { cb(state.products || []); return; }
    state.fetched = true;
    if (!SHOP.id) { cb([]); return; }
    var url = API_BASE + '/products?shopId=' + encodeURIComponent(SHOP.id) + '&surface=site&limit=100';
    try {
      fetch(url, { headers: { 'Accept': 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : { data: [] }; })
        .then(function (env) { state.products = (env && env.data) || []; cb(state.products); })
        .catch(function () { cb([]); });
    } catch (e) { cb([]); }
  }

  /* ---------- تحويل منتج اللوحة لشكل طبق الموقع ---------- */
  var EMOJI = {
    'كريب': '🌯', 'برجر': '🍔', 'مشاوي': '🍢', 'طواجن': '🍲', 'مأكولات بحرية': '🦐',
    'حلويات': '🍰', 'مشروبات': '🥤', 'بيتزا': '🍕', 'ساندويتش': '🥪',
    'أطباق رئيسية': '🍛', 'مقبلات': '🥗', 'فطور': '🍳', 'إيحاءات': '🍹'
  };
  function isAvailable(p) {
    if (p.isActive === false) return false;
    if (p.trackStock && Number(p.stock) <= 0) return false;
    return true;
  }
  function mapDish(p, i) {
    var cat = String(p.category || 'أطباق').trim() || 'أطباق';
    var avail = isAvailable(p);
    return {
      id: p.id,
      name: p.name,
      cat: cat,
      price: Number(p.price) || 0,
      emoji: EMOJI[cat] || '🍽️',
      grad: 'linear-gradient(145deg,#3a1c12,#6b3220)',
      badge: avail ? (i === 0 ? 'الأكثر طلبًا' : '') : 'غير متاح',
      badgeType: avail ? '' : 'sold-out',
      rating: '★★★★★',
      reviews: 0,
      featured: i < 6,
      desc: p.description || '',
      ing: [],
      imageUrl: p.imageUrl || '',
      available: avail
    };
  }

  /* ---------- جسر المنيو: منتجات اللوحة مكان الأطباق المكتوبة يدوي ---------- */
  function applyMenuBridge(products) {
    if (!products || !products.length) return false;
    var hasEngine = typeof window.DISHES !== 'undefined'
      && typeof window.renderMenuGrid === 'function'
      && typeof window.renderHomeDishes === 'function'
      && typeof window.dishCard === 'function';
    if (!hasEngine) return false;

    var dishes = [];
    for (var i = 0; i < products.length; i++) dishes.push(mapDish(products[i], i));

    /* نسخة من قالب كارت الموقع تدعم صور المنتجات الحقيقية — الكروت المولّدة
       معلّمة data-ray-generated فمحرر المنشئ مش بيسمح بتحديدها (تتعديل من اللوحة) */
    window.dishCard = function (d) {
      var badge = d.badge
        ? '<span class="badge ' + esc(d.badgeType || '') + '">' + esc(d.badge) + '</span>'
        : '';
      var thumbInner = d.imageUrl
        ? '<img src="' + esc(d.imageUrl) + '" alt="' + esc(d.name) + '" loading="lazy"'
          + ' style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">'
        : esc(d.emoji || '');
      return '<article class="dish" data-ray-generated="1" data-id="' + esc(d.id) + '">'
        + '<div class="thumb" style="position:relative;overflow:hidden;background:' + esc(d.grad || '#3a1c12') + '">'
        + thumbInner + badge + '</div>'
        + '<div class="d-info">'
        + '<h3>' + esc(d.name) + '</h3>'
        + '<div class="stars">'
        + (d.reviews ? esc(d.rating) + ' <span>(' + d.reviews + ')</span>' : '<span>جديد على المنيو</span>')
        + '</div>'
        + '<div class="price-row"><span class="price">' + money(d.price) + '</span></div>'
        + '<button class="add-btn" data-id="' + esc(d.id) + '"'
        + (d.available ? '' : ' disabled style="opacity:.5;cursor:not-allowed"')
        + '>أضف للطلب 🛒</button>'
        + '</div></article>';
    };

    window.DISHES = dishes;

    /* فلاتر حقيقية من تصنيفات اللوحة — نفس بنية أزرار الموقع، والتفويض القائم يكمل شغال */
    var cats = [];
    for (var c = 0; c < dishes.length; c++) if (cats.indexOf(dishes[c].cat) < 0) cats.push(dishes[c].cat);
    var filters = document.getElementById('filters');
    if (filters) {
      var html = '<button class="filter active" data-cat="all" data-ray-generated="1">الكل</button>';
      for (var f = 0; f < cats.length; f++) {
        html += '<button class="filter" data-cat="' + esc(cats[f]) + '" data-ray-generated="1">' + esc(cats[f]) + '</button>';
      }
      filters.innerHTML = html;
    }

    try { window.renderHomeDishes(); } catch (e) {}
    try { window.renderMenuGrid('all'); } catch (e) {}
    return true;
  }

  /* ---------- السلة: قراءة سلة الموقع كما هي ---------- */
  function cartItems() {
    var cart = window.cart;
    if (!cart || !cart.length) return [];
    var items = [];
    for (var i = 0; i < cart.length; i++) {
      var it = cart[i];
      items.push({
        productId: it.id,
        name: it.name,
        quantity: Number(it.qty) || 1,
        unitPrice: Number(it.price) || 0
      });
    }
    return items;
  }
  function clearCart() {
    try { if (window.cart && window.cart.length) window.cart.length = 0; } catch (e) {}
    try { if (typeof window.saveCart === 'function') window.saveCart(); } catch (e) {}
    try { if (typeof window.renderCart === 'function') window.renderCart(); } catch (e) {}
  }

  /* ---------- نافذة إتمام الطلب (طلب حقيقي على /orders/public) ---------- */
  var MODAL_CSS = ''
    + '#ray-checkout{position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;background:rgba(15,10,5,.62);padding:16px;font-family:inherit}'
    + '#ray-checkout.open{display:flex}'
    + '#ray-checkout .ray-box{background:#fffdfa;color:#1c1917;width:min(440px,100%);max-height:92vh;overflow:auto;border-radius:20px;padding:22px 20px;box-shadow:0 24px 60px rgba(0,0,0,.35);text-align:right;direction:rtl}'
    + '#ray-checkout h3{margin:0 0 4px;font-size:1.25rem}'
    + '#ray-checkout .ray-sub{color:#78716c;font-size:.85rem;margin:0 0 14px}'
    + '#ray-checkout label{display:block;font-size:.85rem;font-weight:700;margin:10px 0 4px}'
    + '#ray-checkout input,#ray-checkout textarea{width:100%;box-sizing:border-box;border:1.5px solid #e7e5e4;border-radius:12px;padding:11px 12px;font-size:1rem;font-family:inherit;background:#fff}'
    + '#ray-checkout input.invalid,#ray-checkout textarea.invalid{border-color:#ef4444;background:#fef2f2}'
    + '#ray-checkout .ray-total{margin:14px 0 0;padding:10px 12px;background:#fff7ed;border-radius:12px;font-size:.95rem;display:flex;justify-content:space-between}'
    + '#ray-checkout .ray-note{color:#a8a29e;font-size:.78rem;margin:8px 0 0}'
    + '#ray-checkout .ray-actions{display:flex;gap:10px;margin-top:16px}'
    + '#ray-checkout button{flex:1;border:0;border-radius:14px;padding:13px;font-size:1rem;font-weight:800;font-family:inherit;cursor:pointer}'
    + '#ray-checkout .ray-send{background:#ea580c;color:#fff}'
    + '#ray-checkout .ray-send[disabled]{opacity:.6;cursor:wait}'
    + '#ray-checkout .ray-cancel{background:#f5f5f4;color:#44403c}'
    + '#ray-checkout .ray-err{display:none;background:#fef2f2;color:#b91c1c;border-radius:12px;padding:10px 12px;font-size:.85rem;margin-top:12px}'
    + '#ray-checkout .ray-err.show{display:block}'
    + '#ray-checkout .ray-ok{text-align:center;padding:8px 0}'
    + '#ray-checkout .ray-ok .ray-big{font-size:2.6rem;margin:6px 0}'
    + '#ray-checkout .ray-ok table{width:100%;margin:12px 0;font-size:.9rem;border-collapse:collapse}'
    + '#ray-checkout .ray-ok td{padding:6px 8px;border-bottom:1px dashed #e7e5e4;text-align:right}'
    + '#ray-checkout .ray-ok td:last-child{font-weight:800}';

  function ensureModal() {
    if (document.getElementById('ray-checkout')) return;
    var css = document.createElement('style');
    css.id = 'ray-checkout-style';
    css.textContent = MODAL_CSS;
    document.head.appendChild(css);
    var wrap = document.createElement('div');
    wrap.id = 'ray-checkout';
    wrap.innerHTML = ''
      + '<div class="ray-box" role="dialog" aria-modal="true" aria-label="إتمام الطلب">'
      + '<div class="ray-step1">'
      + '<h3>إتمام الطلب 🧾</h3>'
      + '<p class="ray-sub">اكتب بياناتك وهيتأكد الطلب من المطعم مباشرة</p>'
      + '<div class="ray-items"></div>'
      + '<label for="ray-name">الاسم *</label>'
      + '<input id="ray-name" type="text" autocomplete="name" placeholder="اسمك">'
      + '<label for="ray-phone">رقم الموبايل *</label>'
      + '<input id="ray-phone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="01xxxxxxxxx">'
      + '<label for="ray-city">المدينة / المنطقة</label>'
      + '<input id="ray-city" type="text" placeholder="مثال: الإسكندرية — سيدي بشر">'
      + '<label for="ray-address">العنوان بالتفصيل *</label>'
      + '<input id="ray-address" type="text" placeholder="الشارع، رقم العمارة، علامة مميزة">'
      + '<label for="ray-notes">ملاحظات للطلب</label>'
      + '<textarea id="ray-notes" rows="2" placeholder="مثال: من غير طحينة، زيادة حرقة"></textarea>'
      + '<div class="ray-total"><span>الإجمالي التقديري</span><b class="ray-sum">0</b></div>'
      + '<p class="ray-note">الدفع كاش عند الاستلام — الإجمالي النهائي يتأكد من المطعم (بيشمل التوصيل)</p>'
      + '<div class="ray-err"></div>'
      + '<div class="ray-actions">'
      + '<button class="ray-send" type="button">تأكيد الطلب ✅</button>'
      + '<button class="ray-cancel" type="button">إلغاء</button>'
      + '</div>'
      + '</div>'
      + '<div class="ray-step2" style="display:none"></div>'
      + '</div>';
    document.body.appendChild(wrap);
    wrap.querySelector('.ray-cancel').addEventListener('click', closeCheckout);
    wrap.querySelector('.ray-send').addEventListener('click', submitCheckout);
    wrap.addEventListener('click', function (ev) { if (ev.target === wrap) closeCheckout(); });
  }
  function openCheckout() {
    var items = cartItems();
    if (!items.length) { say('السلة فاضية 🙂'); return; }
    ensureModal();
    var wrap = document.getElementById('ray-checkout');
    var step1 = wrap.querySelector('.ray-step1');
    var step2 = wrap.querySelector('.ray-step2');
    step1.style.display = '';
    step2.style.display = 'none';
    step2.innerHTML = '';

    var lines = '';
    var total = 0;
    for (var i = 0; i < items.length; i++) {
      var rowSum = items[i].quantity * items[i].unitPrice;
      total += rowSum;
      lines += '<div style="display:flex;justify-content:space-between;font-size:.9rem;padding:4px 0">'
        + '<span>' + esc(items[i].name) + ' × ' + items[i].quantity + '</span>'
        + '<b>' + money(rowSum) + ' ج</b></div>';
    }
    wrap.querySelector('.ray-items').innerHTML =
      '<div style="background:#fafaf9;border-radius:12px;padding:10px 12px;margin-bottom:8px">' + lines + '</div>';
    wrap.querySelector('.ray-sum').textContent = money(total) + ' ج';
    var err = wrap.querySelector('.ray-err');
    err.classList.remove('show');
    wrap.classList.add('open');
  }
  function closeCheckout() {
    var wrap = document.getElementById('ray-checkout');
    if (wrap) wrap.classList.remove('open');
  }
  function showOrderSuccess(wrap, order) {
    var step1 = wrap.querySelector('.ray-step1');
    var step2 = wrap.querySelector('.ray-step2');
    step1.style.display = 'none';
    step2.style.display = '';
    var oid = String(order.id || '');
    var status = String(order.status || 'PENDING');
    var total = order.total != null ? money(order.total) + ' ج' : '—';
    var map = { PENDING: 'بانتظار تأكيد المطعم', CONFIRMED: 'تم التأكيد', PREPARING: 'جاري التحضير', READY: 'جاهز', DELIVERED: 'تم التوصيل' };
    step2.innerHTML = ''
      + '<div class="ray-ok">'
      + '<div class="ray-big">🎉</div>'
      + '<h3 style="margin:0">تم استلام طلبك بنجاح</h3>'
      + '<p class="ray-sub">المطعم هيتواصل معاك على رقم الموبايل لتأكيد الطلب</p>'
      + '<table>'
      + '<tr><td>رقم الطلب</td><td>' + esc(oid.slice(0, 8).toUpperCase()) + '</td></tr>'
      + '<tr><td>الحالة</td><td>' + esc(map[status] || status) + '</td></tr>'
      + '<tr><td>الإجمالي</td><td>' + esc(total) + '</td></tr>'
      + '<tr><td>الدفع</td><td>كاش عند الاستلام</td></tr>'
      + '</table>'
      + '<p class="ray-note" style="text-align:right">احتفظ برقم الطلب: ' + esc(oid) + '</p>'
      + '<div class="ray-actions"><button class="ray-cancel" type="button">تمام، شكرًا</button></div>'
      + '</div>';
    step2.querySelector('.ray-cancel').addEventListener('click', closeCheckout);
  }
  function failCheckout(wrap, msg) {
    var err = wrap.querySelector('.ray-err');
    err.textContent = msg;
    err.classList.add('show');
    var send = wrap.querySelector('.ray-send');
    if (send) { send.disabled = false; send.textContent = 'تأكيد الطلب ✅'; }
  }
  function submitCheckout() {
    var wrap = document.getElementById('ray-checkout');
    if (!wrap) return;
    var get = function (id) { return wrap.querySelector('#' + id); };
    var name = (get('ray-name').value || '').trim();
    var phone = (get('ray-phone').value || '').replace(/[\s-]/g, '');
    var city = (get('ray-city').value || '').trim();
    var address = (get('ray-address').value || '').trim();
    var notes = (get('ray-notes').value || '').trim();

    var ok = true;
    get('ray-name').classList.toggle('invalid', name.length < 2);
    if (name.length < 2) ok = false;
    var phoneOk = /^01[0125][0-9]{8}$/.test(phone);
    get('ray-phone').classList.toggle('invalid', !phoneOk);
    if (!phoneOk) ok = false;
    get('ray-address').classList.toggle('invalid', address.length < 5);
    if (address.length < 5) ok = false;
    if (!ok) { failCheckout(wrap, 'راجع البيانات المطلوبة: الاسم، موبايل مصري صحيح (11 رقم)، والعنوان'); return; }

    var items = cartItems();
    if (!items.length) { closeCheckout(); say('السلة فاضية 🙂'); return; }

    var send = wrap.querySelector('.ray-send');
    send.disabled = true;
    send.textContent = 'جاري الإرسال…';
    var err = wrap.querySelector('.ray-err');
    err.classList.remove('show');

    var idem = '';
    try { idem = crypto.randomUUID(); } catch (e) { idem = 'r' + Date.now() + Math.random().toString(36).slice(2); }

    var payload = {
      shopId: SHOP.id,
      items: items.map(function (it) { return { productId: it.productId, quantity: it.quantity }; }),
      customer: { name: name, phone: phone, city: city, address: address, notes: notes },
      paymentMethod: 'COD',
      source: 'website'
    };
    ensureCsrfToken(function (csrfToken) {
      var headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-Idempotency-Key': idem
      };
      if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
      fetch(API_BASE + '/orders/public', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(payload)
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (env) { return { ok: r.ok, env: env }; });
      }).then(function (res) {
        if (res.ok && res.env && res.env.data) {
          showOrderSuccess(wrap, res.env.data);
          clearCart();
          try { if (typeof window.closeCart === 'function') window.closeCart(); } catch (e) {}
        } else {
          var apiErr = res.env && res.env.errors && res.env.errors[0] && res.env.errors[0].message;
          failCheckout(wrap, apiErr || 'حصلت مشكلة في إرسال الطلب — حاول تاني أو اطلب تلفونًا');
        }
      }).catch(function () {
        failCheckout(wrap, 'اتأكد من اتصالك بالإنترنت وحاول تاني');
      });
    });
  }
  function attachCheckoutOverride() {
    var btn = document.getElementById('checkoutBtn');
    if (!btn || btn.getAttribute('data-ray-bound')) return;
    var clone = btn.cloneNode(true);
    clone.setAttribute('data-ray-bound', '1');
    if (btn.parentNode) {
      btn.parentNode.replaceChild(clone, btn);
      clone.addEventListener('click', openCheckout);
    }
  }

  /* ---------- أقسام المنتجات المولّدة (data-ray-products-grid) ----------
     بلوك "قسم منتجات اللوحة" اللي التاجر بيضيفه من المحرر بيتملأ هنا بكروت
     المنتجات الحقيقية + فلاتر التصنيفات، وزرار الإضافة بيستخدم نفس سلة
     الموقع (window.cart) وإتمام الطلب الحقيقي. كل المولّد معلّم
     data-ray-generated فالتحرير البصري مش بيقع عليه. */
  function gridCard(p) {
    var avail = isAvailable(p);
    var cat = String(p.category || 'أطباق').trim() || 'أطباق';
    var thumb = p.imageUrl
      ? '<div class="ray-thumb"><img src="' + esc(p.imageUrl) + '" alt="' + esc(p.name) + '" loading="lazy"></div>'
      : '<div class="ray-thumb">' + (EMOJI[cat] || '🍽️') + '</div>';
    return '<article class="ray-card" data-ray-generated="1" data-id="' + esc(p.id) + '">'
      + thumb
      + '<div class="ray-body"><h3>' + esc(p.name) + '</h3>'
      + (p.description ? '<p class="ray-desc">' + esc(p.description) + '</p>' : '')
      + '<div class="ray-row"><span class="ray-price">' + money(p.price) + ' ج</span>'
      + '<button class="ray-add" data-ray-add="' + esc(p.id) + '"'
      + (avail ? '' : ' disabled')
      + '>' + (avail ? 'أضف للطلب 🛒' : 'غير متاح') + '</button>'
      + '</div></div></article>';
  }
  function renderGridCards(grid, cat) {
    var all = state.products || [];
    var html = '';
    var shown = 0;
    for (var i = 0; i < all.length; i++) {
      var pcat = String(all[i].category || 'أطباق').trim() || 'أطباق';
      if (cat && cat !== 'all' && pcat !== cat) continue;
      html += gridCard(all[i]);
      shown++;
    }
    grid.innerHTML = html
      || '<p style="text-align:center;color:#d6d3d1;grid-column:1/-1">منتجاتك من اللوحة هتظهر هنا تلقائيًا — أضف منتجات وفعّلها على سطح الموقع 👌</p>';
    return shown;
  }
  function renderGeneratedGrids() {
    var grids = document.querySelectorAll('[data-ray-products-grid]');
    if (!grids.length) return;
    for (var g = 0; g < grids.length; g++) renderGridCards(grids[g], 'all');
    var bars = document.querySelectorAll('[data-ray-products-filters]');
    for (var b = 0; b < bars.length; b++) {
      var bar = bars[b];
      if (bar.getAttribute('data-ray-filters-done')) continue;
      bar.setAttribute('data-ray-filters-done', '1');
      var cats = [];
      var all = state.products || [];
      for (var i = 0; i < all.length; i++) {
        var cat = String(all[i].category || 'أطباق').trim() || 'أطباق';
        if (cats.indexOf(cat) < 0) cats.push(cat);
      }
      var html = '<button data-cat="all" data-ray-generated="1" class="ray-on">الكل</button>';
      for (var c = 0; c < cats.length; c++) {
        html += '<button data-cat="' + esc(cats[c]) + '" data-ray-generated="1">' + esc(cats[c]) + '</button>';
      }
      bar.innerHTML = html;
      (function (barEl) {
        barEl.addEventListener('click', function (ev) {
          var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-cat]') : null;
          if (!btn || !barEl.contains(btn)) return;
          var kids = barEl.querySelectorAll('button[data-cat]');
          for (var k = 0; k < kids.length; k++) kids[k].className = (kids[k] === btn) ? 'ray-on' : '';
          var section = barEl.closest('[data-ray-section]') || document;
          var grid = section.querySelector ? section.querySelector('[data-ray-products-grid]') : null;
          if (grid) renderGridCards(grid, btn.getAttribute('data-cat') || 'all');
        });
      })(bar);
    }
  }
  document.addEventListener('click', function (ev) {
    var btn = ev.target && ev.target.closest ? ev.target.closest('[data-ray-add]') : null;
    if (!btn) return;
    ev.preventDefault();
    window.RaySite.addToCart(btn.getAttribute('data-ray-add'), 1);
  });

  /* ---------- API عامة لمواقع الكود الجديدة ---------- */
  window.RaySite = {
    version: 2,
    data: DATA,
    shop: SHOP,
    products: function () { return (state.products || []).slice(); },
    dishes: function () { try { return (window.DISHES || []).slice(); } catch (e) { return []; } },
    viewport: function () { return { top: viewport.top, height: viewport.height }; },
    cart: function () { return cartItems(); },
    addToCart: function (productId, qty) {
      var d = null;
      if (typeof window.findDish === 'function') d = window.findDish(productId);
      if (!d && window.DISHES) { for (var i = 0; i < window.DISHES.length; i++) if (window.DISHES[i].id === productId) d = window.DISHES[i]; }
      if (!d && state.products) { for (var j = 0; j < state.products.length; j++) { if (state.products[j].id === productId) { var pr = state.products[j]; d = { id: pr.id, name: pr.name, price: Number(pr.price) || 0, available: isAvailable(pr) }; } } }
      if (!d) { say('المنتج مش موجود'); return false; }
      if (window.cart && typeof window.renderCart === 'function') {
        var found = null;
        for (var k = 0; k < window.cart.length; k++) if (window.cart[k].id === d.id) found = window.cart[k];
        if (found) found.qty += (Number(qty) || 1); else window.cart.push({ id: d.id, name: d.name, qty: Number(qty) || 1, price: d.price });
        try { if (typeof window.saveCart === 'function') window.saveCart(); } catch (e) {}
        window.renderCart();
        say('تمت الإضافة للطلب ✅');
        return true;
      }
      say('الموقع مش مربوط بسلة — استخدم RaySite.checkout بعد بناء سلة');
      return false;
    },
    openCheckout: function () { openCheckout(); }
  };

  /* ---------- التشغيل ---------- */
  function init() {
    attachCheckoutOverride();
    renderGeneratedGrids();
    loadProducts(function (products) {
      if (products && products.length) applyMenuBridge(products);
      renderGeneratedGrids();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
`;

/**
 * JS snippet (ES5, injected verbatim) defining `rayContentHeight()` — the
 * REAL content height of the document.
 *
 * `document.documentElement.scrollHeight` counts absolutely-positioned
 * stragglers (floating toasts, off-screen drawers, fixed widgets) that
 * visually sit far below the last content element. Reporting that inflated
 * number to the embedding iframe leaves a blank strip under the page footer
 * (the iframe renders a chunk of empty background). This measurement walks
 * the body's direct children, SKIPS absolute/fixed positioned ones, and
 * reports the lowest normal-flow bottom edge instead — with a safe fallback
 * to scrollHeight when nothing measurable exists.
 */
/** The single height-report message type shared by every script/listener. */
export const CODE_HEIGHT_MESSAGE_TYPE = 'custom-code-height';

/**
 * THE height-report script — one factory instead of three hand-copied IIFEs.
 * `intervalMs` adds a repeating re-report (full-site pages grow as images and
 * product menus hydrate; static widgets only need load/resize timings).
 * NOTE: call it inside a <script> that also embeds RAY_CONTENT_HEIGHT_JS
 * (the factory's IIFE calls the global rayContentHeight() it defines).
 */
export function buildHeightReporterJs(id: string, opts?: { intervalMs?: number }): string {
  const safeId = JSON.stringify(id).replace(/</g, '\\u003c');
  const interval = opts?.intervalMs ? `\n  setInterval(reportHeight, ${opts.intervalMs});` : '';
  return `(function () {
  function reportHeight() {
    try {
      parent.postMessage({ type: '${CODE_HEIGHT_MESSAGE_TYPE}', id: ${safeId}, height: rayContentHeight() }, '*');
    } catch (e) {}
  }
  window.addEventListener('load', reportHeight);
  window.addEventListener('resize', reportHeight);
  setTimeout(reportHeight, 60);
  setTimeout(reportHeight, 400);${interval}
})();`;
}

export const RAY_CONTENT_HEIGHT_JS = String.raw`
  function rayContentHeight() {
    try {
      var max = 0;
      var kids = document.body ? document.body.children : [];
      for (var i = 0; i < kids.length; i++) {
        var st = null;
        try { st = getComputedStyle(kids[i]); } catch (e) { st = null; }
        if (st && (st.position === 'absolute' || st.position === 'fixed')) continue;
        var bottom = kids[i].getBoundingClientRect().bottom + (window.scrollY || document.documentElement.scrollTop || 0);
        if (bottom > max) max = bottom;
      }
      if (max > 0) return Math.ceil(max + 2);
    } catch (e) {}
    return document.documentElement.scrollHeight;
  }
`;
