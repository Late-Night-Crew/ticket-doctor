-- +goose Up
INSERT INTO feature_flags (key, enabled) VALUES ('survival_mode', false);

-- +goose Down
DELETE FROM feature_flags WHERE key = 'survival_mode';
