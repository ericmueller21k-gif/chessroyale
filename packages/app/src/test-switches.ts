import { HOLIDAY_DUNGEON, PREVIEW_TOWN, RIDES } from "@chessroyale/core";
import { account, type AccountState } from "./account.ts";
import { seeingAsPlayer } from "./admin-tools.ts";

/**
 * The test switches in the address: playtest shortcuts such as `?debug`, `?win=1`, `?rounds=2` or `?pool=` (the full
 * list: docs/areas/ops.md, "Test switches"), which would make easy wins. They work only for an admin (ADMIN_EMAILS),
 * where the server has TEST_SWITCHES on (local, e2e, staging: /api/auth/config says so), and on the local dev server
 * (Vite's). For everyone else they're ignored, as if they weren't there. The server checks its own the same way (a
 * lobby's options, a queue's pool, a crate's forced roll).
 */
export function testSwitchesFor(dev: boolean, state: AccountState): boolean {
  return dev || !!state.config?.testSwitches || !!state.profile?.admin;
}

/** (Never for an admin seeing the game as a player, on a test server too: admin-tools.ts.) */
export const testSwitchesAllowed = () => !seeingAsPlayer() && testSwitchesFor(import.meta.env.DEV, account());

/** The address's query when the test switches are allowed, else an empty one. Read every test switch through this. */
export function testParams(): URLSearchParams {
  if (typeof location === "undefined" || !testSwitchesAllowed()) return new URLSearchParams();
  return new URLSearchParams(location.search);
}

/** `?pool=` as the page opened (read once, as TOWN_ASKED below). */
const POOL_ASKED = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? "").get("pool");
  } catch {
    return null;
  }
})();

/**
 * `?pool=NAME` (a queue of its own, a test switch): the address's now, else the one the page opened with. Leaving a queue
 * or a match puts the address back to "/" (App's `leave`), and the next PLAY must still queue in the test's own pool, never
 * in the server's shared one, where it met whatever another test left there (the CI flake of Nov 9: the raid screen's
 * People only after Join a raid's Cancel). Null where the test switches don't count.
 */
export function queuePool(): string | null {
  if (!testSwitchesAllowed()) return null;
  return testParams().get("pool") ?? POOL_ASKED;
}

/** `?towndouble` as the page opened, read as `pool` is: the town's code loads after the tap on Chess Town, the address "/town" by then. */
const TOWN_DOUBLE_ASKED = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? "").has("towndouble");
  } catch {
    return false;
  }
})();
/** `?towndouble` (a test switch): the test plan's town, the town twice (town/test-plan.ts; docs/areas/town-square.md, "The town doubled"). */
export function townDoubleSwitch(): boolean {
  return testSwitchesAllowed() && (testParams().has("towndouble") || TOWN_DOUBLE_ASKED);
}

/** `?debug` as the page opened, read as `pool` is: leaving a lobby puts the address back to "/", and the hooks still follow the next one. */
const DEBUG_ASKED = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? "").has("debug");
  } catch {
    return false;
  }
})();
/** `?debug` (a test switch): the match and the clients on `window`, for tests and the console (App). */
export function debugSwitch(): boolean {
  return testSwitchesAllowed() && (testParams().has("debug") || DEBUG_ASKED);
}

/** Where `?unlimited=1` was asked for: remembered on this device until `?unlimited=0`. */
export const UNLIMITED_TEST_KEY = "hunchess.test.unlimited";
/**
 * `?unlimited=1` (a test switch, Eric's preview, Dec 9: "give me infinite dice blocks in my inventory to test with"): a solo floor's Dice
 * Block refills (settings.towerUnlimitedTest). Only where the server has TEST_SWITCHES on, or the local dev server: never production, an
 * admin's account included (unlike the other switches). Remembered on the device, so a reload or a walk through the town keeps it;
 * `?unlimited=0` turns it off.
 */
/**
 * `?unlimited=` as the page opened, read as `pool` is (Eric, Dec 9: "the moment I hit to go to Chesstown, it changes the URL to /town. So it
 * doesn't fucking work"): the switch is first asked for as a floor starts, long after the tap on Chess Town replaced the address.
 */
const UNLIMITED_ASKED = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? "").get("unlimited");
  } catch {
    return null;
  }
})();
export function unlimitedSwitch(): boolean {
  if (!(import.meta.env.DEV || !!account().config?.testSwitches) || typeof location === "undefined") return false;
  const v = new URLSearchParams(location.search).get("unlimited") ?? UNLIMITED_ASKED;
  try {
    if (v !== null) localStorage.setItem(UNLIMITED_TEST_KEY, v === "0" ? "0" : "1");
    return localStorage.getItem(UNLIMITED_TEST_KEY) === "1";
  } catch {
    return v !== null && v !== "0";
  }
}

