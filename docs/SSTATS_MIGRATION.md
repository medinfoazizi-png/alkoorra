# SStats migration notes

The football data service now uses SStats exclusively at `https://api.sstats.net`.

## Documented endpoints wired into the app

- `GET /Ls/List`: fixtures by `Date`, live fixtures by `Live=true`, season fixtures by `SeasonId`, and team fixtures by `Team`.
- `GET /Ls/Leagues` and `GET /Ls/Seasons`: remote competition and season lookup. SStats IDs are resolved from the SStats catalogs by competition name; app-local numeric IDs are not sent upstream.
- `GET /Ls/GameInfo`: match information, events, and team statistics.
- `GET /Ls/GameLineups`: confirmed lineups and player participation.
- `GET /Ls/Standings`: season standings.
- `GET /Ls/Teams` and `GET /Ls/Players`: team/player catalog and search.
- `GET /Ls/PlayerInfo`: player profile and career rows.

## Credentials and rate limits

`SSTATS_API_KEY` is optional in this implementation and, when configured, is sent as the documented `apikey` query parameter. Keep it server-side; do not use a `NEXT_PUBLIC_` variable. SStats public endpoints may have IP-based or account-based limits; the app caches successful responses in each worker isolate.

## Known SStats coverage gaps

The supplied SStats OpenAPI document does not define a league top-scorers endpoint. Therefore the top-scorers section deliberately returns an empty list with an explicit unavailable status instead of fabricating values. Player recent-match lists and some profile fields (for example height, preferred foot, and minutes played) are also not available from the wired SStats profile response and are left empty/unknown. These gaps need a supported SStats endpoint or a separate verified data source to be filled.

The app has been adapted to the documented SStats response model, but live upstream connectivity and production build could not be run in this environment because project dependencies were not installed and package installation timed out. Verify the app against the actual SStats account and Cloudflare deployment before switching production traffic.
