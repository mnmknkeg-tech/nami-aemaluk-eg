package customers

import (
	"context"
	"encoding/json"
	"strconv"
	"strings"

	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/middleware"
	"github.com/gofiber/fiber/v2"
)

/* ============================================================
 * واجهة العميل في التطبيق — «بطاقاتي ونقاطي»
 * العميل المسجل يشوف كل بطاقات ولائه عبر المتاجر مربوطة بحسابه
 * (customers.user_id، أو مطابقة الهاتف/الإيميل احتياطًا).
 * ============================================================ */

// MyLoyaltyCardDef — تعريف كارت الختم كما ضبطه التاجر في اللوحة
// (rules.cards): التطبيق يعرض كروت المتجر الحقيقية بدل أي تعريفات ثابتة.
type MyLoyaltyCardDef struct {
	ID               string `json:"id"`
	Title            string `json:"title"`
	Description      string `json:"description,omitempty"`
	TotalStamps      int    `json:"totalStamps"`
	RewardText       string `json:"rewardText,omitempty"`
	MinSpendPerStamp int    `json:"minSpendPerStamp,omitempty"`
	Color            string `json:"color,omitempty"`
}

// MyLoyaltyCard — بطاقة ولاء واحدة كما تظهر في محفظة التطبيق.
type MyLoyaltyCard struct {
	CustomerID        string             `json:"customerId"`
	ShopID            string             `json:"shopId"`
	ShopName          string             `json:"shopName"`
	ShopSlug          string             `json:"shopSlug"`
	ShopLogo          string             `json:"shopLogo"`
	Points            int                `json:"points"`
	LoyaltyEnabled    bool               `json:"loyaltyEnabled"`
	PointsPerCurrency float64            `json:"pointsPerCurrency"`
	MinRedeemPoints   int                `json:"minRedeemPoints"`
	Stamps            map[string]int     `json:"stamps,omitempty"`
	Cards             []MyLoyaltyCardDef `json:"cards,omitempty"`
	UpdatedAt         string             `json:"updatedAt"`
}

// stampRules — شكل customerCardStamps داخل loyalty_settings.rules:
// customerId → { cardId → عدد الأختام }. التاجر بيختم من اللوحة والقيم
// بتتخزن مع إعدادات الولاء، والتطبيق بيقرأها زي ما هي — تكامل كامل.
type stampRules struct {
	CustomerCardStamps map[string]map[string]int `json:"customerCardStamps"`
}

// CustomerRef — إشارة لسجل عميل تابع لحساب المستخدم.
type CustomerRef struct {
	ID     string
	ShopID string
}

// AuthUserContact — الهاتف والإيميل من جدول users لمطابقة سجلات العملاء.
func (r *Repository) AuthUserContact(ctx context.Context, userID string) (string, string, error) {
	var phone, email string
	err := r.pool.QueryRow(ctx,
		`SELECT COALESCE(phone,''), COALESCE(email,'') FROM users WHERE id = $1`,
		userID,
	).Scan(&phone, &email)
	return phone, email, err
}

