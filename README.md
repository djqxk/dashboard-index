# Index Hub Dashboard Backend

Serves the dashboard website and stores the latest report from IndexHub.lua.

## Run it

```
npm install
DASHBOARD_TOKENS=your-secret-token-here node server.js
```

Visit `http://localhost:3000` locally to confirm it's up. For the Roblox executor to reach it,
the device running the game needs to hit this server over the internet, so for real use you'll
deploy it somewhere public (any Node host works: Render, Railway, Fly.io, a VPS, or a tunnel like
ngrok pointed at your own machine) and use that public HTTPS URL, not `localhost`.

`DASHBOARD_TOKENS` is a comma-separated allow-list of tokens. Leave it unset only for local
testing — with it unset, any token is accepted.

## Endpoints

- `POST /api/report` — the script posts `{ toggles, biomes, rarest, startedAt }` here. Responds
  with `{ toggles: <desired overrides> }`.
- `GET /api/state` — the website reads the latest report plus any pending desired toggles.
- `POST /api/toggle` — the website posts `{ key, value }` here when you flip a switch.

All three need `Authorization: Bearer <token>`. Data lives in `data.json`, created on first use.
