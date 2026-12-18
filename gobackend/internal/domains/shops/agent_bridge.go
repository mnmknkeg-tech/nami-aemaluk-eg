package shops

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"strings"
	"time"

	"github.com/Sayedtaha55/ray-eg/gobackend/internal/config"
	"github.com/gofiber/fiber/v2"
)

// ---------------------------------------------------------------------------
// Agent bridge — the MCP-style link between the z.ai chat and the site
// builder. The chat can SEE every site, SAVE edits and PUBLISH them through
// the exact same versioned pipeline the dashboard uses (tree validation,
// optimistic concurrency, publish gate).
//
// Auth: a dedicated bearer token (AGENT_API_TOKEN). Bearer requests bypass
// CSRF by design (no cookie surface), and the bridge is mounted ONLY when the
// token is configured — no key, no endpoints.
// ---------------------------------------------------------------------------

// AgentSiteSummary is one shop entry in the agent's site list.
type AgentSiteSummary struct {
	ShopID    string    `json:"shopId"`
	Name      string    `json:"name"`
	Status    string    `json:"status"`
	UpdatedAt time.Time `json:"updatedAt"`
}

// AgentListSites lists the shops the agent may operate on: approved and
// pending merchants alike (read-only until publish, which stays gated).
func (s *BuilderService) AgentListSites(ctx context.Context) ([]AgentSiteSummary, error) {
	out := make([]AgentSiteSummary, 0, 8)
	for _, status := range []ShopStatus{ShopStatusApproved, ShopStatusPending} {
		shops, err := s.repo.ListByStatus(ctx, 200, 0, status, "")
		if err != nil {
			return nil, err
		}
		for _, shop := range shops {
			out = append(out, AgentSiteSummary{
				ShopID:    shop.ID,
				Name:      shop.Name,
				Status:    string(shop.Status),
				UpdatedAt: shop.UpdatedAt,
			})
		}
	}
	return out, nil
}

// RegisterAgentBridgeRoutes mounts the bridge under the API group.
func (h *BuilderHandler) RegisterAgentBridgeRoutes(r fiber.Router, cfg *config.Config) {
	token := strings.TrimSpace(cfg.External.AgentAPIToken)
	if token == "" {
		return
	}
	guard := func(c *fiber.Ctx) error {
		const prefix = "bearer "
		auth := c.Get(fiber.HeaderAuthorization)
		present := len(auth) > len(prefix) && strings.EqualFold(auth[:len(prefix)], prefix)
		if !present || subtle.ConstantTimeCompare(
			[]byte(strings.TrimSpace(auth[len(prefix):])), []byte(token)) != 1 {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"success": false, "error": "agent_token_missing_or_invalid",
			})
		}
		return c.Next()
	}
	r.Post("/agent/mcp", guard, h.AgentMCP)
	r.Get("/agent/sites", guard, h.AgentListSitesHTTP)
	r.Get("/agent/sites/:shopId", guard, h.AgentGetSiteHTTP)
	r.Put("/agent/sites/:shopId", guard, h.AgentSaveSiteHTTP)
	r.Post("/agent/sites/:shopId/publish", guard, h.AgentPublishSiteHTTP)
}

// --- REST surface ----------------------------------------------------------

// AgentListSitesHTTP handles GET /agent/sites.
func (h *BuilderHandler) AgentListSitesHTTP(c *fiber.Ctx) error {
	sites, err := h.service.AgentListSites(c.UserContext())
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"success": true, "data": sites})
}

// AgentGetSiteHTTP handles GET /agent/sites/:shopId — the full draft config
// plus its version (the version feeds back into save for concurrency).
func (h *BuilderHandler) AgentGetSiteHTTP(c *fiber.Ctx) error {
	config, version, err := h.service.GetBuilderConfigWithVersion(c.UserContext(), c.Params("shopId"))
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{
		"success": true, "shopId": c.Params("shopId"),
		"draftVersion": version, "config": config,
	})
}

