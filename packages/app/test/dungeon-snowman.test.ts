import { readFileSync } from "node:fs";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, RAID_SETTINGS, SNOWMAN_MATCH, matchClockSettings, wallLine, type Settings } from "@chessroyale/core";
import { SNOWMAN, SNOWMAN_BEATS, legalMoves, type UciEngine } from "@chessroyale/chess";
import { loadOpenings, SoloMatch } from "../src/solo.ts";
import { piecesOf, timeUpFen, timeUpLine, timeUpParts } from "../src/dungeon/holiday/SnowmanTimeUp.tsx";
import { rowsOf } from "./boss-bar-lines.test.ts";
import { SNOWMAN_SHEET_ANIMS, snowmanSheetHash } from "../../../scripts/bake-dungeon-snowman.ts";
import { animsMade, frameKeys, renderFrame } from "../src/characters/sprite.ts";
import type { Beat } from "../src/characters/boss-beats.ts";
import { ABOMINABLE_SNOWMAN as ch, ABOMINABLE_SNOWMAN_BOSS as boss } from "../src/dungeon/holiday/abominable-snowman.ts";
import { ABOMINABLE_SNOWMAN_KIT as kit } from "../src/dungeon/holiday/abominable-snowman-kit.ts";
import { ABOMINABLE_SNOWMAN_BATTLE_LINES, ABOMINABLE_SNOWMAN_GOODBYES, ABOMINABLE_SNOWMAN_LINES, ABOMINABLE_SNOWMAN_TIMEUP_LINES } from "../src/dungeon/holiday/abominable-snowman-lines.ts";
import { loadWords } from "../src/i18n/index.ts";
import { presentLine, wallSay, wonLine, type SnowmanQuest } from "../src/dungeon/holiday/snowman-net.ts";
import { ABOMINABLE_SNOWMAN_SHEET as sheet } from "../src/dungeon/holiday/abominable-snowman-sheet.ts";
import { barFit, extentOf, momentOk, restExtent, restOk } from "./bar-fit.ts";

// (The opening library is its own chunk, loaded on first use: solo.ts.)
beforeAll(() => loadOpenings());

