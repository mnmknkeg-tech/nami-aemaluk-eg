package courierrequests

import (
	"strconv"

	"github.com/Sayedtaha55/ray-eg/gobackend/internal/config"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/domains/auth"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/middleware"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/validate"
	"github.com/gofiber/fiber/v2"
)

// Handler exposes the courier request HTTP endpoints.
type Handler struct {
	service *Service
	cfg     *config.Config
}

// NewHandler creates a courier requests handler.
func NewHandler(service *Service, cfg *config.Config) *Handler {
	return &Handler{service: service, cfg: cfg}
}

// RegisterRoutes wires the courier request endpoints under the provided router.
func (h *Handler) RegisterRoutes(r fiber.Router) {
	g := r.Group("/courier-requests")

	// Merchant creates a courier request (بيانات العميل + العنوان + التحصيل).
	g.Post("/", middleware.RequireAuth(h.cfg, h.cfg.Auth.Issuer, h.cfg.Auth.Audience),
		middleware.RequireRole(string(auth.RoleMerchant)), h.Create)
	// Merchant lists own requests.
	g.Get("/me", middleware.RequireAuth(h.cfg, h.cfg.Auth.Issuer, h.cfg.Auth.Audience),
		middleware.RequireRole(string(auth.RoleMerchant)), h.ListMine)
	// Admin dispatch view — كل طلبات المندوبين من كل المتاجر.
	g.Get("/admin", middleware.RequireAuth(h.cfg, h.cfg.Auth.Issuer, h.cfg.Auth.Audience),
		middleware.RequireRole(string(auth.RoleAdmin)), h.ListAdmin)
	g.Patch("/admin/:id", middleware.RequireAuth(h.cfg, h.cfg.Auth.Issuer, h.cfg.Auth.Audience),
		middleware.RequireRole(string(auth.RoleAdmin)), h.UpdateStatus)
}

func parseTakeSkip(c *fiber.Ctx) (int, int) {
	take, _ := strconv.Atoi(c.Query("take", "50"))
	skip, _ := strconv.Atoi(c.Query("skip", "0"))
	return take, skip
}

// Create handles POST /courier-requests.
func (h *Handler) Create(c *fiber.Ctx) error {
	user, ok := middleware.AuthUserFromContext(c)
	if !ok {
		return fiber.NewError(fiber.StatusUnauthorized, "يجب تسجيل الدخول")
	}
	var req CreateCourierRequest
	if err := c.BodyParser(&req); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "تعذر قراءة بيانات الطلب")
	}
	if err := validate.Struct(req); err != nil {
		return err
	}
	created, err := h.service.Create(c.UserContext(), req, user)
	if err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{"success": true, "data": created})
}

// ListMine handles GET /courier-requests/me.
func (h *Handler) ListMine(c *fiber.Ctx) error {
	user, ok := middleware.AuthUserFromContext(c)
	if !ok {
		return fiber.NewError(fiber.StatusUnauthorized, "يجب تسجيل الدخول")
	}
	take, skip := parseTakeSkip(c)
	list, err := h.service.ListMine(c.UserContext(), user, take, skip)
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"success": true, "data": list})
}

// ListAdmin handles GET /courier-requests/admin.
func (h *Handler) ListAdmin(c *fiber.Ctx) error {
	take, skip := parseTakeSkip(c)
	list, err := h.service.ListAdmin(c.UserContext(), c.Query("status"), take, skip)
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"success": true, "data": list})
}

// UpdateStatus handles PATCH /courier-requests/admin/:id.
func (h *Handler) UpdateStatus(c *fiber.Ctx) error {
	var req CourierStatusUpdate
	if err := c.BodyParser(&req); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "تعذر قراءة الحالة")
	}
	if err := validate.Struct(req); err != nil {
		return err
	}
	updated, err := h.service.UpdateStatus(c.UserContext(), c.Params("id"), req.Status)
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"success": true, "data": updated})
}
