package apps

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"strings"
	"time"

	"github.com/Sayedtaha55/ray-eg/gobackend/internal/config"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/errors"
	"github.com/golang-jwt/jwt/v5"
)

// Service implements the Apps domain business logic.
type Service struct {
	repo *Repository
	cfg  *config.Config
	// shopNameLookup resolves the merchant's display name for SSO tokens;
	// injected by the composition root so apps stays decoupled from shops.
	shopNameLookup func(ctx context.Context, shopID string) string
}

// NewService creates a new apps service.
func NewService(repo *Repository, cfg *config.Config, shopNameLookup func(ctx context.Context, shopID string) string) *Service {
	return &Service{repo: repo, cfg: cfg, shopNameLookup: shopNameLookup}
}

// ListApps returns all available apps.
func (s *Service) ListApps(ctx context.Context) ([]AppResponse, error) {
	apps, err := s.repo.ListApps(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]AppResponse, len(apps))
	for i, a := range apps {
		out[i] = shapeApp(a)
	}
	return out, nil
}

// ListMyApps returns installed apps for a shop.
func (s *Service) ListMyApps(ctx context.Context, shopID string) ([]ShopAppResponse, error) {
	if strings.TrimSpace(shopID) == "" {
		return nil, errors.Validation("shopId_required", "shopId مطلوب")
	}
	shopApps, err := s.repo.ListShopApps(ctx, shopID)
	if err != nil {
		return nil, err
	}
	out := make([]ShopAppResponse, len(shopApps))
	for i, sa := range shopApps {
		out[i] = shapeShopApp(sa)
	}
	return out, nil
}

// Install installs an app for a shop.
func (s *Service) Install(ctx context.Context, shopID, appKey string) (*ShopAppResponse, error) {
	if strings.TrimSpace(shopID) == "" {
		return nil, errors.Validation("shopId_required", "shopId مطلوب")
	}
	key := strings.ToLower(strings.TrimSpace(appKey))
	if key == "" {
		return nil, errors.Validation("appKey_required", "appKey مطلوب")
	}

	app, err := s.repo.FindByKey(ctx, key)
	if err != nil {
		return nil, err
	}
	if app == nil {
		return nil, errors.NotFound("app", key)
	}

	sa, err := s.repo.UpsertShopApp(ctx, shopID, app.ID)
	if err != nil {
		return nil, err
	}
	sa.AppKey = app.Key
	sa.AppName = app.Name
	sa.AppVersion = app.Version
	// تطبيق الولاء: التثبيت نفسه يفعّل البرنامج فورًا — «ينضاف في التسويق»
	// من غير أي إعداد إضافي (أفضل جهد؛ فشل الإعدادات لا يفشل التثبيت).
	if app.Key == "loyalty" {
		_ = s.repo.SetLoyaltyEnabled(ctx, shopID, true)
	}
	resp := shapeShopApp(*sa)
	return &resp, nil
}

// Uninstall uninstalls an app from a shop.
func (s *Service) Uninstall(ctx context.Context, shopID, appKey string) (*InstallResponse, error) {
	if strings.TrimSpace(shopID) == "" {
		return nil, errors.Validation("shopId_required", "shopId مطلوب")
	}
	key := strings.ToLower(strings.TrimSpace(appKey))
	if key == "" {
		return nil, errors.Validation("appKey_required", "appKey مطلوب")
	}

	app, err := s.repo.FindByKey(ctx, key)
	if err != nil {
		return nil, err
	}
	if app == nil {
		return nil, errors.NotFound("app", key)
	}

	existing, err := s.repo.FindShopApp(ctx, shopID, app.ID)
	if err != nil {
		return nil, err
	}
	if existing == nil {
		ok := false
		return &InstallResponse{OK: true, Uninstalled: &ok}, nil
	}

	if err := s.repo.UninstallShopApp(ctx, existing.ID); err != nil {
		return nil, err
	}
	// إزالة تطبيق الولاء توقف البرنامج (النقاط والسجلات تبقى محفوظة).
	if app.Key == "loyalty" {
		_ = s.repo.SetLoyaltyEnabled(ctx, shopID, false)
	}
	ok := true
	return &InstallResponse{OK: true, Uninstalled: &ok}, nil
}