// The Holiday Dungeon's mini boss (Eric, Dec 18: "an abominable snowman, it really just a glorified minion"): a minion's sprite and
// lines with more to them. docs/decisions/2026-12-18-abominable-snowman.md.
describe("the Abominable Snowman (the Holiday Dungeon's mini boss)", () => {
  it("has a minion's animations: a looping idle and walk, and the moment he spots you with its roar's cue", () => {
    expect(Object.keys(ch.anims).sort()).toEqual(["idle", "spot", "walk"]);
    expect(ch.anims.idle!.loop).toBe(true);
    expect(ch.anims.walk!.loop).toBe(true);
    expect(ch.anims.spot!.loop).toBe(false);
    expect(ch.anims.spot!.frames.some((f) => f.cue === "roar")).toBe(true);
  });

  it("draws every part only with colors in his palette, and a frame's own colors only for keys he has", () => {
    for (const anim of Object.values(ch.anims)) for (const f of anim.frames) for (const k of Object.keys(f.pal ?? {})) expect(ch.palette).toHaveProperty(k);
    for (const [name, part] of Object.entries(ch.parts))
      for (const row of part.grid) for (const k of row) if (k !== "." && k !== " ") expect(ch.palette, `${name}: "${k}"`).toHaveProperty(k);
  });

  it("renders every frame whole, with nothing cut off at the frame's edge, standing on his ground point", () => {
    for (const [name, anim] of Object.entries(ch.anims))
      anim.frames.forEach((f, i) => {
        expect(renderFrame(ch, f).data.length).toBe(ch.w * ch.h * 4);
        const keys = frameKeys(ch, f);
        const edge = [...keys[0]!, ...keys[ch.h - 1]!, ...keys.map((r) => r[0]), ...keys.map((r) => r[ch.w - 1])];
        expect(edge.filter(Boolean), `${name} frame ${i + 1}`).toEqual([]);
        const [fx, fy] = ch.foot;
        expect(keys[fy - 1]!.slice(fx - 14, fx + 14).some(Boolean), `${name} frame ${i + 1}'s feet`).toBe(true);
      });
  });

  it("is bigger than a minion's frame and smaller than two of them", () => {
    // (A minion's frame is 40 x 44, about 30 px of figure: scripts/dungeon-stills/minions on claude/dungeon-stills.)
    const keys = frameKeys(ch, ch.anims.idle!.frames[0]!);
    const rows = keys.map((r) => r.some(Boolean));
    const tall = rows.lastIndexOf(true) - rows.indexOf(true) + 1;
    expect(tall).toBeGreaterThan(40);
    expect(tall).toBeLessThan(60);
  });

  it("costs nothing until he is shown, and little then (Eric, Dec 18: nothing may slow the frame rate)", () => {
    // Reading an animation paints it once: a second read makes nothing new.
    for (const anim of Object.values(ch.anims)) void anim.frames.length;
    const made = animsMade();
    const parts = Object.keys(ch.parts).length;
    for (let i = 0; i < 3; i++) for (const anim of Object.values(ch.anims)) for (const f of anim.frames) expect(f.layers.length).toBe(5);
    expect(animsMade()).toBe(made);
    expect(Object.keys(ch.parts).length).toBe(parts);
    // A canvas drawn again is the same part: standing, his feet are one part in all fourteen frames, and the lights blink by the palette.
    expect(new Set([ch.anims.idle!, ch.anims.spot!].flatMap((a) => a.frames.map((f) => f.layers[0]!.part))).size).toBe(1);
    // (The parts his map frames use: his match's moments add their own to the same table, only once a match reads them.)
    expect(new Set(Object.values(ch.anims).flatMap((a) => a.frames.flatMap((f) => f.layers.map((l) => l.part)))).size).toBeLessThan(30);
  });

  it("has a baked sheet that matches the sprite, so a screen loads one picture and runs none of his art code", () => {
    expect(sheet.hash, "run node scripts/bake-dungeon-snowman.ts").toBe(snowmanSheetHash(ch));
    expect([...sheet.rows]).toEqual([...SNOWMAN_SHEET_ANIMS]);
    expect([sheet.id, sheet.w, sheet.h, [...sheet.foot]]).toEqual([ch.id, ch.w, ch.h, [...ch.foot]]);
    for (const a of SNOWMAN_SHEET_ANIMS) expect([...sheet.ms[a]]).toEqual(ch.anims[a]!.frames.map((f) => f.ms));
    expect(ch.anims.spot!.frames[sheet.roarAt]!.cue).toBe("roar");
    // (The picture's size, from its header: a column a frame of the longest row, a row an animation.)
    const png = readFileSync(new URL("../src/dungeon/holiday/abominable-snowman.png", import.meta.url));
    const cols = Math.max(...SNOWMAN_SHEET_ANIMS.map((a) => ch.anims[a]!.frames.length));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([cols * ch.w, SNOWMAN_SHEET_ANIMS.length * ch.h]);
    expect(png.length).toBeLessThan(16 * 1024);
  });

  it("says three lines for each moment, each a whole sentence", () => {
    for (const lines of [ABOMINABLE_SNOWMAN_LINES.spot, ABOMINABLE_SNOWMAN_LINES.beaten]) {
      expect(lines.length).toBe(3);
      expect(new Set(lines).size).toBe(3);
      for (const l of lines) expect(l, l).toMatch(/^[A-Z].*[.?!]$/);
    }
  });
});

