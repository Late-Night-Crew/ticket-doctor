-- +goose Up
CREATE TABLE contact_messages (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       text NOT NULL,
    country    text NOT NULL,
    email      text NOT NULL DEFAULT '',
    phone      text NOT NULL DEFAULT '',
    message    text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT contact_messages_contact_check CHECK (email <> '' OR phone <> '')
);

CREATE INDEX contact_messages_created_idx ON contact_messages (created_at DESC);

-- +goose Down
DROP TABLE contact_messages;
