package external

import (
	"context"
	"strings"

	"github.com/gofiber/fiber/v2"

	"github.com/Sayedtaha55/ray-eg/gobackend/internal/config"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/domains/apps"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/domains/orders"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/domains/products"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/errors"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/middleware"
)

// Handler serves the external-app integration surface: endpoints that
// installed external apps (تيبلز) call server-to-server, authenticated with
// the shared APPS_SSO_SECRET instead of a panel user session.
type Handler struct {
	cfg          *config.Config
	appsRepo     *apps.Repository
	productsRepo *products.Repository
	ordersSvc    *orders.Service
}

// NewHandler creates the external integration handler.
func NewHandler(cfg *config.Config, appsRepo *apps.Repository, productsRepo *products.Repository, ordersSvc *orders.Service) *Handler {
	return &Handler{cfg: cfg, appsRepo: appsRepo, productsRepo: productsRepo, ordersSvc: ordersSvc}
}

// RegisterExternalRoutes mounts /external/* behind the shared-secret SSO
// guard. No panel JWT is accepted here — only the app SSO token.
func (h *Handler) RegisterExternalRoutes(api fiber.Router) {
	g := api.Group("/external", middleware.RequireAppSSO(h.cfg.Apps.SSOSecret))
	g.Get("/menu/products", h.ProductFeed)
	g.Post("/orders", h.OrderIngest)
}

// requireInstalledApp enforces that the token's app is installed and active
// for the token's shop, so a leaked token for an uninstalled app is useless.
func (h *Handler) requireInstalledApp(ctx context.Context, shopID, appKey string) error {
	a, err := h.appsRepo.FindByKey(ctx, appKey)
	if err != nil {
		return err
	}
	if a == nil {
		return errors.NotFound("app", appKey)
	}
	sa, err := h.appsRepo.FindShopApp(ctx, shopID, a.ID)
	if err != nil {
		return err
	}
	if sa == nil || sa.Status != "INSTALLED" || !sa.IsActive {
		return errors.Forbidden("app_not_installed", "التطبيق غير مثبت أو معطل لهذا المتجر")
	}
	return nil
}

// ProductFeed is the catalog the external app menu imports from:
// GET /api/v1/external/menu/products
func (h *Handler) ProductFeed(c *fiber.Ctx) error {
	ctx := c.UserContext()
	shopID := c.Locals(middleware.AppShopIDContextKey).(string)
	appKey := c.Locals(middleware.AppKeyContextKey).(string)
	if err := h.requireInstalledApp(ctx, shopID, appKey); err != nil {
		return err
	}
	items, err := h.productsRepo.ListExternalFeed(ctx, shopID)
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"success": true, "shopId": shopID, "items": items})
}

// externalOrderItem is one pushed order line: either the linked catalog
// product (productId) or a custom app item resolved to a shadow product.
type externalOrderItem struct {
	ProductID string   `json:"productId"`
	Name      string   `json:"name"`
	Price     *float64 `json:"price"`
	Quantity  int      `json:"quantity"`
}

type externalOrderRequest struct {
	TableNumber string              `json:"tableNumber"`
	Notes       *string             `json:"notes"`
	Items       []externalOrderItem `json:"items"`
}

// OrderIngest ingests an order placed in the external app:
// POST /api/v1/external/orders with X-Idempotency-Key = the app's order id.
// Totals are recomputed server-side from panel prices; custom lines map to
// auto-managed shadow products so every line keeps a valid product FK.
func (h *Handler) OrderIngest(c *fiber.Ctx) error {
	ctx := c.UserContext()
	shopID := c.Locals(middleware.AppShopIDContextKey).(string)
	appKey := c.Locals(middleware.AppKeyContextKey).(string)
	if err := h.requireInstalledApp(ctx, shopID, appKey); err != nil {
		return err
	}

	var req externalOrderRequest
	if err := c.BodyParser(&req); err != nil {
		return errors.Validation("invalid_body", "صيغة الطلب غير صحيحة")
	}
	if len(req.Items) == 0 {
		return errors.Validation("items_required", "items مطلوبة")
	}
	if len(req.Items) > 100 {
		return errors.Validation("too_many_items", "عدد الأصناف أكبر من المسموح")
	}

	items := make([]orders.CreateOrderItem, 0, len(req.Items))
	for _, it := range req.Items {
		qty := it.Quantity
		if qty < 1 {
			qty = 1
		}
		if qty > 999 {
			qty = 999
		}
		pid := strings.TrimSpace(it.ProductID)
		if pid == "" {
			name := strings.TrimSpace(it.Name)
			if name == "" {
				return errors.Validation("item_identity_required",
					"كل صنف يحتاج productId أو name")
			}
			price := 0.0
			if it.Price != nil && *it.Price >= 0 && *it.Price <= 1e9 {
				price = *it.Price
			}
			created, err := h.productsRepo.EnsureExternalProduct(ctx, shopID, name, price)
			if err != nil {
				return err
			}
			pid = created
		} else {
			p, err := h.productsRepo.FindByIDWithInactive(ctx, pid, shopID)
			if err != nil {
				return err
			}
			if p == nil {
				return errors.NotFound("product", pid)
			}
		}
		items = append(items, orders.CreateOrderItem{ProductID: pid, Quantity: qty})
	}

	idem := strings.TrimSpace(c.Get("X-Idempotency-Key"))
	if idem == "" || len(idem) > 128 {
		return errors.Validation("idempotency_key_required",
			"X-Idempotency-Key مطلوب (معرّف الطلب في التطبيق)")
	}

	table := strings.TrimSpace(req.TableNumber)
	customerName := "طلب من تيبلز"
	if table != "" {
		customerName = "طاولة " + table
	}

	build := orders.CreateOrderRequest{
		ShopID:       shopID,
		Items:        items,
		Notes:        req.Notes,
		CustomerName: &customerName,
		IdempotencyKey: idem,
	}
	src := "tables"
	build.Source = &src
	channel := "external"
	build.SalesChannel = &channel

	order, err := h.ordersSvc.CreateExternalOrder(ctx, build)
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{
		"success": true,
		"orderId": order.ID,
		"total":   order.Total,
		"status":  order.Status,
	})
}
