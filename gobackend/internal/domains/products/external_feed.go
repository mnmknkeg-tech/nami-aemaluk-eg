package products

import (
	"context"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/errors"
)

// FeedItem is one catalog entry pushed to an external app menu (تيبلز).
type FeedItem struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Description string    `json:"description"`
	Price       float64   `json:"price"`
	Category    string    `json:"category"`
	ImageURL    string    `json:"imageUrl,omitempty"`
	Unit        string    `json:"unit,omitempty"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

// ListExternalFeed returns the shop's catalog for an external app menu.
// Only products visible on both surfaces (website + marketplace) are pushed,
// newest-updated first so an import converges. COALESCE keeps NULL-heavy
// legacy rows from failing the scan (same lesson as the apps catalog).
func (r *Repository) ListExternalFeed(ctx context.Context, shopID string) ([]FeedItem, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, name,
		       COALESCE(description, '')   AS description,
		       price,
		       COALESCE(category, 'عام')   AS category,
		       COALESCE(image_url, '')     AS image_url,
		       COALESCE(unit, '')          AS unit,
		       updated_at
		FROM products
		WHERE shop_id = $1 AND is_active AND app_active
		ORDER BY updated_at DESC
		LIMIT 500`, shopID)
	if err != nil {
		return nil, errors.Internal("external_feed_failed", err)
	}
	defer rows.Close()

	items := make([]FeedItem, 0, 32)
	for rows.Next() {
		var f FeedItem
		if err := rows.Scan(&f.ID, &f.Name, &f.Description, &f.Price,
			&f.Category, &f.ImageURL, &f.Unit, &f.UpdatedAt); err != nil {
			return nil, errors.Internal("external_feed_scan_failed", err)
		}
		items = append(items, f)
	}
	if err := rows.Err(); err != nil {
		return nil, errors.Internal("external_feed_rows_failed", err)
	}
	return items, nil
}

// EnsureExternalProduct resolves a panel product id for an external app line
// that has no catalog link: it reuses (and reprices) the shop's shadow
// product for that name, or creates a hidden one. Shadow products stay
// invisible on every surface — they exist so order_items keeps a valid
// product reference and dashboard totals reflect what the app charged.
func (r *Repository) EnsureExternalProduct(ctx context.Context, shopID, name string, price float64) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return "", errors.Validation("item_name_required", "اسم الصنف مطلوب")
	}

	var id string
	err := r.pool.QueryRow(ctx, `
		SELECT id FROM products
		WHERE shop_id = $1 AND category = 'تيبلز' AND name = $2
		ORDER BY created_at
		LIMIT 1`, shopID, name).Scan(&id)
	if err == nil {
		if _, uerr := r.pool.Exec(ctx, `
			UPDATE products SET price = $3, updated_at = NOW()
			WHERE id = $1 AND price <> $2`, id, price, price); uerr != nil {
			return "", errors.Internal("shadow_product_update_failed", uerr)
		}
		return id, nil
	}
	if err != pgx.ErrNoRows {
		return "", errors.Internal("shadow_product_lookup_failed", err)
	}

	if err := r.pool.QueryRow(ctx, `
		INSERT INTO products (id, name, description, price, stock, category,
		                      is_active, app_active, track_stock, shop_id,
		                      created_at, updated_at)
		VALUES (gen_random_uuid()::text, $1, '', $2, 0, 'تيبلز',
		        false, false, false, $3, NOW(), NOW())
		RETURNING id`, name, price, shopID).Scan(&id); err != nil {
		return "", errors.Internal("shadow_product_create_failed", err)
	}
	return id, nil
}
