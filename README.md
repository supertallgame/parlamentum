# Parlamentum Cup

World Cup site for Parlamentum players — terminal football matches, admin-made player accounts, and a player desk with nation tags and chat.

## Terminal match mechanic

- Clock: **2 real seconds = 1 game minute** → a 90' match lasts **180 seconds**.
- Each player has a **fixed field spot** (GK, backs, mids, wings, ST). Empty seats are bots.
- The **match terminal** shows the clock, score, possession, and a live feed. Everyone sees who picked A/B/C/D.
- Events fire every ~7–11'; a tagged position chooses:
  - **Build-up** — A short pass (~78%), B long ball (~52%), C dribble (~60%), D safe recycle (~92%).
  - **Shot** — A/B/C = left / middle / right; D = lay it off.
  - **Keeper** — A/B/C dive L/M/R. If the dive **≠** the shot lane, it’s a goal.
- Balance target: football scores (~0–3 a side), not basketball. Offline sim averages ~1.8 goals/match.

## What it does

- **Home (`/`)**: watch live matches; **Register** button → `/register`; enter a player code to open the desk.
- **Register (`/register`)**: claim a country with your Parlamentum username, then message **Supertallgamer** on Parlamentum (search in **Goiás, Brazil**) to get a code.
- **Player desk (`/player`)**: nation tag + color, cup chat, **match terminal** (choices when it’s your spot). If an admin deletes the account, the player is signed out within seconds.
- **Admin (`/admin`)**: not linked in the UI — username + `ADMIN_DOOR_CODE` (bootstrap admin: `Supertallgamer`). Review country registrations, create/edit players, start/stop matches, manage admins.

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
