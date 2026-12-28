package contact

import (
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/limiter"
	"github.com/jackc/pgx/v5/pgxpool"

	"ticketdoctor/api/apierr"
	"ticketdoctor/pkg/problemdetail"
)

type Handler struct {
	pool            *pgxpool.Pool
	turnstileSecret string
	httpClient      *http.Client
}

type request struct {
	Name    string `json:"name"`
	Country string `json:"country"`
	Email   string `json:"email"`
	Phone   string `json:"phone"`
	Message string `json:"message"`
	Token   string `json:"turnstile_token"`
	Website string `json:"website"`
}

func New(pool *pgxpool.Pool, turnstileSecret string) *Handler {
	return &Handler{
		pool:            pool,
		turnstileSecret: turnstileSecret,
		httpClient:      &http.Client{Timeout: 5 * time.Second},
	}
}

func (h *Handler) Register(r fiber.Router) {
	attempts := limiter.New(limiter.Config{
		Max:        5,
		Expiration: time.Hour,
		LimitReached: func(c fiber.Ctx) error {
			return problemdetail.TooManyRequests(c, "Too many messages. Please try again later.")
		},
	})
	r.Post("/contact", attempts, h.create)
}

func (h *Handler) create(c fiber.Ctx) error {
	var req request
	if err := apierr.DecodeJSON(c, &req); err != nil {
		return err
	}
	req.Name = strings.TrimSpace(req.Name)
	req.Country = strings.TrimSpace(req.Country)
	req.Email = strings.TrimSpace(req.Email)
	req.Phone = strings.TrimSpace(req.Phone)
	req.Message = strings.TrimSpace(req.Message)
	if req.Website != "" {
		return problemdetail.Write(c, fiber.StatusBadRequest, "Unable to send message.")
	}
	if req.Name == "" || req.Country == "" || req.Message == "" {
		return problemdetail.Write(c, fiber.StatusBadRequest, "Name, country and message are required.")
	}
	if req.Email == "" && req.Phone == "" {
		return problemdetail.Write(c, fiber.StatusBadRequest, "Provide an email address or phone number.")
	}
	if len(req.Name) > 100 || len(req.Country) > 100 || len(req.Email) > 254 || len(req.Phone) > 50 || len(req.Message) > 5000 {
		return problemdetail.Write(c, fiber.StatusBadRequest, "One or more fields are too long.")
	}
	if h.turnstileSecret == "" {
		return problemdetail.Write(c, fiber.StatusServiceUnavailable, "Contact submissions are temporarily unavailable.")
	}
	if ok, err := h.verifyTurnstile(req.Token, c.IP()); err != nil || !ok {
		return problemdetail.Write(c, fiber.StatusForbidden, "Bot verification failed. Please try again.")
	}
	_, err := h.pool.Exec(c.Context(),
		`INSERT INTO contact_messages (name, country, email, phone, message) VALUES ($1, $2, $3, $4, $5)`,
		req.Name, req.Country, req.Email, req.Phone, req.Message)
	if err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{"ok": true})
}

func (h *Handler) verifyTurnstile(token, remoteIP string) (bool, error) {
	if strings.TrimSpace(token) == "" {
		return false, nil
	}
	form := url.Values{"secret": {h.turnstileSecret}, "response": {token}, "remoteip": {remoteIP}}
	resp, err := h.httpClient.PostForm("https://challenges.cloudflare.com/turnstile/v0/siteverify", form)
	if err != nil {
		return false, err
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return false, err
	}
	var result struct {
		Success bool `json:"success"`
	}
	if err := json.Unmarshal(body, &result); err != nil {
		return false, err
	}
	return result.Success, nil
}
