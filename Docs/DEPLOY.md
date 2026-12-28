# Going live: Vercel and Render

The site is on **Vercel** (from v0.10.0), described by [`frontend/vercel.json`](../frontend/vercel.json). Vercel hosts the React app, records page views with Vercel Web Analytics, and forwards `/api/*` to the API. The API runs on Render and the PostgreSQL database is hosted on Supabase, described by [`render.yaml`](../render.yaml):

| Service | What it is | Free plan |
|---|---|---|
| Vercel project `ticket-doctor` | The React app on Vercel's CDN, plus analytics. Forwards `/api/*` to the API | Free (Hobby), always on |
| `ticket-doctor` (Render) | The old address, ticket-doctor.onrender.com: only redirects to Vercel, so shared links keep working. Keep until at least 2027-03-01 | Free, always on |
| `ticket-doctor-api` | The Go API, running the release image from `ghcr.io` | Sleeps after 15 minutes idle; the first request then takes about a minute |
| Supabase project | PostgreSQL database | Plan limits and project-pause policy apply; verify the current Supabase plan terms |

GitHub does the rest:
- **Release workflow:** deploys each version tag ([RELEASING.md](../RELEASING.md)).
- **Import workflow:** loads results and fixtures twice a day ([`import.yml`](../.github/workflows/import.yml)).
- **Scores workflow:** every 15 minutes on match days, saves full-time scores for games just played so saved tickets settle quickly ([`scores.yml`](../.github/workflows/scores.yml), addendum A10). It uses the same secrets as Import.

Secrets never go in the repository, in chat or in commit messages. Store them in GitHub's encrypted secrets, as below.

## One-time setup

**Done on 2026-11-27:** live at https://ticket-doctor.onrender.com (`v0.4.0`). The database expires around **27 December 2026**.

