package middleware

import (
	"fmt"
	"strings"

	"github.com/golang-jwt/jwt/v5"

	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/errors"
	"github.com/gofiber/fiber/v2"
)

// Context keys stored by RequireAppSSO for downstream handlers.
const (
	AppShopIDContextKey = "appSsoShopId"
	AppKeyContextKey    = "appSsoKey"
)

// RequireAppSSO admits server-to-server calls from installed external apps
// (تيبلز). The token is the same short-lived HS256 SSO JWT the launch flow
// mints, signed with APPS_SSO_SECRET — the external app's worker holds the
// same secret and mints its own token for callbacks, so one shared secret
// authenticates both directions. Audience must be "external-apps" and the
// shopId + app claims are stored in locals for the handlers.
func RequireAppSSO(secret string) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if strings.TrimSpace(secret) == "" {
			return errors.Internal("app_sso_not_configured",
				fmt.Errorf("APPS_SSO_SECRET is not set"))
		}
		header := strings.TrimSpace(c.Get("Authorization"))
		if !strings.HasPrefix(header, "Bearer ") {
			return errors.Unauthorized("missing_token",
				"SSO token مطلوب في Authorization Bearer")
		}
		token := strings.TrimSpace(strings.TrimPrefix(header, "Bearer "))

		claims := jwt.MapClaims{}
		parsed, err := jwt.ParseWithClaims(token, claims, func(t *jwt.Token) (any, error) {
			return []byte(secret), nil
		}, jwt.WithValidMethods([]string{"HS256"}), jwt.WithExpirationRequired())
		if err != nil || !parsed.Valid {
			return errors.Unauthorized("invalid_token", "التوكن غير صالح أو منتهي")
		}
		aud, aerr := claims.GetAudience()
		if aerr != nil || !audContains(aud, "external-apps") {
			return errors.Unauthorized("invalid_audience",
				"التوكن ليس صادرًا لتيار التطبيقات الخارجية")
		}
		shopID := claimString(claims, "shopId")
		appKey := claimString(claims, "app")
		if shopID == "" || appKey == "" {
			return errors.Unauthorized("invalid_claims",
				"التوكن ناقص shopId أو app")
		}
		c.Locals(AppShopIDContextKey, shopID)
		c.Locals(AppKeyContextKey, appKey)
		return c.Next()
	}
}

// claimString extracts a trimmed string claim.
func claimString(claims jwt.MapClaims, key string) string {
	if v, ok := claims[key].(string); ok {
		return strings.TrimSpace(v)
	}
	return ""
}

// audContains reports whether the audience claim lists want.
func audContains(aud jwt.ClaimStrings, want string) bool {
	for _, a := range aud {
		if a == want {
			return true
		}
	}
	return false
}
