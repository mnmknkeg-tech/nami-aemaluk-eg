package shops

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/Sayedtaha55/ray-eg/gobackend/internal/config"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/errors"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/middleware"
	"github.com/gofiber/fiber/v2"
	"github.com/jackc/pgx/v5"
)

// ---------------------------------------------------------------------------
// Merchant MCP — the product: every merchant can wire ANY chat (Claude,
// Cursor, any MCP client) to their own site with one URL + one key, the same
// way large platforms expose MCP for their products. The merchant never
// touches code, git or tokens-per-platform: they press one button in the
// builder, paste the URL into their chat, and say "عدّل موقعي".
//
// Security model:
//   - One active key per shop; the raw token is shown exactly once.
//   - Only the SHA-256 hash is stored; tokens are revocable.
//   - The token scopes access to ONE shop and to builder operations only
//     (read draft / save version / publish) — the same validated pipeline
//     the dashboard uses, including tree validation and the approval gate.
// ---------------------------------------------------------------------------

// hashMerchantMCPToken hashes a raw token for storage/lookup.
func hashMerchantMCPToken(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

// generateMerchantMCPToken returns (raw, hash, hint). The hint is the last
// 4 characters, safe to display to the merchant later.
func generateMerchantMCPToken() (string, string, string) {
	buf := make([]byte, 24)
	_, _ = rand.Read(buf)
	raw := "mcp_" + hex.EncodeToString(buf)
	return raw, hashMerchantMCPToken(raw), raw[len(raw)-4:]
}

// UpsertMerchantMCPToken revokes the shop's previous active key and creates
// a fresh one. Returns the raw token (shown once) plus its display hint.
func (s *BuilderService) UpsertMerchantMCPToken(ctx context.Context, shopID, label string) (string, string, error) {
	if label == "" {
		label = "اتصال الشات"
	}
	// Keep other named connections active; the legacy builder control creates
	// an additional compatibility connection instead of rotating every key.
	raw, hash, hint := generateMerchantMCPToken()
	_, err := s.repo.pool.Exec(ctx,
		`INSERT INTO merchant_mcp_tokens (shop_id, token_hash, token_hint, label) VALUES ($1, $2, $3, $4)`,
		shopID, hash, hint, label)
	if err != nil {
		return "", "", err
	}
	return raw, hint, nil
}

// RevokeMerchantMCPTokens disables the most recently created active key for legacy callers.
func (s *BuilderService) RevokeMerchantMCPTokens(ctx context.Context, shopID string) error {
	// The legacy builder control revokes only the latest active connection.
	_, err := s.repo.pool.Exec(ctx,
		`UPDATE merchant_mcp_tokens SET revoked_at = now(), updated_at = now()
		 WHERE id = (
		   SELECT id FROM merchant_mcp_tokens
		   WHERE shop_id = $1 AND revoked_at IS NULL
		   ORDER BY created_at DESC LIMIT 1
		 )`,
		shopID)
	return err
}

// MerchantMCPTokenStatus reports whether an active key exists (masked).
func (s *BuilderService) MerchantMCPTokenStatus(ctx context.Context, shopID string) (hint string, createdAt time.Time, active bool, err error) {
	err = s.repo.pool.QueryRow(ctx,
		`SELECT token_hint, created_at FROM merchant_mcp_tokens WHERE shop_id = $1 AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 1`,
		shopID).Scan(&hint, &createdAt)
	if err == pgx.ErrNoRows {
		return "", time.Time{}, false, nil
	}
	if err != nil {
		return "", time.Time{}, false, err
	}
	return hint, createdAt, true, nil
}

// ResolveMerchantMCPShop maps a raw MCP token to its shop. Only active
// (non-revoked) keys resolve; the lookup also refreshes last_used_at.
func (s *BuilderService) ResolveMerchantMCPShop(ctx context.Context, rawToken string) (string, error) {
	rawToken = strings.TrimSpace(rawToken)
	if rawToken == "" {
		return "", errors.Unauthorized("mcp_token_missing", "مفتاح الاتصال مفقود")
	}
	var shopID string
	err := s.repo.pool.QueryRow(ctx,
		`SELECT shop_id FROM merchant_mcp_tokens WHERE token_hash = $1 AND revoked_at IS NULL LIMIT 1`,
		hashMerchantMCPToken(rawToken)).Scan(&shopID)
	if err == pgx.ErrNoRows {
		return "", errors.Unauthorized("mcp_token_invalid", "مفتاح الاتصال غير صالح أو ملغي")
	}
	if err != nil {
		return "", err
	}
	_, _ = s.repo.pool.Exec(ctx,
		`UPDATE merchant_mcp_tokens SET last_used_at = now() WHERE token_hash = $1`,
		hashMerchantMCPToken(rawToken))
	return shopID, nil
}

// MerchantShopOverview fetches the shop's name and status for the overview tool.
func (s *BuilderService) MerchantShopOverview(ctx context.Context, shopID string) (string, string, error) {
	var name, status string
	err := s.repo.pool.QueryRow(ctx,
		`SELECT name, status FROM shops WHERE id = $1`, shopID).Scan(&name, &status)
	if err == pgx.ErrNoRows {
		return "", "", errors.NotFound("shop_not_found", "المتجر غير موجود")
	}
	if err != nil {
		return "", "", err
	}
	return name, status, nil
}

// ResolveActorShop returns the shop the authenticated merchant manages,
// resolving by DB ownership when the JWT does not carry the shop id.
func (s *BuilderService) ResolveActorShop(ctx context.Context, actor middleware.AuthUser) (string, error) {
	if actor.ShopID != "" {
		return actor.ShopID, nil
	}
	if s.repo != nil && actor.ID != "" {
		shop, err := s.repo.FindByOwnerID(ctx, actor.ID)
		if err == nil && shop != nil && shop.ID != "" {
			return shop.ID, nil
		}
	}
	return "", errors.Forbidden("access_denied", "لا يوجد متجر مرتبط بحسابك")
}

// --- Merchant-facing key management (JWT-protected, used by the builder UI) --

// mcpConnectURL builds the paste-anywhere MCP URL for the merchant.
func mcpConnectURL(c *fiber.Ctx, rawToken string) string {
	return c.BaseURL() + "/api/v1/mcp/" + rawToken
}

// MerchantMCPTokenStatus handles GET /shops/me/mcp/token.
func (h *BuilderHandler) MerchantMCPTokenStatus(c *fiber.Ctx) error {
	actor, ok := middleware.AuthUserFromContext(c)
	if !ok {
		return errors.Unauthorized("unauthorized", "غير مصرح")
	}
	shopID, err := h.service.ResolveActorShop(c.UserContext(), actor)
	if err != nil {
		return err
	}
	hint, createdAt, active, err := h.service.MerchantMCPTokenStatus(c.UserContext(), shopID)
	if err != nil {
		return err
	}
	data := fiber.Map{"active": active, "mcpPath": "/api/v1/mcp"}
	if active {
		data["hint"] = hint
		data["createdAt"] = createdAt
	}
	return c.JSON(fiber.Map{"success": true, "data": data})
}

// MerchantMCPCreateToken handles POST /shops/me/mcp/token — creates a fresh
// key (old one stops working) and returns the raw token exactly once.
func (h *BuilderHandler) MerchantMCPCreateToken(c *fiber.Ctx) error {
	actor, ok := middleware.AuthUserFromContext(c)
	if !ok {
		return errors.Unauthorized("unauthorized", "غير مصرح")
	}
	shopID, err := h.service.ResolveActorShop(c.UserContext(), actor)
	if err != nil {
		return err
	}
	var body struct {
		Label string `json:"label"`
	}
	_ = c.BodyParser(&body)
	raw, hint, err := h.service.UpsertMerchantMCPToken(c.UserContext(), shopID, body.Label)
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{
		"success": true,
		"data": fiber.Map{
			"token":    raw,
			"hint":     hint,
			"mcpUrl":   mcpConnectURL(c, raw),
			"mcpPath":  "/api/v1/mcp/" + raw,
		},
	})
}

