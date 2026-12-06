-- +goose Up
CREATE TABLE feature_flags (
    key        text PRIMARY KEY,
    enabled    boolean NOT NULL DEFAULT false,
    updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO feature_flags (key, enabled) VALUES ('community_tickets', false);

ALTER TABLE saved_tickets
    ADD COLUMN community_shared_at timestamptz;

CREATE INDEX saved_tickets_community_idx
    ON saved_tickets (created_at DESC, id)
    WHERE community_shared_at IS NOT NULL;

-- +goose Down
DROP INDEX saved_tickets_community_idx;
ALTER TABLE saved_tickets DROP COLUMN community_shared_at;
DROP TABLE feature_flags;