// His match (docs/decisions/2026-12-18-abominable-snowman-kit.md): a boss kit in the minions' form, with no powers.
describe("the Abominable Snowman in his match", () => {
  /** Every moment a boss character plays (characters/boss-beats.ts; test/boss-kits.test.ts). */
  const BEATS: Beat[] = ["entrance", "idle", "thinking", "move", "capture", "hurt", "check", "smug", "rattled", "defeat", "victory", "strike"];
  /** The rows a line takes in the boss bar's bubble on a small phone: 20 characters a row, words whole (test/boss-bar-lines.test.ts). */
  const rowsOf = (text: string): number => {
    let rows = 1;
    let len = 0;
    for (const word of text.split(/\s+/).filter(Boolean)) {
      if (len === 0) len = word.length;
      else if (len + 1 + word.length <= 20) len += 1 + word.length;
      else {
        rows++;
        len = word.length;
      }
    }
    return rows;
  };

  it("never says the present is yours as he's beaten (a device's or a held win grants nothing), and his wall's card says nothing untrue before a try", async () => {
    expect(ABOMINABLE_SNOWMAN_BATTLE_LINES.defeat!.every((l) => !/present/i.test(l) && rowsOf(l) <= 2)).toBe(true);
    // (The server not reached: no try has failed yet. The review of #1587, N1 and N4.)
    await loadWords(["dungeon"]);
    expect(wallSay(null)).toBe("The wall can't be broken right now. Try again soon.");
    // (Signed in: what it costs and what you have, as the server's own line says it.)
    expect(wallSay({ wall: "standing", cost: 5, have: 3, prize: "open", signedIn: true })).toBe(wallLine(3));
  });

  it("a refereed win not settled yet says nothing of the present; any other win says where it is", () => {
    const quest = (prize: SnowmanQuest["prize"]): SnowmanQuest => ({ wall: "broken", cost: 5, have: 0, prize, signedIn: true });
    expect([wonLine(true, quest("open")), wonLine(true, null)]).toEqual(["", ""]);
    for (const [refereed, prize] of [[true, "granted"], [true, "held"], [false, "open"]] as const) expect(wonLine(refereed, quest(prize))).toBe(presentLine(quest(prize)));
  });

  it("is the map's figure with a battle's moments and without the map's own", () => {
    // (His id in a match is his roster id, as every kit's figure's: boss-kits.test.ts. The map's figure keeps its own.)
    expect([boss.id, boss.w, boss.h, [...boss.foot]]).toEqual(["abominable-snowman", ch.w, ch.h, [...ch.foot]]);
    expect(boss.parts).toBe(ch.parts);
    expect(boss.boss).toBe(true);
    expect(boss.anims.idle).toBe(ch.anims.idle);
    expect(Object.keys(boss.anims)).not.toContain("walk");
    expect(Object.keys(boss.anims)).not.toContain("spot");
  });

  it("has an animation for every moment of a boss battle: four loops, the rest played once", () => {
    for (const beat of BEATS) expect(kit.ch.anims[kit.anims[beat] ?? beat], beat).toBeTruthy();
    for (const name of ["idle", "thinking", "smug", "rattled", "victory"]) expect(boss.anims[name]!.loop, name).toBe(true);
    for (const name of ["entrance", "move", "capture", "hurt", "check", "defeat"]) expect(boss.anims[name]!.loop, name).toBe(false);
    // Beaten, he holds his last frame: sitting, his lights out.
    expect(boss.anims.defeat!.frames.at(-1)!.ms).toBeGreaterThanOrEqual(900);
  });

  it("renders every battle frame whole, inside the frame's edge, with colors he has, on his ground point", () => {
    for (const [name, anim] of Object.entries(boss.anims))
      anim.frames.forEach((f, i) => {
        for (const k of Object.keys(f.pal ?? {})) expect(boss.palette).toHaveProperty(k);
        expect(f.layers.length).toBe(5);
        const keys = frameKeys(boss, f);
        const edge = [...keys[0]!, ...keys[boss.h - 1]!, ...keys.map((r) => r[0]), ...keys.map((r) => r[boss.w - 1])];
        expect(edge.filter(Boolean), `${name} frame ${i + 1}`).toEqual([]);
        const [fx, fy] = boss.foot;
        expect(keys[fy - 1]!.slice(fx - 14, fx + 14).some(Boolean), `${name} frame ${i + 1}'s feet`).toBe(true);
      });
    for (const [name, part] of Object.entries(boss.parts))
      for (const row of part.grid) for (const k of row) if (k !== "." && k !== " ") expect(boss.palette, `${name}: "${k}"`).toHaveProperty(k);
  });

  it("has no sound of its own yet, and no cue in a battle frame", () => {
    expect(kit.sounds).toEqual({});
    for (const anim of Object.values(boss.anims)) for (const f of anim.frames) expect(f.cue).toBeUndefined();
  });

  it("says three lines for every moment, each a whole sentence that fits the bar's bubble in two rows", () => {
    for (const beat of BEATS.filter((b) => b !== "idle")) {
      const lines = kit.lines[beat] ?? [];
      expect(lines.length, beat).toBe(3);
      expect(new Set(lines).size, beat).toBe(3);
      for (const l of lines) {
        expect(l, l).toMatch(/^[A-Z].*[.?!]$/);
        expect(rowsOf(l), l).toBeLessThanOrEqual(2);
        expect(/\p{Extended_Pictographic}/u.test(l), l).toBe(false);
      }
    }
    // (His powers, Dec 21: three lines each for his Snowball, the Avalanche's warning and the Avalanche; none for a hit they don't have.)
    for (const beat of ["power", "ultimateWarn", "ultimate"] as const) {
      const lines = kit.lines[beat] ?? [];
      expect(lines.length, beat).toBe(3);
      for (const l of lines) {
        expect(l, l).toMatch(/^[A-Z].*[.?!]$/);
        expect(rowsOf(l), l).toBeLessThanOrEqual(2);
      }
      expect(kit.ch.anims[kit.anims[beat]!], beat).toBeTruthy();
    }
    for (const beat of ["powerHit", "ultimateHit"] as const) expect(kit.lines[beat]).toBeUndefined();
    // The result screen always says his line, and his goodbyes fit the town's bubble (test/boss-result-lines.test.ts).
    expect([kit.chance.victory, kit.chance.defeat, kit.chance.entrance]).toEqual([1, 1, 1]);
    expect(ABOMINABLE_SNOWMAN_GOODBYES.length).toBe(3);
    for (const l of ABOMINABLE_SNOWMAN_GOODBYES) {
      expect(l, l).toMatch(/^[A-Z].*[.?!]$/);
      expect(l.length, l).toBeLessThanOrEqual(60);
    }
  });

  it("fits a phone's boss bar whole at the size and place his kit gives, as every boss does", () => {
    // (The roster's own measure, test/bar-fit.ts. He faces the board as drawn, so nothing is mirrored.)
    const rest = restExtent(boss);
    const all = extentOf(boss, Object.keys(boss.anims));
    const { barScale, barShift, barName } = kit;
    expect({ barScale, barShift, barName }).toEqual(barFit(rest, all));
    expect(restOk(rest, barScale!, barShift!, barName!)).toBe(true);
    expect(momentOk(all, barScale!, barShift!)).toBe(true);
  });

  it("has a portrait inside his frame that shows his face", () => {
    const p = kit.portrait;
    expect(p.x >= 0 && p.y >= 0 && p.x + p.w <= boss.w && p.y + p.h <= boss.h).toBe(true);
    const keys = frameKeys(boss, boss.anims[p.anim]!.frames[p.frame]!);
    // (His eyes' dark key, inside the portrait's box.)
    const inBox = keys.slice(p.y, p.y + p.h).flatMap((r) => r.slice(p.x, p.x + p.w));
    expect(inBox.filter(Boolean).length).toBeGreaterThan((p.w * p.h) / 2);
  });

  it("costs nothing until a match reads a moment, and that moment only", () => {
    const made = animsMade();
    void kit.portrait;
    void kit.lines;
    expect(animsMade()).toBe(made);
    const again = boss.anims.victory!.frames.length;
    const after = animsMade();
    expect(boss.anims.victory!.frames.length).toBe(again);
    expect(animsMade()).toBe(after);
  });
});

