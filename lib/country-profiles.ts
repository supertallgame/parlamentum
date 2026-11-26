/**
 * Public showcase copy for Cup nations.
 * Enlisted nations should always have a profile here.
 */

export type CountryProfile = {
  name: string;
  slug: string;
  tagline: string;
  summary: string;
  about: string;
  region: string;
  style: string;
};

function slugify(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Profiles keyed by exact Cup / president country name. */
export const COUNTRY_PROFILES: CountryProfile[] = [
  {
    name: "Great Republic of Delaware",
    slug: "great-republic-of-delaware",
    tagline: "Small state, sharp edges",
    summary:
      "A compact Atlantic republic that punches above its size — disciplined midfield, navy kits, and a president who treats every Cup fixture like a border dispute.",
    about:
      "The Great Republic of Delaware entered the Parlamentum Cup as an early volunteer nation. Their football identity is built on compact shape, quick transitions, and stubborn defending. Expect tight lines, few wasted passes, and a squad that knows every inch of the pitch by role.",
    region: "Mid-Atlantic",
    style: "Compact · Counter · Set pieces",
  },
  {
    name: "Greenland",
    slug: "greenland",
    tagline: "Ice-cool under pressure",
    summary:
      "Cyan shirts from the far north. Greenland play patient football — long spells of control, aerial strength, and a calm tempo that freezes rushed opponents.",
    about:
      "Greenland’s Cup project is built around physical midfielders and a high defensive line when the moment is right. They enlist for the long haul: organized, hard to break down, and dangerous when crosses find the box. Their color on the board is cyan so you never miss them in the terminal.",
    region: "Arctic North",
    style: "Patient · Aerial · Physical",
  },
  {
    name: "The Republic Of Northern Mexico",
    slug: "the-republic-of-northern-mexico",
    tagline: "Gold kits, open frontiers",
    summary:
      "A desert republic with gold on the sleeves — wide attackers, high press when ahead, and a Cup desk that treats every match as a statement.",
    about:
      "The Republic Of Northern Mexico brings frontier energy to the Cup: fast wings, direct vertical play, and a roster that thrives when matches open up. Their gold nation color marks them on the board and in chat. Expect ambition in attack and a president keen to fill every field slot.",
    region: "Northern Mexico",
    style: "Wide · Vertical · High tempo",
  },
  {
    name: "Santa Catarina",
    slug: "santa-catarina",
    tagline: "Southern coast, technical football",
    summary:
      "Santa Catarina join the Cup with orange kits and a technical brand — short combinations, clever movement between the lines, and a coastal confidence.",
    about:
      "Santa Catarina is the newest enlisted Cup nation. Their football leans on close control and midfield triangles rather than pure power. Watch for link-up play into the final third and a squad that grows as the president fills positions. Orange on the legend means Santa Catarina is on the pitch.",
    region: "Southern Brazil",
    style: "Technical · Combinations · Between the lines",
  },
];

const BY_NAME = new Map(
  COUNTRY_PROFILES.map((p) => [p.name.toLowerCase(), p]),
);
const BY_SLUG = new Map(COUNTRY_PROFILES.map((p) => [p.slug, p]));

export function countrySlug(name: string): string {
  const known = BY_NAME.get(name.trim().toLowerCase());
  return known?.slug ?? slugify(name);
}

export function profileForCountry(name: string): CountryProfile {
  const key = name.trim().toLowerCase();
  const known = BY_NAME.get(key);
  if (known) return known;
  return {
    name: name.trim(),
    slug: slugify(name),
    tagline: "Cup nation",
    summary: `${name.trim()} has enlisted in the Parlamentum Cup. Open the nation page for squad, stats, and recent results.`,
    about: `${name.trim()} is an enlisted Cup country. Presidents build the XI, admins set player cards, and every public match shows on the board in this nation’s color.`,
    region: "Parlamentum",
    style: "TBD",
  };
}

export function profileBySlug(slug: string): CountryProfile | null {
  const key = slug.trim().toLowerCase();
  return BY_SLUG.get(key) ?? null;
}

export function resolveCountryNameFromSlug(
  slug: string,
  enlistedNames: string[],
): string | null {
  const byProfile = profileBySlug(slug);
  if (byProfile) {
    const match = enlistedNames.find(
      (n) => n.toLowerCase() === byProfile.name.toLowerCase(),
    );
    return match ?? byProfile.name;
  }
  const want = slug.trim().toLowerCase();
  for (const name of enlistedNames) {
    if (countrySlug(name) === want) return name;
  }
  return null;
}
