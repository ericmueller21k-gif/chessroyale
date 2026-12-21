import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOSS_BANNER } from "@chessroyale/core";
import { POWER_FX, SLEIGH_RIDE, START_FEN, withPiece, withoutPiece } from "@chessroyale/chess";
import { bossKit } from "../src/characters/kits.ts";
import { SANTA } from "../src/characters/santa.ts";
import { renderFrame } from "../src/characters/sprite.ts";
import { bossMomentKinds, bossUi, momentLineAt, ownKind } from "../src/components/BossPowers.tsx";
import type { Moment } from "../src/components/PowerParts.tsx";
import { santaDecor } from "../src/dungeon/holiday/SantaHats.tsx";
import { RIDE_LEGS, RIG_W, SANTA_UI, hatsDuringRide, hatsShown, legAt, rideBoard, riderAt, ridersOf, rigX, seatInAir, seatOnBoard, stageOf } from "../src/dungeon/holiday/SantaSleigh.tsx";
import { TEAM } from "../src/dungeon/holiday/santa-reindeer.ts";
import { REINS, RIG, SLEIGH } from "../src/dungeon/holiday/santa-sleigh-art.ts";
import type { BossView } from "../src/game.ts";

// Santa's Ultimate Sleigh Ride on the screen (Eric, Dec 18: "it's got to have reindeer ... 2 reindeer next to each other that pull
// it", Santa "grabbing the reins of the reindeer ... as he's moving across the board"). Its rules: chess santa-sleigh.test.ts. Here:
// where the sleigh is at each beat, who is in the air and when, the board under it, the hats, and what is rebuilt (only at a beat).

const R = SLEIGH_RIDE;
const css = readFileSync(new URL("../src/dungeon/holiday/santa-sleigh.css", import.meta.url), "utf8");
const src = readFileSync(new URL("../src/dungeon/holiday/SantaSleigh.tsx", import.meta.url), "utf8");

/** A ride of his as Black (you play White): two pawns and a knight, listed in the order they hop on. */
const MOVES = [
  { from: "a7", to: "g5", piece: "p" },
  { from: "d7", to: "b5", piece: "p" },
  { from: "g8", to: "e6", piece: "n" },
];
const board = (fen: string) => fen.split(" ")[0];
const AFTER = MOVES.reduce((fen, m) => withPiece(withoutPiece(fen, m.from), m.to, { color: "b", type: m.piece as "p" | "n" }), START_FEN);
const RIDE = { at: 3, before: START_FEN, moves: MOVES, gain: 90 };
const leg = (id: string) => RIDE_LEGS.find((l) => l.id === id)!;
/** A cubic-bezier's pace at its start and its end, as a share of its even pace. */
const paces = (ease: string) => {
  const [x1, y1, x2, y2] = ease.match(/[\d.]+/g)!.map(Number) as [number, number, number, number];
  return { start: y1 / x1, end: (1 - y2) / (1 - x2) };
};