// ---------------- His clock and his scene (Dec 21) ----------------

/** A stand-in engine: its searches answer at once with the first legal moves (boss-clock.test.ts's). `slow`: his move takes that long. */
const clockEngine = (slow = { ms: 0 }) =>
  ({
    topMoves: async (fen: string, n: number) => legalMoves(fen).slice(0, n).map((move) => ({ move, expected: 0.5 })),
    scoreMoves: async (_fen: string, moves: string[]) => moves.map((move) => ({ move, expected: 0.5 })),
    topMovesAt: async (fen: string) => legalMoves(fen).slice(0, 1).map((move) => ({ move, expected: 0.5 })),
    playAtElo: async (fen: string) => (slow.ms ? await new Promise((r) => setTimeout(r, slow.ms)) : null, legalMoves(fen)[0]!),
  }) as unknown as UciEngine;

describe("his clock on the device (his server's match out of reach): the same one clock (Eric, Dec 21)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
    vi.stubGlobal("location", { search: "" });
    vi.stubGlobal("Worker", class { onmessage = null; onerror = null; postMessage() {} terminate() {} });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  /** His fight on this device as the maze starts it (App.tsx startSolo), on a `seconds` clock. */
  const fight = (seconds: number, slow = { ms: 0 }) => {
    const m = new SoloMatch([clockEngine(slow)], "Ann", { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossId: SNOWMAN_MATCH.boss, bossHidden: false, bossDifficulty: 0, bossFixedElo: 1600, ...matchClockSettings(seconds) } as Settings);
    m.start();
    return m;
  };
  const until = async (m: SoloMatch, ok: () => boolean, ms = 60_000) => {
    for (let t = 0; t < ms && !ok(); t += 50) await vi.advanceTimersByTimeAsync(50);
    return ok();
  };
  const plies = (m: SoloMatch) => m.runner.boards.get(m.runner.state.boards[0]!)!.history.length;

  it("runs through his turns with no increment: every turn ends at the clock's one end; run out on your turn, his scene, then the loss", async () => {
    const m = fight(20);
    expect(await until(m, () => m.phase.kind === "play")).toBe(true);
    const end = m.runner.matchClockEndsAt()!;
    expect(end).toBeGreaterThan(Date.now());
    expect((m.phase as { deadline: number }).deadline).toBe(end);
    // (Two moves of yours, and his replies: the same end each turn, the clock never stopped nor topped up.)
    for (let i = 0; i < 2; i++) {
      await vi.advanceTimersByTimeAsync(1500);
      const p = m.phase as { kind: string; board: { fen: string } };
      m.submit((m.runner.crowdAllowed() ?? legalMoves(p.board.fen))[0]!);
      expect(await until(m, () => m.phase.kind === "play" && plies(m) > 0 && (m.phase as { deadline: number }).deadline === end)).toBe(true);
    }
    expect(m.runner.matchClockEndsAt()).toBe(end);
    // (Then nothing: at the clock's end the turn is out, lost on time, no move played for you.)
    const before = plies(m);
    expect(await until(m, () => m.phase.kind === "boss" && !!(m.phase as { timeUp?: boolean }).timeUp)).toBe(true);
    expect(Date.now() - end).toBeLessThan(1000);
    expect(plies(m)).toBe(before);
    const scene = m.phase as { until: number };
    expect(scene.until - Date.now()).toBeGreaterThan(SNOWMAN_BEATS.timeUp.total - 1000);
    expect(await until(m, () => m.phase.kind === "results")).toBe(true);
    expect(Date.now()).toBeGreaterThanOrEqual(scene.until);
    expect(m.phase).toMatchObject({ kind: "results", timeout: true, bossResult: "boss" });
    m.dispose();
  });

  it("run out on your turn with a slow engine: his scene at once, never after a wait for scores (Eric, Dec 22)", async () => {
    const slow = { ms: 0 };
    const m = fight(10, slow);
    expect(await until(m, () => m.phase.kind === "play")).toBe(true);
    const end = m.runner.matchClockEndsAt()!;
    slow.ms = 20_000;
    expect(await until(m, () => m.phase.kind === "boss" && !!(m.phase as { timeUp?: boolean }).timeUp)).toBe(true);
    expect(Date.now() - end).toBeLessThan(1000);
    expect(await until(m, () => m.phase.kind === "results", 20_000)).toBe(true);
    expect(m.phase).toMatchObject({ kind: "results", timeout: true, bossResult: "boss" });
    m.dispose();
  });

  it("run out while he thinks: the battle ends at the clock's end, and his move, late, is never played", async () => {
    const slow = { ms: 0 };
    const m = fight(10, slow);
    expect(await until(m, () => m.phase.kind === "play")).toBe(true);
    const end = m.runner.matchClockEndsAt()!;
    // (Your move with two seconds left, and his reply takes ten.)
    await vi.advanceTimersByTimeAsync(end - Date.now() - 2000);
    slow.ms = 10_000;
    const p = m.phase as { board: { fen: string } };
    m.submit((m.runner.crowdAllowed() ?? legalMoves(p.board.fen))[0]!);
    expect(await until(m, () => m.phase.kind === "boss" && !!(m.phase as { timeUp?: boolean }).timeUp)).toBe(true);
    expect(Date.now() - end).toBeLessThan(200);
    const after = plies(m);
    expect(await until(m, () => m.phase.kind === "results", 20_000)).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(plies(m)).toBe(after);
    expect(m.phase).toMatchObject({ kind: "results", timeout: true, bossResult: "boss" });
  });
});

