-- +goose Up
-- The remaining competitions available on football-data.org's free plan.
-- Their match history is API-only, so profiles start with limited samples.
INSERT INTO leagues (id, name, country, source, fd_code, fdo_code) VALUES
    ('ucl',          'Champions League',       'Europe',      'api', NULL, 'CL'),
    ('primeiraliga', 'Primeira Liga',          'Portugal',    'api', NULL, 'PPL'),
    ('eredivisie',   'Eredivisie',             'Netherlands', 'api', NULL, 'DED'),
    ('championship', 'Championship',           'England',     'api', NULL, 'ELC'),
    ('brasileirao',  'Serie A',                'Brazil',      'api', NULL, 'BSA'),
    ('worldcup',     'World Cup',              'World',       'api', NULL, 'WC'),
    ('euros',        'European Championship',  'Europe',      'api', NULL, 'EC'),
    ('ligue1',       'Ligue 1',                'France',      'api', NULL, 'FL1'),
    ('seriea',       'Serie A',                'Italy',       'api', NULL, 'SA');

-- +goose Down
DELETE FROM leagues WHERE id IN (
    'ucl', 'primeiraliga', 'eredivisie', 'championship', 'brasileirao',
    'worldcup', 'euros', 'ligue1', 'seriea'
);