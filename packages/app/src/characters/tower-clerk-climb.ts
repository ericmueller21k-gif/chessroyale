/**
 * The Battle Tower clerk's two lines as a climb ends (Eric, Dec 20: "you appear right in front of the clerk guy, and he just says ... a
 * dynamic response ... if you got like to 22 floors, he'll say something like, wow, 22 floors, like nice job ... And then ... he'll say
 * something like come again anytime"). His others are in tower-banter.ts (CLERK_LINES; `clerkLine` picks one). Plain data and a pure picker: the town reads it
 * as you land in the lobby (Town.tsx `towerBack`, the lobby's scene tower-scene.ts). `{floor}` is the floor the climb ended on.
 * docs/decisions/2026-12-20-tower-climb-end.md.
 */
import { CLERK_LINES } from "./tower-banter.ts";

/** How far the climb got, for his first line: the top, a new best, then by the floor reached. */
export type ClimbTier = "top" | "best" | "low" | "mid" | "high" | "far";

/** His first line, by how far you got. Every line names the floor but the top's. */
export const CLERK_CLIMB_LINES: Record<ClimbTier, readonly string[]> = {
  /** Floor 1 to 3. */
  low: [
    "Floor {floor} this time. The first few floors are a lot to take in.",
    "You made it to floor {floor}. Next time you'll know what's coming.",
    "Floor {floor}! That's a start. Everybody climbs from the bottom once.",
    "Floor {floor}, huh? Those bosses don't go easy on anyone.",
  ],
  /** Floor 4 to 10. */
  mid: [
    "Floor {floor}! That's a solid climb.",
    "You made it all the way to floor {floor}. Not bad at all!",
    "Floor {floor}! You're getting the hang of this place.",
    "Up to floor {floor}! The bosses up there are no joke.",
  ],
  /** Floor 11 to 25. */
  high: [
    "Wow, floor {floor}! That's a real climb.",
    "Floor {floor}! Most climbers never get that high.",
    "You made it to floor {floor}? Nice job up there!",
    "Floor {floor}! I could hear the bosses grumbling from down here.",
  ],
  /** Floor 26 and up. */
  far: [
    "Floor {floor}? You're one of the best I've seen come through here.",
    "Floor {floor}! I had to look twice when the elevator came down.",
    "Wow, floor {floor}! The bosses are going to be talking about you.",
    "Floor {floor}! That's way up there. Incredible climbing.",
  ],
  /** A new best (before the floors' tiers). */
  best: [
    "Floor {floor}, and that's your best climb yet! Nice job!",
    "A new best! You made it to floor {floor}!",
    "Look at that, a new best. Floor {floor} is a great climb!",
    "Floor {floor}! That beats your best. I knew you had it in you.",
  ],
  /** The climb played to the top of the tower. */
  top: [
    "The very top! You climbed the whole tower. I'm speechless!",
    "You made it to the top of the tower! Hardly anybody does that.",
    "All the way to the top! Take a bow, climber.",
  ],
};

/** His second line, after the first: come back anytime. */
export const CLERK_COME_AGAIN: readonly string[] = [
  "Come again anytime.",
  "Come back anytime. The elevator's always running.",
  "Come again anytime. The tower will be right here.",
  "Come back soon, climber.",
  "Stop by anytime for another climb.",
];

/** The floor ranges' tops: low up to 3, mid up to 10, high up to 25, far beyond. */
const TIERS: readonly [number, ClimbTier][] = [
  [3, "low"],
  [10, "mid"],
  [25, "high"],
];

/** How a climb ended, as his lines need it: the floor it ended on, whether it set a new best, whether it reached the top. */
export interface ClimbEnd {
  floor: number;
  newBest: boolean;
  top: boolean;
}

/** Which of his pools speaks for `end`: the top, then a new best, then the floor's range. */
export function climbTier(end: ClimbEnd): ClimbTier {
  if (end.top) return "top";
  if (end.newBest) return "best";
  return TIERS.find(([top]) => end.floor <= top)?.[1] ?? "far";
}

/** One of `pool`, never `last` while there's another (as zebra-lines.ts pickLine). */
const pickNot = (pool: readonly string[], last: string | null, rand: () => number): string => {
  const left = pool.length > 1 ? pool.filter((l) => l !== last) : pool;
  return left[Math.min(left.length - 1, Math.floor(rand() * left.length))]!;
};

/** His two lines, as written (`{floor}` not yet filled): what `last` remembers so the next pick isn't the same. */
export interface ClerkPick {
  first: string;
  second: string;
}

/**
 * His two lines for a climb's end: the first from its tier's pool and the second from "come again", each not the one picked last time
 * (`last`, his previous pick, as written). Returns the lines to say, the floor filled in, and the pick to remember.
 */
export function pickClimbLines(end: ClimbEnd, last: ClerkPick | null, rand: () => number = Math.random): { lines: [string, string]; pick: ClerkPick } {
  const first = pickNot(CLERK_CLIMB_LINES[climbTier(end)], last?.first ?? null, rand);
  const second = pickNot(CLERK_COME_AGAIN, last?.second ?? null, rand);
  return { lines: [first.replace("{floor}", String(end.floor)), second], pick: { first, second } };
}

/** His last pick on this device (Eric's "not the same as last time"; kept for the page's life, as the town's other line memories). */
let lastPick: ClerkPick | null = null;

/** His two lines for this climb's end, never the same as his last climb's end on this device. */
export function clerkClimbLines(end: ClimbEnd): [string, string] {
  const { lines, pick } = pickClimbLines(end, lastPick);
  lastPick = pick;
  return lines;
}

/** His last line of each kind (as `lastPick`). */
const lastOf = new Map<keyof typeof CLERK_LINES, string>();

/** One of his lines for `moment` (you going up, back down after a floor, your first visit), never the last one he said for it. */
export function clerkLine(moment: keyof typeof CLERK_LINES, rand: () => number = Math.random): string {
  const line = pickNot(CLERK_LINES[moment], lastOf.get(moment) ?? null, rand);
  lastOf.set(moment, line);
  return line;
}

const MET = "brc.tower.clerk";
/** Whether you're seeing him for the first time on this device: true once. A store that can't be read: never. */
export function clerkFirstVisit(): boolean {
  try {
    if (localStorage.getItem(MET)) return false;
    localStorage.setItem(MET, "1");
    return true;
  } catch {
    return false;
  }
}
