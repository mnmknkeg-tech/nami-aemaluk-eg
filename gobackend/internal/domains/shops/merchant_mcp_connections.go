package shops

import (
	"context"
	"encoding/json"
	"strings"
	"time"

	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/errors"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/middleware"
	"github.com/gofiber/fiber/v2"
	"github.com/jackc/pgx/v5"
)

var merchantMCPAllowedScopes = map[string]struct{}{
	"site.read": {}, "site.write": {}, "site.publish": {}, "site.code.write": {},
}

type MerchantMCPConnection struct {
	ID           string     `json:"id"`
	Label        string     `json:"label"`
	Hint         string     `json:"hint"`
	Scopes       []string   `json:"scopes"`
	ExpiresAt    *time.Time `json:"expiresAt,omitempty"`
	MaxRequests  *int64     `json:"maxRequests,omitempty"`
	RequestCount int64      `json:"requestCount"`
	LastUsedAt   *time.Time `json:"lastUsedAt,omitempty"`
	CreatedAt    time.Time  `json:"createdAt"`
	RevokedAt    *time.Time `json:"revokedAt,omitempty"`
}

type merchantMCPCredential struct {
	ShopID string
	Scopes map[string]bool
}

func normalizeMerchantMCPScopes(raw []string) ([]string, error) {
	if len(raw) == 0 {
		return []string{"site.read"}, nil
	}
	seen := map[string]bool{}
	out := make([]string, 0, len(raw))
	for _, item := range raw {
		scope := strings.TrimSpace(item)
		if _, ok := merchantMCPAllowedScopes[scope]; !ok {
			return nil, errors.Validation("invalid_mcp_scope", "صلاحية غير مدعومة: "+scope)
		}
		if !seen[scope] {
			seen[scope] = true
			out = append(out, scope)
		}
	}
	return out, nil
}

func (s *BuilderService) ListMerchantMCPConnections(ctx context.Context, shopID string) ([]MerchantMCPConnection, error) {
	rows, err := s.repo.pool.Query(ctx, `
		SELECT id::text, label, token_hint, scopes, expires_at, max_requests,
		       request_count, last_used_at, created_at, revoked_at
		FROM merchant_mcp_tokens WHERE shop_id = $1
		ORDER BY created_at DESC LIMIT 100
	`, shopID)
	if err != nil { return nil, err }
	defer rows.Close()
	out := make([]MerchantMCPConnection, 0)
	for rows.Next() {
		var item MerchantMCPConnection
		var scopesJSON []byte
		if err := rows.Scan(&item.ID, &item.Label, &item.Hint, &scopesJSON, &item.ExpiresAt,
			&item.MaxRequests, &item.RequestCount, &item.LastUsedAt, &item.CreatedAt, &item.RevokedAt); err != nil {
			return nil, err
		}
		if len(scopesJSON) > 0 {
			if err := json.Unmarshal(scopesJSON, &item.Scopes); err != nil { return nil, err }
		}
		out = append(out, item)
	}
	return out, rows.Err()
}

func (s *BuilderService) CreateMerchantMCPConnection(ctx context.Context, shopID, label string, scopes []string, expiresAt *time.Time, maxRequests *int64) (MerchantMCPConnection, string, error) {
	label = strings.TrimSpace(label)
	if label == "" { label = "اتصال جديد" }
	if len(label) > 80 { return MerchantMCPConnection{}, "", errors.Validation("invalid_label", "اسم الاتصال يجب ألا يتجاوز 80 حرفًا") }
	normalized, err := normalizeMerchantMCPScopes(scopes)
	if err != nil { return MerchantMCPConnection{}, "", err }
	if expiresAt != nil && !expiresAt.After(time.Now().UTC()) {
		return MerchantMCPConnection{}, "", errors.Validation("invalid_expiry", "تاريخ الانتهاء يجب أن يكون في المستقبل")
	}
	if maxRequests != nil && (*maxRequests < 1 || *maxRequests > 1000000) {
		return MerchantMCPConnection{}, "", errors.Validation("invalid_request_limit", "حد الاستخدام يجب أن يكون بين 1 و1000000")
	}
	raw, hash, hint := generateMerchantMCPToken()
	scopeJSON, err := json.Marshal(normalized)
	if err != nil { return MerchantMCPConnection{}, "", err }
	var item MerchantMCPConnection
	var returnedScopes []byte
	err = s.repo.pool.QueryRow(ctx, `
		INSERT INTO merchant_mcp_tokens (shop_id, token_hash, token_hint, label, scopes, expires_at, max_requests)
		VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)
		RETURNING id::text, label, token_hint, scopes, expires_at, max_requests, request_count, last_used_at, created_at, revoked_at
	`, shopID, hash, hint, label, string(scopeJSON), expiresAt, maxRequests).Scan(
		&item.ID, &item.Label, &item.Hint, &returnedScopes, &item.ExpiresAt, &item.MaxRequests,
		&item.RequestCount, &item.LastUsedAt, &item.CreatedAt, &item.RevokedAt)
	if err != nil { return MerchantMCPConnection{}, "", err }
	if err := json.Unmarshal(returnedScopes, &item.Scopes); err != nil { return MerchantMCPConnection{}, "", err }
	return item, raw, nil
}

func (s *BuilderService) RevokeMerchantMCPConnection(ctx context.Context, shopID, connectionID string) error {
	tag, err := s.repo.pool.Exec(ctx, `
		UPDATE merchant_mcp_tokens SET revoked_at = now(), updated_at = now()
		WHERE shop_id = $1 AND id = $2 AND revoked_at IS NULL
	`, shopID, connectionID)
	if err != nil { return err }
	if tag.RowsAffected() == 0 { return errors.NotFound("mcp_connection_not_found", "الاتصال غير موجود أو تم إلغاؤه") }
	return nil
}

