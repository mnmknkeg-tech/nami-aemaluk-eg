package courierrequests

import (
	"context"
	"database/sql"
	"strings"
	"time"

	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/db"
	"github.com/jackc/pgx/v5"
)

// convertingPrefix marks a request whose order is being created right now —
// guards the DONE → order conversion against duplicate clicks.
const convertingPrefix = "converting:"

// Repository handles persistence for the courier requests domain.
type Repository struct {
	pool *db.Pool
}

// NewRepository creates a courier requests repository.
func NewRepository(pool *db.Pool) *Repository {
	return &Repository{pool: pool}
}

type row struct {
	ID              string
	ShopID          string
	ShopName        string
	CustomerName    string
	CustomerPhone   string
	CustomerAddress string
	Area            string
	PackageDesc     string
	CodAmount       float64
	Notes           string
	Status          string
	OrderID         sql.NullString
	CreatedAt       time.Time
	UpdatedAt       time.Time
}

func (r *row) toDTO() *CourierRequestDTO {
	dto := &CourierRequestDTO{
		ID:              r.ID,
		ShopID:          r.ShopID,
		ShopName:        r.ShopName,
		CustomerName:    r.CustomerName,
		CustomerPhone:   r.CustomerPhone,
		CustomerAddress: r.CustomerAddress,
		Area:            r.Area,
		PackageDesc:     r.PackageDesc,
		CodAmount:       r.CodAmount,
		Notes:           r.Notes,
		Status:          r.Status,
		CreatedAt:       r.CreatedAt.Format(time.RFC3339),
		UpdatedAt:       r.UpdatedAt.Format(time.RFC3339),
	}
	// عرض الطلب المرتبط فقط لما التحويل خلص (مش علامة converting الداخلية).
	if r.OrderID.Valid && !strings.HasPrefix(r.OrderID.String, convertingPrefix) {
		dto.OrderID = r.OrderID.String
	}
	return dto
}

const selectCols = `cr.id, cr.shop_id, COALESCE(s.name, ''), cr.customer_name,
	cr.customer_phone, cr.customer_address, cr.area, cr.package_desc,
	cr.cod_amount, cr.notes, cr.status, cr.order_id, cr.created_at, cr.updated_at`

const selectFrom = `FROM courier_requests cr LEFT JOIN shops s ON s.id = cr.shop_id`

func scanRow(scan func(dest ...any) error) (*row, error) {
	var r row
	if err := scan(&r.ID, &r.ShopID, &r.ShopName, &r.CustomerName, &r.CustomerPhone,
		&r.CustomerAddress, &r.Area, &r.PackageDesc, &r.CodAmount, &r.Notes,
		&r.Status, &r.OrderID, &r.CreatedAt, &r.UpdatedAt); err != nil {
		return nil, err
	}
	return &r, nil
}

func clampList(take, skip int) (int, int) {
	if take < 1 || take > 100 {
		take = 50
	}
	if skip < 0 {
		skip = 0
	}
	return take, skip
}

// Insert persists a new courier request and returns it.
func (r *Repository) Insert(ctx context.Context, shopID string, req CreateCourierRequest) (*CourierRequestDTO, error) {
	var id string
	var createdAt, updatedAt time.Time
	err := r.pool.QueryRow(ctx, `INSERT INTO courier_requests
		(shop_id, customer_name, customer_phone, customer_address, area, package_desc, cod_amount, notes)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		RETURNING id, created_at, updated_at`,
		shopID, req.CustomerName, req.CustomerPhone, req.CustomerAddress,
		req.Area, req.PackageDesc, req.CodAmount, req.Notes,
	).Scan(&id, &createdAt, &updatedAt)
	if err != nil {
		return nil, err
	}
	return &CourierRequestDTO{
		ShopID:          shopID,
		ID:              id,
		CustomerName:    req.CustomerName,
		CustomerPhone:   req.CustomerPhone,
		CustomerAddress: req.CustomerAddress,
		Area:            req.Area,
		PackageDesc:     req.PackageDesc,
		CodAmount:       req.CodAmount,
		Notes:           req.Notes,
		Status:          "NEW",
		CreatedAt:       createdAt.Format(time.RFC3339),
		UpdatedAt:       updatedAt.Format(time.RFC3339),
	}, nil
}

