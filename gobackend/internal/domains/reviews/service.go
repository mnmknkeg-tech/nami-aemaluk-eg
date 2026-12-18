package reviews

import (
	"context"
	"fmt"
)

// Service handles review business logic
type Service struct {
	repo *Repository
}

// NewService creates a new reviews service
func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

// CreateReview creates a new review, then writes the fresh average back onto
// the target row (shop or product) so the dashboard tile and shop/product
// headers always show the real rating. Recalc failure never fails the review.
func (s *Service) CreateReview(ctx context.Context, userID string, targetType ReviewTarget, targetID string, data *CreateReviewDTO) (*Review, error) {
	exists, err := s.repo.HasReview(ctx, userID, targetType, targetID)
	if err != nil {
		return nil, fmt.Errorf("failed to check existing review: %w", err)
	}
	if exists {
		return nil, fmt.Errorf("you have already reviewed this")
	}

	review, err := s.repo.CreateReview(ctx, userID, targetType, targetID, data)
	if err != nil {
		return nil, err
	}
	_ = s.repo.RecalcTargetRating(ctx, targetType, targetID)
	return review, nil
}

// ListReviews retrieves reviews for a target
func (s *Service) ListReviews(ctx context.Context, targetType ReviewTarget, targetID string, limit, offset int) ([]Review, int64, float64, error) {
	return s.repo.ListReviews(ctx, targetType, targetID, limit, offset)
}

// DeleteReview deletes a review by the owner, then recomputes the target's
// stored average. A not-found delete simply returns nil (nothing to recalc).
func (s *Service) DeleteReview(ctx context.Context, reviewID, userID string) error {
	targetType, targetID, err := s.repo.DeleteReview(ctx, reviewID, userID)
	if err != nil {
		return err
	}
	_ = s.repo.RecalcTargetRating(ctx, targetType, targetID)
	return nil
}
