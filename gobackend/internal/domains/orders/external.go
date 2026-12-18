package orders

import "context"

// CreateExternalOrder ingests an order pushed by an installed external app
// (تيبلز) through the APPS_SSO-gated /external/orders endpoint. There is no
// panel user session on such calls, so pricing/status behave like public
// checkout: server-side totals, PENDING start, no trusted-actor privileges —
// and guest phone/address validation does not apply because the customer is
// physically at the restaurant.
func (s *Service) CreateExternalOrder(ctx context.Context, req CreateOrderRequest) (*Order, error) {
	return s.createOrderCore(ctx, req, "", actorRoleExternal, "", false)
}

// actorRoleExternal marks the external-app ingestion path inside
// createOrderCore (source "tables" is only honored for this role).
const actorRoleExternal = "EXTERNAL"
