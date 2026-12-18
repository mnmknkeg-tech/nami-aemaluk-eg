package subscriptions

import (
	"context"
	"regexp"
	"strings"

	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/middleware"
	"github.com/gofiber/fiber/v2"
)

/* ============================================================
 * «اشتراكاتي» في التطبيق — اشتراكات العميل المسجل عبر كل المتاجر
 * الربط بنفس منطق بطاقات الولاء: customers.user_id أو مطابقة
 * الهاتف/الإيميل احتياطًا.
 * ============================================================ */

var phoneDigitsRe = regexp.MustCompile(`[^0-9]`)

// MySubscription — اشتراك عضوية واحد كما يظهر في الملف الشخصي بالتطبيق.
type MySubscription struct {
	ID            string `json:"id"`
	ShopID        string `json:"shopId"`
	ShopName      string `json:"shopName"`
	ShopSlug      string `json:"shopSlug"`
	ShopLogo      string `json:"shopLogo"`
	PlanID        string `json:"planId"`
	PlanName      string `json:"planName"`
	BillingCycle  string `json:"billingCycle"`
	Price         float64 `json:"price"`
	Currency      string `json:"currency"`
	StartDate     string `json:"startDate"`
	EndDate       string `json:"endDate"`
	Status        string `json:"status"`
	PaymentStatus string `json:"paymentStatus"`
	AutoRenew     bool   `json:"autoRenew"`
}

// myCustomerIDs — معرفات سجلات العملاء التابعة لحساب المستخدم الحالي.
func (r *Repository) myCustomerIDs(ctx context.Context, userID, phone, email string) ([]string, error) {
	normalized := phoneDigitsRe.ReplaceAllString(strings.TrimSpace(phone), "")
	rows, err := r.pool.Query(ctx, `
		SELECT id FROM customers
		WHERE (user_id IS NOT NULL AND user_id <> '' AND user_id = $1)
		   OR ($2 <> '' AND regexp_replace(phone, '[^0-9]', '', 'g') = $2)
		   OR ($3 <> '' AND LOWER(email) = LOWER($3))`,
		userID, normalized, strings.TrimSpace(email),
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	ids := []string{}
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			continue
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

// ListByUser — كل اشتراكات العميل مع بيانات المتجر، الأحدث انتهاءً أولًا.
func (r *Repository) ListByUser(ctx context.Context, userID, phone, email string) ([]MySubscription, error) {
	ids, err := r.myCustomerIDs(ctx, userID, phone, email)
	if err != nil {
		return nil, err
	}
	if len(ids) == 0 {
		return []MySubscription{}, nil
	}
	rows, err := r.pool.Query(ctx, `
		SELECT ms.id, ms.shop_id, ms.plan_id, ms.plan_name, ms.billing_cycle, ms.price, ms.currency,
		       ms.start_date::TEXT, ms.end_date::TEXT, ms.status, ms.payment_status, ms.auto_renew,
		       s.name, s.slug, COALESCE(s.logo_url, '')
		FROM member_subscriptions ms
		JOIN shops s ON s.id::text = ms.shop_id
		WHERE ms.customer_id = ANY($1)
		ORDER BY ms.end_date DESC`,
		ids,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []MySubscription{}
	for rows.Next() {
		var sub MySubscription
		if err := rows.Scan(
			&sub.ID, &sub.ShopID, &sub.PlanID, &sub.PlanName, &sub.BillingCycle, &sub.Price, &sub.Currency,
			&sub.StartDate, &sub.EndDate, &sub.Status, &sub.PaymentStatus, &sub.AutoRenew,
			&sub.ShopName, &sub.ShopSlug, &sub.ShopLogo,
		); err != nil {
			continue
		}
		out = append(out, sub)
	}
	return out, rows.Err()
}

// authContact — الهاتف والإيميل من جدول users.
func (r *Repository) authContact(ctx context.Context, userID string) (string, string, error) {
	var phone, email string
	err := r.pool.QueryRow(ctx,
		`SELECT COALESCE(phone,''), COALESCE(email,'') FROM users WHERE id = $1`,
		userID,
	).Scan(&phone, &email)
	return phone, email, err
}

// ListMySubscriptions — GET /api/v1/me/subscriptions.
func (h *Handler) ListMySubscriptions(c *fiber.Ctx) error {
	user, ok := middleware.AuthUserFromContext(c)
	if !ok {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"success": false, "error": "يجب تسجيل الدخول"})
	}
	phone, email, err := h.service.repo.authContact(c.Context(), user.ID)
	if err != nil {
		// حساب بلا اتصال مسجل — لا اشتراكات، وليس خطأ.
		return c.JSON(fiber.Map{"success": true, "data": []MySubscription{}})
	}
	subs, err := h.service.repo.ListByUser(c.Context(), user.ID, phone, email)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "error": "فشل تحميل الاشتراكات"})
	}
	return c.JSON(fiber.Map{"success": true, "data": subs})
}