/** Set by the e2e harness in every context it makes (e2e/helpers.ts, `bossesSpare`): `?spare`'s default there. */
export const SPARE_TEST_KEY = "hunchess.test.spare";
/**
 * `?spare` (a test switch): in a solo boss battle the boss never plays a move that ends the game while he has another
 * (settings.bossSpareTest), so a battle a test plays lasts until the test ends it. `?spare=1` on, `?spare=0` off; without it, on where
 * the e2e harness set SPARE_TEST_KEY (every e2e page), off everywhere else (Eric's playtests included).
 */
export function spareSwitch(): boolean {
  if (!testSwitchesAllowed()) return false;
  const v = testParams().get("spare");
  if (v !== null) return v !== "0";
  try {
    return localStorage.getItem(SPARE_TEST_KEY) === "1";
  } catch {
    return false;
  }
}

/** `?partyfill=SECONDS` (a test switch, read as `pool` is): a new 50 v 50 party's lobbies fill that long after they open (e2e reloads). */
const PARTY_FILL_ASKED = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? "").get("partyfill");
  } catch {
    return null;
  }
})();
export function partyFill(): string | null {
  if (!testSwitchesAllowed()) return null;
  return testParams().get("partyfill") ?? PARTY_FILL_ASKED;
}

/**
 * Two switches for trying lengths on a phone (Eric, Oct 24: "have a URL where I can change the URL and make it say 1/2 a
 * second longer or 1 second longer or 3/4 of a second longer, and then I can go test all three of them"), in seconds:
 * - `?bannerplus=0`, `0.5`, `0.75`, `1`: the extra time on every banner over the board (BANNER_PLUS_MS, 0.75 s, unless
 *   set), and everything after a banner that much later, for the games played on this device (Boss alone, a solo Crowd,
 *   any mode the device plays). Online the server's times rule, so an online game's screens keep the default.
 * - `?talkplus=0`, `0.5`, `1`: added to every speech line's read time (speech.tsx), everywhere.
 * Read from the address once, as the page opens (a link that drops the query later keeps them for the page); whether
 * they count, each time (testSwitchesAllowed). From 0 to 3 s; anything else is ignored.
 */
export function timingSeconds(value: string | null): number | null {
  if (value === null || value.trim() === "") return null;
  const s = Number(value);
  return Number.isFinite(s) && s >= 0 && s <= 3 ? Math.round(s * 1000) : null;
}
const TIMING_ASKED = (() => {
  try {
    const q = new URLSearchParams(globalThis.location?.search ?? "");
    return { banner: timingSeconds(q.get("bannerplus")), talk: timingSeconds(q.get("talkplus")) };
  } catch {
    return { banner: null, talk: null };
  }
})();
/**
 * `?crowd=N`, `?fps`, `?snow=1|0` (Nov 30, town/snow.ts: snow forced on or off) and `?report` (`?report=S`: its run S seconds long, Nov 26: frame-report.ts reportMs) as the page opened (the town reads them once, so a later replaceState that drops the query can't lose them).
 * (`?street=off`, the old town after the street town's WebGL failed, is gone since Nov 13: gl-fail.ts.) `?back=2d` (Nov 11, anyone's, as `?report`): rooms draw their back the 2D way, as before
 * shops/back-gl.ts, so a phone's `?report` can compare the two. (`?paintall`, `?paintworkers` and `?paintslow`, the town painting its
 * pictures on the device, are gone since Nov 28: the build bakes them, town/baked.ts.)
 */
