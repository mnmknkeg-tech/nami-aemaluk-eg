package customers

import (
	"strings"
	"testing"

	"github.com/stretchr/testify/require"
)

// TestCanonicalPhone — عقد المطابقة بين حساب التطبيق وسجل العميل:
// نفس الرقم بأي صيغة إدخال لازم يطلع نفس المفتاح، وإلا البطاقة
// بتطلع فاضية للعميل ومع ذلك سجل شغال في اللوحة.
func TestCanonicalPhone(t *testing.T) {
	cases := []struct {
		in   string
		want string
	}{
		// صيغ مختلفة لنفس الموبايل المصري — كلها نفس المفتاح.
		{"01067461059", "201067461059"},
		{"+20 106 746 1059", "201067461059"},
		{"+201067461059", "201067461059"},
		{"20 1067 461059", "201067461059"},
		{"(010) 674-61059", "201067461059"},
		// أرقام أخرى تتطبع أرقامًا فقط بدون تحويل.
		{"02 2345 6789", "0223456789"},
		{"+966 50 123 4567", "966501234567"},
		{"", ""},
		{"   ", ""},
	}
	for _, c := range cases {
		require.Equal(t, c.want, CanonicalPhone(c.in), "input: %q", c.in)
	}
	// العقد الأهم: سجل اللوحة وحساب التطبيق يطابقان.
	require.Equal(t,
		CanonicalPhone("01067461059"), // التاجر كتبها في سجل العميل
		CanonicalPhone("+20 106 746 1059"),
	)
	// NormalizePhone بقى سلوك قديم ثابت (أرقام فقط) — لا يتحول.
	require.True(t, strings.HasPrefix(NormalizePhone("01067461059"), "01"))
}
