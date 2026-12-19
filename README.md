# IPL Auction Simulator — Public Multiplayer Edition 🏏

A deploy-ready, full real-multiplayer IPL mock auction web app. One Node.js
service serves the frontend, REST API and Socket.IO realtime sync, so it
deploys cleanly to Render/Railway (or any Docker host) and gives you a public
internet link friends can join from anywhere.

**Deploy karna hai?** → [DEPLOYMENT.md](./DEPLOYMENT.md) (simple Hinglish steps)

## Quick start (local)

```bash
npm install
npm start          # http://localhost:3000
npm test           # end-to-end smoke test (boots server, drives real clients)
```

## Features

- **10 IPL teams** (CSK, MI, RCB, KKR, RR, SRH, DC, PBKS, GT, LSG), **₹150 Cr purse** each
- **354 players** referencing IPL 2025/2026 auction pools; searchable/filterable/sortable
  player database; expandable profiles (role, nationality/flag, base price, rating,
  batting + bowling stat sections)
- **Honest stats:** real batting/bowling numbers are never fabricated — profiles show
  placeholders until the host imports CSV/JSON stats with source + date
  (licensed `photoUrl` supported; default visuals are original illustrated cards)
- **Multiplayer rooms:** private room code + invite link (`?room=CODE`) + spectate link
  (`&spectate=1`), up to 10 owners + spectators (20 total), native share sheet + copy fallbacks
- **Empty-teams-sit-out:** 8 owners = 8-team auction, no AI in empty teams, their stars
  enter the pool. Optional AI-fill, and solo mode vs 9 AI teams with distinct bidding
- **Flow:** 5-minute trading window (player-for-player + cash, accept/reject, AI responses)
  → max 2 retentions @ ₹5 Cr → full auction with **no accelerated round** (every player
  gets a lot) → unsold recall round (each owner nominates 5 names)
- **RTM cards:** host-configurable allocation/timer/final-raise rule; default
  retention-based grant (retain 2 = 1 card, retain 1 = 2 cards, retain 0 = 3);
  workflow USE RTM → highest bidder final raise → MATCH/DECLINE; former-team only,
  purse/squad/overseas validation, card deducted only on successful match, AI RTM,
  RTM history in results
- **Big bid timer:** host-selectable 3/5/8/12/14/18/20/25/30 seconds, full reset after
  every bid, synced to owners + spectators; bid/pass/jump/custom bids, bid history,
  auctioneer feed
- **SOLD celebration:** original synthesized per-team themes, confetti, team colours,
  mute/skip — only after server-confirmed final purchase, never for unsold
- **Squad dashboard** (role filters, purse, overseas count, RTM cards) and **results**
  (sold/unsold, team spending, most expensive, best value, RTM history,
  downloadable/copyable squad summary)
- **Server-authoritative:** all bids/RTM/trades validated on the server; participant
  secrets are hashed and never sent in room state; duplicate/low bids rejected;
  reconnect/refresh recovery via stored secret; rate limiting; health endpoint

## Architecture

```
public/          Vanilla JS frontend (no build step), mobile-first dark UI
src/server.js    Express + Socket.IO, REST mirror API, game engine, AI, timers
src/data.js      Teams + 354-player pool (original ratings/artwork data)
test/smoke.mjs   End-to-end test driving real HTTP + Socket.IO clients
```

- **Persistence:** set `DATABASE_URL` (PostgreSQL) and room snapshots are saved/restored
  across restarts. Without it, state is in-memory: it survives refresh/reconnect while
  the instance runs, but not a restart. See `.env.example`.
- **Scaling note:** run **one** instance. Socket.IO rooms and game state live in that
  process (Postgres is snapshot persistence, not multi-instance coordination).
  20 people/room is comfortably within one small instance.
- Avoid serverless (Vercel functions) for this app — websockets need a long-lived server.

## Deployment

- **Render (recommended):** `render.yaml` included. Build `npm ci --omit=dev`,
  start `npm start`, health check `/health`.
- **Railway:** `railway.json` included (Nixpacks, `npm start`, `/health`).
- **Docker:** `docker build -t ipl-auction . && docker run -p 3000:3000 ipl-auction`

Full owner-friendly steps: [DEPLOYMENT.md](./DEPLOYMENT.md)

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `PORT` | No | Set automatically by Render/Railway; defaults to 3000 |
| `DATABASE_URL` | No | PostgreSQL connection string for restart-proof rooms |
| `NODE_ENV` | No | Set to `production` when deployed |
| `PGSSL` | No | Set `disable` only for local Postgres without SSL |

## Honest limitations

- Player cards are original illustrated artwork, not real photographs, and team
  celebration themes are original synthesized tunes — no official logos/photos/songs.
  Hosts may import licensed photo URLs and real stats (with source + date).
- Player ratings/base prices are simulator values; ages and batting/bowling styles
  show as placeholders until imported.
- AI teams respond to trade proposals and make AI↔AI trades; they don't initiate
  proposals to human owners.
- Free hosting tiers sleep when idle (cold start on first visit) — see DEPLOYMENT.md.
