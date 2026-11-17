# Parlamentum Cup

World Cup site for Parlamentum players — live text matches, admin-made player accounts, and a player desk with nation tags and chat.

## What it does

- **Home (`/`)**: watch live matches; enter a player code (checked live on the server, not stored in the browser). Signed-in players are sent to `/player`.
- **Player desk (`/player`)**: nation tag + color, cup chat, live matches. If an admin deletes the account, the player is signed out within seconds.
- **Admin (`/admin`)**: not linked in the UI — username + `ADMIN_DOOR_CODE` (bootstrap admin: `Supertallgamer`). Create/edit/delete player accounts (username, code, country, palette color), run matches, manage admins.

## Run locally

```bash
cp .env.example .env.local
npm install
env -u DATABASE_URL npm run dev
```

Dev server: [http://127.0.0.1:3847](http://127.0.0.1:3847)

Set `ADMIN_DOOR_CODE` in `.env.local` (see `.env.example`). Without `DATABASE_URL`, data uses in-memory PGlite (fine for local testing; resets when the process stops). On Vercel, set `ADMIN_DOOR_CODE` and a Postgres `DATABASE_URL` (Neon).

## Build

```bash
npm run build
```