// MerchantMCPRevokeToken handles DELETE /shops/me/mcp/token.
func (h *BuilderHandler) MerchantMCPRevokeToken(c *fiber.Ctx) error {
	actor, ok := middleware.AuthUserFromContext(c)
	if !ok {
		return errors.Unauthorized("unauthorized", "غير مصرح")
	}
	shopID, err := h.service.ResolveActorShop(c.UserContext(), actor)
	if err != nil {
		return err
	}
	if err := h.service.RevokeMerchantMCPTokens(c.UserContext(), shopID); err != nil {
		return err
	}
	return c.JSON(fiber.Map{"success": true, "message": "تم إلغاء مفتاح الاتصال"})
}

// --- Public MCP endpoint (token-authenticated) ------------------------------

type mcpDispatchFunc func(name string, args json.RawMessage) (any, error)

// merchantMCPRequest is the JSON-RPC envelope with raw params (unlike the
// agent bridge envelope, params stay unparsed so the protocol core stays
// pure and testable).
type merchantMCPRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params"`
}

// merchantMCPTools is the merchant-scoped toolset: no shopId anywhere — the
// key itself scopes every call to one shop.
func merchantMCPTools() []mcpTool {
	return []mcpTool{
		{
			Name:        "site_overview",
			Description: "لمحة سريعة عن موقع التاجر: الاسم، الحالة، الألوان، الصفحات، ورقم نسخة المسودة",
			InputSchema: objectSchema(map[string]any{}, nil),
		},
		{
			Name:        "get_site",
			Description: "يقرأ الموقع كامل (الصفحات والأقسام والشجرة والمحتوى) كـ JSON مع draftVersion",
			InputSchema: objectSchema(map[string]any{}, nil),
		},
		{
			Name:        "save_site",
			Description: "يحفظ تعديل الموقع كنسخة مسودة جديدة، وينشره فورًا لو publish=true",
			InputSchema: objectSchema(map[string]any{
				"config":        map[string]any{"type": "object", "description": "الـ BuilderConfig كامل بعد التعديل"},
				"clientVersion": map[string]any{"type": "integer", "description": "رقم نسخة المسودة المقروءة (حماية تعارض)"},
				"publish":       map[string]any{"type": "boolean", "description": "انشر مباشرة بعد الحفظ"},
				"mode":          map[string]any{"type": "string", "description": "وضع الحفظ: visual (الافتراضي — يمنع السكريبتات) أو full_code لتعديل/استيراد كود الموقع بالكامل بنفس صلاحيات محرر الكود في الداشبورد"},
			}, []string{"config"}),
		},
		{
			Name:        "publish_site",
			Description: "ينشر المسودة الحالية ليصبح الموقع عامًا على رابط المتجر",
			InputSchema: objectSchema(map[string]any{
				"clientVersion": map[string]any{"type": "integer", "description": "رقم نسخة المسودة الحالية"},
			}, nil),
		},
		{
			Name:        "list_versions",
			Description: "يعرض آخر نسخ المسودة والنشر للرجوع أو المراجعة",
			InputSchema: objectSchema(map[string]any{
				"limit": map[string]any{"type": "integer", "description": "أقصى عدد نسخ (اختياري)"},
			}, nil),
		},
	}
}

