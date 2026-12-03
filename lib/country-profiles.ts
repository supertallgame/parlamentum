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
    name: "The Republic of Northern Islands",
    slug: "the-republic-of-northern-islands",
    tagline: "United Arctic under cyan",
    summary:
      "Cyan shirts from Greenland and Baffin, now one republic. The Republic of Northern Islands play patient football — aerial strength, long spells of control, and a calm tempo that freezes rushed opponents.",
    about:
      "Greenland and the Republic of Baffin Island united under Greenland’s president as The Republic of Northern Islands. Their Cup project stays physical in midfield, hard to break down, and dangerous when crosses find the box. Cyan marks the united northern side on the board.",
    region: "Arctic North",
    style: "Patient · Aerial · Physical",
  },
  {
    name: "Greenland",
    slug: "greenland",
    tagline: "United Arctic under cyan",
    summary:
      "Legacy Cup label for The Republic of Northern Islands — Greenland’s name before the Baffin union.",
    about:
      "Greenland enlisted first, then united with Baffin Island under the same president as The Republic of Northern Islands.",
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
    name: "Republica de Lebron",
    slug: "republica-de-lebron",
    tagline: "Southern coast, purple kits",
    summary:
      "Republica de Lebron (formerly Santa Catarina) join the Cup in violet — short combinations, clever movement between the lines, and coastal confidence under president devonfan.",
    about:
      "Republica de Lebron enlisted as Santa Catarina and later took their live in-game name. Technical midfield triangles and purple kits mark them on the board.",
    region: "Southern Brazil",
    style: "Technical · Combinations · Between the lines",
  },
  {
    name: "Santa Catarina",
    slug: "santa-catarina",
    tagline: "Southern coast, purple kits",
    summary:
      "Legacy Cup label for Republica de Lebron — same nation, same purple kits under president devonfan.",
    about:
      "Santa Catarina was the enlistment name before the in-game rename to Republica de Lebron.",
    region: "Southern Brazil",
    style: "Technical · Combinations · Between the lines",
  },
  {
    name: "República Zapatista de Chiapas",
    slug: "republica-zapatista-de-chiapas",
    tagline: "Red shirts, highland fire",
    summary:
      "Chiapas enter the Cup in red — pressing from the front, fearless wide play, and a highland grit that turns every duel into a statement.",
    about:
      "The República Zapatista de Chiapas brings intensity to the Parlamentum Cup. Their red nation color stays distinct from Republik Indonesia Timur’s orange and Republica de Lebron’s purple. Expect aggressive pressing, committed midfielders, and a president who wants the XI full.",
    region: "Southern Mexico",
    style: "Press · Wide · Intense",
  },
  {
    name: "Republik Indonesia Timur",
    slug: "republik-indonesia-timur",
    tagline: "Orange kits, eastern edge",
    summary:
      "Republik Indonesia Timur join the Cup in orange — wide bursts, island tempo, and a squad built to look nothing like Chiapas’s red on the board.",
    about:
      "Republik Indonesia Timur enlisted under president PAP_Nachumi. Orange marks them clearly next to Chiapas’s red so kits never blur in chat or on the terminal. Expect width, pace on the break, and a president filling the XI from the eastern archipelago.",
    region: "Eastern Indonesia",
    style: "Wide · Tempo · Counter",
  },
  {
    name: "Republic of Baffin Island",
    slug: "republic-of-baffin-island",
    tagline: "United Arctic under cyan",
    summary:
      "Absorbed into The Republic of Northern Islands — former Baffin Cup label, now one cyan northern republic under Greenland’s president.",
    about:
      "Republic of Baffin Island enlisted separately, then united with Greenland as The Republic of Northern Islands.",
    region: "Arctic North",
    style: "Patient · Aerial · Physical",
  },
  {
    name: "Baffin Island",
    slug: "baffin-island",
    tagline: "United Arctic under cyan",
    summary:
      "Legacy Cup label absorbed into The Republic of Northern Islands.",
    about:
      "Baffin Island was the short enlistment label before Republic of Baffin Island, then the Arctic union under Greenland’s president.",
    region: "Arctic North",
    style: "Patient · Aerial · Physical",
  },
  {
    name: "Federation of Masraya",
    slug: "federation-of-masraya",
    tagline: "Amber federation, Malayan core",
    summary:
      "Federation of Masraya bring amber kits and a composed midfield — patient build-up from the peninsula, then sudden width when the press breaks.",
    about:
      "Federation of Masraya is the in-game Malayan federation on the Cup board. Amber keeps them distinct from Northern Islands’ cyan and Delaware’s navy. Expect structured possession and a deep squad as the president fills the XI.",
    region: "Malay Peninsula",
    style: "Possession · Width · Structured",
  },
  {
    name: "Pernambuco",
    slug: "pernambuco",
    tagline: "Lime kits, northeast coast",
    summary:
      "Pernambuco enter the Cup in lime — quick transitions from the Recife coast, tight midfield fights, and a desk that wants the XI filled fast.",
    about:
      "Pernambuco enlisted under president Hugh-man. Lime kits keep them clear of Northern Mexico’s gold on the board. Expect coastal pace, stubborn defending in the middle third, and a Northeast Brazilian identity that grows with every new Cup player.",
    region: "Northeast Brazil",
    style: "Transitions · Compact · Coastal pace",
  },
  {
    name: "República Federativa de Minas Gerais",
    slug: "republica-federativa-de-minas-gerais",
    tagline: "Indigo kits, highland steel",
    summary:
      "Minas Gerais join the Cup in indigo — solid midfield blocks, set-piece threat, and highland patience that waits for the right strike.",
    about:
      "The República Federativa de Minas Gerais enlisted under president Goldfisher. Indigo keeps them distinct from Pernambuco’s lime and Lebron’s purple. Expect disciplined shape, aerial duels, and a Cup project built like the interior: heavy when it needs to be, never flashy for its own sake.",
    region: "Southeast Brazil",
    style: "Solid · Set pieces · Highland patience",
  },
  {
    name: "REPÚBLICA DE MÁLAGA-CÁDIZ",
    slug: "republica-de-malaga-cadiz",
    tagline: "Rose kits, Andalusian coast",
    summary:
      "Málaga-Cádiz join the Cup in rose — Mediterranean tempo, tight coastal duels, and a southern Spanish identity under president Supreme_Leader_Hussein.",
    about:
      "The REPÚBLICA DE MÁLAGA-CÁDIZ enlisted under president Supreme_Leader_Hussein. Rose kits keep them clear of Northern Mexico’s gold on the board. Expect quick combinations along the flank, stubborn midfield fights, and an Andalusian Cup project that grows as the XI fills.",
    region: "Andalusia",
    style: "Coastal tempo · Combinations · Tight duels",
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

/** Prior Cup names that now resolve to a live enlisted nation. */
const SLUG_NAME_ALIASES: Record<string, string> = {
  greenland: "The Republic of Northern Islands",
  "baffin-island": "The Republic of Northern Islands",
  "republic-of-baffin-island": "The Republic of Northern Islands",
};

export function resolveCountryNameFromSlug(
  slug: string,
  enlistedNames: string[],
): string | null {
  const want = slug.trim().toLowerCase();
  const aliasTarget = SLUG_NAME_ALIASES[want];
  if (aliasTarget) {
    const hit = enlistedNames.find(
      (n) => n.toLowerCase() === aliasTarget.toLowerCase(),
    );
    if (hit) return hit;
  }

  const byProfile = profileBySlug(slug);
  if (byProfile) {
    const aliasOf = SLUG_NAME_ALIASES[byProfile.slug];
    if (aliasOf) {
      const hit = enlistedNames.find(
        (n) => n.toLowerCase() === aliasOf.toLowerCase(),
      );
      if (hit) return hit;
    }
    const match = enlistedNames.find(
      (n) => n.toLowerCase() === byProfile.name.toLowerCase(),
    );
    return match ?? byProfile.name;
  }
  for (const name of enlistedNames) {
    if (countrySlug(name) === want) return name;
  }
  return null;
}
