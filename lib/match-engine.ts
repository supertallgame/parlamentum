const ATTACK = [
  "{team} push down the right flank.",
  "{team} win the ball in midfield and surge forward.",
  "A long ball over the top for {team}.",
  "{team} work a short corner into the box.",
  "Counterattack! {team} break with numbers.",
];

const CHANCE = [
  "Chance! Shot from the edge — just wide for {team}.",
  "{team} force a diving save.",
  "Header from the set piece — over the bar for {team}.",
  "One-on-one… the keeper stands tall against {team}.",
  "Cross whipped in — {team} can't get the finishing touch.",
];

const GOAL = [
  "GOAL! {team} find the net!",
  "GOAL! Clinical finish for {team}!",
  "GOAL! The crowd erupts — {team} score!",
  "GOAL! Tap-in after the rebound for {team}!",
];

const DEFENSE = [
  "{team} sit deep and clear their lines.",
  "Strong tackle. {team} reset possession.",
  "{team} close the channels and force a throw-in.",
];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

export function nextMatchBeat(opts: {
  minute: number;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
}): {
  minute: number;
  body: string;
  homeScore: number;
  awayScore: number;
  finished: boolean;
} {
  const minute = Math.min(90, opts.minute + 1 + Math.floor(Math.random() * 3));
  const attackingHome = Math.random() < 0.5;
  const team = attackingHome ? opts.home : opts.away;
  let homeScore = opts.homeScore;
  let awayScore = opts.awayScore;

  const roll = Math.random();
  let body: string;
  if (roll < 0.12) {
    body = pick(GOAL).replaceAll("{team}", team);
    if (attackingHome) homeScore += 1;
    else awayScore += 1;
  } else if (roll < 0.4) {
    body = pick(CHANCE).replaceAll("{team}", team);
  } else if (roll < 0.7) {
    body = pick(ATTACK).replaceAll("{team}", team);
  } else {
    body = pick(DEFENSE).replaceAll("{team}", team);
  }

  if (minute >= 90) {
    body += ` Full time: ${opts.home} ${homeScore}–${awayScore} ${opts.away}.`;
    return { minute: 90, body, homeScore, awayScore, finished: true };
  }

  body = `${minute}' ${body}`;
  return { minute, body, homeScore, awayScore, finished: false };
}