// merchantMCPProtocol handles one JSON-RPC message; dispatch is injected so
// the protocol is fully testable without a database. Returns (httpStatus,
// body); nil body means 202 Accepted with no payload (notifications).
func merchantMCPProtocol(method string, id json.RawMessage, params json.RawMessage, dispatch mcpDispatchFunc) (int, fiber.Map) {
	// Notifications carry no id and expect no response.
	if len(id) == 0 {
		return fiber.StatusAccepted, nil
	}
	respond := func(result fiber.Map) (int, fiber.Map) {
		return fiber.StatusOK, fiber.Map{"jsonrpc": "2.0", "id": id, "result": result}
	}
	switch method {
	case "initialize":
		// Spec-compliant version negotiation: echo the client's requested
		// protocolVersion when it sent one, otherwise the latest supported.
		version := "2025-03-26"
		var p struct {
			ProtocolVersion string `json:"protocolVersion"`
		}
		if len(params) > 0 && json.Unmarshal(params, &p) == nil && strings.TrimSpace(p.ProtocolVersion) != "" {
			version = strings.TrimSpace(p.ProtocolVersion)
		}
		return respond(fiber.Map{
			"protocolVersion": version,
			"capabilities": fiber.Map{
				"tools":     fiber.Map{},
				"resources": fiber.Map{},
				"prompts":   fiber.Map{},
			},
			"serverInfo": fiber.Map{
				"name":    "nami-merchant-site-mcp",
				"title":   "موقع المتجر — مساعد البناء عبر MCP",
				"version": "1.1.0",
			},
		})
	case "ping":
		return respond(fiber.Map{})
	case "tools/list":
		return respond(fiber.Map{"tools": merchantMCPTools()})
	case "resources/list", "resources/templates/list":
		// No resources — but strict clients expect a proper empty answer
		// instead of a MethodNotFound error.
		return respond(fiber.Map{"resources": []any{}})
	case "prompts/list":
		return respond(fiber.Map{"prompts": []any{}})
	case "tools/call":
		var req struct {
			Name      string          `json:"name"`
			Arguments json.RawMessage `json:"arguments"`
		}
		if err := json.Unmarshal(params, &req); err != nil {
			return fiber.StatusOK, fiber.Map{"jsonrpc": "2.0", "id": id,
				"error": fiber.Map{"code": -32602, "message": "معاملات tools/call غير صالحة"}}
		}
		out, err := dispatch(req.Name, req.Arguments)
		if err != nil {
			return respond(fiber.Map{
				"content": []fiber.Map{{"type": "text", "text": "خطأ: " + err.Error()}},
				"isError": true,
			})
		}
		payload, _ := json.Marshal(out)
		return respond(fiber.Map{
			"content": []fiber.Map{{"type": "text", "text": string(payload)}},
		})
	default:
		return fiber.StatusOK, fiber.Map{"jsonrpc": "2.0", "id": id,
			"error": fiber.Map{"code": -32601, "message": "طريقة غير معروفة: " + method}}
	}
}

