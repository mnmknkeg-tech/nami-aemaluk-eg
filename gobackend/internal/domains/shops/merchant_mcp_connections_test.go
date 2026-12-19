package shops

import (
	"encoding/json"
	"reflect"
	"testing"
)

func TestNormalizeMerchantMCPScopesDefaultsToReadOnly(t *testing.T) {
	got, err := normalizeMerchantMCPScopes(nil)
	if err != nil { t.Fatalf("unexpected error: %v", err) }
	if !reflect.DeepEqual(got, []string{"site.read"}) {
		t.Fatalf("expected read-only default, got %#v", got)
	}
}

func TestNormalizeMerchantMCPScopesDeduplicates(t *testing.T) {
	got, err := normalizeMerchantMCPScopes([]string{"site.read", " site.write ", "site.read"})
	if err != nil { t.Fatalf("unexpected error: %v", err) }
	if !reflect.DeepEqual(got, []string{"site.read", "site.write"}) {
		t.Fatalf("unexpected normalized scopes: %#v", got)
	}
}

func TestNormalizeMerchantMCPScopesRejectsUnknown(t *testing.T) {
	if _, err := normalizeMerchantMCPScopes([]string{"products.write"}); err == nil {
		t.Fatal("unknown scope must be rejected")
	}
}

func TestAuthorizeMerchantMCPToolRequiresReadScope(t *testing.T) {
	if err := authorizeMerchantMCPTool("get_site", nil, map[string]bool{}); err == nil {
		t.Fatal("read operation must require site.read")
	}
	if err := authorizeMerchantMCPTool("get_site", nil, map[string]bool{"site.read": true}); err != nil {
		t.Fatalf("read scope should permit get_site: %v", err)
	}
}

func TestAuthorizeMerchantMCPToolSeparatesWriteAndPublish(t *testing.T) {
	writeOnly := map[string]bool{"site.read": true, "site.write": true}
	if err := authorizeMerchantMCPTool("save_site", json.RawMessage(`{"config":{}}`), writeOnly); err != nil {
		t.Fatalf("write scope should permit draft save: %v", err)
	}
	if err := authorizeMerchantMCPTool("publish_site", nil, writeOnly); err == nil {
		t.Fatal("write-only connection must not publish")
	}
	if err := authorizeMerchantMCPTool("save_site", json.RawMessage(`{"config":{},"publish":true}`), writeOnly); err == nil {
		t.Fatal("write-only connection must not publish through save_site")
	}
}

func TestAuthorizeMerchantMCPToolRequiresCodeScope(t *testing.T) {
	args := json.RawMessage(`{"config":{},"mode":"full_code"}`)
	if err := authorizeMerchantMCPTool("save_site", args, map[string]bool{"site.write": true}); err == nil {
		t.Fatal("full_code mode must require site.code.write")
	}
	if err := authorizeMerchantMCPTool("save_site", args, map[string]bool{"site.write": true, "site.code.write": true}); err != nil {
		t.Fatalf("site.code.write should permit full_code mode: %v", err)
	}
}

func TestAuthorizeMerchantMCPToolRejectsUnknownTool(t *testing.T) {
	if err := authorizeMerchantMCPTool("delete_shop", nil, map[string]bool{"site.read": true}); err == nil {
		t.Fatal("unknown tools must be rejected")
	}
}