func (s *BuilderService) ResolveMerchantMCPCredential(ctx context.Context, rawToken string) (merchantMCPCredential, error) {
	rawToken = strings.TrimSpace(rawToken)
	if rawToken == "" { return merchantMCPCredential{}, errors.Unauthorized("mcp_token_missing", "مفتاح الاتصال مفقود") }
	var credential merchantMCPCredential
	var scopesJSON []byte
	err := s.repo.pool.QueryRow(ctx, `
		UPDATE merchant_mcp_tokens
		SET last_used_at = now(), request_count = request_count + 1, updated_at = now()
		WHERE token_hash = $1 AND revoked_at IS NULL
		  AND (expires_at IS NULL OR expires_at > now())
		  AND (max_requests IS NULL OR request_count < max_requests)
		RETURNING shop_id::text, scopes
	`, hashMerchantMCPToken(rawToken)).Scan(&credential.ShopID, &scopesJSON)
	if err == pgx.ErrNoRows { return merchantMCPCredential{}, errors.Unauthorized("mcp_token_invalid", "مفتاح الاتصال غير صالح أو منتهي أو تجاوز حد الاستخدام") }
	if err != nil { return merchantMCPCredential{}, err }
	var scopes []string
	if err := json.Unmarshal(scopesJSON, &scopes); err != nil { return merchantMCPCredential{}, err }
	credential.Scopes = make(map[string]bool, len(scopes))
	for _, scope := range scopes { credential.Scopes[scope] = true }
	return credential, nil
}

func (h *BuilderHandler) MerchantMCPConnections(c *fiber.Ctx) error {
	actor, ok := middleware.AuthUserFromContext(c)
	if !ok { return errors.Unauthorized("unauthorized", "غير مصرح") }
	shopID, err := h.service.ResolveActorShop(c.UserContext(), actor)
	if err != nil { return err }
	items, err := h.service.ListMerchantMCPConnections(c.UserContext(), shopID)
	if err != nil { return err }
	return c.JSON(fiber.Map{"success": true, "data": items})
}

func (h *BuilderHandler) MerchantMCPCreateConnection(c *fiber.Ctx) error {
	actor, ok := middleware.AuthUserFromContext(c)
	if !ok { return errors.Unauthorized("unauthorized", "غير مصرح") }
	shopID, err := h.service.ResolveActorShop(c.UserContext(), actor)
	if err != nil { return err }
	var body struct {
		Label string `json:"label"`
		Scopes []string `json:"scopes"`
		ExpiresAt *time.Time `json:"expiresAt"`
		MaxRequests *int64 `json:"maxRequests"`
	}
	if err := c.BodyParser(&body); err != nil { return errors.Validation("invalid_body", "بيانات الاتصال غير صالحة") }
	item, raw, err := h.service.CreateMerchantMCPConnection(c.UserContext(), shopID, body.Label, body.Scopes, body.ExpiresAt, body.MaxRequests)
	if err != nil { return err }
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{"success": true, "data": fiber.Map{
		"connection": item, "token": raw, "mcpUrl": c.BaseURL() + "/api/v1/mcp",
	}})
}

func (h *BuilderHandler) MerchantMCPRevokeConnection(c *fiber.Ctx) error {
	actor, ok := middleware.AuthUserFromContext(c)
	if !ok { return errors.Unauthorized("unauthorized", "غير مصرح") }
	shopID, err := h.service.ResolveActorShop(c.UserContext(), actor)
	if err != nil { return err }
	if err := h.service.RevokeMerchantMCPConnection(c.UserContext(), shopID, c.Params("connectionId")); err != nil { return err }
	return c.JSON(fiber.Map{"success": true, "message": "تم إلغاء الاتصال"})
}

func authorizeMerchantMCPTool(name string, args json.RawMessage, scopes map[string]bool) error {
	required := "site.read"
	switch name {
	case "save_site":
		required = "site.write"
	case "publish_site":
		required = "site.publish"
	case "site_overview", "get_site", "list_versions":
	default:
		return fiber.NewError(fiber.StatusBadRequest, "أداة غير معروفة: "+name)
	}
	if !scopes[required] {
		return errors.Forbidden("insufficient_permissions", "الاتصال لا يملك الصلاحية المطلوبة: "+required)
	}
	if name == "save_site" {
		var input struct {
			Publish bool `json:"publish"`
			Mode string `json:"mode"`
		}
		if len(args) > 0 {
			if err := json.Unmarshal(args, &input); err != nil {
				return fiber.NewError(fiber.StatusBadRequest, "معاملات الحفظ غير صالحة")
			}
		}
		if input.Publish && !scopes["site.publish"] {
			return errors.Forbidden("insufficient_permissions", "النشر يحتاج صلاحية site.publish")
		}
		if strings.EqualFold(strings.TrimSpace(input.Mode), string(ModeFullCode)) && !scopes["site.code.write"] {
			return errors.Forbidden("insufficient_permissions", "تعديل الكود الكامل يحتاج صلاحية site.code.write")
		}
	}
	return nil
}

func (h *BuilderHandler) merchantDispatchForCredential(ctx context.Context, credential merchantMCPCredential) mcpDispatchFunc {
	base := h.merchantDispatch(ctx, credential.ShopID)
	return func(name string, args json.RawMessage) (any, error) {
		if err := authorizeMerchantMCPTool(name, args, credential.Scopes); err != nil {
			return nil, err
		}
		return base(name, args)
	}
}