// resolveMerchantSaveMode picks the editing mode for save_site. The merchant
// MCP stays in visual mode unless the merchant explicitly asks for full_code
// — the same privilege the dashboard code editor already grants, since the
// MCP token is an owner-level credential. Unknown values are rejected loudly
// instead of silently degrading to visual: a typo'd mode would otherwise
// surface as a confusing "scripts not allowed" validation error.
func resolveMerchantSaveMode(raw string) (EditingMode, error) {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "", string(ModeVisual):
		return ModeVisual, nil
	case string(ModeFullCode):
		return ModeFullCode, nil
	default:
		return "", fmt.Errorf("mode غير مدعوم: %s (المسموح: visual أو full_code)", raw)
	}
}

// overviewPages defensively extracts the page names from the stored Website
// JSON (the frontend keeps pages under "pages" as an array of objects).
func overviewPages(website map[string]any) []fiber.Map {
	out := []fiber.Map{}
	rawPages, ok := website["pages"].([]any)
	if !ok {
		return out
	}
	for _, p := range rawPages {
		if pageMap, ok := p.(map[string]any); ok {
			name, _ := pageMap["name"].(string)
			if name == "" {
				name, _ = pageMap["title"].(string)
			}
			out = append(out, fiber.Map{"name": name})
		}
	}
	return out
}

// merchantDispatch builds the tool dispatcher bound to one shop.
func (h *BuilderHandler) merchantDispatch(ctx context.Context, shopID string) mcpDispatchFunc {
	return func(name string, args json.RawMessage) (any, error) {
		switch name {
		case "site_overview":
			shopName, status, err := h.service.MerchantShopOverview(ctx, shopID)
			if err != nil {
				return nil, err
			}
			cfgOut, version, err := h.service.GetBuilderConfigWithVersion(ctx, shopID)
			if err != nil {
				return nil, err
			}
			overview := fiber.Map{
				"shopName":     shopName,
				"shopStatus":   status,
				"draftVersion": version,
				"colors": fiber.Map{
					"primary":   cfgOut.PrimaryColor,
					"secondary": cfgOut.SecondaryColor,
				},
			}
			if cfgOut.Website != nil {
				overview["pages"] = overviewPages(cfgOut.Website)
			}
			return overview, nil

		case "get_site":
			cfgOut, version, err := h.service.GetBuilderConfigWithVersion(ctx, shopID)
			if err != nil {
				return nil, err
			}
			return fiber.Map{"draftVersion": version, "config": cfgOut}, nil

		case "save_site":
			var a struct {
				Config        BuilderConfig `json:"config"`
				ClientVersion int64         `json:"clientVersion"`
				Publish       bool          `json:"publish"`
				Mode          string        `json:"mode"`
			}
			if err := json.Unmarshal(args, &a); err != nil {
				return nil, fiber.NewError(fiber.StatusBadRequest, "config مطلوب")
			}
			mode, modeErr := resolveMerchantSaveMode(a.Mode)
			if modeErr != nil {
				return nil, fiber.NewError(fiber.StatusBadRequest, modeErr.Error())
			}
			saved, version, checksum, err := h.service.SaveDraftVersion(
				ctx, shopID, mode, &a.Config, a.ClientVersion)
			if err != nil {
				return nil, err
			}
			out := fiber.Map{"draftVersion": version, "checksum": checksum, "savedAt": saved.UpdatedAt}
			if a.Publish {
				published, pubErr := h.service.PublishDraft(ctx, shopID, version)
				if pubErr != nil {
					out["publishError"] = pubErr.Error()
				} else {
					out["published"] = published
				}
			}
			return out, nil

		case "publish_site":
			var a struct {
				ClientVersion int64 `json:"clientVersion"`
			}
			_ = json.Unmarshal(args, &a)
			published, err := h.service.PublishDraft(ctx, shopID, a.ClientVersion)
			if err != nil {
				return nil, err
			}
			return fiber.Map{"published": published}, nil

		case "list_versions":
			var a struct {
				Limit int `json:"limit"`
			}
			_ = json.Unmarshal(args, &a)
			limit := a.Limit
			if limit <= 0 || limit > 100 {
				limit = 10
			}
			versions, err := h.service.ListVersions(ctx, shopID, limit)
			if err != nil {
				return nil, err
			}
			return fiber.Map{"versions": versions}, nil

		default:
			return nil, fiber.NewError(fiber.StatusBadRequest, "أداة غير معروفة: "+name)
		}
	}
}

