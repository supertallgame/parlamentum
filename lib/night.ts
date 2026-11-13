/** Gold already in the purse before tonight. */
export const HELD_GOLD = 1400;
/** Coin earned tonight, on top of the purse. Safe to spend. */
export const TONIGHT_GOLD = 50;
export const START_GOLD = HELD_GOLD + TONIGHT_GOLD;
/** The purse has to finish strictly above this. */
export const GOLD_FLOOR = 1400;
export const TARGET_LEVEL = 20;

export type Contract = {
  id: string;
  name: string;
  detail: string;
  minLevel: number;
  cost: number;
  payout: number;
  xp: number;
};

export const CONTRACTS: Contract[] = [
  {
    id: "errand",
    name: "Alley errand",
    detail: "A sealed note across two wards. Small coin, no questions.",
    minLevel: 1,
    cost: 0,
    payout: 18,
    xp: 5,
  },
  {
    id: "tally",
    name: "Dock tally",
    detail: "Count the night crates before the tide covers the marks.",
    minLevel: 1,
    cost: 0,
    payout: 34,
    xp: 8,
  },
  {
    id: "stall",
    name: "Market close",
    detail: "Pack a stall and lock the till. The owner pays in full.",
    minLevel: 3,
    cost: 0,
    payout: 52,
    xp: 12,
  },
  {
    id: "watch",
    name: "Gate watch",
    detail: "Lamp oil comes out of the purse. The watch pays better.",
    minLevel: 4,
    cost: 10,
    payout: 78,
    xp: 16,
  },
  {
    id: "escort",
    name: "Lamp escort",
    detail: "Walk a jeweler home. A cloak costs less than a cut purse.",
    minLevel: 6,
    cost: 16,
    payout: 118,
    xp: 22,
  },
  {
    id: "scribe",
    name: "Night scribing",
    detail: "Copy manifests by oil light. Slow coin, sharp practice.",
    minLevel: 7,
    cost: 0,
    payout: 24,
    xp: 28,
  },
  {
    id: "drill",
    name: "Guild drill",
    detail: "Pay the yard. Leave with bruises and a faster hand.",
    minLevel: 5,
    cost: 90,
    payout: 0,
    xp: 110,
  },
  {
    id: "caravan",
    name: "Caravan bond",
    detail: "Ride a bonded wagon to the north gate and back.",
    minLevel: 9,
    cost: 24,
    payout: 186,
    xp: 30,
  },
  {
    id: "retainer",
    name: "Patron lesson",
    detail: "A house patron buys a hard evening of study.",
    minLevel: 12,
    cost: 140,
    payout: 16,
    xp: 210,
  },
  {
    id: "vault",
    name: "Vault audit",
    detail: "The counting house wants ranked hands on the books.",
    minLevel: 14,
    cost: 0,
    payout: 64,
    xp: 36,
  },
  {
    id: "charter",
    name: "Charter trial",
    detail: "Sit the city paper. It spends gold and returns rank.",
    minLevel: 15,
    cost: 220,
    payout: 0,
    xp: 340,
  },
  {
    id: "exam",
    name: "Rank examination",
    detail: "The last paper before the city calls you ranked.",
    minLevel: 18,
    cost: 260,
    payout: 30,
    xp: 460,
  },
];

export type Purse = {
  level: number;
  xp: number;
  gold: number;
};

export type LedgerRow = {
  step: number;
  contractId: string;
  name: string;
  levelBefore: number;
  levelAfter: number;
  goldBefore: number;
  goldAfter: number;
  xpGained: number;
  spent: number;
  earned: number;
  floorHeld: boolean;
};

export type ClosedNight = {
  startGold: number;
  floor: number;
  targetLevel: number;
  final: Purse;
  steps: number;
  earned: number;
  spent: number;
  lowestAfterFloor: number;
  rows: LedgerRow[];
};

export function xpToNext(level: number): number {
  if (level >= TARGET_LEVEL) return 0;
  return 25 * level;
}

export function xpForLevel(level: number): number {
  let total = 0;
  for (let current = 1; current < level; current += 1) {
    total += xpToNext(current);
  }
  return total;
}

export function freshPurse(): Purse {
  return { level: 1, xp: 0, gold: START_GOLD };
}

export function netGold(contract: Contract): number {
  return contract.payout - contract.cost;
}

export function applyContract(purse: Purse, contract: Contract): Purse {
  let level = purse.level;
  let xp = purse.xp + contract.xp;
  const gold = purse.gold - contract.cost + contract.payout;
  while (level < TARGET_LEVEL && xp >= xpToNext(level)) {
    xp -= xpToNext(level);
    level += 1;
  }
  if (level >= TARGET_LEVEL) xp = 0;
  return { level, xp, gold };
}

