package shops

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gofiber/fiber/v2"
)

func TestMerchantMCPTokenHashRoundTrip(t *testing.T) {
	raw, hash, hint := generateMerchantMCPToken()
	if len(raw) < 20 || hashMerchantMCPToken(raw) != hash {
		t.Fatalf("hash round trip failed: raw=%s hash=%s", raw, hash)
	}
	if hashMerchantMCPToken("other") == hash {
		t.Fatal("different tokens must hash differently")
	}
	if len(hint) != 4 || hint != raw[len(raw)-4:] {
		t.Fatalf("unexpected hint: %q", hint)
	}
}

// buildMerchantMCPApp mounts the JSON-RPC protocol path exactly like
// MerchantMCPHTTP does, with a fixed shop binding — only the dispatch is
// injected (a full builder service needs a database).
func buildMerchantMCPApp(t *testing.T, dispatch mcpDispatchFunc) *fiber.App {
	t.Helper()
	app := fiber.New()
	app.Post("/mcp/:token", func(c *fiber.Ctx) error {
		var req merchantMCPRequest
		if err := c.BodyParser(&req); err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"jsonrpc": "2.0", "id": nil,
				"error": fiber.Map{"code": -32700, "message": "invalid JSON-RPC body"},
			})
		}
		status, body := merchantMCPProtocol(req.Method, req.ID, req.Params, dispatch)
		if body == nil {
			return c.SendStatus(status)
		}
		return c.Status(status).JSON(body)
	})
	return app
}

func postMerchantMCP(t *testing.T, app *fiber.App, body string) (*http.Response, map[string]any) {
	t.Helper()
	req := httptest.NewRequest(fiber.MethodPost, "/mcp/mcp_testtoken", bytes.NewReader([]byte(body)))
	req.Header.Set("Content-Type", "application/json")
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test: %v", err)
	}
	defer resp.Body.Close()
	var out map[string]any
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		t.Fatalf("decode: %v", err)
	}
	return resp, out
}

func TestMerchantMCPInitializeListsMerchantTools(t *testing.T) {
	app := buildMerchantMCPApp(t, nil)
	_, res := postMerchantMCP(t, app, `{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}`)
	info := res["result"].(map[string]any)["serverInfo"].(map[string]any)
	if info["name"] != "nami-merchant-site-mcp" {
		t.Fatalf("unexpected server: %v", info)
	}

	_, res = postMerchantMCP(t, app, `{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}`)
	tools := res["result"].(map[string]any)["tools"].([]any)
	if len(tools) != 5 {
		t.Fatalf("expected 5 merchant tools, got %d", len(tools))
	}
	for _, raw := range tools {
		schema := raw.(map[string]any)["inputSchema"].(map[string]any)
		required, _ := schema["required"].([]any)
		for _, r := range required {
			if r == "shopId" {
				t.Fatal("merchant tools must never require shopId — the key scopes the shop")
			}
		}
	}
}

func TestMerchantMCPToolsCallRoundTrip(t *testing.T) {
	app := buildMerchantMCPApp(t, func(name string, args json.RawMessage) (any, error) {
		if name != "site_overview" {
			t.Fatalf("unexpected tool: %s", name)
		}
		return map[string]any{"shopName": "مطعم النور", "draftVersion": 3}, nil
	})
	_, res := postMerchantMCP(t, app,
		`{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"site_overview","arguments":{}}}`)
	result := res["result"].(map[string]any)
	if isError, _ := result["isError"].(bool); isError {
		t.Fatalf("unexpected error: %v", result)
	}
	text := result["content"].([]any)[0].(map[string]any)["text"].(string)
	var payload map[string]any
	if err := json.Unmarshal([]byte(text), &payload); err != nil {
		t.Fatalf("tool text not JSON: %v", err)
	}
	if payload["shopName"] != "مطعم النور" || payload["draftVersion"].(float64) != 3 {
		t.Fatalf("unexpected payload: %v", payload)
	}
}

func TestMerchantMCPToolsCallErrorMapping(t *testing.T) {
	app := buildMerchantMCPApp(t, func(name string, args json.RawMessage) (any, error) {
		return nil, fiber.NewError(fiber.StatusForbidden, "لا يمكن نشر الموقع إلا بعد اعتماد المتجر")
	})
	_, res := postMerchantMCP(t, app,
		`{"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"publish_site","arguments":{}}}`)
	result := res["result"].(map[string]any)
	if isError, _ := result["isError"].(bool); !isError {
		t.Fatalf("expected isError=true, got %v", result)
	}
}

func TestResolveMerchantSaveMode(t *testing.T) {
	if m, err := resolveMerchantSaveMode(""); err != nil || m != ModeVisual {
		t.Fatalf("empty mode should default to visual: %v, %v", m, err)
	}
	if m, err := resolveMerchantSaveMode("visual"); err != nil || m != ModeVisual {
		t.Fatalf("explicit visual: %v, %v", m, err)
	}
	if m, err := resolveMerchantSaveMode(" FULL_CODE "); err != nil || m != ModeFullCode {
		t.Fatalf("full_code is case-insensitive and trimmed: %v, %v", m, err)
	}
	if _, err := resolveMerchantSaveMode("banana"); err == nil {
		t.Fatal("unknown mode must be rejected, not silently downgraded to visual")
	}
}

func TestMerchantMCPUnknownMethod(t *testing.T) {
	app := buildMerchantMCPApp(t, nil)
	_, res := postMerchantMCP(t, app, `{"jsonrpc":"2.0","id":7,"method":"resources/read","params":{}}`)
	if res["error"].(map[string]any)["code"].(float64) != -32601 {
		t.Fatalf("expected -32601, got %v", res)
	}
}

func TestMerchantMCPNotificationsAccepted(t *testing.T) {
	app := buildMerchantMCPApp(t, nil)
	req := httptest.NewRequest(fiber.MethodPost, "/mcp/mcp_testtoken",
		bytes.NewReader([]byte(`{"jsonrpc":"2.0","method":"notifications/initialized"}`)))
	req.Header.Set("Content-Type", "application/json")
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test: %v", err)
	}
	if resp.StatusCode != fiber.StatusAccepted {
		t.Fatalf("expected 202, got %d", resp.StatusCode)
	}
}
