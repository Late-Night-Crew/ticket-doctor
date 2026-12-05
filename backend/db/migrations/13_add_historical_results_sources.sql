-- +goose Up
-- These football-data.org fixture competitions also have season-by-season
-- results files on football-data.co.uk.
UPDATE leagues SET source = 'csv', fd_code = 'E1' WHERE id = 'championship';
UPDATE leagues SET source = 'csv', fd_code = 'P1' WHERE id = 'primeiraliga';
UPDATE leagues SET source = 'csv', fd_code = 'N1' WHERE id = 'eredivisie';
UPDATE leagues SET source = 'csv', fd_code = 'F1' WHERE id = 'ligue1';
UPDATE leagues SET source = 'csv', fd_code = 'I1' WHERE id = 'seriea';

-- +goose Down
UPDATE leagues SET source = 'api', fd_code = NULL
WHERE id IN ('championship', 'primeiraliga', 'eredivisie', 'ligue1', 'seriea');
