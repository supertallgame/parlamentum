# Agent instructions — cloud session

## Discord bot (PC)

Cup Discord tickets run from the human’s PC for now (`npm run bot:pc`), not Vercel. Do not point Interactions Endpoint URL at parlamentum-cup.vercel.app while it is disabled. Clear that URL in the Discord Developer Portal so Gateway delivery works.

## Parlamentum shifts — PAUSED

Do **not** start or resume the Supertallgamer Parlamentum game agent (`/tmp/Parlamentum`, `./scripts/start.sh`, Evil Inc work loop) unless the human explicitly asks to turn it back on.

Previously: Rome / EVIL IRON INC full-bar shifts via `python3 -u agent/loops/main.py`. That runner is stopped for now.
