package courierrequests

import (
	"context"
	"regexp"
	"strings"

	"github.com/Sayedtaha55/ray-eg/gobackend/internal/domains/orders"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/errors"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/middleware"
)

// Service holds the courier requests business rules.
type Service struct {
	repo   *Repository
	orders *orders.Service
}

// NewService creates a courier requests service. The orders service is used to
// convert a DONE request into a real order in the shop's orders list.
func NewService(repo *Repository, ordersSvc *orders.Service) *Service {
	return &Service{repo: repo, orders: ordersSvc}
}

var egyptianPhoneRe = regexp.MustCompile(`^01[0125][0-9]{8}$`)

// normalizeEgyptianPhone mirrors the orders domain normalization: Arabic-Indic
// digits, spacing and +20/0020 prefixes all collapse to 01xxxxxxxxx.
func normalizeEgyptianPhone(raw string) string {
	s := strings.NewReplacer(
		"٠", "0", "١", "1", "٢", "2", "٣", "3", "٤", "4",
		"٥", "5", "٦", "6", "٧", "7", "٨", "8", "٩", "9",
	).Replace(strings.TrimSpace(raw))
	s = strings.ReplaceAll(s, " ", "")
	if strings.HasPrefix(s, "+20") {
		s = "0" + s[3:]
	} else if strings.HasPrefix(s, "0020") {
		s = "0" + s[4:]
	} else if len(s) == 12 && strings.HasPrefix(s, "20") {
		s = "0" + s[2:]
	}
	return s
}

// Create validates and stores a merchant courier request.
func (s *Service) Create(ctx context.Context, req CreateCourierRequest, user middleware.AuthUser) (*CourierRequestDTO, error) {
	if !strings.EqualFold(user.Role, "MERCHANT") {
		return nil, errors.Forbidden("forbidden", "طلبات المندوب من التاجر فقط")
	}
	if strings.TrimSpace(user.ShopID) == "" {
		return nil, errors.Forbidden("shop_missing", "حسابك مش مربوط بمتجر — كلم الدعم")
	}

	req.CustomerName = strings.TrimSpace(req.CustomerName)
	req.CustomerPhone = normalizeEgyptianPhone(req.CustomerPhone)
	req.CustomerAddress = strings.TrimSpace(req.CustomerAddress)
	req.Area = strings.TrimSpace(req.Area)
	req.PackageDesc = strings.TrimSpace(req.PackageDesc)
	req.Notes = strings.TrimSpace(req.Notes)
	if req.CodAmount < 0 {
		req.CodAmount = 0
	}

	if len(req.CustomerName) < 2 || len(req.CustomerName) > 120 {
		return nil, errors.Validation("invalid_name", "اكتب اسم العميل")
	}
	if !egyptianPhoneRe.MatchString(req.CustomerPhone) {
		return nil, errors.Validation("invalid_phone", "رقم موبايل العميل لازم يكون 01xxxxxxxxx")
	}
	if len(req.CustomerAddress) < 5 || len(req.CustomerAddress) > 500 {
		return nil, errors.Validation("invalid_address", "اكتب عنوان الاستلام/التسليم كامل")
	}
	if len(req.PackageDesc) < 2 || len(req.PackageDesc) > 300 {
		return nil, errors.Validation("invalid_package", "اكتب وصف الشحنة")
	}

	// قفل التوصيل: التاجر اللي عنده توصيل خاص مش بيهظهر في طلبات المندوبين.
	locked, err := s.repo.ShopDeliveryLocked(ctx, user.ShopID)
	if err != nil {
		return nil, err
	}
	if locked {
		return nil, errors.Validation("delivery_locked", "التوصيل مقفول عندك — فعّله من إعدادات المتجر عشان تقدر تطلب مندوب")
	}

	return s.repo.Insert(ctx, user.ShopID, req)
}

// ListMine returns the merchant's own requests.
func (s *Service) ListMine(ctx context.Context, user middleware.AuthUser, take, skip int) ([]*CourierRequestDTO, error) {
	if !strings.EqualFold(user.Role, "MERCHANT") || strings.TrimSpace(user.ShopID) == "" {
		return nil, errors.Forbidden("forbidden", "طلبات المندوب من التاجر فقط")
	}
	return s.repo.ListByShop(ctx, user.ShopID, take, skip)
}

// ListAdmin returns all requests (admin dispatch view).
func (s *Service) ListAdmin(ctx context.Context, status string, take, skip int) ([]*CourierRequestDTO, error) {
	status = strings.ToUpper(strings.TrimSpace(status))
	switch status {
	case "", "NEW", "IN_PROGRESS", "DONE", "CANCELLED":
	default:
		return nil, errors.Validation("invalid_status", "حالة غير معروفة")
	}
	return s.repo.ListAll(ctx, status, take, skip)
}

// UpdateStatus moves a request forward (admin manual dispatch).
func (s *Service) UpdateStatus(ctx context.Context, id, status string) (*CourierRequestDTO, error) {
	status = strings.ToUpper(strings.TrimSpace(status))
	switch status {
	case "NEW", "IN_PROGRESS", "DONE", "CANCELLED":
	default:
		return nil, errors.Validation("invalid_status", "حالة غير معروفة")
	}
	existing, err := s.repo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if existing == nil {
		return nil, errors.NotFound("not_found", "الطلب غير موجود")
	}
	if err := s.repo.UpdateStatus(ctx, id, status); err != nil {
		return nil, err
	}
	existing.Status = status

	// «تم التسليم» — الطلب يتحول لأوردر حقيقي في قائمة طلبات المتجر العامة.
	if status == "DONE" {
		if err := s.convertToOrder(ctx, id, existing); err != nil {
			return nil, err
		}
	}
	return existing, nil
}

// convertToOrder creates the real order for a DONE request (idempotent — the
// conversion claim guards duplicate admin clicks).
func (s *Service) convertToOrder(ctx context.Context, id string, dto *CourierRequestDTO) error {
	claimed, err := s.repo.ClaimOrderConversion(ctx, id)
	if err != nil {
		return err
	}
	if !claimed {
		// اتحول بالفعل (أو تحويل تاني شغال في نفس اللحظة).
		fresh, getErr := s.repo.GetByID(ctx, id)
		if getErr == nil && fresh != nil {
			dto.OrderID = fresh.OrderID
		}
		return nil
	}

	order, createErr := s.orders.CreateFromCourierRequest(ctx, orders.CreateCourierDeliveryParams{
		ShopID:          dto.ShopID,
		CustomerName:    dto.CustomerName,
		CustomerPhone:   dto.CustomerPhone,
		CustomerAddress: dto.CustomerAddress,
		Area:            dto.Area,
		PackageDesc:     dto.PackageDesc,
		CodAmount:       dto.CodAmount,
		Notes:           dto.Notes,
	})
	if createErr != nil {
		// حرر القفل عشان الأدمن يقدر يعيد المحاولة.
		if resetErr := s.repo.ResetOrderID(ctx, id); resetErr != nil {
			return resetErr
		}
		return createErr
	}
	if err := s.repo.SetOrderID(ctx, id, order.ID); err != nil {
		return err
	}
	dto.OrderID = order.ID
	return nil
}
