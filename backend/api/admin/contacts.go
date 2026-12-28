package admin

import (
	"time"

	"github.com/gofiber/fiber/v3"
)

type contactResponse struct {
	ID        int64     `json:"id"`
	Name      string    `json:"name"`
	Country   string    `json:"country"`
	Email     string    `json:"email"`
	Phone     string    `json:"phone"`
	Message   string    `json:"message"`
	CreatedAt time.Time `json:"created_at"`
}

func (h *Handler) contactsList(c fiber.Ctx) error {
	rows, err := h.contacts.Query(c.Context(),
		`SELECT id, name, country, email, phone, message, created_at
		 FROM contact_messages ORDER BY created_at DESC LIMIT 500`)
	if err != nil {
		return err
	}
	defer rows.Close()

	contacts := make([]contactResponse, 0)
	for rows.Next() {
		var item contactResponse
		if err := rows.Scan(&item.ID, &item.Name, &item.Country, &item.Email, &item.Phone, &item.Message, &item.CreatedAt); err != nil {
			return err
		}
		contacts = append(contacts, item)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	return c.JSON(contacts)
}
