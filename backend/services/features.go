package services

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"ticketdoctor/database/dbsqlc"
)

const CommunityTickets = "community_tickets"
const SurvivalMode = "survival_mode"

type FeatureFlag struct {
	Key         string `json:"key"`
	Label       string `json:"label"`
	Description string `json:"description"`
	Enabled     bool   `json:"enabled"`
}

var featureCatalog = []FeatureFlag{
	{
		Key:         CommunityTickets,
		Label:       "Anonymous community tickets",
		Description: "Allow people to opt in to sharing their picks and results anonymously in the public community feed.",
	},
	{
		Key:         SurvivalMode,
		Label:       "Survival Mode",
		Description: "Enable high-risk Survival Mode ticket building and threshold tracking.",
	},
}

type FeatureService struct {
	q *dbsqlc.Queries
}

func NewFeatureService(pool *pgxpool.Pool) *FeatureService {
	return &FeatureService{q: dbsqlc.New(pool)}
}

func (s *FeatureService) List(ctx context.Context) ([]FeatureFlag, error) {
	rows, err := s.q.ListFeatureFlags(ctx)
	if err != nil {
		return nil, err
	}
	enabled := make(map[string]bool, len(rows))
	for _, row := range rows {
		enabled[row.Key] = row.Enabled
	}
	out := make([]FeatureFlag, 0, len(featureCatalog))
	for _, flag := range featureCatalog {
		if _, ok := enabled[flag.Key]; !ok {
			return nil, fmt.Errorf("feature flag %q is missing from the database", flag.Key)
		}
		flag.Enabled = enabled[flag.Key]
		out = append(out, flag)
	}
	return out, nil
}

func (s *FeatureService) Enabled(ctx context.Context, key string) (bool, error) {
	if !knownFeature(key) {
		return false, NotFound(fmt.Sprintf("No feature flag named %q.", key))
	}
	enabled, err := s.q.GetFeatureFlag(ctx, key)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, fmt.Errorf("feature flag %q is missing from the database", key)
	}
	return enabled, err
}

func (s *FeatureService) Set(ctx context.Context, key string, enabled bool) error {
	if !knownFeature(key) {
		return NotFound(fmt.Sprintf("No feature flag named %q.", key))
	}
	n, err := s.q.SetFeatureFlag(ctx, dbsqlc.SetFeatureFlagParams{Key: key, Enabled: enabled})
	if err != nil {
		return err
	}
	if n == 0 {
		return fmt.Errorf("feature flag %q is missing from the database", key)
	}
	return nil
}

func knownFeature(key string) bool {
	for _, flag := range featureCatalog {
		if flag.Key == key {
			return true
		}
	}
	return false
}

type CommunityTicket struct {
	CreatedAt time.Time            `json:"created_at"`
	Status    Outcome              `json:"status"`
	Summary   CommunityTicketStats `json:"summary"`
	Legs      []CommunityLeg       `json:"legs"`
}

type CommunityTicketStats struct {
	Legs     int     `json:"legs"`
	Settled  int     `json:"settled"`
	RiskBand string  `json:"risk_band"`
	Outcome  Outcome `json:"outcome"`
}

type CommunityLeg struct {
	Fixture  Fixture `json:"fixture"`
	Market   string  `json:"market"`
	RiskBand string  `json:"risk_band"`
	Outcome  Outcome `json:"outcome"`
	Score    *Score  `json:"score"`
}

type CommunityResponse struct {
	TotalShared int               `json:"total_shared"`
	HasMore     bool              `json:"has_more"`
	NextOffset  int32             `json:"next_offset"`
	Won         int               `json:"won"`
	Lost        int               `json:"lost"`
	Pending     int               `json:"pending"`
	Tickets     []CommunityTicket `json:"tickets"`
}

type CommunityService struct {
	saved    *SavedService
	features *FeatureService
}

func NewCommunityService(saved *SavedService, features *FeatureService) *CommunityService {
	return &CommunityService{saved: saved, features: features}
}

const communityPageSize = 10

func (s *CommunityService) List(ctx context.Context, offset int32) (*CommunityResponse, error) {
	if offset < 0 {
		return nil, Invalid("Community ticket offset cannot be negative.")
	}
	enabled, err := s.features.Enabled(ctx, CommunityTickets)
	if err != nil {
		return nil, err
	}
	if !enabled {
		return nil, NotFound("Community tickets are not available.")
	}
	total, err := s.saved.q.CountCommunitySaved(ctx)
	if err != nil {
		return nil, err
	}
	ids, err := s.saved.q.ListCommunitySavedIDs(ctx, dbsqlc.ListCommunitySavedIDsParams{
		Limit: communityPageSize + 1, Offset: offset,
	})
	if err != nil {
		return nil, err
	}
	hasMore := len(ids) > communityPageSize
	if hasMore {
		ids = ids[:communityPageSize]
	}
	tickets, err := s.saved.load(ctx, ids, true)
	if err != nil {
		return nil, err
	}
	out := &CommunityResponse{
		TotalShared: int(total),
		HasMore:     hasMore,
		NextOffset:  offset + int32(len(tickets)),
		Tickets:     make([]CommunityTicket, 0, len(tickets)),
	}
	for _, ticket := range tickets {
		public := publicTicket(ticket)
		out.Tickets = append(out.Tickets, public)
		switch public.Summary.Outcome {
		case Won:
			out.Won++
		case Lost:
			out.Lost++
		default:
			out.Pending++
		}
	}
	return out, nil
}

func publicTicket(ticket SavedTicket) CommunityTicket {
	out := CommunityTicket{
		CreatedAt: ticket.CreatedAt,
		Status:    ticket.Status,
		Summary: CommunityTicketStats{
			Legs:     ticket.Summary.Legs,
			Settled:  ticket.Summary.Settled,
			RiskBand: ticket.Summary.RiskBand,
			Outcome:  ticket.Summary.FinalTicket,
		},
		Legs: make([]CommunityLeg, 0, len(ticket.Legs)),
	}
	for _, leg := range ticket.Legs {
		out.Legs = append(out.Legs, CommunityLeg{
			Fixture:  leg.Fixture,
			Market:   leg.Final.Market,
			RiskBand: leg.Final.RiskBand,
			Outcome:  leg.Final.Outcome,
			Score:    leg.Score,
		})
	}
	return out
}