// AgentSaveSiteHTTP handles PUT /agent/sites/:shopId — saves a new draft
// version (same tree validation as the dashboard) and optionally publishes.
func (h *BuilderHandler) AgentSaveSiteHTTP(c *fiber.Ctx) error {
	var req struct {
		Config        BuilderConfig `json:"config" validate:"required"`
		ClientVersion int64         `json:"clientVersion"`
		Publish       bool          `json:"publish"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false, "error": "invalid_body",
		})
	}
	saved, version, checksum, err := h.service.SaveDraftVersion(
		c.UserContext(), c.Params("shopId"), ModeVisual, &req.Config, req.ClientVersion)
	if err != nil {
		return err
	}
	resp := fiber.Map{
		"success": true, "draftVersion": version,
		"checksum": checksum, "savedAt": saved.UpdatedAt,
	}
	if req.Publish {
		published, pubErr := h.service.PublishDraft(c.UserContext(), c.Params("shopId"), version)
		if pubErr != nil {
			resp["publishError"] = pubErr.Error()
		} else {
			resp["published"] = published
		}
	}
	return c.JSON(resp)
}

// AgentPublishSiteHTTP handles POST /agent/sites/:shopId/publish.
func (h *BuilderHandler) AgentPublishSiteHTTP(c *fiber.Ctx) error {
	var body struct {
		ClientVersion int64 `json:"clientVersion"`
	}
	_ = c.BodyParser(&body)
	published, err := h.service.PublishDraft(c.UserContext(), c.Params("shopId"), body.ClientVersion)
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"success": true, "published": published})
}

// --- MCP surface (JSON-RPC 2.0 over streamable HTTP) -----------------------

type mcpRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Method  string          `json:"method"`
	Params  struct {
		Name      string          `json:"name"`
		Arguments json.RawMessage `json:"arguments"`
	} `json:"params"`
}

type mcpTool struct {
	Name        string                 `json:"name"`
	Description string                 `json:"description"`
	InputSchema map[string]interface{} `json:"inputSchema"`
}

func objectSchema(properties map[string]interface{}, required []string) map[string]interface{} {
	return map[string]interface{}{
		"type":       "object",
		"properties": properties,
		"required":   required,
	}
}

// agentBridgeTools is the toolset the z.ai chat (or any MCP client) gets.
func agentBridgeTools() []mcpTool {
	return []mcpTool{
		{
			Name:        "agent_list_sites",
			Description: "يعرض كل مواقع المتاجر في المنصة مع الحالة ورقم النسخة",
			InputSchema: objectSchema(map[string]interface{}{}, nil),
		},
		{
			Name:        "agent_get_site",
			Description: "يقرأ الموقع كامل: الصفحات والأقسام والشجرة والألوان والمحتوى، مع رقم نسخة المسودة",
			InputSchema: objectSchema(map[string]interface{}{
				"shopId": map[string]interface{}{"type": "string", "description": "معرف المتجر"},
			}, []string{"shopId"}),
		},
		{
			Name:        "agent_save_site",
			Description: "يحفظ تعديل الموقع (الـ config كامل) كنسخة مسودة جديدة، وينشره فورًا لو publish=true",
			InputSchema: objectSchema(map[string]interface{}{
				"shopId":        map[string]interface{}{"type": "string"},
				"config":        map[string]interface{}{"type": "object", "description": "الـ BuilderConfig كامل بعد التعديل"},
				"clientVersion": map[string]interface{}{"type": "integer", "description": "رقم نسخة المسودة المقروءة (حماية تعارض)"},
				"publish":       map[string]interface{}{"type": "boolean", "description": "انشر مباشرة بعد الحفظ"},
			}, []string{"shopId", "config"}),
		},
		{
			Name:        "agent_publish_site",
			Description: "ينشر المسودة الحالية ليصبح الموقع عام على رابط المتجر",
			InputSchema: objectSchema(map[string]interface{}{
				"shopId":        map[string]interface{}{"type": "string"},
				"clientVersion": map[string]interface{}{"type": "integer"},
			}, []string{"shopId"}),
		},
	}
}

// AgentMCP handles POST /agent/mcp — MCP JSON-RPC 2.0 (initialize,
// tools/list, tools/call) in single-shot HTTP mode.
func (h *BuilderHandler) AgentMCP(c *fiber.Ctx) error {
	var req mcpRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"jsonrpc": "2.0", "id": nil,
			"error": fiber.Map{"code": -32700, "message": "invalid JSON-RPC body"},
		})
	}
	// Notifications carry no id and expect no response body.
	if len(req.ID) == 0 {
		return c.SendStatus(fiber.StatusAccepted)
	}
	respond := func(result fiber.Map) error {
		return c.JSON(fiber.Map{"jsonrpc": "2.0", "id": req.ID, "result": result})
	}
	switch req.Method {
	case "initialize":
		return respond(fiber.Map{
			"protocolVersion": "2025-03-26",
			"capabilities":    fiber.Map{"tools": fiber.Map{}},
			"serverInfo": fiber.Map{
				"name":    "nami-builder-bridge",
				"title":   "جسر منشئ المواقع — z.ai",
				"version": "1.0.0",
			},
		})
	case "ping":
		return respond(fiber.Map{})
	case "tools/list":
		return respond(fiber.Map{"tools": agentBridgeTools()})
	case "tools/call":
		out, err := h.dispatchAgentTool(c.UserContext(), req.Params.Name, req.Params.Arguments)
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
		return c.JSON(fiber.Map{
			"jsonrpc": "2.0", "id": req.ID,
			"error": fiber.Map{"code": -32601, "message": "طريقة غير معروفة: " + req.Method},
		})
	}
}

// dispatchAgentTool executes one tools/call against the builder service —
// the same entry points the dashboard uses.
func (h *BuilderHandler) dispatchAgentTool(ctx context.Context, name string, args json.RawMessage) (any, error) {
	switch name {
	case "agent_list_sites":
		return h.service.AgentListSites(ctx)

	case "agent_get_site":
		var a struct {
			ShopID string `json:"shopId"`
		}
		if err := json.Unmarshal(args, &a); err != nil || strings.TrimSpace(a.ShopID) == "" {
			return nil, fiber.NewError(fiber.StatusBadRequest, "shopId مطلوب")
		}
		config, version, err := h.service.GetBuilderConfigWithVersion(ctx, a.ShopID)
		if err != nil {
			return nil, err
		}
		return fiber.Map{"shopId": a.ShopID, "draftVersion": version, "config": config}, nil

	case "agent_save_site":
		var a struct {
			ShopID        string        `json:"shopId"`
			Config        BuilderConfig `json:"config"`
			ClientVersion int64         `json:"clientVersion"`
			Publish       bool          `json:"publish"`
		}
		if err := json.Unmarshal(args, &a); err != nil || strings.TrimSpace(a.ShopID) == "" {
			return nil, fiber.NewError(fiber.StatusBadRequest, "shopId وconfig مطلوبان")
		}
		saved, version, checksum, err := h.service.SaveDraftVersion(
			ctx, a.ShopID, ModeVisual, &a.Config, a.ClientVersion)
		if err != nil {
			return nil, err
		}
		out := fiber.Map{"shopId": a.ShopID, "draftVersion": version, "checksum": checksum, "savedAt": saved.UpdatedAt}
		if a.Publish {
			published, pubErr := h.service.PublishDraft(ctx, a.ShopID, version)
			if pubErr != nil {
				out["publishError"] = pubErr.Error()
			} else {
				out["published"] = published
			}
		}
		return out, nil

	case "agent_publish_site":
		var a struct {
			ShopID        string `json:"shopId"`
			ClientVersion int64  `json:"clientVersion"`
		}
		if err := json.Unmarshal(args, &a); err != nil || strings.TrimSpace(a.ShopID) == "" {
			return nil, fiber.NewError(fiber.StatusBadRequest, "shopId مطلوب")
		}
		published, err := h.service.PublishDraft(ctx, a.ShopID, a.ClientVersion)
		if err != nil {
			return nil, err
		}
		return fiber.Map{"shopId": a.ShopID, "published": published}, nil

	default:
		return nil, fiber.NewError(fiber.StatusBadRequest, "أداة غير معروفة: "+name)
	}
}
