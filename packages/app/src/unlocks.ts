import { t } from "./i18n/index.ts";
import { useLayoutEffect, useState } from "preact/hooks";
import { BOSS_DIFFICULTY, bossDef, ultimatesWon, unlockFloor, type BossDifficultyId } from "@chessroyale/core";
import { account, onAccountChange } from "./account.ts";
import { towerApi } from "./tower.ts";
import { testParams } from "./test-switches.ts";

/**
 * The bosses this account has unlocked (the Stranger, Eric Nov 27: "you have to beat him to unlock him"), as the server keeps them (GET
 * /api/tower's `unlocked`: a floor of his own won with him on it, solo or party; Santa's refereed match won, Dec 21), never stored on this
 * device: the server checks it again for a raid's or a party's pick.
 * Empty until the server answers (his card shows locked meanwhile: nothing shifts, it only unlocks).
 */
let known: readonly string[] = [];
const subs = new Set<() => void>();

/** What's known now. */
export const unlockedNow = (): readonly string[] => known;

/** A test link's `?wip=1` (a test switch): a boss unlocked by a win is met as an admin meets him (admins first; before his art, with placeholders). */
export const unlockTest = (): boolean => testParams().get("wip") === "1";

/**
 * The bosses you've beaten, each with the hardest difficulty you beat him on alone where the server knows it (Dec 3; GET /api/tower's
 * `beaten`, server boss-marks.ts): his platform's ribbon on the Boss Battle screen (`ribbonAt`, Dec 4) and Boss alone's menu's marks.
 * Empty until the server answers (no ribbon meanwhile, and every mark's place greyed).
 */
let beaten: ReadonlyMap<string, BossDifficultyId | null> = new Map();
const marksKey = (m: ReadonlyMap<string, BossDifficultyId | null>) => [...m].map(([b, d]) => `${b}:${d ?? ""}`).join();

/**
 * Your best Battle Tower floor won, the higher of the solo and party bests (GET /api/tower's `best`): how many of the Stranger's
 * ultimates he brings to Boss Battle (strangerUltsNow). 0 until the server answers, and for a guest, who has no climb.
 */
let best = 0;

/** Whose they are. */
let whose = account().profile?.user.id;

/** Asks the server again (as the picker opens). */
export function refreshUnlocks(): void {
  const asked = whose;
  void towerApi.state().then((a) => {
    if (!a.ok || (asked && asked !== whose)) return;
    const next = [...(a.body.unlocked ?? [])].sort();
    const marks = new Map((a.body.beaten ?? []).map((m) => [m.boss, m.difficulty] as const));
    const top = Math.max(0, a.body.best?.solo ?? 0, a.body.best?.party ?? 0);
    if (next.join() === known.join() && marksKey(marks) === marksKey(beaten) && top === best) return;
    known = next;
    beaten = marks;
    best = top;
    subs.forEach((f) => f());
  });
}

// (Signed out, or another account in: what the last one had is let go at once, and asked again while a screen shows it. Dec 26: signed
// out, the Handbook still told of the last account's bosses, as a guest's ask is refused and changes nothing.)
onAccountChange(() => {
  const [was, id] = [whose, account().profile?.user.id];
  whose = id;
  if (!was || was === id) return;
  known = [];
  beaten = new Map();
  best = 0;
  subs.forEach((f) => f());
  if (subs.size) refreshUnlocks();
});

/**
 * The Stranger's ultimates in a Boss Battle on this device (Eric, Dec 17: "as far as you've gotten is how many ults he has"): once he's
 * yours (unlockedNow), one for each floor of his you've won, 10, 20 and 30 (core ultimatesWon), each once a battle in a random order
 * (Settings.strangerUlts). A test link's ?ults=N (0 to 3) gives him the first N. Null otherwise (a test link meeting him with ?wip=1 and
 * no climb): his storm, as before.
 */
export function strangerUltsNow(): string[] | null {
  const n = testParams().get("ults");
  if (/^[0-3]$/.test(n ?? "")) return ultimatesWon("stranger", 99).slice(0, Number(n));
  return known.includes("stranger") ? ultimatesWon("stranger", best) : null;
}

/** The bosses beaten (with `useUnlocks`, which keeps them fresh while the screen is up). */
export const beatenNow = (): ReadonlyMap<string, BossDifficultyId | null> => beaten;

/** The bosses unlocked, kept fresh while the screen is up. */
export function useUnlocks(): readonly string[] {
  const [, redraw] = useState(0);
  useLayoutEffect(() => {
    const f = () => redraw((n) => n + 1);
    subs.add(f);
    refreshUnlocks();
    return () => void subs.delete(f);
  }, []);
  return known;
}

