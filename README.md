# geolocation-test

Monorepo:

- `web/` — Vite + React (Node 26, pnpm 12) + TS + Tailwind. Button grabs browser geolocation, shows it on the page, plots it on a Singapore-only OneMap (Leaflet), POSTs `{lat, lon, accuracy, timestamp}` to `$VITE_API_URL/location` (default `http://localhost:8080`). Deployed to GitHub Pages via `.github/workflows/deploy-web.yml`. Set repo variable `VITE_API_URL` to point at the hosted endpoint.
- `docs/` — [mobile location pitfalls](docs/mobile-location-pitfalls.md) (iPhone/Android, web vs native, continuous sharing).
- `server/` — Go `net/http` endpoint `POST /location`, logs raw WGS84 lat/lon/accuracy losslessly with a timestamp. Rejects points outside Singapore. `cd server && go run .` (`PORT` env, default 8080).
