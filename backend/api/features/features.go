package features

import (
	"strconv"

	"github.com/gofiber/fiber/v3"

	"ticketdoctor/api/apierr"
	"ticketdoctor/services"
)

type Handler struct {
	flags     *services.FeatureService
	community *services.CommunityService
}

func New(flags *services.FeatureService, community *services.CommunityService) *Handler {
	return &Handler{flags: flags, community: community}
}

func (h *Handler) Register(r fiber.Router) {
	r.Get("/features", h.list)
	r.Get("/community", h.communityList)
}

func (h *Handler) list(c fiber.Ctx) error {
	c.Set(fiber.HeaderCacheControl, "no-store")
	flags, err := h.flags.List(c.Context())
	if err != nil {
		return apierr.From(err)
	}
	return c.JSON(fiber.Map{
		"community_tickets": featureEnabled(flags, services.CommunityTickets),
		"survival_mode":     featureEnabled(flags, services.SurvivalMode),
	})
}

func (h *Handler) communityList(c fiber.Ctx) error {
	c.Set(fiber.HeaderCacheControl, "no-store")
	offset := int64(0)
	if raw := c.Query("offset"); raw != "" {
		var err error
		offset, err = strconv.ParseInt(raw, 10, 32)
		if err != nil || offset < 0 {
			return fiber.NewError(fiber.StatusUnprocessableEntity, "offset must be a non-negative 32-bit integer.")
		}
	}
	result, err := h.community.List(c.Context(), int32(offset))
	if err != nil {
		return apierr.From(err)
	}
	return c.JSON(result)
}

func featureEnabled(flags []services.FeatureFlag, key string) bool {
	for _, flag := range flags {
		if flag.Key == key {
			return flag.Enabled
		}
	}
	return false
}
