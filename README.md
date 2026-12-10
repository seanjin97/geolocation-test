# geolocation-test

Monorepo:

- `web/` — Vite + React (Node 26, pnpm 12) + TS + Tailwind. Button grabs browser geolocation, shows it on the page, POSTs `{lat, lon, timestamp}` to `$VITE_API_URL/location` (default `http://localhost:8080`). Deployed to GitHub Pages via `.github/workflows/deploy-web.yml`. Set repo variable `VITE_API_URL` to point at the hosted endpoint.
- `server/` — Go `net/http` endpoint `POST /location`, logs lat/lon with timestamp. `cd server && go run .` (`PORT` env, default 8080).