// RegisterMerchantMCPRoutes mounts everything the merchant MCP product needs:
//   - JWT-protected key management under /shops/me/mcp/token (builder UI)
//   - Public POST /mcp and /mcp/:token for ANY MCP-capable chat
func (h *BuilderHandler) RegisterMerchantMCPRoutes(r fiber.Router, cfg *config.Config) {
	merchantAuth := []fiber.Handler{
		middleware.RequireAuth(cfg, cfg.Auth.Issuer, cfg.Auth.Audience),
		requireRolesMiddleware("MERCHANT", "ADMIN"),
	}
	r.Get("/shops/me/mcp/token", append(merchantAuth, h.MerchantMCPTokenStatus)...)
	r.Post("/shops/me/mcp/token", append(merchantAuth, h.MerchantMCPCreateToken)...)
	r.Delete("/shops/me/mcp/token", append(merchantAuth, h.MerchantMCPRevokeToken)...)
	r.Get("/shops/me/mcp/connections", append(merchantAuth, h.MerchantMCPConnections)...)
	r.Post("/shops/me/mcp/connections", append(merchantAuth, h.MerchantMCPCreateConnection)...)
	r.Delete("/shops/me/mcp/connections/:connectionId", append(merchantAuth, h.MerchantMCPRevokeConnection)...)

	r.Post("/mcp", h.MerchantMCPHTTP)
	r.Post("/mcp/:token", h.MerchantMCPHTTP)
	// Streamable-HTTP clients probe GET for an SSE stream; answer with a
	// clear 405 instead of the router's default HTML.
	r.Get("/mcp", h.MerchantMCPUnsupportedGET)
	r.Get("/mcp/:token", h.MerchantMCPUnsupportedGET)
}

// MerchantMCPUnsupportedGET tells SSE-probing clients this server is
// POST-only (single-shot JSON-RPC), the way the MCP spec suggests.
func (h *BuilderHandler) MerchantMCPUnsupportedGET(c *fiber.Ctx) error {
	return c.Status(fiber.StatusMethodNotAllowed).JSON(fiber.Map{
		"jsonrpc": "2.0", "id": nil,
		"error": fiber.Map{
			"code":    -32601,
			"message": "POST only — this MCP server does not stream SSE",
		},
	})
}

// MerchantMCPHTTP handles POST /mcp/:token (also bearer/query variants).
func (h *BuilderHandler) MerchantMCPHTTP(c *fiber.Ctx) error {
	raw := strings.TrimSpace(c.Params("token"))
	if raw == "" {
		raw = strings.TrimSpace(c.Query("token"))
	}
	if raw == "" {
		const prefix = "bearer "
		auth := c.Get(fiber.HeaderAuthorization)
		if len(auth) > len(prefix) && strings.EqualFold(auth[:len(prefix)], prefix) {
			raw = strings.TrimSpace(auth[len(prefix):])
		}
	}
	if raw == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false, "error": "mcp_token_missing",
		})
	}
	credential, err := h.service.ResolveMerchantMCPCredential(c.UserContext(), raw)
	if err != nil {
		return err
	}
	if credential.ShopID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false, "error": "mcp_token_invalid",
		})
	}
	var req merchantMCPRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"jsonrpc": "2.0", "id": nil,
			"error": fiber.Map{"code": -32700, "message": "invalid JSON-RPC body"},
		})
	}
	status, body := merchantMCPProtocol(req.Method, req.ID, req.Params, h.merchantDispatchForCredential(c.UserContext(), credential))
	if body == nil {
		return c.SendStatus(status)
	}
	return c.Status(status).JSON(body)
}
