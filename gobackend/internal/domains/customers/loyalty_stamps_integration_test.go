package customers

import (
	"context"
	"encoding/json"
	"net"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/Sayedtaha55/ray-eg/gobackend/internal/config"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/db"
	"github.com/google/uuid"
	"github.com/stretchr/testify/require"
	"go.uber.org/zap"
)

// TestLoyaltyStampsPersistIntegration — عقد استمرارية الأختام: الختم الذي
// يضعه التاجر من اللوحة لازم يبقى محفوظًا بعد أي إعادة تحميل (نفس حلقة
// PUT/POST ثم GET التي تمر بها اللوحة وتطبيق العميل). يثبت أيضًا أن
// StampCustomerCard تحديث ذري على مسار jsonb لا يمس كروت أو عملاء آخرين.
func TestLoyaltyStampsPersistIntegration(t *testing.T) {
	dsn := os.Getenv("ORDERS_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("ORDERS_TEST_DATABASE_URL is not set; PostgreSQL integration test not run")
	}
	parsed, err := url.Parse(dsn)
	require.NoError(t, err)
	host := parsed.Hostname()
	ip := net.ParseIP(host)
	require.True(t, strings.EqualFold(host, "localhost") || (ip != nil && ip.IsLoopback()),
		"test database must be on loopback; refusing to run against remote data")
	require.Contains(t, strings.ToLower(strings.TrimPrefix(parsed.Path, "/")), "test",
		"test database name must contain 'test'")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	pool, err := db.New(ctx, config.DBConfig{
		URL:             dsn,
		MaxOpenConns:    4,
		MaxIdleConns:    1,
		ConnMaxLifetime: time.Minute,
		ConnMaxIdleTime: time.Minute,
	}, zap.NewNop())
	require.NoError(t, err)
	defer pool.Close()

	repo := NewRepository(pool)
	shopID := "loyalty_stamps_it_" + uuid.NewString()
	customerID := "cust_" + uuid.NewString()
	cardA := "card_it_" + uuid.NewString()
	cardB := "card_other_" + uuid.NewString()

	// 1) التاجر يضبط كروت الختم من اللوحة (PUT الإعدادات).
	require.NoError(t, repo.SaveLoyaltySettings(ctx, &LoyaltySettings{
		ShopID:            shopID,
		Enabled:           true,
		PointsPerCurrency: 100,
		Rules: map[string]any{
			"cards": []map[string]any{
				{"id": cardA, "title": "كارت الاختبار", "totalStamps": 6, "rewardText": "هدية"},
				{"id": cardB, "title": "كارت آخر", "totalStamps": 4, "rewardText": "هدية أخرى"},
			},
		},
	}))

	// 2) ثلاثة أختام متتالية على الكارت الأول — كل عملية ترجع العدد الصحيح.
	for want := 1; want <= 3; want++ {
		got, err := repo.StampCustomerCard(ctx, shopID, customerID, cardA, 1)
		require.NoError(t, err)
		require.Equal(t, want, got)
	}

	// 3) إعادة التحميل (نفس مسار GET الذي يحدث بعد الريفرش): الأختام لسه موجودة.
	settings, err := repo.GetLoyaltySettings(ctx, shopID)
	require.NoError(t, err)
	stampsRaw, ok := settings.Rules["customerCardStamps"].(map[string]any)
	require.True(t, ok, "customerCardStamps يجب أن يكون محفوظًا بعد إعادة التحميل")
	custRaw, ok := stampsRaw[customerID].(map[string]any)
	require.True(t, ok)
	require.InDelta(t, float64(3), custRaw[cardA], 0.0001)

	// 4) عزل: كارت آخر للنفس العميل، وعميل آخر لنفس الكارت.
	got, err := repo.StampCustomerCard(ctx, shopID, customerID, cardB, 1)
	require.NoError(t, err)
	require.Equal(t, 1, got)
	otherCustomer := "cust_other_" + uuid.NewString()
	got, err = repo.StampCustomerCard(ctx, shopID, otherCustomer, cardA, 2)
	require.NoError(t, err)
	require.Equal(t, 2, got)

	// 5) الخصم يعدّل الكارت المقصود فقط، ولا ينزل تحت الصفر.
	got, err = repo.StampCustomerCard(ctx, shopID, customerID, cardA, -1)
	require.NoError(t, err)
	require.Equal(t, 2, got)
	got, err = repo.StampCustomerCard(ctx, shopID, customerID, cardB, -5)
	require.NoError(t, err)
	require.Equal(t, 0, got)

	// 6) الحالة النهائية كما يراها التطبيق (نفس فك التفريغ في loyalty_me.go).
	settings, err = repo.GetLoyaltySettings(ctx, shopID)
	require.NoError(t, err)
	blob, err := json.Marshal(settings.Rules)
	require.NoError(t, err)
	var parsedRules stampRules
	require.NoError(t, json.Unmarshal(blob, &parsedRules))
	require.Equal(t, 2, parsedRules.CustomerCardStamps[customerID][cardA])
	require.Equal(t, 0, parsedRules.CustomerCardStamps[customerID][cardB])
	require.Equal(t, 2, parsedRules.CustomerCardStamps[otherCustomer][cardA])
}
