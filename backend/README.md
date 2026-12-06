# Ticket Doctor: backend

Go API for Ticket Doctor. It has the same layout as the Late Night Crew School Management System backend (and parrot), so it should feel familiar. The plan is in [../Docs/BACKEND_PLAN.md](../Docs/BACKEND_PLAN.md).

> Status: **B0 to B5 done and live on Render; B6 (admin) backend done.** CLI (`server`, `migrate`, `import`, `scores`, `admin`, `backtest`), rules engine, results and fixtures import, team profiles, settlement, admin sign-in and result entry, and every endpoint the frontend uses.

## Run it

Uses your local Postgres, set up like the School Management System's: same `postgres` login on `localhost:5432`, separate `ticketdoctor` database.

```bash
cd backend
psql -U postgres -h localhost -c "CREATE DATABASE ticketdoctor"   # once
cp config.example.yaml config.yaml                                  # once; fill in the password
task migrate      # apply migrations
task import       # results for 8 leagues, fixtures for all 12 free-tier competitions (with API key)
task dev          # API on http://127.0.0.1:8080, try /api/leagues
task check        # everything CI runs
```

The server needs the database. To run the frontend against it instead of the mock API, start it with `VITE_USE_MOCKS=false VITE_API_URL=http://localhost:8080 npm run dev` (in `frontend/`). The API only answers browsers from `server.allowed_origins`, which defaults to `http://localhost:5173`.

| Endpoint | What it does |
|---|---|
| `GET /api/leagues` | The supported leagues |
| `GET /api/leagues/:id/fixtures?when=today\|weekend\|upcoming` | Games not yet started; "today" and "weekend" in Central Africa Time |
| `POST /api/tickets/analyse` | Rates 1–15 legs, suggests swaps, logs the ticket (one row per ticket and match) |
| `POST /api/suggestions/:id/accept` | Records an accepted swap |
| `POST /api/wizard` | Builds a ticket from the rules |
| `GET /api/results?league=&market=` | Track record, including the like-for-like group |
| `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/me` | Admin sign-in, using an HttpOnly session cookie |
| `POST /api/saved`, `GET /api/saved/:id`, `GET /api/saved?ids=`, `DELETE /api/saved/:id` | V2 saved tickets: save a snapshot, open it by its link, list a browser's tickets, delete (needs the ticket's own id); `community_share` is explicit opt-in |
| `GET /api/features`, `GET /api/community?offset=0` | Public feature availability and paged anonymous tickets, with wins, losses and pending results |
| `GET /api/admin/dashboard` | Match, ticket and suggestion counts, the last 10 import runs and the last 5 score checks |
| `GET /api/admin/matches?view=awaiting\|recent&league=` | Games kicked off with no result yet, or finished in the last two weeks |
| `PUT /api/admin/matches/:id/result` | Enter or correct a final score (FR-1.4) |
| `GET /api/admin/setup`, `POST /api/admin/setup` | First-admin setup: only while no account exists, and only with `TD_ADMIN_SETUP_CODE` |
| `GET /api/admin/users`, `POST /api/admin/users`, `PUT /api/admin/users/:username/disabled` | List, add, disable or enable admins (nobody can disable themselves) |
| `GET /api/admin/calibration?source=backtest\|tickets&league=&market=&kind=picks\|suggestions&low=1` | Are the estimates right? Reliability bins, risk bands, and per-market skill against guessing the average |
| `PUT /api/admin/me/password` | Change your own password (ends your other sessions) |
| `GET /api/admin/thresholds` | The rule thresholds in use, with the SRS defaults |
| `GET /api/admin/features`, `PUT /api/admin/features/:key` | List and toggle the registered feature flags |

Every `/api/admin` route except login, logout and setup needs a signed-in admin. There is no public sign-up. The first admin is made at `/admin/setup` with the setup code; after that, admins add others on the Admins page. The CLI does the same:

```sh
ticketdoctor admin create joseph     # asks for the password twice
ticketdoctor admin password joseph   # new password; signs the account out everywhere
ticketdoctor admin disable joseph    # or enable
ticketdoctor admin list
```

Anonymous community tickets are disabled by default. An admin can enable them at `/admin/features`. Only tickets explicitly opted in before any match kicks off are listed; owners can withdraw before kickoff. Public responses contain picks, fixtures and results, but no account or private ticket identifiers, odds, estimates or suggestions. A shared ticket is locked once a match starts and stays in the record until its normal expiry. Turning the flag off hides the feed and stops new opt-ins without deleting prior shares.

