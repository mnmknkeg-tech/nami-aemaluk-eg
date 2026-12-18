package shops

import (
	"encoding/json"
	"regexp"
	"testing"
)

// The dashboard saves {activityType, website} only. Onboarding selections
// (enabledModules/specialties/moduleFeatures) live in the same column and
// must survive every builder save instead of being wiped (regression:
// merchant's signup module choices disappeared after the first edit).
func TestMergeBuilderConfigPreservesModuleKeys(t *testing.T) {
	previous := []byte(`{"enabledModules":["pos","website"],"specialties":["حجز"],"moduleFeatures":{"pos":true},"legacy":"keep"}`)
	next := []byte(`{"activityType":"restaurant","website":{"pages":[]}}`)

	merged := mergeBuilderConfig(next, previous)
	var got map[string]json.RawMessage
	if err := json.Unmarshal(merged, &got); err != nil {
		t.Fatalf("merged output is not valid JSON: %v", err)
	}
	for _, key := range []string{"enabledModules", "specialties", "moduleFeatures"} {
		if _, ok := got[key]; !ok {
			t.Fatalf("key %q was dropped by the merge", key)
		}
	}
	if _, ok := got["website"]; !ok {
		t.Fatal("builder payload (website) was lost in the merge")
	}
	if _, ok := got["legacy"]; ok {
		t.Fatal("unrelated previous keys must not leak into the new payload")
	}
}

func TestMergeBuilderConfigKeepsExplicitOverrides(t *testing.T) {
	previous := []byte(`{"enabledModules":["pos"]}`)
	next := []byte(`{"activityType":"restaurant","website":{},"enabledModules":["website"]}`)

	merged := mergeBuilderConfig(next, previous)
	var got map[string]json.RawMessage
	if err := json.Unmarshal(merged, &got); err != nil {
		t.Fatalf("merged output is not valid JSON: %v", err)
	}
	if string(got["enabledModules"]) != `["website"]` {
		t.Fatalf("explicit new value was overwritten by the previous one: %s", got["enabledModules"])
	}
}

func TestMergeBuilderConfigPassthrough(t *testing.T) {
	next := []byte(`{"activityType":"general","website":{}}`)
	if string(mergeBuilderConfig(next, nil)) != string(next) {
		t.Fatal("empty previous must passthrough untouched")
	}
	if string(mergeBuilderConfig(next, []byte(`not json`))) != string(next) {
		t.Fatal("corrupt previous must passthrough untouched")
	}
}

// Arabic-only shop names strip to nothing under latin slug rules; the old
// fallback "shop" collided for every Arabic merchant.
func TestSlugifyWithFallbackForArabicNames(t *testing.T) {
	slug := slugifyWithFallback("مطعم الأصيل للوجبات الشرقية")
	if slug == "" || slug == "shop" {
		t.Fatalf("Arabic name must not collapse to the shared 'shop' slug, got %q", slug)
	}
	if !regexp.MustCompile(`^shop-[0-9a-f]{8}$`).MatchString(slug) {
		t.Fatalf("fallback slug shape unexpected: %q", slug)
	}
	if slugify("Al Islam Restaurant") != "al-islam-restaurant" {
		t.Fatal("latin names must keep the classic slugify behavior")
	}
}
