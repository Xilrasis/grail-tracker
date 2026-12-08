# League Grail Tracker (PoE1 private league)

Polls each opted-in player's league stash tabs and characters through GGG's official OAuth API,
and shows a grail page (all uniques, owned/missing, every location of every copy).

## Try it locally with fake data (no GGG account needed)
    npm install
    npm run mock          # http://127.0.0.1:3000  (3 fake players: Alice, Bob, Cara)

## Real setup
1. Register an app at https://www.pathofexile.com/my-account/applications
   - Local test: PUBLIC client, redirect URI `http://127.0.0.1:3000/auth/callback`
   - Hosted: CONFIDENTIAL client, HTTPS redirect URI `https://YOUR-DOMAIN/auth/callback`, set GGG_CLIENT_SECRET
2. `cp .env.example .env` and fill in GGG_CLIENT_ID, CONTACT_EMAIL, LEAGUE (exact name incl. "(PLxxxxx)"), ADMIN_TOKEN, BASE_URL.
3. `npm start`. Each player clicks "Connect your PoE account" once. Refresh tokens last 90 days, so players re-connect about quarterly.
4. Build the real catalog: `npm run import-catalog -- trade --retired data/retired.txt`
   (retired.txt = one unique name per line to drop). Review `data/catalog.json` before trusting it.

Hosting: see DEPLOY.md (Dockerfile + fly.toml included).

## Overrides (include/exclude when the catalog is wrong)
    curl -X POST $URL/api/admin/overrides -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
      -d '{"item_name":"Tabula Rasa","mode":"exclude","note":"not droppable"}'
    # mode "include" adds an item (give item_class); DELETE /api/admin/overrides/<name> reverts it. POST /api/admin/sync forces a poll.
The footer lists uniques players own that aren't in the catalog, which is your cue to add an include.

## Known gaps
- Missing items show a "?" tile: icons are learned from items players actually own. Add icon URLs to the catalog to fix.
- Needs Node >= 22.13 (uses built-in node:sqlite).
- Unidentified uniques have no name in the API and are not counted until identified.
- The OAuth and GGG API paths are written from GGG's docs but untested against the live API; first real run may need small fixes.

## License
MIT, see LICENSE. Not affiliated with Grinding Gear Games.