// CustomerRefsForUser — كل سجلات العملاء التابعة لحساب واحد: بالربط الصريح
// user_id أو بمطابقة الهاتف (أرقام فقط) أو الإيميل — فيشتغل مع السجلات
// القديمة اللي اتعملت قبل ميزة الربط.
func (r *Repository) CustomerRefsForUser(ctx context.Context, userID, phone, email string) ([]CustomerRef, error) {
	normalized := CanonicalPhone(phone)
	rows, err := r.pool.Query(ctx, `
		SELECT id, shop_id FROM customers
		WHERE (user_id IS NOT NULL AND user_id <> '' AND user_id = $1)
		   OR ($2 <> '' AND (CASE
				WHEN length(regexp_replace(phone, '[^0-9]', '', 'g')) = 11
				 AND left(regexp_replace(phone, '[^0-9]', '', 'g'), 2) = '01'
				THEN '20' || substring(regexp_replace(phone, '[^0-9]', '', 'g') from 2)
				ELSE regexp_replace(phone, '[^0-9]', '', 'g') END) = $2)
		   OR ($3 <> '' AND LOWER(email) = LOWER($3))`,
		userID, normalized, strings.TrimSpace(email),
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	refs := []CustomerRef{}
	for rows.Next() {
		var ref CustomerRef
		if err := rows.Scan(&ref.ID, &ref.ShopID); err != nil {
			continue
		}
		refs = append(refs, ref)
	}
	return refs, rows.Err()
}

// MyLoyaltyCardsFor — بطاقات الولاء مع بيانات المتجر وإعدادات البرنامج.
func (r *Repository) MyLoyaltyCardsFor(ctx context.Context, refs []CustomerRef) ([]MyLoyaltyCard, error) {
	if len(refs) == 0 {
		return []MyLoyaltyCard{}, nil
	}
	ids := make([]string, 0, len(refs))
	for _, ref := range refs {
		ids = append(ids, ref.ID)
	}
	rows, err := r.pool.Query(ctx, `
		SELECT c.id, c.shop_id, COALESCE(c.loyalty_balance, 0), COALESCE(c.updated_at::TEXT, ''),
		       s.name, s.slug, COALESCE(s.logo_url, ''),
		       COALESCE(l.enabled, false), COALESCE(l.points_per_currency, 100), COALESCE(l.min_redeem_points, 0),
		       COALESCE(l.rules, '{}'::jsonb)
		FROM customers c
		JOIN shops s ON s.id::text = c.shop_id
		LEFT JOIN loyalty_settings l ON l.shop_id = c.shop_id
		WHERE c.id = ANY($1)
		ORDER BY COALESCE(c.loyalty_balance, 0) DESC`,
		ids,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	cards := []MyLoyaltyCard{}
	for rows.Next() {
		var card MyLoyaltyCard
		var rulesRaw []byte
		if err := rows.Scan(
			&card.CustomerID, &card.ShopID, &card.Points, &card.UpdatedAt,
			&card.ShopName, &card.ShopSlug, &card.ShopLogo,
			&card.LoyaltyEnabled, &card.PointsPerCurrency, &card.MinRedeemPoints,
			&rulesRaw,
		); err != nil {
			continue
		}
		// أختام العميل من اللوحة: rules.customerCardStamps[customerId][cardId]
		var rules stampRules
		if len(rulesRaw) > 0 {
			if err := json.Unmarshal(rulesRaw, &rules); err == nil {
				stamps := rules.CustomerCardStamps[card.CustomerID]
				for cardID, count := range stamps {
					if count > 0 {
						if card.Stamps == nil {
							card.Stamps = map[string]int{}
						}
						card.Stamps[cardID] = count
					}
				}
			}
		}
		// كروت الختم الحقيقية للمتجر — العميل يشوف نفس الكروت اللي ضبطها
		// التاجر (العنوان، عدد الأختام، الهدية) مش نسخة ثابتة.
		var cardDefs struct {
			Cards []MyLoyaltyCardDef `json:"cards"`
		}
		if len(rulesRaw) > 0 {
			if err := json.Unmarshal(rulesRaw, &cardDefs); err == nil {
				card.Cards = cardDefs.Cards
			}
		}
		// قاعدة العرض: نعرض البطاقة لو برنامج النقاط مفعّل، أو التاجر مختّم
		// العميل على كارت ختم، أو المتجر عامل كروت ختم أصلًا — فبطاقة
		// ختم جديدة (0 أختام) تظهر للعميل فورًا بدل محفظة فاضية.
		if !card.LoyaltyEnabled && len(card.Stamps) == 0 && len(card.Cards) == 0 {
			continue
		}
		cards = append(cards, card)
	}
	return cards, rows.Err()
}

// registerCustomerSelfRoutes — راوتس العميل في التطبيق تحت /api/v1/me.
func (h *Handler) registerCustomerSelfRoutes(app fiber.Router) {
	me := app.Group("/me")
	auth := middleware.RequireAuth(h.config, h.config.Auth.Issuer, h.config.Auth.Audience)
	me.Get("/loyalty", auth, h.GetMyLoyaltyCards)
	me.Get("/loyalty/ledger", auth, h.GetMyLoyaltyLedger)
}

// myRefsFor — خطوة مشتركة: المستخدم الحالي → سجلات عملائه.
func (h *Handler) myRefsFor(c *fiber.Ctx) ([]CustomerRef, bool) {
	user, ok := middleware.AuthUserFromContext(c)
	if !ok {
		return nil, false
	}
	phone, email, err := h.service.repo.AuthUserContact(c.Context(), user.ID)
	if err != nil {
		return nil, false
	}
	refs, err := h.service.repo.CustomerRefsForUser(c.Context(), user.ID, phone, email)
	if err != nil {
		return nil, false
	}
	return refs, true
}

// GetMyLoyaltyCards — كل بطاقات الولاء التابعة لحساب العميل الحالي.
func (h *Handler) GetMyLoyaltyCards(c *fiber.Ctx) error {
	refs, ok := h.myRefsFor(c)
	if !ok {
		return c.JSON(fiber.Map{"success": true, "data": []MyLoyaltyCard{}})
	}
	cards, err := h.service.repo.MyLoyaltyCardsFor(c.Context(), refs)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "error": "فشل تحميل بطاقات الولاء"})
	}
	return c.JSON(fiber.Map{"success": true, "data": cards})
}

// GetMyLoyaltyLedger — سجل حركات النقاط لبطاقة واحدة من بطاقاتي فقط.
func (h *Handler) GetMyLoyaltyLedger(c *fiber.Ctx) error {
	shopID := c.Query("shopId")
	if shopID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "error": "shopId مطلوب"})
	}
	refs, ok := h.myRefsFor(c)
	if !ok {
		return c.JSON(fiber.Map{"success": true, "data": []LoyaltyLedgerEntry{}})
	}
	// ملكية صارمة: البطاقة لازم تكون من بطاقات هذا الحساب.
	customerID := ""
	for _, ref := range refs {
		if ref.ShopID == shopID {
			customerID = ref.ID
			break
		}
	}
	if customerID == "" {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"success": false, "error": "لا تملك بطاقة ولاء في هذا المتجر"})
	}
	limit, _ := strconv.Atoi(c.Query("limit", "50"))
	entries, err := h.service.repo.ListLoyaltyLedger(c.Context(), shopID, customerID, limit)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "error": "فشل تحميل سجل النقاط"})
	}
	return c.JSON(fiber.Map{"success": true, "data": entries})
}
