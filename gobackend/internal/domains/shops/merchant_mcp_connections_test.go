package shops

import (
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
