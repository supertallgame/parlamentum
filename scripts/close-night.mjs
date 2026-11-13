import { writeFileSync } from "node:fs";
import { closeTheNight, streakLedger, xpForLevel } from "../lib/night.ts";

const night = closeTheNight();
const streaks = streakLedger(night.rows);
const summary = {
  level: night.final.level,
  gold: night.final.gold,
  steps: night.steps,
  streaks: streaks.length,
  earned: night.earned,
  spent: night.spent,
  lowestAfterFloor: night.lowestAfterFloor,
  xpTo20: xpForLevel(20),
};
console.log(JSON.stringify(summary, null, 2));
writeFileSync(
  new URL("../lib/closed-night.json", import.meta.url),
  JSON.stringify(night),
);
