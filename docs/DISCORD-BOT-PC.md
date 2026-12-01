# Run the Cup Discord bot on your PC

While Vercel is paused, host the ticket bot on your machine with Discord Gateway (no ngrok / no public URL).

## One-time setup

1. Clone/pull this repo and install deps:

```bash
npm install
```

2. Add to `.env.local`:

```bash
DISCORD_BOT_TOKEN=your_bot_token_here
ADMIN_DOOR_CODE=your_admin_code
```

Optional: `DATABASE_URL` if you want referrals/tickets against the same Postgres as production. Without it, the bot uses local PGlite (fine for tickets that only hit Discord APIs; referral DB state won’t match production).

3. **Clear the Interactions Endpoint URL**

   - Open [Discord Developer Portal](https://discord.com/developers/applications)
   - Select the Cup bot application
   - **General Information** → **Interactions Endpoint URL** → delete the Vercel URL → **Save Changes**

   If that field still points at `parlamentum-cup.vercel.app`, Discord keeps posting clicks there (402) and your PC bot never sees them.

## Start

```bash
npm run bot:pc
```

Leave the window open. You should see:

```text
Cup Discord bot online as …
```

Referral invite scanning runs every 5 minutes.

On ready (and every 10 minutes) the bot also refreshes a top-pinned **Server Stats** category with voice channels named `Members: N` and `Online: N`. They stay **visible to everyone** (View allowed) but Connect is denied for @everyone and every role so members see Discord’s lock icon and cannot join. Joins are kicked. Server Administrators bypass channel perms in Discord (they may still see a speaker / join until kicked). The bot needs **Manage Channels** + **Move Members** (or Administrator).

## Stop / restart

`Ctrl+C` stops it. Start again with `npm run bot:pc`.

Optional (Windows/macOS/Linux): wrap with [pm2](https://pm2.keymetrics.io/) so it restarts if it crashes:

```bash
npx pm2 start npm --name cup-discord -- run bot:pc
```
