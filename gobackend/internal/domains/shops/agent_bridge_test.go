package shops

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gofiber/fiber/v2"
)

// buildBridgeApp spins a fiber app exposing the REAL AgentMCP protocol
// handler; only the tools/call dispatch is injected (a full builder service
// would need a live database).
func buildBridgeApp(t *testing.T, dispatch func(name string, args json.RawMessage) (any, error)) *fiber.App {
	t.Helper()
	app := fiber.New()
	h := &BuilderHandler{service: nil}
	app.Post("/agent/mcp", func(c *fiber.Ctx) error {
		var probe mcpRequest
		_ = c.BodyParser(&probe)
		if probe.Method == "tools/call" {
			out, err := dispatch(probe.Params.Name, probe.Params.Arguments)
			if err != nil {
				return c.JSON(fiber.Map{"jsonrpc": "2.0", "id": probe.ID, "result": fiber.Map{
					"content": []fiber.Map{{"type": "text", "text": "خطأ: " + err.Error()}},
					"isError": true,
				}})
			}
			payload, _ := json.Marshal(out)
			return c.JSON(fiber.Map{"jsonrpc": "2.0", "id": probe.ID, "result": fiber.Map{
				"content": []fiber.Map{{"type": "text", "text": string(payload)}},
			}})
		}
		return h.AgentMCP(c)
	})
	return app
}

func postMCP(t *testing.T, app *fiber.App, body string) (*http.Response, map[string]any) {
	t.Helper()
	req := httptest.NewRequest(fiber.MethodPost, "/agent/mcp", bytes.NewReader([]byte(body)))
	req.Header.Set("Content-Type", "application/json")
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test: %v", err)
	}
	defer resp.Body.Close()
	var out map[string]any
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	return resp, out
}

func TestMCPInitializeAndToolList(t *testing.T) {
	app := buildBridgeApp(t, nil)

	resp, res := postMCP(t, app, `{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}`)
	if resp.StatusCode != fiber.StatusOK {
		t.Fatalf("initialize status: %d", resp.StatusCode)
	}
	result := res["result"].(map[string]any)
	if result["protocolVersion"] != "2025-03-26" {
		t.Fatalf("unexpected protocolVersion: %v", result["protocolVersion"])
	}
	info := result["serverInfo"].(map[string]any)
	if info["name"] != "nami-builder-bridge" {
		t.Fatalf("unexpected server name: %v", info["name"])
	}

	_, res = postMCP(t, app, `{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}`)
	tools := res["result"].(map[string]any)["tools"].([]any)
	if len(tools) != 4 {
		t.Fatalf("expected 4 tools, got %d", len(tools))
	}
	names := map[string]bool{}
	for _, raw := range tools {
		names[raw.(map[string]any)["name"].(string)] = true
	}
	for _, want := range []string{"agent_list_sites", "agent_get_site", "agent_save_site", "agent_publish_site"} {
		if !names[want] {
			t.Fatalf("missing tool %s in %v", want, names)
		}
	}
}

func TestMCPNotificationsHaveNoBody(t *testing.T) {
	app := buildBridgeApp(t, nil)
	req := httptest.NewRequest(fiber.MethodPost, "/agent/mcp",
		bytes.NewReader([]byte(`{"jsonrpc":"2.0","method":"notifications/initialized"}`)))
	req.Header.Set("Content-Type", "application/json")
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test: %v", err)
	}
	if resp.StatusCode != fiber.StatusAccepted {
		t.Fatalf("expected 202 for notification, got %d", resp.StatusCode)
	}
}

func TestMCPUnknownMethod(t *testing.T) {
	app := buildBridgeApp(t, nil)
	_, res := postMCP(t, app, `{"jsonrpc":"2.0","id":9,"method":"resources/list","params":{}}`)
	errObj, ok := res["error"].(map[string]any)
	if !ok || errObj["code"].(float64) != -32601 {
		t.Fatalf("expected -32601 for unknown method, got %v", res)
	}
}

func TestMCPToolsCallRoundTrip(t *testing.T) {
	app := buildBridgeApp(t, func(name string, args json.RawMessage) (any, error) {
		if name != "agent_get_site" {
			t.Fatalf("unexpected tool %s", name)
		}
		var a struct {
			ShopID string `json:"shopId"`
		}
		if err := json.Unmarshal(args, &a); err != nil || a.ShopID == "" {
			t.Fatalf("bad args: %v", err)
		}
		return map[string]any{"shopId": a.ShopID, "draftVersion": 7}, nil
	})

	_, res := postMCP(t, app,
		`{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"agent_get_site","arguments":{"shopId":"shop_1"}}}`)
	result := res["result"].(map[string]any)
	if isError, _ := result["isError"].(bool); isError {
		t.Fatalf("tools/call unexpectedly errored: %v", result)
	}
	content := result["content"].([]any)[0].(map[string]any)
	var payload map[string]any
	if err := json.Unmarshal([]byte(content["text"].(string)), &payload); err != nil {
		t.Fatalf("tool text is not JSON: %v", err)
	}
	if payload["draftVersion"].(float64) != 7 {
		t.Fatalf("unexpected payload: %v", payload)
	}
}

func TestMCPToolsCallErrorBecomesIsError(t *testing.T) {
	app := buildBridgeApp(t, func(name string, args json.RawMessage) (any, error) {
		return nil, fiber.NewError(fiber.StatusBadRequest, "أداة غير معروفة: nope")
	})
	_, res := postMCP(t, app,
		`{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"nope","arguments":{}}}`)
	result := res["result"].(map[string]any)
	if isError, _ := result["isError"].(bool); !isError {
		t.Fatalf("expected isError=true, got %v", result)
	}
}
