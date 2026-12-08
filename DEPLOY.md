# Deploy to Fly.io (one machine; SQLite lives on a volume)

Prereq: install flyctl and run `fly auth login`.

1. Edit `fly.toml`: pick a unique `app` name, and set BASE_URL (`https://<app>.fly.dev`), LEAGUE, CONTACT_EMAIL.
2. Create the app and volume (the volume must be in the same region as primary_region):
       fly apps create <app>
       fly volumes create grail_data --size 1 --region iad --app <app>
3. Register a CONFIDENTIAL OAuth client at https://www.pathofexile.com/my-account/applications
   with redirect URI `https://<app>.fly.dev/auth/callback`.
4. Set secrets:
       fly secrets set GGG_CLIENT_ID=... GGG_CLIENT_SECRET=... ADMIN_TOKEN=$(openssl rand -hex 24) --app <app>
5. Build the catalog locally first (`npm run import-catalog -- trade ...`), then deploy:
       fly deploy --ha=false
   Keep a single machine: SQLite on a volume can't be shared between machines.
6. Share `https://<app>.fly.dev` with players. Redeploy to ship a new catalog; overrides live in the database and survive redeploys.

Back up the DB occasionally: `fly ssh sftp get /data/grail.sqlite`.