The steps below are the original Render setup. Since v0.10.0 the site is on Vercel: after them, follow [Moving the site to Vercel](#moving-the-site-to-vercel), which replaces `RENDER_SITE_SERVICE_ID` with the Vercel settings.

Do these in order when setting it up again, e.g. in a new workspace.

### 1. Release v0.4.0 (Claude)
Merge the B4 and B5 pull requests and tag `v0.4.0`. The Release workflow builds the image `ghcr.io/late-night-crew/ticket-doctor-api:v0.4.0`, which Render's first deploy uses. Its deploy step will say "Render isn't set up yet" and skip; that's expected.

### 2. Make the API image public
Render pulls the image without logging in to GitHub, so it must be public. Being public is fine: it contains only the compiled API, and no secrets.

1. Open the organisation's **Packages** tab ([github.com/orgs/Late-Night-Crew/packages](https://github.com/orgs/Late-Night-Crew/packages)) → `ticket-doctor-api`. It isn't linked to the repository, so it doesn't show in the repo's sidebar.
2. **Package settings** (right side) → **Danger Zone** → **Change visibility** → **Public**, and confirm.

   If "Public" is greyed out ("disabled by organization administrators"), an organisation owner must first allow it: organisation **Settings → Packages → Package creation → Public**.

Until the image is public, Render reports it as "not found": a private image looks the same as a missing one.

### 3. Create everything on Render from the Blueprint
1. Sign up at [render.com](https://render.com) with **GitHub**, and allow Render to see the `Late-Night-Crew/ticket-doctor` repository. As an organisation repository, it may need an organisation owner's approval.
2. **New → Blueprint**, pick `ticket-doctor`, branch `main`. Render reads `render.yaml` and lists the three resources above.
3. Give the Blueprint a name, e.g. `ticket-doctor`, and click **Deploy Blueprint**.

   Render creates the database, starts the API (which creates the tables on start), and builds the site. The first run takes a few minutes.

   **"Cannot have more than one active free tier database"** means the workspace already has a free database, perhaps from another project. Render allows one per workspace. Delete it (back it up first with `pg_dump` if needed), or use a separate workspace. Then **Blueprints → ticket-doctor → Manual Sync**. The sync creates only what's missing.
4. **Check the two addresses.** They should be `https://ticket-doctor.onrender.com` and `https://ticket-doctor-api.onrender.com`. If a name was taken, Render adds a suffix (e.g. `ticket-doctor-x1y2.onrender.com`). In that case, tell Claude the real addresses so `render.yaml` can be updated: they appear in the API rewrite and in `TD_ALLOWED_ORIGINS`.
5. **Turn Blueprint auto-sync off:** Blueprints → `ticket-doctor` → Settings → **Auto Sync: No**. Releases decide what's deployed; without this, editing `render.yaml` would redeploy the image tag written in it.

At this point the site loads but has no matches: the database is empty until the first import.

### 4. Load the data (first import)
1. Render → `ticket-doctor-db` → **Connect** → copy the **External Database URL**. It contains the database password.
2. Save it, and your football-data.org key, as repository secrets. In a terminal in the project:

   ```bash
   gh secret set TD_DATABASE_URL --repo Late-Night-Crew/ticket-doctor            # paste the URL when asked
   gh secret set TD_FOOTBALL_DATA_ORG_TOKEN --repo Late-Night-Crew/ticket-doctor # paste the key when asked
   ```

   `gh secret set` asks for the value and never shows it, so it stays out of your shell history. (Or: GitHub → repository → Settings → Secrets and variables → Actions → **New repository secret**.)
3. GitHub → **Actions → Import → Run workflow**. It takes about a minute. Then the site shows fixtures.

From now on the import runs by itself at 06:15 and 00:15 Malawi time.

### 5. Let releases deploy
1. Render → **Account Settings → API Keys → Create API key**. Give it only **Deploys** (Deployment information: Read, Run deployments: Run) and everything else off. The key works across the whole workspace, so with only Deploys a leaked key can't read databases or change settings. Save it as a secret:

   ```bash
   gh secret set RENDER_API_KEY --repo Late-Night-Crew/ticket-doctor
   ```

2. Find each service's id: open the service on Render. The id starts with `srv-` and appears in the address bar and in the service's Settings. Save them as **variables**, which aren't secret:

   ```bash
   gh variable set RENDER_API_SERVICE_ID  --repo Late-Night-Crew/ticket-doctor --body srv-...   # ticket-doctor-api
   gh variable set RENDER_SITE_SERVICE_ID --repo Late-Night-Crew/ticket-doctor --body srv-...   # ticket-doctor
   gh variable set SITE_URL               --repo Late-Night-Crew/ticket-doctor --body https://ticket-doctor.onrender.com
   ```

3. Test it: **Actions → Release → Run workflow**, tag `v0.4.0`. The run:
   1. deploys the API image and the frontend commit;
   2. waits for both to go live;
   3. checks that `https://ticket-doctor.onrender.com/api/health` reports `v0.4.0`.

   The run's page shows a **production** environment.

No environment variables need setting by hand on Render: `render.yaml` sets them all, including the database address. The only secrets are the three GitHub ones above.

Setup is done. From here on, a version tag is the only way anything reaches production, and running the Release workflow for an older tag rolls back to it.

## Moving the site to Vercel

Vercel can't be set up from the repository: someone with the Vercel account does steps 1 to 4 once. Until the variables in step 3 exist, releases still deploy the API and skip the site.

### 1. Create the project
1. Sign in at [vercel.com](https://vercel.com) with **GitHub**, and allow Vercel to see `Late-Night-Crew/ticket-doctor` (an organisation owner may need to approve).
2. **Add New → Project**, import `ticket-doctor`.
3. **Root Directory: `frontend`**. Vercel detects Vite; `vercel.json` sets the rest. Don't add environment variables: `.env.production` has them.
4. **Deploy.** The first deploy is from `main`. After that, `vercel.json` turns off deploys on push, so only releases deploy.
5. The project's address is **https://ticket-doctor.vercel.app** (created 2026-12-01). It goes in `SITE_URL` below.

### 2. Turn on Analytics
Project → **Analytics → Enable** (Web Analytics; the free plan includes a monthly allowance of events). It counts page views without cookies. Saved-ticket ids are replaced by `[id]` before anything is sent ([App.tsx](../frontend/src/App.tsx)).

### 3. Let releases deploy the site

```bash
gh secret set   VERCEL_TOKEN      --repo Late-Night-Crew/ticket-doctor                        # Account settings → Tokens, scoped to the team
gh variable set VERCEL_ORG_ID     --repo Late-Night-Crew/ticket-doctor --body team_...         # Team settings → General → Team ID
gh variable set VERCEL_PROJECT_ID --repo Late-Night-Crew/ticket-doctor --body prj_...          # Project → Settings → General → Project ID
gh variable set SITE_URL          --repo Late-Night-Crew/ticket-doctor --body https://ticket-doctor.vercel.app
gh variable delete RENDER_SITE_SERVICE_ID --repo Late-Night-Crew/ticket-doctor                 # no longer used
```

`SITE_URL` is also written into the link-preview tags at build, so WhatsApp and Facebook previews point at the right address. If you later add a custom domain, change `SITE_URL` to it and release.

Then release the next version (or **Actions → Release → Run workflow** with the latest tag). The run deploys the API to Render, builds the site from the tagged commit and uploads it to Vercel, then checks `SITE_URL/api/health`.

### 4. Turn the Render site into a redirect
Old links (including shared saved tickets, `/t/...`) point at `ticket-doctor.onrender.com`. `render.yaml` now makes that static site redirect every path to `https://ticket-doctor.vercel.app`, and adds the Vercel address to the API's `TD_ALLOWED_ORIGINS`. Apply it **after v0.10.0 is released and live** (step 3):

1. **Blueprints → ticket-doctor → Manual Sync.** A sync sets the API image to the tag in `render.yaml` (`v0.10.0`), which is why it waits for that release.
2. Render → `ticket-doctor` (the static site) → **Manual Deploy → Deploy latest commit**, so the new build (a folder with only `robots.txt`) replaces the old app. Until then Render still serves the old `index.html` at `/`, because files win over redirect rules.
3. Check: `curl -sI https://ticket-doctor.onrender.com/t/anything` answers `301` with `location: https://ticket-doctor.vercel.app/t/anything`.

Keep the redirect running for at least 90 days, the life of a saved ticket (until 2027-03-01). Before any later Manual Sync, set the image tag in `render.yaml` to the latest release first.

**Rolling back** past the move: tags before v0.10.0 have no `vercel.json`, so don't rerun the Release workflow for them; use **Vercel → Deployments → Instant Rollback** for the site instead.

## Moving the database to Supabase

Create the Supabase project, copy the database connection string, and migrate the existing data before changing production.

1. Back up the Render database and keep the backup private.
2. Restore the backup into Supabase using a direct/session PostgreSQL connection; do not use the transaction pooler for migrations or tools that require multiple statements in a transaction.
3. In Render, set `ticket-doctor-api`'s `TD_DATABASE_URL` to the Supabase URL and redeploy.
4. Set the GitHub `TD_DATABASE_URL` secret to the same Supabase URL for Import and Scores workflows.
5. Verify migrations, import/scores jobs, saved tickets and admin sign-in. Only then decommission the Render database manually.

After the move, `render.yaml` no longer manages the database or supplies `TD_DATABASE_URL`; set it in Render and GitHub as secrets. Supabase and Render connection URLs contain passwords and must never be committed.

The Render free database is time-limited. Check its expiry date and back up before it is deleted.

Exporting the ticket log (the data worth keeping: every analysed leg and suggestion). Use PostgreSQL 17's `pg_dump` and the External Database URL:

```bash
pg_dump "$EXTERNAL_DATABASE_URL" --data-only --table=analysed_legs --table=suggestions \
  --table=matches --table=teams > ticket-log-$(date +%F).sql
```

`matches` and `teams` are included because the legs point to them. Keep the file private. It holds no personal data (NFR-8), but it's the app's track record.

## Admin accounts (B6, from v0.5.0)

**1. The session secret (once).** In Render, open `ticket-doctor-api`, go to Environment, add `TD_ADMIN_SESSION_SECRET`, and press **Generate** for the value. Save it, and the service restarts. Until this is set, `/admin` answers "Admin sign-in isn't set up".

- The Blueprint declares the secret with `generateValue`. Auto-sync is off, though, so add it by hand rather than with a Manual Sync. A sync would also reset the API image to the one named in `render.yaml`.
- Changing the secret signs every admin out.

**2. Create the first admin, in the browser.**
1. On the same Environment page, add `TD_ADMIN_SETUP_CODE` with **Generate** (or any value of 16+ characters), then **Save and deploy**.
2. When the deploy is live, open `https://ticket-doctor.vercel.app/admin/setup`.
3. Paste the setup code (the eye or copy icon beside it in Render), choose a username and password, and you're signed in.

Setup only works while **no** admin account exists. After that it refuses even the right code, so a leaked code is useless. Delete `TD_ADMIN_SETUP_CODE` afterwards anyway.

**3. More admins:** go to `/admin` → **Admins**. There you can add an account, disable or enable one, and change your own password. Nobody can disable their own account, so someone can always sign in.

The CLI does the same from a terminal (for example, if every account is locked out). Run it with the database's **External** URL, read so it stays out of shell history:

```sh
read -rs TD_DATABASE_URL && export TD_DATABASE_URL   # paste the External URL, press Enter
cd backend && go run . admin create joseph            # or: docker run -it --rm -e TD_DATABASE_URL ghcr.io/late-night-crew/ticket-doctor-api:<tag> /app/ticketdoctor admin create joseph
unset TD_DATABASE_URL
```

`admin password`, `admin disable`, `admin enable` and `admin list` work the same way.

## Day to day

| Task | How |
|---|---|
| Release | Tag on `main` ([RELEASING.md](../RELEASING.md)); the Release workflow deploys it |
| Roll back | Actions → Release → Run workflow → the previous tag |
| Import now | Actions → Import → Run workflow |
| Check scores now | Actions → Scores → Run workflow (does nothing if no game is awaiting a result) |
| Logs | Render → `ticket-doctor-api` → Logs (JSON, one line per request) |
| Is it up? | `https://ticket-doctor.vercel.app/api/health` shows the running version |
| Visitors | Vercel → project → Analytics |
| Enter a missing result | `/admin` → Results (the next import replaces it if its file has the game). Usually unnecessary now: score checks fill results in within about 30 minutes |
| Free hours | All free web services in the workspace share 750 hours a month (sleeping ones use none). If they run out, Render suspends them until the 1st |
