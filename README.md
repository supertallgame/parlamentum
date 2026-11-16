# Parlamentum Cup

Text-based World Cup site for Parlamentum players.

## What it does

- **Home (`/`)**: watch live text matches; apply as a player with your username
- **Team (`/team`)**: not linked in the UI — open the URL, enter admin invite code, pick country (long-lived cloud cookie)
- **Admin (`/admin`)**: not linked in the UI — username + door code `7043` (bootstrap admin: `Supertallgamer`)

Admins accept applications (get invite codes to give players), see teams by country, create/start/stop/advance matches, and manage other admins.

## Run locally

```bash
npm install
env -u DATABASE_URL npm run dev
```

Dev server: [http://127.0.0.1:3847](http://127.0.0.1:3847)

Without `DATABASE_URL`, data uses in-memory PGlite (fine for local testing; resets when the process stops). Published Cursor apps get Postgres via `cursor-app.json`.

## Build

```bash
npm run build
```
