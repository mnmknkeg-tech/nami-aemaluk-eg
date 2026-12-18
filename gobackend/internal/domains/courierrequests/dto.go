package courierrequests

// CreateCourierRequest is the payload a merchant sends to request a courier
// for a parcel/delivery outside the marketplace checkout flow.
type CreateCourierRequest struct {
	CustomerName    string  `json:"customerName" validate:"required,min=2,max=120"`
	CustomerPhone   string  `json:"customerPhone" validate:"required"`
	CustomerAddress string  `json:"customerAddress" validate:"required,min=5,max=500"`
	Area            string  `json:"area,omitempty" validate:"omitempty,max=120"`
	PackageDesc     string  `json:"packageDesc" validate:"required,min=2,max=300"`
	CodAmount       float64 `json:"codAmount,omitempty" validate:"gte=0,lte=100000"`
	Notes           string  `json:"notes,omitempty" validate:"omitempty,max=500"`
}

// CourierStatusUpdate is the admin payload to move a request forward.
type CourierStatusUpdate struct {
	Status string `json:"status" validate:"required,oneof=NEW IN_PROGRESS DONE CANCELLED"`
}

// CourierRequestDTO is the API shape of a courier request.
type CourierRequestDTO struct {
	ID              string    `json:"id"`
	ShopID          string    `json:"shopId"`
	ShopName        string    `json:"shopName,omitempty"`
	CustomerName    string    `json:"customerName"`
	CustomerPhone   string    `json:"customerPhone"`
	CustomerAddress string    `json:"customerAddress"`
	Area            string    `json:"area,omitempty"`
	PackageDesc     string    `json:"packageDesc"`
	CodAmount       float64   `json:"codAmount"`
	Notes           string    `json:"notes,omitempty"`
	Status          string    `json:"status"`
	OrderID         string    `json:"orderId,omitempty"`
	CreatedAt       string    `json:"createdAt"`
	UpdatedAt       string    `json:"updatedAt"`
}