/**
 * A locked card's line: how to unlock him. A tower boss: his first own floor (beating him on a later one of his unlocks him too). Santa:
 * his dungeon (his refereed match there; the same words as his winter boards' "Complete the Holiday Dungeon to unlock").
 */
export const unlockLine = (id: string): string => {
  if (bossDef(id)?.unlock === "dungeon") return t("home.unlockDungeon");
  const floor = unlockFloor(id);
  return floor ? t("home.unlockTower", { n: floor }) : "";
};

// ---------------- "Now available in Boss Battle" (Eric, Nov 27) ----------------

/**
 * His farewell due in the floor room (Nov 29; town/Town.tsx, tower-floor.ts STRANGER_FAREWELL): the Stranger's, while the server has it
 * pending (`pending`, GET /api/tower's `farewell`: his first unlock's, until it has played to its end), or with the test switch
 * `?farewell=1` (admins testing: played again every time a floor room shows). No answer from the server: none.
 */
export const farewellDue = (pending: readonly string[] | undefined): "stranger" | null =>
  pending?.includes("stranger") || testParams().get("farewell") === "1" ? "stranger" : null;

/**
 * A boss just unlocked, said once (Eric, Nov 27: "when you beat him, it should have that same blue pop-up style we use for other things,
 * and say the Stranger is now available in Boss Battle"): since Nov 29 at the end of his farewell in the floor room, which only the
 * server's word starts (his first unlock, pending until it has played), so it never claims a boss you already had.
 */
let notice: string | null = null;
const noticeSubs = new Set<() => void>();
let closed: (() => void) | null = null;

/** His notice up now (the picker's cards asked again too); answers once it's closed (its OK, or the town gone). */
export function showUnlockNotice(id: string): Promise<void> {
  refreshUnlocks();
  closed?.();
  notice = id;
  noticeSubs.forEach((f) => f());
  return new Promise((ok) => (closed = ok));
}
/** The notice closed (its OK; its screen gone; the floor room it came in changing: Town.tsx clearTowerTimers). */
export const closeUnlockNotice = () => {
  if (!notice) return;
  notice = null;
  closed?.();
  closed = null;
  noticeSubs.forEach((f) => f());
};

/** The notice's words. */
export const unlockNoticeText = (id: string): string => t("home.unlocked", { name: bossDef(id)?.name ?? t("home.aNewBoss") });

/** The boss whose notice is up (null: none), and its OK. */
export function useUnlockNotice(): [string | null, () => void] {
  const [, redraw] = useState(0);
  useLayoutEffect(() => {
    const f = () => redraw((n) => n + 1);
    noticeSubs.add(f);
    return () => {
      noticeSubs.delete(f);
      // (Its screen gone, the notice with it: never brought back by the next one.)
      if (!noticeSubs.size && notice) closeUnlockNotice();
    };
  }, []);
  return [notice, closeUnlockNotice];
}

/**
 * Whether the picked boss's platform wears its ribbon at this difficulty (Eric, Dec 4; components/BossRibbon.tsx): you've beaten him
 * alone on it or on a harder one (the server keeps only the hardest). A win where no difficulty is kept (a raid, a party, the tower, or
 * before Nov 30) counts on every difficulty, so a beaten boss is never without his ribbon. docs/decisions/2026-12-04-boss-ribbon.md.
 */
export function ribbonAt(id: string, level: BossDifficultyId, marks: ReadonlyMap<string, BossDifficultyId | null> = beaten): boolean {
  if (!marks.has(id)) return false;
  const best = marks.get(id);
  const rank = (d: BossDifficultyId) => BOSS_DIFFICULTY.findIndex((x) => x.id === d);
  return !best || rank(level) <= rank(best);
}

/**
 * A boss tile's mark, as words (its button's title: a computer's tooltip and a screen reader's description): "Beaten on Hard", "Beaten"
 * (won where the difficulty isn't kept: a raid, a party, the tower, or before Dec 3), else "Not beaten yet".
 */
export function markLabel(id: string, marks: ReadonlyMap<string, BossDifficultyId | null> = beaten): string {
  if (!marks.has(id)) return t("home.notBeaten");
  const d = marks.get(id);
  return d && BOSS_DIFFICULTY.some((x) => x.id === d) ? t("home.beatenOn", { level: t(`common.difficulty.${d}`) }) : t("home.beaten");
}