`ticketdoctor backtest [--league epl] [--market OVER_2_5] [--include-low-confidence]` replays every finished match in kick-off order, rating each only from the games before it, and prints how the estimates compare with what happened. It only reads the database.

POST requests are limited to 30 a minute per IP. Errors are problem details whose `detail` the frontend shows as is.

Fixtures need a free football-data.org API key in `football_data_org.token` (your `config.yaml`) or `TD_FOOTBALL_DATA_ORG_TOKEN`; without one, a development import loads results only.

`ticketdoctor scores` is the quick match-day check (addendum A10). It saves football-data.org's full-time scores for games that kicked off between 36 hours and 100 minutes ago with no result yet, rebuilds those leagues' profiles and settles saved tickets. With nothing to check it makes no request. GitHub Actions runs it every 15 minutes on match days (`scores.yml`). The results file still wins when it arrives, and the import lists any score it corrected.

`task import -- --league epl --season 2627` imports one league or season; `--from-dir` reads CSVs from disk instead of downloading; `--no-fixtures` skips fixtures. Re-running is safe: unchanged matches are left alone, and every run is recorded in `import_runs`.

Historical results and team form are imported for the Premier League, Championship, La Liga, Bundesliga, Primeira Liga, Eredivisie, Ligue 1 and Serie A. The form shown on fixtures combines each club's latest results across all imported competitions, including Champions League matches as they are played. Match estimates still use the separate home/away profiles for that competition. The other fixture-listed competitions do not have season-by-season files in the current results source, so form may be unavailable for clubs without results in a covered league.

### Database tests

Tests that need Postgres use a separate database and are skipped unless `TD_TEST_DATABASE_URL` is set. CI always runs them, against a Postgres service container.

```bash
psql -U postgres -h localhost -c "CREATE DATABASE ticketdoctor_test"   # once
export TD_TEST_DATABASE_URL="postgres://postgres:PASSWORD@localhost:5432/ticketdoctor_test?sslmode=disable"
task test
```

Never point it at your development database: the tests empty the tables.

`config.yaml` is gitignored, so the password stays on your machine. No local Postgres? `task db:up` starts one in Docker on port 55432 (see `config.example.yaml`). Production uses Render's Postgres through `TD_DATABASE_URL`; see [../Docs/DEPLOY.md](../Docs/DEPLOY.md).

## Layout

| Path | What | Like in nsms |
|---|---|---|
| `main.go` | Calls `cmd.Execute()` | same |
| `cmd/` | Cobra CLI: `server`, `migrate`, `seed`, `import`, `scores`, `admin`, `backtest` | same, plus `import` |
| `config/` | Viper config from `config.yaml`, `TD_*` environment overrides, rule thresholds | same |
| `api/` | Fiber app: `api.go` (wiring), `routes.go`, `middleware.go` | same |
| `api/<area>/` | Handlers per area: `leagues`, `tickets`, `wizard`, `results`, `admin` | same pattern |
| `services/` | Business logic behind interfaces, one file per area | same |
| `schema/` | Request and response structs; must match `frontend/src/api/types.ts` | same |
| `engine/` | **New.** Pure rules engine (profiles, estimates, bands, swaps, wizard), no DB or HTTP | grading and promotion rules, kept separate |
| `pkg/problemdetail/` | RFC 7807 errors | same (one copy only) |
| `pkg/footballdata/` | football-data.co.uk CSV client and parser (results, odds) | like parrot's `pkg/<provider>` |
| `pkg/footballdataorg/` | football-data.org API client (upcoming fixtures) | like parrot's `pkg/<provider>` |
| `pkg/teamnames/` | Club name normalisation across sources | new |
| `common/` | Request parsing and validation, SQL and HTTP helpers | same |
| `logging/` | Logger and module names | same |
| `db/` | `embed.go` (migrations and seeds in the binary), `connect.go` (pgx v5 pool) | same |
| `config.yaml` | Local settings and password (**not committed**) | same |
| `db/migrations/` | Goose SQL migrations `NN_description.sql` | same |
| `db/seeds/` | Demo data for `ticketdoctor seed` | same |
| `database/dbsqlc/` | sqlc output; generated, never edited by hand | same |
| `query.sql`, `sqlc.yaml` | SQL queries and sqlc config | same |
| `deploy/start.sh`, `Dockerfile` | Render container: write config from environment, migrate, serve | same |
| `data/` | Local logs (not committed) | same |
