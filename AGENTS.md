# Agent instructions — cloud session

## Discord bot (PC)

Cup Discord tickets run from the human’s PC for now (`npm run bot:pc`), not Vercel. Do not point Interactions Endpoint URL at parlamentum-cup.vercel.app while it is disabled. Clear that URL in the Discord Developer Portal so Gateway delivery works.

## Parlamentum shifts (priority)

Operate the Supertallgamer Parlamentum account via the game agent at `/tmp/Parlamentum` (Bearer API, cloud tmux).

1. **Flight** — if `activeFlight` is set, wait for landing. Do not apply or work mid-air.
2. **Rome job** — once region is `it-rome`, join **EVIL IRON INC** (`companyId` `cmwl018kg01bu13vk5mlkltqb`). Config: `/tmp/Parlamentum/agent/config.yaml` → `work.target_*`.
3. **Full-bar work** — when employed and energy is full / near-full (≥85% of `energyMax`), run work shifts. Loop: `python3 -u agent/loops/main.py` via `./scripts/start.sh`.
4. **If Evil cannot pay** (`COMPANY_CANNOT_PAY`) — fall back to a funded open seat, work the bar, re-join Evil next tick.
5. **Token** — `PARLAMENTUM_TOKEN` or `/tmp/Parlamentum/agent/config.local.yaml`. Refresh from `/api/me` `refreshedToken` when calls 403.
6. **Do not** publish press articles unless the human asks. Do not rotate work permits for wage scanning unless asked.

```bash
cd /tmp/Parlamentum && ./scripts/start.sh
./scripts/status.sh
```

Full game rules: `/tmp/Parlamentum/AGENTS.md`.