export const TOWN_ASKED = (() => {
  try {
    const q = new URLSearchParams(globalThis.location?.search ?? "");
    // (`engine3d`, Dec 6: the town drawn by the world engine, town/engine3d.ts. Everyone's since Dec 7; `?engine=old`, anyone's, draws the
    // old town: our own switch, kept until Eric has played the 3D town for about two weeks after it goes live, then its code goes
    // (docs/decisions/2026-12-08-world-engine-lights.md). Never a fallback: an engine that can't start reloads once, then says so. `?engine=3d`
    // still asks for the default.)
    // (`look`, Dec 7: `?look=`, anyone's, with the world engine: which of its look pass's switches are on, in place of the
    // settings' own (feel.ts `look3d`): `?look=none`, or the names to keep on, `?look=pools+glow`. Null: the settings'.)
    // (`dungeon`, Dec 18: `?dungeon=1|0`, a test switch read through `dungeonAsked` below: the west gate's holiday dress and card on or
    // off, whatever the date: town/dungeon-gate.ts.)
    // (`crowdRides`, Dec 9: the crowd's first N on random rides, as the preview's (its PREVIEW_TOWN.riders): a test's busy town.)
    const preview = previewHost(globalThis.location?.hostname ?? "");
    return { crowd: q.has("crowd") ? Number(q.get("crowd")) : preview ? PREVIEW_TOWN.crowd : 0, crowdRides: q.has("crowdRides") ? Number(q.get("crowdRides")) : preview ? PREVIEW_TOWN.riders : 0, fps: q.has("fps"), report: q.has("report"), reportS: q.get("report"), back2d: q.get("back") === "2d", snow: q.get("snow"), dungeon: q.get("dungeon"), draw: drawAsked(q), engine3d: q.get("engine") !== "old", look: q.get("look") };
  } catch {
    return { crowd: 0, crowdRides: 0, fps: false, report: false, reportS: null as string | null, back2d: false, snow: null as string | null, dungeon: null as string | null, draw: drawAsked(new URLSearchParams()), engine3d: true, look: null as string | null };
  }
})();
/** Whether this page is the preview (settings.ts `PREVIEW_TOWN`): its host starts with the preview's worker name and ends in workers.dev. */
export function previewHost(host: string): boolean {
  return host.startsWith(PREVIEW_TOWN.host) && host.endsWith(PREVIEW_TOWN.suffix);
}
/** This page is the preview's: its town's defaults (`PREVIEW_TOWN`) are on. Read once, as the page opens. */
export const PREVIEW = (() => {
  try {
    return previewHost(globalThis.location?.hostname ?? "");
  } catch {
    return false;
  }
})();

/**
 * (Dec 6, the town's render pass: docs/decisions/2026-12-06-town-render-pass.md) Ways of drawing the town that change its pixels, each
 * only with its switch, anyone's (as `?report`), for Eric to try on his own phone and laptop; none of them without it:
 * `?opaque` (the canvas without alpha: an opaque layer the page needn't blend), `?msaa=0` (no 4x multisampling), `?dpr=1.5` (the
 * canvas's device pixels a CSS pixel capped there, 1 to 2, instead of 2), `?lighthalf` (the night's light layer at half the
 * canvas's resolution) and `?snowcap=N` (a snow cap looks N texels up, 1 to 4, instead of 4).
 */
export function drawAsked(q: URLSearchParams) {
  const dpr = Number(q.get("dpr"));
  const cap = Number(q.get("snowcap"));
  return {
    opaque: q.has("opaque"),
    msaa: q.get("msaa") !== "0",
    dpr: q.has("dpr") && dpr >= 1 && dpr <= 2 ? dpr : 2,
    lightHalf: q.has("lighthalf"),
    snowCap: q.has("snowcap") && Number.isInteger(cap) && cap >= 1 && cap <= 4 ? cap : null,
  };
}
let gameOnDevice = true;
/** The game now is played on this device (a solo game), or online (false: the server's times, the default extra). */
export function timingOnDevice(on: boolean): void {
  gameOnDevice = on;
}
/** A page's banner extra from its `?bannerplus=` (ms), if it counts now: allowed, and the game is on this device; else null. */
export const bannerPlusFor = (asked: number | null, allowed: () => boolean, onDevice: boolean): number | null => (asked !== null && onDevice && allowed() ? asked : null);
/** This page's banner extra (core's setBannerPlusSource takes it; null: BANNER_PLUS_MS). */
export const bannerPlusAsked = (): number | null => bannerPlusFor(TIMING_ASKED.banner, testSwitchesAllowed, gameOnDevice);
/** What `?talkplus=` adds to every speech line's read time now (ms; 0 without it, or where the switches don't count). */
export const talkPlusMs = (): number => (TIMING_ASKED.talk !== null && testSwitchesAllowed() ? TIMING_ASKED.talk : 0);

/**
 * `?rideScale=0.75` (Nov 1, Eric: "scale down the riders with just a button so to speak… I wanna see it at 75%"): every ride
 * drawn at that size on this page, over each ride's own (RIDES.scale), so sizes can be tried live. From 0.5 to 1.25
 * (RIDES.tryScale); anything else is ignored. Read from the address once, as the page opens; whether it counts, each time
 * it's asked (testSwitchesAllowed): a rider's frames are composed once, so it applies to the riders made from then on.
 */