// GetByID fetches one request with the shop name joined.
func (r *Repository) GetByID(ctx context.Context, id string) (*CourierRequestDTO, error) {
	rw, err := scanRow(r.pool.QueryRow(ctx,
		`SELECT `+selectCols+` `+selectFrom+` WHERE cr.id = $1`, id).Scan)
	if err != nil {
		if err == pgx.ErrNoRows {
			return nil, nil
		}
		return nil, err
	}
	return rw.toDTO(), nil
}

// ListByShop returns a merchant's own requests, newest first.
func (r *Repository) ListByShop(ctx context.Context, shopID string, take, skip int) ([]*CourierRequestDTO, error) {
	take, skip = clampList(take, skip)
	rows, err := r.pool.Query(ctx,
		`SELECT `+selectCols+` `+selectFrom+`
		 WHERE cr.shop_id = $1 ORDER BY cr.created_at DESC LIMIT $2 OFFSET $3`,
		shopID, take, skip)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []*CourierRequestDTO
	for rows.Next() {
		rw, err := scanRow(rows.Scan)
		if err != nil {
			return nil, err
		}
		out = append(out, rw.toDTO())
	}
	return out, rows.Err()
}

// ListAll returns requests across shops (admin), newest first, optional status filter.
func (r *Repository) ListAll(ctx context.Context, status string, take, skip int) ([]*CourierRequestDTO, error) {
	take, skip = clampList(take, skip)
	var (
		rows pgx.Rows
		err  error
	)
	if status != "" {
		rows, err = r.pool.Query(ctx,
			`SELECT `+selectCols+` `+selectFrom+`
			 WHERE cr.status = $1 ORDER BY cr.created_at DESC LIMIT $2 OFFSET $3`,
			status, take, skip)
	} else {
		rows, err = r.pool.Query(ctx,
			`SELECT `+selectCols+` `+selectFrom+`
			 ORDER BY cr.created_at DESC LIMIT $1 OFFSET $2`, take, skip)
	}
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []*CourierRequestDTO
	for rows.Next() {
		rw, err := scanRow(rows.Scan)
		if err != nil {
			return nil, err
		}
		out = append(out, rw.toDTO())
	}
	return out, rows.Err()
}

// UpdateStatus moves a request to a new admin-managed status.
func (r *Repository) UpdateStatus(ctx context.Context, id, status string) error {
	tag, err := r.pool.Exec(ctx,
		`UPDATE courier_requests SET status = $2, updated_at = now() WHERE id = $1`,
		id, status)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

// ShopDeliveryLocked reports whether the shop disabled delivery (قفل التوصيل) —
// locked shops must not appear in the courier pipeline.
func (r *Repository) ShopDeliveryLocked(ctx context.Context, shopID string) (bool, error) {
	var disabled bool
	err := r.pool.QueryRow(ctx,
		`SELECT COALESCE(delivery_disabled, false) FROM shops WHERE id = $1`, shopID).Scan(&disabled)
	if err != nil {
		if err == pgx.ErrNoRows {
			return false, nil
		}
		return false, err
	}
	return disabled, nil
}

// ClaimOrderConversion atomically marks a request as converting so two admins
// clicking «تم التسليم» at once cannot create two orders. Returns true when
// this caller owns the conversion.
func (r *Repository) ClaimOrderConversion(ctx context.Context, id string) (bool, error) {
	tag, err := r.pool.Exec(ctx,
		`UPDATE courier_requests SET order_id = $2, updated_at = now()
		 WHERE id = $1 AND order_id IS NULL`,
		id, convertingPrefix+id)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() == 1, nil
}

// SetOrderID stores the created order id on the request after conversion.
func (r *Repository) SetOrderID(ctx context.Context, id, orderID string) error {
	_, err := r.pool.Exec(ctx,
		`UPDATE courier_requests SET order_id = $2, updated_at = now() WHERE id = $1`,
		id, orderID)
	return err
}

// ResetOrderID clears a stale converting marker after a failed conversion so
// the admin can retry.
func (r *Repository) ResetOrderID(ctx context.Context, id string) error {
	_, err := r.pool.Exec(ctx,
		`UPDATE courier_requests SET order_id = NULL, updated_at = now()
		 WHERE id = $1 AND order_id LIKE $2`,
		id, convertingPrefix+"%")
	return err
}
