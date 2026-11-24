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
- **Register (`/register`)**: claim a country (presidents only), then message **Supertallgamer** on Parlamentum (Goiás, Brazil).
- **President desk (`/president`)**: sign in with a president code (stays signed in). Manage starting XI + bench (max 3), watch live matches. Roster moves lock while your country is playing.
- **Player desk (`/player`)**: nation tag + color, cup chat, **match terminal** (choices when it’s your spot).
- **Admin (`/admin`)**: username + `ADMIN_DOOR_CODE`. Accept registrations with a president code (visible to all admins), manage players/matches.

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