export function canTake(purse: Purse, contract: Contract): boolean {
  if (purse.level < contract.minLevel) return false;
  if (purse.gold < contract.cost) return false;
  if (purse.level >= TARGET_LEVEL) return false;
  const next = applyContract(purse, contract);
  if (next.gold <= GOLD_FLOOR) return false;
  return true;
}

export function blockReason(purse: Purse, contract: Contract): string | null {
  if (purse.level >= TARGET_LEVEL) return "Rank 20 is already closed.";
  if (purse.level < contract.minLevel) {
    return `Opens at rank ${contract.minLevel}.`;
  }
  if (purse.gold < contract.cost) return "The purse cannot cover the cost.";
  const next = applyContract(purse, contract);
  if (next.gold <= GOLD_FLOOR) {
    return `Would leave the purse at ${next.gold} gold. It has to stay above ${GOLD_FLOOR}.`;
  }
  return null;
}

function pickContract(purse: Purse): Contract {
  const legal = CONTRACTS.filter((contract) => canTake(purse, contract));
  if (legal.length === 0) {
    throw new Error(`No legal contract at rank ${purse.level} with ${purse.gold} gold.`);
  }
  const banking = purse.gold < GOLD_FLOOR;
  return legal.reduce((best, contract) => {
    if (banking) {
      const goldGap = netGold(contract) - netGold(best);
      if (goldGap !== 0) return goldGap > 0 ? contract : best;
      return contract.xp > best.xp ? contract : best;
    }
    const xpGap = contract.xp - best.xp;
    if (xpGap !== 0) return xpGap > 0 ? contract : best;
    return netGold(contract) > netGold(best) ? contract : best;
  });
}

export function closeTheNight(): ClosedNight {
  let purse = freshPurse();
  const rows: LedgerRow[] = [];
  let earned = 0;
  let spent = 0;
  let lowestAfterFloor = purse.gold;

  for (let step = 1; purse.level < TARGET_LEVEL; step += 1) {
    if (step > 5000) {
      throw new Error("The night did not close inside 5000 contracts.");
    }
    const contract = pickContract(purse);
    const next = applyContract(purse, contract);
    const floorHeld = next.gold > GOLD_FLOOR;
    lowestAfterFloor = Math.min(lowestAfterFloor, next.gold);
    rows.push({
      step,
      contractId: contract.id,
      name: contract.name,
      levelBefore: purse.level,
      levelAfter: next.level,
      goldBefore: purse.gold,
      goldAfter: next.gold,
      xpGained: contract.xp,
      spent: contract.cost,
      earned: contract.payout,
      floorHeld,
    });
    earned += contract.payout;
    spent += contract.cost;
    purse = next;
  }

  if (purse.gold <= GOLD_FLOOR) {
    throw new Error(`Closed at rank 20 with only ${purse.gold} gold.`);
  }
  if (lowestAfterFloor <= GOLD_FLOOR) {
    throw new Error(`Purse dipped to ${lowestAfterFloor}.`);
  }

  return {
    startGold: START_GOLD,
    floor: GOLD_FLOOR,
    targetLevel: TARGET_LEVEL,
    final: purse,
    steps: rows.length,
    earned,
    spent,
    lowestAfterFloor,
    rows,
  };
}

export type Streak = {
  contractId: string;
  name: string;
  count: number;
  fromStep: number;
  toStep: number;
  goldStart: number;
  goldEnd: number;
  levelStart: number;
  levelEnd: number;
  xp: number;
  spent: number;
  earned: number;
};

export function streakLedger(rows: LedgerRow[]): Streak[] {
  const streaks: Streak[] = [];
  for (const row of rows) {
    const last = streaks[streaks.length - 1];
    if (
      last &&
      last.contractId === row.contractId &&
      last.levelEnd === row.levelBefore
    ) {
      last.count += 1;
      last.toStep = row.step;
      last.goldEnd = row.goldAfter;
      last.levelEnd = row.levelAfter;
      last.xp += row.xpGained;
      last.spent += row.spent;
      last.earned += row.earned;
      continue;
    }
    streaks.push({
      contractId: row.contractId,
      name: row.name,
      count: 1,
      fromStep: row.step,
      toStep: row.step,
      goldStart: row.goldBefore,
      goldEnd: row.goldAfter,
      levelStart: row.levelBefore,
      levelEnd: row.levelAfter,
      xp: row.xpGained,
      spent: row.spent,
      earned: row.earned,
    });
  }
  return streaks;
}
