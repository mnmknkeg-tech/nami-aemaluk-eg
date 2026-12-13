package shops

import "testing"

// Round-trip passthrough: legacy custom code (accepted by an earlier mode or
// seed) must keep saving untouched, while any new or edited custom code is
// held to the current mode's policy.
func TestValidateWebsiteTreeByModePassthrough(t *testing.T) {
	oldComponents := map[string]any{
		"legacy": map[string]any{
			"customCode": map[string]any{"tsxSnippet": "<script>window.x=1</script>", "css": "", "js": ""},
		},
	}

	// 1) Byte-identical legacy content → passes untouched.
	website := map[string]any{"components": map[string]any{
		"legacy": map[string]any{
			"customCode": map[string]any{"tsxSnippet": "<script>window.x=1</script>", "css": "", "js": ""},
		},
	}}
	if err := validateWebsiteTreeByMode(website, ModeVisual, oldComponents, nil); err != nil {
		t.Fatalf("unchanged legacy content must pass through, got: %v", err)
	}

	// 2) Edited legacy content with a script → rejected.
	websiteEdited := map[string]any{"components": map[string]any{
		"legacy": map[string]any{
			"customCode": map[string]any{"tsxSnippet": "<script>evil()</script>", "css": "", "js": ""},
		},
	}}
	if err := validateWebsiteTreeByMode(websiteEdited, ModeVisual, oldComponents, nil); err == nil {
		t.Fatal("edited custom code with a script must be rejected")
	}

	// 3) Brand-new component with a script → rejected.
	websiteNew := map[string]any{"components": map[string]any{
		"legacy": map[string]any{
			"customCode": map[string]any{"tsxSnippet": "<script>window.x=1</script>", "css": "", "js": ""},
		},
		"fresh": map[string]any{
			"customCode": map[string]any{"tsxSnippet": "<script>alert(1)</script>", "css": "", "js": ""},
		},
	}}
	if err := validateWebsiteTreeByMode(websiteNew, ModeVisual, oldComponents, nil); err == nil {
		t.Fatal("a new component with a script must be rejected")
	}

	// 4) Nil old components (first save) → full validation applies.
	if err := validateWebsiteTreeByMode(website, ModeVisual, nil, nil); err == nil {
		t.Fatal("without stored state, script content must be rejected")
	}
}