// SetActive enables or disables an installed app.
func (s *Service) SetActive(ctx context.Context, shopID, appKey string, active bool) (*ShopAppResponse, error) {
	if strings.TrimSpace(shopID) == "" {
		return nil, errors.Validation("shopId_required", "shopId مطلوب")
	}
	key := strings.ToLower(strings.TrimSpace(appKey))
	if key == "" {
		return nil, errors.Validation("appKey_required", "appKey مطلوب")
	}

	app, err := s.repo.FindByKey(ctx, key)
	if err != nil {
		return nil, err
	}
	if app == nil {
		return nil, errors.NotFound("app", key)
	}

	existing, err := s.repo.FindShopApp(ctx, shopID, app.ID)
	if err != nil {
		return nil, err
	}
	if existing == nil {
		return nil, errors.Validation("app_not_installed", "App غير مثبت")
	}
	if existing.Status != "INSTALLED" {
		return nil, errors.Forbidden("app_not_installed", "App غير مثبت")
	}

	updated, err := s.repo.SetActive(ctx, existing.ID, active)
	if err != nil {
		return nil, err
	}
	// تفعيل/تعطيل تطبيق الولاء = تشغيل/إيقاف برنامج النقاط للمتجر.
	if app.Key == "loyalty" {
		_ = s.repo.SetLoyaltyEnabled(ctx, shopID, active)
	}
	updated.AppKey = app.Key
	updated.AppName = app.Name
	updated.AppVersion = app.Version
	resp := shapeShopApp(*updated)
	return &resp, nil
}

func shapeApp(a App) AppResponse {
	return AppResponse{
		ID:          a.ID,
		Key:         a.Key,
		Name:        a.Name,
		Description: a.Description,
		Version:     a.Version,
		Kind:        a.Kind,
		LaunchURL:   a.LaunchURL,
		Permissions: parseStringArray(a.Permissions),
		Hooks:       parseStringArray(a.Hooks),
		CreatedAt:   a.CreatedAt,
	}
}

func shapeShopApp(sa ShopApp) ShopAppResponse {
	return ShopAppResponse{
		ID:          sa.ID,
		ShopID:      sa.ShopID,
		Status:      sa.Status,
		IsActive:    sa.IsActive,
		InstalledAt: sa.InstalledAt,
		UpdatedAt:   sa.UpdatedAt,
		AppKey:      sa.AppKey,
		AppName:     sa.AppName,
		AppVersion:  sa.AppVersion,
	}
}

// LaunchToken issues a short-lived SSO token for opening an external app.
// The external app verifies the HS256 signature with the shared
// APPS_SSO_SECRET and reads shopId/role from the claims, so no extra login
// is needed inside the standalone app.
func (s *Service) LaunchToken(ctx context.Context, shopID, userID, role, appKey string) (*LaunchTokenResponse, error) {
	key := strings.ToLower(strings.TrimSpace(appKey))
	if key == "" {
		return nil, errors.Validation("app_key_required", "appKey مطلوب")
	}
	a, err := s.repo.FindByKey(ctx, key)
	if err != nil {
		return nil, err
	}
	if a == nil {
		return nil, errors.NotFound("app", key)
	}
	if a.Kind != "external" {
		return nil, errors.Validation("not_external_app", "هذا التطبيق ليس تطبيقًا خارجيًا")
	}
	if strings.TrimSpace(a.LaunchURL) == "" {
		return nil, errors.Validation("app_url_not_configured", "لم يتم ضبط رابط التطبيق بعد")
	}
	sa, err := s.repo.FindShopApp(ctx, shopID, a.ID)
	if err != nil {
		return nil, err
	}
	if sa == nil || sa.Status != "INSTALLED" || !sa.IsActive {
		return nil, errors.Validation("app_not_installed", "التطبيق غير مثبت أو معطل لهذا المتجر")
	}
	secret := s.cfg.Apps.SSOSecret
	if secret == "" {
		return nil, errors.Internal("sso_not_configured", fmt.Errorf("APPS_SSO_SECRET is not set"))
	}
	now := time.Now()
	jti := make([]byte, 8)
	if _, err := rand.Read(jti); err != nil {
		return nil, errors.Internal("sso_sign_failed", err)
	}
	claims := jwt.MapClaims{
		"sub":    userID,
		"shopId": shopID,
		"role":   role,
		"app":    a.Key,
		"iss":    "ray-backend-go",
		"aud":    "external-apps",
		"iat":    now.Unix(),
		"exp":    now.Add(5 * time.Minute).Unix(),
		"jti":    hex.EncodeToString(jti),
	}
	if s.shopNameLookup != nil {
		if name := strings.TrimSpace(s.shopNameLookup(ctx, shopID)); name != "" {
			claims["shopName"] = name
		}
	}
	signed, err := jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString([]byte(secret))
	if err != nil {
		return nil, errors.Internal("sso_sign_failed", err)
	}
	return &LaunchTokenResponse{Token: signed, ExpiresIn: 300, URL: a.LaunchURL}, nil
}

// SetLaunchURL configures the external app URL (admin-only).
func (s *Service) SetLaunchURL(ctx context.Context, appKey, launchURL string) (*AppResponse, error) {
	key := strings.ToLower(strings.TrimSpace(appKey))
	if key == "" {
		return nil, errors.Validation("app_key_required", "appKey مطلوب")
	}
	a, err := s.repo.UpdateLaunchURL(ctx, key, launchURL)
	if err != nil {
		return nil, err
	}
	if a == nil {
		return nil, errors.NotFound("app", key)
	}
	out := shapeApp(*a)
	return &out, nil
}