describe("the sleigh's way across the board", () => {
  it("its legs follow one another in the rules' beats, each starting where the last one ended", () => {
    expect(RIDE_LEGS.map((l) => l.id)).toEqual(["in", "stop", "off", "back", "glide", "out"]);
    expect(RIDE_LEGS.map((l) => l.from)).toEqual([R.inAt, R.stopAt, R.offAt, R.backAt, R.glideAt, R.leaveAt]);
    for (let i = 1; i < RIDE_LEGS.length; i++) expect(RIDE_LEGS[i]!.from, RIDE_LEGS[i]!.id).toBeGreaterThanOrEqual(RIDE_LEGS[i - 1]!.from + RIDE_LEGS[i - 1]!.ms);
    expect(leg("stop").x0).toBe(leg("in").x1);
    expect(leg("off").x0).toBe(leg("stop").x1);
    expect(leg("glide").x0).toBe(leg("back").x1);
    expect(leg("out").x0).toBe(leg("glide").x1);
    // (Its last leg ends, then he is back in his spot, inside the moment the server and the solo game hold the screen for.)
    expect(leg("out").from + leg("out").ms).toBe(R.outAt);
    expect(R.outAt).toBeLessThanOrEqual(R.homeAt);
    expect(R.homeAt).toBeLessThanOrEqual(R.total);
    expect(POWER_FX.sleigh).toBe(R.total);
  });

  it("it comes in from behind the board's left edge and leaves behind its right edge, both times, and never shows before its banner is off", () => {
    for (const id of ["in", "back"]) expect(leg(id).x0 + RIG_W, id).toBeLessThan(0);
    for (const id of ["off", "out"]) expect(leg(id).x1, id).toBeGreaterThanOrEqual(100);
    expect(css).toMatch(/\.ss-layer \{\s*overflow: hidden;/);
    expect(legAt(R.inAt - 1)).toBeNull();
    expect(legAt(R.inAt)?.id).toBe("in");
    expect(R.inAt).toBeGreaterThanOrEqual(BOSS_BANNER.ms - 200);
    expect(legAt(R.goneAt + 10)?.id).toBe("off");
    expect(legAt(R.homeAt - 1)?.id).toBe("out");
    expect(legAt(R.homeAt)).toBeNull();
  });

  it("the second pass never seems to stop: it comes into the glide, and leaves it, at the glide's own pace", () => {
    const pace = (l: (typeof RIDE_LEGS)[number]) => (l.x1 - l.x0) / l.ms;
    const glide = pace(leg("glide"));
    expect(leg("glide").ease).toBe("linear");
    expect(pace(leg("back")) * paces(leg("back").ease).end).toBeCloseTo(glide, 2);
    expect(pace(leg("out")) * paces(leg("out").ease).start).toBeCloseTo(glide, 2);
    expect(Math.abs(pace(leg("back")) * paces(leg("back").ease).end - glide) / glide).toBeLessThan(0.08);
    expect(Math.abs(pace(leg("out")) * paces(leg("out").ease).start - glide) / glide).toBeLessThan(0.08);
  });

  it("the whole team is on the board at the stop and through the glide, and every seat is over the board when its rider gets on or off", () => {
    expect(leg("stop").x1).toBeGreaterThanOrEqual(0);
    expect(leg("stop").x1 + RIG_W).toBeLessThanOrEqual(100);
    const inside = (p: { x: number; y: number }, what: string) => {
      expect(p.x, what).toBeGreaterThanOrEqual(0);
      expect(p.x, what).toBeLessThanOrEqual(87.5);
      expect(p.y, what).toBeGreaterThanOrEqual(0);
      expect(p.y, what).toBeLessThanOrEqual(87.5);
    };
    for (const i of [0, 1, 2]) inside(seatOnBoard(i, leg("stop").x1, 0), `seat ${i} at the stop`);
    for (const at of R.dropAt) {
      expect(at, `drop ${at}`).toBeGreaterThanOrEqual(R.glideAt);
      expect(at, `drop ${at}`).toBeLessThan(R.leaveAt);
      for (const i of [0, 1, 2]) inside(seatOnBoard(i, rigX(leg("glide"), at), 1), `seat ${i} at ${at}`);
    }
    // (He lands in the sleigh once it has stopped; the riders hop on after him, and are all seated before it pulls off.)
    expect(R.boardAt).toBeGreaterThanOrEqual(R.stopAt);
    for (const at of R.hopAt) {
      expect(at).toBeGreaterThanOrEqual(R.boardAt + R.boardMs);
      expect(at + R.hopMs).toBeLessThanOrEqual(R.offAt);
    }
    // (The last rider is down before he is back in his spot.)
    expect(R.dropAt.at(-1)! + R.dropMs).toBeLessThanOrEqual(R.outAt);
  });

  it("the rig is drawn to the still's scale: a square is 41 of its pixels, a seat is a square, and its drawings fit inside it", () => {
    expect(RIG_W).toBeCloseTo((100 * RIG.w) / (8 * RIG.perSquare), 6);
    expect(RIG.sleigh[0] + SLEIGH.w).toBeLessThanOrEqual(RIG.w);
    expect(RIG.sleigh[1] + SLEIGH.h).toBeLessThanOrEqual(RIG.h);
    expect(RIG.team[0] + TEAM.w).toBeLessThanOrEqual(RIG.w);
    expect(RIG.team[1] + TEAM.h).toBeLessThanOrEqual(RIG.h);
    expect([REINS.w, REINS.h]).toEqual([RIG.w, RIG.h]);
    expect(RIG.santa[0] - SANTA.foot[0]).toBeGreaterThanOrEqual(0);
    expect(RIG.santa[1] - SANTA.foot[1]).toBeGreaterThanOrEqual(0);
    for (const i of [0, 1, 2]) expect(RIG.seat(i)[0] + RIG.perSquare, `seat ${i}`).toBeLessThanOrEqual(RIG.sleigh[0] + SLEIGH.w);
  });
});

describe("his riders: on in the rules' order, off as the sleigh passes their squares", () => {
  it("they hop on one after another in the order the rules list them, each into its own seat", () => {
    const riders = ridersOf(MOVES, "w");
    expect(riders.map((r) => [r.seat, r.from, r.to, r.piece, r.hopAt, r.seatAt])).toEqual([
      [0, "a7", "g5", "p", R.hopAt[0], R.hopAt[0] + R.hopMs],
      [1, "d7", "b5", "p", R.hopAt[1], R.hopAt[1] + R.hopMs],
      [2, "g8", "e6", "n", R.hopAt[2], R.hopAt[2] + R.hopMs],
    ]);
  });

  it("they drop off left to right as you see the board: the b-file's first with you as White, the g-file's first with you as Black", () => {
    const white = ridersOf(MOVES, "w");
    expect(white.map((r) => r.dropAt)).toEqual([R.dropAt[2], R.dropAt[0], R.dropAt[1]]);
    const black = ridersOf(MOVES, "b");
    expect(black.map((r) => r.dropAt)).toEqual([R.dropAt[0], R.dropAt[2], R.dropAt[1]]);
    for (const r of [...white, ...black]) expect(r.landAt).toBe(r.dropAt + R.dropMs);
    // (Two riders for the same file: the one the rules list first drops first.)
    const same = ridersOf([{ from: "a7", to: "c5", piece: "p" }, { from: "b7", to: "c6", piece: "p" }], "w");
    expect(same.map((r) => r.dropAt)).toEqual([R.dropAt[0], R.dropAt[1]]);
  });

  it("each is on its square, in the air, in its seat, in the air again, then on its new square", () => {
    const [first] = ridersOf(MOVES, "w");
    expect(riderAt(first!, first!.hopAt - 1)).toBe("square");
    expect(riderAt(first!, first!.hopAt)).toBe("hop");
    expect(riderAt(first!, first!.seatAt)).toBe("seat");
    expect(riderAt(first!, first!.dropAt - 1)).toBe("seat");
    expect(riderAt(first!, first!.dropAt)).toBe("drop");
    expect(riderAt(first!, first!.landAt)).toBe("landed");
  });

  it("an empty ride, or one of fewer than three, has that many riders", () => {
    expect(ridersOf([], "w")).toEqual([]);
    expect(ridersOf(MOVES.slice(0, 1), "w").map((r) => r.dropAt)).toEqual([R.dropAt[0]]);
    expect(stageOf(R.stopAt, [])).toBe("stop:empty:");
  });
});

describe("the board under the ride", () => {
  it("is the position before it until the first rider hops, loses each rider as it hops, and gains each on its new square as it lands", () => {
    expect(rideBoard(RIDE, "w", 0, AFTER)).toBe(START_FEN);
    expect(rideBoard(RIDE, "w", R.hopAt[0] - 1, AFTER)).toBe(START_FEN);
    expect(board(rideBoard(RIDE, "w", R.hopAt[0], AFTER))).toBe(board(withoutPiece(START_FEN, "a7")));
    const allOn = board(MOVES.reduce((fen, m) => withoutPiece(fen, m.from), START_FEN));
    expect(board(rideBoard(RIDE, "w", R.offAt, AFTER))).toBe(allOn);
    expect(board(rideBoard(RIDE, "w", R.glideAt, AFTER))).toBe(allOn);
    // (With you as White the pawn for b5 lands first, then the knight for e6, then the pawn for g5.)
    const land = (at: number) => at + R.dropMs;
    expect(board(rideBoard(RIDE, "w", land(R.dropAt[0]) - 1, AFTER))).toBe(allOn);
    const one = withPiece(MOVES.reduce((fen, m) => withoutPiece(fen, m.from), START_FEN), "b5", { color: "b", type: "p" });
    expect(board(rideBoard(RIDE, "w", land(R.dropAt[0]), AFTER))).toBe(board(one));
    expect(board(rideBoard(RIDE, "w", land(R.dropAt[1]), AFTER))).toBe(board(withPiece(one, "e6", { color: "b", type: "n" })));
    expect(rideBoard(RIDE, "w", land(R.dropAt[2]), AFTER)).toBe(AFTER);
    expect(rideBoard(RIDE, "w", R.total, AFTER)).toBe(AFTER);
  });

  it("is the game's own position all along when nobody rides", () => {
    for (const t of [0, R.stopAt, R.glideAt, R.total]) expect(rideBoard({ before: START_FEN, moves: [] }, "w", t, START_FEN)).toBe(START_FEN);
  });

  it("his part hands the screen that board while the ride's moment plays, held still, the eval bar on the position before it", () => {
    const boss = { id: "santa", name: "Santa", crowdSide: "w", crowdMoves: 3, board: { fen: AFTER }, powers: { events: [{ kind: "sleigh", turn: 3 }], turn: 3, ride: RIDE, santa: { naughty: "c7", nice: "g5" } } } as unknown as BossView;
    const moments = [{ kind: "sleigh", key: "3:sleigh", at: 10_000, ms: R.total }] as unknown as Moment[];
    const shown = (now: number) => SANTA_UI.shownBoard({ boss, moments, now, fen: AFTER, orientation: "white" });
    expect(shown(10_000)).toEqual({ fen: START_FEN, still: true, evalFen: START_FEN });
    expect(board(shown(10_000 + R.offAt)!.fen)).toBe(board(MOVES.reduce((fen, m) => withoutPiece(fen, m.from), START_FEN)));
    expect(shown(10_000 + R.total)).toEqual({ fen: AFTER, still: true });
    // (No ride's moment in the turn, or no ride in the state: the game's own board.)
    expect(SANTA_UI.shownBoard({ boss, moments: [], now: 10_000, fen: AFTER, orientation: "white" })).toBeNull();
    expect(SANTA_UI.shownBoard({ boss: { ...boss, powers: { ...boss.powers, ride: null } } as BossView, moments, now: 10_000, fen: AFTER, orientation: "white" })).toBeNull();
    // (It is his ride's turn's moment: the ride was at this move, and its event is in the turn's.)
    expect(SANTA_UI.moments.sleigh.own(boss)).toBe(true);
    expect(SANTA_UI.moments.sleigh.own({ ...boss, crowdMoves: 4 } as BossView)).toBe(false);
    expect(SANTA_UI.moments.sleigh.own({ ...boss, powers: { ...boss.powers, events: [] } } as unknown as BossView)).toBe(false);
  });
});

describe("a hat rides with its pawn", () => {
  const hats = { naughty: "c7", nice: "g5" };
  it("the nice pawn's hat is drawn where the board has the pawn: on its old square until it hops, then with it, then on its new square", () => {
    const riders = ridersOf(MOVES, "w");
    const nice = riders[0]!;
    expect(hatsDuringRide(hats, RIDE, "w", 0)).toEqual({ naughty: "c7", nice: "a7" });
    expect(hatsDuringRide(hats, RIDE, "w", nice.landAt - 1)).toEqual({ naughty: "c7", nice: "a7" });
    expect(hatsDuringRide(hats, RIDE, "w", nice.landAt)).toBeNull();
    // (In the air and in its seat the board has no pawn on a7, so no hat is drawn there: santaDecor puts a hat only on his pawn.)
    const decor = santaDecor({ id: "santa", crowdSide: "w", powers: { santa: hats } } as unknown as BossView, { naughty: "c7", nice: "a7" })!;
    expect(decor.of("a7", "bp")?.cls).toBe("sn-hatted sn-nice-pawn");
    expect(decor.of("g5", "bp")).toBeNull();
    expect(src).toMatch(/r\.piece === "p" && r\.to === nice \? <HatArt kind="nice"/);
  });

  it("a hat on a pawn that didn't ride stays put, and a knight landing on a hat's square moves no hat", () => {
    expect(hatsDuringRide({ naughty: "c7", nice: "f7" }, RIDE, "w", 0)).toBeNull();
    expect(hatsDuringRide({ naughty: "e6", nice: "f7" }, RIDE, "w", 0)).toBeNull();
  });

  it("the screen's hats: the state's outside the ride's moment, the ride's while it plays", () => {
    const boss = { crowdSide: "w" as const, powers: { ride: RIDE, santa: hats } } as unknown as BossView;
    const moments = [{ kind: "sleigh", key: "3:sleigh", at: 10_000, ms: R.total, lead: 0 }] as unknown as Moment[];
    expect(hatsShown(boss, [], 10_000)).toBe(hats);
    expect(hatsShown(boss, moments, 9_999)).toBe(hats);
    expect(hatsShown(boss, moments, 10_000)).toEqual({ naughty: "c7", nice: "a7" });
    expect(hatsShown(boss, moments, 10_000 + R.total)).toBe(hats);
    expect(hatsShown({ crowdSide: "w", powers: {} } as unknown as BossView, moments, 10_000)).toBeUndefined();
  });
});

describe("nothing is rebuilt between beats (Eric, Dec 18: no redraws of what hasn't changed)", () => {
  it("the picture's key changes only at a beat of the ride: a few dozen times in its 6.7 s, never frame by frame", () => {
    const riders = ridersOf(MOVES, "w");
    const beats = new Set<number>([R.inAt, R.stopAt, R.boardAt, R.offAt, R.backAt, R.glideAt, R.leaveAt, R.homeAt]);
    for (const r of riders) for (const at of [r.hopAt, r.seatAt, r.dropAt, r.landAt]) beats.add(at);
    let last = stageOf(0, riders);
    let changes = 0;
    for (let t = 1; t <= R.total; t++) {
      const now = stageOf(t, riders);
      if (now === last) continue;
      expect(beats.has(t), `a change at ${t}: ${last} -> ${now}`).toBe(true);
      last = now;
      changes++;
    }
    expect(changes).toBeLessThanOrEqual(beats.size);
    expect(stageOf(0, riders)).toBe("wait:empty:square,square,square");
    expect(stageOf(R.offAt, riders)).toBe("off:aboard:seat,seat,seat");
    expect(stageOf(R.total, riders)).toBe("home:empty:landed,landed,landed");
  });

  it("the rig moves by one animation a leg and a rider in the air by its own, on translate and transform alone, with each delay set once", () => {
    for (const id of ["in", "off", "back", "glide", "out"]) expect(css, id).toMatch(new RegExp(`@keyframes ss-${id} \\{\\s*from \\{\\s*translate: var\\(--x0\\) 0;\\s*\\}\\s*to \\{\\s*translate: var\\(--x1\\) 0;`));
    // (Nothing in its styles moves by a property the page has to lay out again.)
    const frames = [...css.matchAll(/@keyframes [\w-]+ \{([\s\S]*?)\n\}/g)].map((m) => m[1]!);
    expect(frames.length).toBeGreaterThanOrEqual(7);
    for (const body of frames) for (const prop of body.matchAll(/^\s*([a-z-]+):/gm)) expect(["translate", "transform", "opacity"], prop[1]).toContain(prop[1]);
    // (A delay set anew each frame retimes a running animation: Birdie.tsx `Timed`. The leg's is counted from the leg's first
    // drawing, a flyer's from its own.)
    expect(src).toMatch(/const legDrawn = useMemo\(\(\) => Date\.now\(\), \[moment\.key, leg\?\.id\]\);/);
    expect(src).toMatch(/const \[drawn\] = useState\(Date\.now\);/);
    expect(src).not.toMatch(/animationDelay: `\$\{[^}]*now/);
    // (The whole picture is handed back as it was until the stage changes.)
    expect(src).toMatch(/\}, \[ride, moment\.key, stage, legDrawn, orientation, turn, dark, nice, boss\.name\]\);/);
  });

  it("its drawings are made with his own as his battle loads, and drawn ahead once his figure is up", () => {
    const steps = SANTA_UI.warm();
    expect(steps.length).toBeGreaterThanOrEqual(3);
    expect(bossUi({ id: "santa" })).toBe(SANTA_UI);
    // (And his hats' record as the first turn begins, Dec 21: no art, nothing to draw ahead.)
    expect(bossMomentKinds("santa")).toEqual(["sleigh", "hats"]);
    expect(ownKind("sleigh")).toBe(true);
    expect(momentLineAt({ kind: "sleigh" })).toBe(R.boardAt);
    expect(src).toMatch(/prewarmSprite\(SANTA, SANTA\.anims\.drive\?\.frames \?\? \[\], look, \(\) => prewarmSprite\(SLEIGH, all\(SLEIGH\), undefined, \(\) => prewarmSprite\(TEAM, all\(TEAM\), undefined, \(\) => prewarmSprite\(REINS, all\(REINS\)\)\)\)\);/);
  });
});

describe("what a frame of the ride costs", () => {
  it("the board and the hats it shows are the same objects from one frame to the next, until what they say changes", () => {
    const ride = { before: "4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 b - - 0 1", moves: [{ from: "a7", to: "a4" }], gain: null } as never;
    const boss = { id: "santa", crowdSide: "w", board: { fen: "4k3/1ppppppp/8/8/p7/8/PPPPPPPP/4K3 b - - 0 1" }, powers: { ride, santa: { naughty: "b7", nice: "c7" } } } as never;
    const at = 50_000;
    const moments = [{ kind: "sleigh", at, key: "k" }] as never;
    const args = (now: number) => ({ boss, moments, now, fen: "x", orientation: "white" }) as never;
    // (Two frames early in the ride, a frame apart: nothing has changed on the board.)
    const a = SANTA_UI.shownBoard!(args(at + 100));
    const b = SANTA_UI.shownBoard!(args(at + 116));
    expect(a).not.toBeNull();
    expect(b).toBe(a);
    const h1 = hatsShown(boss, moments, at + 100);
    expect(hatsShown(boss, moments, at + 116)).toBe(h1);
    expect(h1).toEqual({ naughty: "b7", nice: "c7" });
    // (Once the rider has landed the board says something else: a new answer, and then that one again.)
    const end = SANTA_UI.shownBoard!(args(at + R.homeAt - 1));
    expect(end).not.toBe(a);
    expect(SANTA_UI.shownBoard!(args(at + R.homeAt - 1))).toBe(end);
  });
});

describe("his kit for the ride", () => {
  it("he warns with his own figure and takes the reins in his pose for it, which his character has", () => {
    const kit = bossKit("Santa")!;
    expect(kit.anims.ultimateWarn).toBe("check");
    expect(kit.anims.ultimate).toBe("drive");
    expect(SANTA.anims.drive?.frames.length).toBe(2);
    expect(SANTA.anims.drive?.loop).toBe(true);
    expect(TEAM.anims.gallop?.frames.length).toBe(3);
    for (const name of ["traces", "heldRun", "heldStand", "looseRun", "looseStand"]) expect(REINS.anims[name], name).toBeTruthy();
    for (const name of ["back", "front", "spray"]) expect(SLEIGH.anims[name], name).toBeTruthy();
  });

  it("he says one of several lines as it comes and as he takes the reins, each fitting his bubble's two rows", () => {
    const kit = bossKit("Santa")!;
    expect(kit.lines.ultimateWarn!.length).toBeGreaterThanOrEqual(3);
    expect(kit.lines.ultimate!.length).toBeGreaterThanOrEqual(3);
    for (const line of [...kit.lines.ultimateWarn!, ...kit.lines.ultimate!]) {
      const rows: string[] = [];
      for (const word of line.split(" ")) {
        if (rows.length && (rows.at(-1)! + " " + word).length <= 20) rows[rows.length - 1] += " " + word;
        else rows.push(word);
      }
      expect(rows.length, line).toBeLessThanOrEqual(2);
      for (const row of rows) expect(row.length, line).toBeLessThanOrEqual(20);
    }
    expect(SANTA_UI.moments.sleigh.kit).toBe("ultimate");
    expect(SANTA_UI.moments.sleigh.lineAt).toBe(R.boardAt);
  });

  it("the dock says what happened, in a whole sentence short enough for its one line on a phone: they moved, or nobody rode", () => {
    // (Before: "His riders get off on new squares." and "Nobody rode his sleigh this time.", cut off beside his name at 390 px: the
    // director's browser check, Dec 19. Then "His riders moved." needed 109 px of the 98 beside his name at 320 px, in the PR's own
    // browser run. Their width in the real dock: e2e/santa.spec.ts.)
    const lines = [SANTA_UI.moments.sleigh.dock({ kind: "sleigh" }), SANTA_UI.moments.sleigh.dock({ kind: "sleigh", empty: true })];
    expect(lines).toEqual(["They moved.", "Nobody rode."]);
    for (const line of lines) expect(line!.length).toBeLessThanOrEqual(12);
    // (Only once it's true: before the first rider has landed the dock keeps the turn's own line, and with nobody aboard until the
    // sleigh has gone. Before: "They moved." showed as he dropped into the seat. The director's second browser check, Dec 19.)
    const dock = SANTA_UI.moments.sleigh.dock;
    const landed = SLEIGH_RIDE.dropAt[0] + SLEIGH_RIDE.dropMs;
    expect([SLEIGH_RIDE.boardAt, SLEIGH_RIDE.hopAt[2], landed - 1].map((t) => dock({ kind: "sleigh" }, t))).toEqual([null, null, null]);
    expect([landed, SLEIGH_RIDE.homeAt].map((t) => dock({ kind: "sleigh" }, t))).toEqual(["They moved.", "They moved."]);
    expect([SLEIGH_RIDE.boardAt, SLEIGH_RIDE.goneAt - 1, SLEIGH_RIDE.goneAt].map((t) => dock({ kind: "sleigh", empty: true }, t))).toEqual([null, null, "Nobody rode."]);
    // (It's up for a second and a half or more before his move.)
    expect(SLEIGH_RIDE.total - landed).toBeGreaterThanOrEqual(1500);
    expect(SANTA_UI.ultimate).toEqual({ name: "the Ultimate Sleigh Ride", when: "After your move" });
  });
});

describe("the sleigh's near side hides what sits behind it (the director's browser check, Dec 19)", () => {
  const alpha = (r: { w: number; h: number; data: Uint8ClampedArray }, x: number, y: number) => (x < 0 || y < 0 || x >= r.w || y >= r.h ? 0 : r.data[(y * r.w + x) * 4 + 3]!);
  const front = renderFrame(SLEIGH, SLEIGH.anims.front!.frames[0]!);
  /** The near side's top edge at a column of the rig (a row of the rig), or -1 where it has none. */
  const rimAt = (x: number) => {
    for (let y = 0; y < front.h; y++) if (alpha(front, x - RIG.sleigh[0], y) > 0) return y + RIG.sleigh[1];
    return -1;
  };

  it("Santa settles into his seat from so little above it that his round bottom never clears the rim, and never past it", () => {
    // (Before: from 38% of his height above, with a spring. His pose at the reins has no legs, and showed so over the rim.)
    const board = css.match(/@keyframes ss-board \{\s*from \{\s*transform: translateY\(-([\d.]+)%\);/);
    expect(board).not.toBeNull();
    const ease = css.match(/\.ss-rig > \.ss-santa \{\s*animation: ss-board (\d+)ms cubic-bezier\(([\d., -]+)\) 1 both;/);
    expect(ease).not.toBeNull();
    // (No spring: the curve stays between its start and its end.)
    const [, y1, , y2] = ease![2]!.split(",").map(Number) as [number, number, number, number];
    expect(y1).toBeGreaterThanOrEqual(0);
    expect(y1).toBeLessThanOrEqual(1);
    expect(y2).toBeGreaterThanOrEqual(0);
    expect(y2).toBeLessThanOrEqual(1);
    for (const f of SANTA.anims.drive!.frames) {
      const pose = renderFrame(SANTA, f);
      const rise = (Number(board![1]) / 100) * pose.h;
      const x0 = RIG.santa[0] - SANTA.foot[0];
      const y0 = RIG.santa[1] - SANTA.foot[1];
      const lows: { x: number; low: number }[] = [];
      for (let x = 0; x < pose.w; x++) for (let y = pose.h - 1; y >= 0; y--) if (alpha(pose, x, y) > 0 && (lows.push({ x: x0 + x, low: y0 + y }), true)) break;
      // His round bottom: the columns whose lowest drawn row is within a few rows of his lowest of all.
      const lowest = Math.max(...lows.map((l) => l.low));
      const bottom = lows.filter((l) => l.low >= lowest - 4);
      expect(bottom.length).toBeGreaterThan(20);
      // Seated, it's well behind the near side. At the top of his settle it still is, in every column of it.
      for (const b of bottom) {
        expect(rimAt(b.x), `column ${b.x}`).toBeGreaterThan(0);
        expect(b.low - rise, `column ${b.x}`).toBeGreaterThan(rimAt(b.x) + 4);
      }
      // (From 38% above, as it was, it would have cleared the rim by a long way.)
      expect(lowest - 0.38 * pose.h).toBeLessThan(RIG.rim);
    }
  });

  it("a rider's hop meets its seat standing on the rim, so the foot the near side hides is never drawn over it", () => {
    // (Before: a drop started at the seat itself, and its first frame drew the whole piece over the near side.)
    for (const i of [0, 1, 2]) {
      const [sx, sy] = RIG.seat(i);
      // The rim over this seat where it runs level (its curl at the back rises above that) is RIG.rim, to a pixel.
      const rims = Array.from({ length: RIG.perSquare }, (_, c) => rimAt(sx + c)).filter((r) => r >= 0);
      expect(rims.length).toBe(RIG.perSquare);
      expect(Math.abs(Math.max(...rims) - RIG.rim), `seat ${i}`).toBeLessThanOrEqual(1);
      expect(RIG.sunk(i)).toBe(sy + RIG.perSquare - RIG.rim);
      expect(RIG.sunk(i)).toBeGreaterThan(0);
      expect(RIG.sunk(i)).toBeLessThan(RIG.perSquare / 4);
      for (const row of [0, 1] as const) {
        const seat = seatOnBoard(i, 10, row);
        const air = seatInAir(i, 10, row);
        expect(air.x).toBe(seat.x);
        // (A square is an eighth of the board, RIG.perSquare of the rig's pixels.)
        expect(seat.y - air.y).toBeCloseTo((RIG.sunk(i) * 12.5) / RIG.perSquare, 6);
      }
    }
    expect(src).toMatch(/how="hop" at=\{moment\.at \+ r\.hopAt\} ms=\{R\.hopMs\} from=\{onSquare\(r\.from\)\} to=\{seatInAir\(r\.seat, stop\.x1, 0\)\}/);
    expect(src).toMatch(/how="drop" at=\{moment\.at \+ r\.dropAt\} ms=\{R\.dropMs\} from=\{seatInAir\(r\.seat, rigX\(glide, r\.dropAt\), 1\)\} to=\{onSquare\(r\.to\)\}/);
    // (Nothing new is animated for it: the flyer's own two animations, as before.)
    expect(css).toMatch(/\.hb-pieces piece\.ss-flyer \{\s*z-index: 4;\s*animation-name: ss-fly, ss-arc;/);
  });

  it("a rider dropping off goes behind the sleigh's near side: the rig is its far half and its near half, the dropping rider between them", () => {
    // (Before: one rig box under every rider in the air, so a rider whose square is below the sleigh was drawn across the hull for half
    // its drop. The director's second browser check, Dec 19. A rider hopping on stays over the whole rig, as it was.)
    const z = (rule: RegExp) => Number(css.match(rule)?.[1]);
    const far = z(/\n\.ss-rig \{[^}]*?z-index: (\d+);/);
    const near = z(/\n\.ss-rig\.ss-near \{\s*z-index: (\d+);/);
    const hop = z(/\.hb-pieces piece\.ss-flyer \{\s*z-index: (\d+);/);
    const drop = z(/\.hb-pieces piece\.ss-flyer\.ss-drop \{\s*z-index: (\d+);/);
    expect(far).toBeLessThan(drop);
    expect(drop).toBeLessThan(near);
    expect(near).toBeLessThan(hop);
    // (The two halves are one box twice: the same style object, so one place and one animation, started together. Santa and the seats
    // in the far half, behind the near side; the near side, the snow, the traces, the team and the reins in the near half.)
    expect(src).toMatch(/<div key="rig" class="ss-rig" data-leg=\{leg\.id\} style=\{rigStyle\}>\s*<SpriteAnim key="back"[^\n]*\n[^\n]*ss-seat[^\n]*\n[^\n]*key="santa"[^\n]*\n\s*<\/div>/);
    expect(src).toMatch(/<div key="near" class="ss-rig ss-near" style=\{rigStyle\}>\s*<SpriteAnim key="front"/);
    // (Nothing new is animated: the stylesheet's keyframes are as they were.)
    expect([...css.matchAll(/@keyframes (ss-[\w-]+)/g)].map((m) => m[1]).sort()).toEqual(["ss-arc", "ss-back", "ss-board", "ss-fly", "ss-glide", "ss-in", "ss-off", "ss-out"]);
  });
});