describe("his scene as his clock runs out (Eric, Dec 21): a blizzard, every piece frozen at once, his line, then they crack and shatter", () => {
  const T = SNOWMAN_BEATS.timeUp;
  it("plays in that order, all within its hold", () => {
    const at = (t: number) => timeUpParts(t);
    expect(at(0)).toMatchObject({ blizzard: true, ice: "none", line: false, shatter: false, gone: false });
    expect(at(T.freezeAt)).toMatchObject({ ice: "freeze", line: false });
    expect(at(T.lineAt)).toMatchObject({ ice: "freeze", line: true, shatter: false });
    expect(at(T.crackAt)).toMatchObject({ ice: "crack", shatter: false, gone: false });
    expect(at(T.shatterAt)).toMatchObject({ ice: "none", shatter: true, gone: false });
    expect(at(T.goneAt)).toMatchObject({ shatter: true, gone: true });
    expect(at(T.total - 1)).toMatchObject({ blizzard: false, shatter: false, gone: true });
    expect(T.freezeAt < T.lineAt && T.lineAt < T.crackAt && T.crackAt < T.shatterAt && T.shatterAt < T.goneAt && T.goneAt < T.total).toBe(true);
    expect(T.total).toBe(SNOWMAN.timeUpMs);
  });

  it("freezes every piece of yours left at once, and they go as they shatter: his stay", () => {
    const fen = "4k3/8/8/8/8/8/PPP5/R3K2r w - - 0 1";
    expect(piecesOf(fen, "w")).toEqual(["a1", "e1", "a2", "b2", "c2"]);
    expect(timeUpFen(fen, "w", T.goneAt - 1)).toBe(fen);
    expect(timeUpFen(fen, "w", T.goneAt)).toBe("4k3/8/8/8/8/8/8/7r w - - 0 1");
    expect(timeUpFen(fen.replace(" w ", " b "), "b", T.goneAt).split(" ")[0]).toBe("8/8/8/8/8/8/PPP5/R3K3");
  });

  it("says one of four lines about being frozen forever, each fitting his bubble, the same for a position everywhere", () => {
    expect(ABOMINABLE_SNOWMAN_TIMEUP_LINES.length).toBeGreaterThanOrEqual(4);
    for (const l of ABOMINABLE_SNOWMAN_TIMEUP_LINES) {
      expect(rowsOf(l), l).toBeLessThanOrEqual(2);
      expect(l.toLowerCase()).toMatch(/froz|freeze/);
    }
    const fen = "4k3/8/8/8/8/8/PPP5/R3K2r w - - 0 1";
    expect(ABOMINABLE_SNOWMAN_TIMEUP_LINES).toContain(timeUpLine(fen));
    expect(timeUpLine(fen)).toBe(timeUpLine(fen));
  });
});
