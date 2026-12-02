// Achievement point rewards, which the API doesn't publish; this is the wiki's table ("Achievement point
// rewards") reduced to its rules, which hold for all 121 rows. The first reward comes at 100 AP, then one at every
// multiple of 500 up to 60,000. The chest is set by the largest multiple a threshold is of: 5,000 Massive (with
// 400 gems and a title), 2,500 Heavy, 1,000 Large, otherwise plain. Laurels follow the chest; gold does too, halved
// up to 5,000. Some thresholds also offer a choice of skin. tests/hunt/rewards.test.ts pins rows against the wiki.

export type Chest = "Massive" | "Heavy" | "Large" | "Plain";
/** One weapon skin from a set, or one of two armor pieces (Radiant or Hellfire). */
export type Skin = { weapons: "Zenith" | "Pinnacle" } | { armor: string };
export type Reward = {
  ap: number;
  chest: Chest;
  laurels: number;
  gold: number;
  gems: number;
  title: string | null;
  skin: Skin | null;
};
/** Which thresholds count as the next goal: any reward, a Heavy chest or better, or a title. */
export type Goal = "any" | "heavy" | "title";

export const FIRST_REWARD = 100;
export const REWARD_STEP = 500;
export const LAST_REWARD = 60_000;

const TITLES = [
  "Respected",
  "Acclaimed",
  "Heralded",
  "Masterful",
  "Illustrious",
  "Wondrous",
  "Exalted",
  "Furious",
  "Unstoppable",
  "Ascended",
  "Insatiable",
  "Uncontrollable",
];

const LAURELS: Record<Chest, number> = { Plain: 1, Large: 2, Heavy: 5, Massive: 10 };

/** Radiant or Hellfire armor, offered where these fall; Zenith weapon skins every other 1,000 up to 28,000. */
const ARMOR: Record<number, string> = {
  3000: "Vambraces",
  6000: "Mantle",
  9000: "Warhelm",
  12000: "Vambraces",
  15000: "Mantle",
  18000: "Warhelm",
  21000: "Greaves",
  24000: "Greaves",
  27000: "Legs",
  30000: "Chestpiece",
  33000: "Legs",
  36000: "Chestpiece",
  39000: "Backguard",
  42000: "Backguard",
};
const PINNACLE = new Set([
  29000, 31000, 32000, 34000, 35000, 37000, 38000, 40000, 41000, 43000, 44000, 46000, 47000, 49000, 50000, 52000, 53000,
  55000, 56000,
]);

const isThreshold = (ap: number) => ap === FIRST_REWARD || (ap > 0 && ap <= LAST_REWARD && ap % REWARD_STEP === 0);

/** Every threshold above `from`, in order. */
function* thresholds(from = 0) {
  if (from < FIRST_REWARD) yield FIRST_REWARD;
  for (
    let ap = Math.floor(Math.max(from, 0) / REWARD_STEP) * REWARD_STEP + REWARD_STEP;
    ap <= LAST_REWARD;
    ap += REWARD_STEP
  )
    yield ap;
}

function chest(ap: number): Chest {
  if (ap % 5000 === 0) return "Massive";
  if (ap % 2500 === 0) return "Heavy";
  return ap % 1000 === 0 ? "Large" : "Plain";
}

function gold(ap: number, c: Chest): number {
  if (c === "Heavy") return 5;
  const full = c === "Massive" ? 30 : 2;
  return ap <= 5000 ? full / 2 : full;
}

function skin(ap: number): Skin | null {
  if (ARMOR[ap]) return { armor: ARMOR[ap] };
  if (ap % 1000 === 0 && ap <= 28000) return { weapons: "Zenith" };
  return PINNACLE.has(ap) ? { weapons: "Pinnacle" } : null;
}

export function rewardAt(ap: number): Reward | null {
  if (!isThreshold(ap)) return null;
  const c = chest(ap);
  const massive = c === "Massive";
  return {
    ap,
    chest: c,
    laurels: LAURELS[c],
    gold: gold(ap, c),
    gems: massive ? 400 : 0,
    title: massive ? `${TITLES[ap / 5000 - 1]} Achiever` : null,
    skin: skin(ap),
  };
}

const fits = (r: Reward, goal: Goal) =>
  goal === "any" || (goal === "heavy" ? r.chest === "Heavy" || r.chest === "Massive" : r.title !== null);

/** The next `count` rewards above a total that meet the goal. */
export function rewardsAfter(total: number, count: number, goal: Goal = "any"): Reward[] {
  const out: Reward[] = [];
  for (const ap of thresholds(total)) {
    const r = rewardAt(ap)!;
    if (fits(r, goal)) out.push(r);
    if (out.length === count) break;
  }
  return out;
}

/**
 * Where a progress bar toward a threshold starts: the one before it of the same size (5,000 back from a title,
 * 2,500 from a Heavy chest, 500 otherwise). It depends only on the target, so a threshold reached by picking one
 * goal shows the same bar as when reached by picking another.
 */
export function tierStart(ap: number): number {
  const step = ap % 5000 === 0 ? 5000 : ap % 2500 === 0 ? 2500 : REWARD_STEP;
  return Math.max(0, ap - step);
}