export function rideScaleValue(value: string | null): number | null {
  if (value === null || value.trim() === "") return null;
  const k = Number(value);
  const [lo, hi] = RIDES.tryScale;
  return Number.isFinite(k) && k >= lo && k <= hi ? k : null;
}
const RIDE_SCALE_ASKED = (() => {
  try {
    return rideScaleValue(new URLSearchParams(globalThis.location?.search ?? "").get("rideScale"));
  } catch {
    return null;
  }
})();
/** The ride size this page's `?rideScale=` asks for, if it counts now (allowed); else null: each ride's own. */
export const rideScaleFor = (asked: number | null, allowed: () => boolean): number | null => (asked !== null && allowed() ? asked : null);
export const rideScaleAsked = (): number | null => rideScaleFor(RIDE_SCALE_ASKED, testSwitchesAllowed);

/** `?dungeon=` as asked, if it counts now (allowed); else null: the Holiday Dungeon's dates decide. */
export const dungeonAskedFor = (asked: string | null, allowed: () => boolean): string | null => (asked !== null && allowed() ? asked : null);
/**
 * `?dungeon=1|0` (a test switch; the director, Dec 18: never anyone's, so an address can't open the Holiday Dungeon before its dates):
 * the west gate's holiday dress and card held on or off, whatever the date. Read as the town opens, as `?townat=` is.
 */
export const dungeonAsked = (): string | null => dungeonAskedFor(TOWN_ASKED.dungeon, testSwitchesAllowed);

/** Where `?walk=` was asked for: kept for this tab, since the maze's address loses its query after a fight. */
const WALK_TEST_KEY = "hunchess.test.dungeonWalk";
/** How you move through the Holiday Dungeon: the setting's way (`HOLIDAY_DUNGEON.walk`), or `?walk=tokens|run`'s (a test switch). */
export function dungeonWalk(): "run" | "tokens" {
  if (!testSwitchesAllowed()) return HOLIDAY_DUNGEON.walk;
  let v = testParams().get("walk");
  try {
    if (v) sessionStorage.setItem(WALK_TEST_KEY, v);
    else v = sessionStorage.getItem(WALK_TEST_KEY);
  } catch {
    /* No storage: the address's alone. */
  }
  return v === "run" || v === "tokens" ? v : HOLIDAY_DUNGEON.walk;
}

/** `?ride=` as the page opened, read as `pool` is: the town's code loads after the tap on Chess Town, the address "/town" by then. */
const TOWN_RIDE_ASKED = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? "").get("ride");
  } catch {
    return null;
  }
})();
/**
 * `?ride=<ride id>` (a test switch, Dec 7: a ride checked in the town's old renderer and in the world engine,
 * `/town?ride=riding-chirp` and `/town?engine=3d&ride=riding-chirp`): your own pawn rides it in the town, in the first item color,
 * whatever your locker wears. Null: no switch, or not allowed. (The town checks that it names a ride.)
 */
export const townRideAsked = (): string | null => (TOWN_RIDE_ASKED && testSwitchesAllowed() ? TOWN_RIDE_ASKED : null);

/** `?champion=<id>` (a test switch, Dec 21: champion-on.ts) as the page opened, read as `pool` is: the battle's code loads after the address changed. */
export const CHAMPION_ASKED = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? "").get("champion");
  } catch {
    return null;
  }
})();
/** `?chroma=<id>` (a test switch, Dec 21: champion-on.ts), read as `champion` is. */
export const CHROMA_ASKED = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? "").get("chroma");
  } catch {
    return null;
  }
})();
/** `?championRoll=ninja,storm-wizard` (a test switch, Dec 21): the champions the Shop rolls, where the server has TEST_SWITCHES on. Null: core's. */
export const championRollAsked = (): string[] | null => (testSwitchesAllowed() && testParams().get("championRoll")?.split(",").filter(Boolean)) || null;
/** `?coinsales` (a test switch, Dec 23): the buy pop-ups say what they cost in dollars, as they do once coins are sold (PAYMENTS.live). */
export const coinSalesAsked = (): boolean => testSwitchesAllowed() && testParams().has("coinsales");
/** `?colors=primary|secondary` (a test switch, Dec 21: champion-on.ts), read as `champion` is. */
export const COLORS_ASKED = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? "").get("colors");
  } catch {
    return null;
  }
})();
