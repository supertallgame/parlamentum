# Parlamentum Cup

World Cup site for Parlamentum players — terminal football matches, admin-made player accounts, and a player desk with nation tags and chat.

## Terminal match mechanic

- Idle clock: **2 real seconds = 1 game minute**. The minute **freezes** while a human must choose (including the shot → keeper chain until both have acted).
- Each choice window is **10 real seconds**. Act early to move on; if both sides of a chance are done, the clock resumes.
- Timeout: field player **takes no action**; keeper **defaults to middle**.
- Each player has a **fixed field spot** (GK, backs, mids, wings, ST). Empty seats are bots.
- The **match terminal** shows the clock, score, possession, and a live feed. Everyone sees who picked A/B/C/D.
- Events fire every ~7–11'; a tagged position chooses:
  - **Build-up** — A short pass / B long ball / C dribble / D safe recycle (base rates tuned by player stats vs enemy XI overall; success clamped ~15–92%).
  - **Shot** — A/B/C = left / middle / right; D = lay it off (also rolls under pressure).
  - **Keeper** — A/B/C dive L/M/R. If the dive **≠** the shot lane, it’s a goal.
- **Player stats** from real Parlamentum **Strength / Education / Economy** (admin calculator on `/admin`): PAS=ECO, DRI=EDU, PHY=STR (clamp 1–99). Duals PAC/SHO/DEF use `sqrt(soft(A)×soft(B))` with `soft(x)=99·(1−e^(−x/100))` so one huge stat can’t solo a 99. Only admins edit; presidents and players can view.
- Balance target: football scores (~0–3 a side), not basketball. Offline sim averages ~1.8 goals/match.

## What it does

- **Home (`/`)**: watch live matches; **Nations** → `/countries`; **How does it work** → `/help`; **View players** → `/players`; **Credits** → `/credits`; **Register** → `/register`; enter a player code to open the desk.
- **Nations (`/countries`)**: public showcase of every enlisted country — short story, color, squad size, avg OVR, W–D–L. Open `/countries/[slug]` for full about text, starting XI, player cards, and recent matches.
- **Credits (`/credits`)**: Supertallgamer (developer / owner / founder / designer), Controlly (marketing system idea), Pronaldo_GOAT (stats system idea).
- **Players (`/players`)**: public roster browse + filters. Stats are **admin-only** (no pay-to-win upgrades).
- **Match room (`/match/[id]`)**: live terminal + pitch, public chat, and a **left ads rail**. Sponsors hit Advertise to open a saved admin chat (cookie `pwc_ad` — does not sign you out of player/admin). Early rate **180g / 180s** (**1g/s**, min **20g**, **20s = 20g**); at **10+ nations** scales to **270g / match** (**1.5g/s**, min **30g**, **20s = 30g**). Admin confirms payment (usually message **Supertallgamer** in Goiás, Brazil).
- **Register (`/register`)**: claim a country (presidents only), then message **Supertallgamer** on Parlamentum (Goiás, Brazil).
- **President desk (`/president`)**: sign in with a president code (stays signed in). Place nation players on field spots (list hides once everyone is placed); change spots before/after matches only — locked while your country is live. If the same username is also a player (e.g. devonfan), use **Switch to player**.
- **Player desk (`/player`)**: nation tag + color, cup chat, **match terminal** (choices when it’s your spot). If the same username is also a president, use **Switch to president**.
- **Admin (`/admin`)**: username + `ADMIN_DOOR_CODE`. Accept registrations; edit player stats; manage matches; answer **ad inquiries** and place live banners after payment.

## Run locally

```bash
cp .env.example .env.local
npm install
env -u DATABASE_URL npm run dev
```

Dev server: [http://127.0.0.1:3847](http://127.0.0.1:3847)

Set `ADMIN_DOOR_CODE` in `.env.local` (see `.env.example`). Without `DATABASE_URL`, data uses in-memory PGlite (fine for local testing; resets when the process stops). On Vercel, set `ADMIN_DOOR_CODE` and a Postgres `DATABASE_URL` (Neon).

## Discord bot on your PC (preferred for now)

Vercel hosting is paused — run the ticket bot from your PC via Discord Gateway (no public URL). Full steps: [`docs/DISCORD-BOT-PC.md`](docs/DISCORD-BOT-PC.md).

1. Put `DISCORD_BOT_TOKEN` in `.env.local`.
2. Discord Developer Portal → your application → **Interactions Endpoint URL** → **clear it** → Save.  
   If the old Vercel URL stays there, button clicks still go to the dead deploy.
3. Start the bot and leave the terminal open:

```bash
npm run bot:pc
```

Referral invite scanning runs every 5 minutes while the process is up.

## Build

```bash
npm run build
```
