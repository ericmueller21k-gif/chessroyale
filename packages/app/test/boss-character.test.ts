import { describe, expect, it } from "vitest";
import { fenAfter } from "@chessroyale/chess";
import { beatLine, bossBeat, hash, material, mood, overBeat, pickLine, type Beat, type BeatState } from "../src/characters/boss-beats.ts";
import { battleStarts, newVisit, notTwice } from "../src/characters/said.ts";
import { FUNHOUSE_LINES, funhouseLine } from "../src/components/Boingo.tsx";
import { rushPutLine } from "../src/components/DashRush.tsx";
import { reactionLine } from "../src/components/dice-lines.ts";
import { CLOWN_SOUNDS, MOVE_MEAN_DB, MOVE_PEAK, clownSound } from "../src/characters/clown-sounds.ts";
import { BOSS_KITS, bossKit, placeFacing, poweredKit, stagedKit, type BossKit } from "../src/characters/kits.ts";
import { beatShot, overShots, resultFigures, showing } from "../src/components/BossCharacter.tsx";
import { lineupRoom } from "../src/components/EndScreen.tsx";
import { drawnBox } from "../src/screens/TowerBar.tsx";
import { spriteFrameAt } from "../src/components/BossEffect.tsx";
import { BOSS_ROSTER, END_SCREEN, bossInfo } from "@chessroyale/core";

const kit = bossKit("Boingo the Clown")!;
const state = (moves: string[], over: Partial<BeatState> = {}): BeatState => ({
  stage: "crowd",
  fen: fenAfter(moves),
  history: moves,
  crowdSide: "w",
  lastMove: null,
  ...over,
});

describe("Boingo the Clown: the raid boss at 1500", () => {
  it("takes the 1500 tier, with a character", () => {
    expect(bossInfo(1600).name).toBe("Boingo the Clown");
    expect(kit).not.toBeNull();
  });
});

describe("what the boss does, from the shared match state", () => {
  it("enters at the intro", () => {
    expect(bossBeat(kit, state(["e2e4", "e7e5"], { stage: "intro" }))).toMatchObject({ anim: "entrance", loop: "idle", key: "intro:2" });
  });

  it("thinks after the crowd's move, and is hurt first if the crowd took a piece", () => {
    expect(bossBeat(kit, state(["e2e4", "d7d5", "b1c3"], { stage: "thinking" }))).toMatchObject({ anim: "thinking", loop: "thinking" });
    // White (the crowd) takes the pawn on d5.
    expect(bossBeat(kit, state(["e2e4", "d7d5", "e4d5"], { stage: "thinking" }))).toMatchObject({ anim: "hurt", loop: "thinking", key: "hurt:3" });
    // The boss playing White: the crowd (Black) takes back.
    expect(bossBeat(kit, state(["e2e4", "d7d5", "e4d5", "d8d5"], { stage: "thinking", crowdSide: "b" }))).toMatchObject({ anim: "hurt" });
  });

  it("on its own move: check over a capture over a plain move", () => {
    // Fool's mate: Black (the boss) gives check, having taken nothing.
    const mate = ["f2f3", "e7e5", "g2g4", "d8h4"];
    expect(bossBeat(kit, state(mate, { stage: "bossMove", lastMove: {} })).anim).toBe("check");
    expect(bossBeat(kit, state(["e2e4", "d7d5", "e4d5", "d8d5"], { stage: "bossMove", lastMove: { captured: "p" } })).anim).toBe("capture");
    expect(bossBeat(kit, state(["e2e4", "e7e5"], { stage: "bossMove", lastMove: {} })).anim).toBe("move");
  });

  it("laughs when it strikes a player down", () => {
    const b = bossBeat(kit, state(["e2e4", "e7e5"], { stage: "strike", victim: "p3" }));
    expect(b.anim).toBe("strike");
    expect(kit.ch.anims[kit.anims.strike ?? "strike"]).toBeTruthy();
  });

  it("is smug 3 pawns ahead, rattled 3 behind, else idle (from the material, the same on every device)", () => {
    const start = fenAfter([]);
    expect(material(start, "w")).toBe(39);
    expect(mood(start, "w")).toBe("idle");
    // White without its queen: the boss (Black) is 9 ahead.
    const noQueen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1";
    expect(mood(noQueen, "w")).toBe("smug");
    expect(mood(noQueen, "b")).toBe("rattled");
    expect(bossBeat(kit, { ...state([]), fen: noQueen }).anim).toBe("smug");
  });

  it("bows out at the end: defeat when the crowd wins, victory when it does", () => {
    expect(bossBeat(kit, state(["e2e4"], { stage: "over", result: "crowd" }))).toMatchObject({ anim: "defeat", loop: "defeat" });
    expect(bossBeat(kit, state(["e2e4"], { stage: "over", result: "boss" }))).toMatchObject({ anim: "victory", loop: "victory" });
    expect(bossBeat(kit, state(["e2e4"], { stage: "bossMove", result: "boss", lastMove: {} })).anim).toBe("victory");
  });

  it("is the same on every device: the same state gives the same moment and line", () => {
    const s = state(["e2e4", "d7d5", "e4d5", "d8d5"], { stage: "bossMove", lastMove: { captured: "p" } });
    expect(bossBeat(kit, s)).toEqual(bossBeat(kit, { ...s, history: [...s.history] }));
    expect(bossBeat(kit, s).key).not.toBe(bossBeat(kit, state(["e2e4", "d7d5"], { stage: "bossMove", lastMove: {} })).key);
  });
});

describe("his lines", () => {
  it("are picked by the moment, as often as each moment's chance says", () => {
    const cfg = { lines: { move: ["a", "b", "c"] }, chance: { move: 0.25 } };
    let said = 0;
    const picked = new Set<string>();
    for (let i = 0; i < 4000; i++) {
      const l = pickLine(cfg, "move", `move:${i}`);
      if (l) {
        said++;
        picked.add(l);
      }
      expect(pickLine(cfg, "move", `move:${i}`)).toBe(l);
    }
    expect(said / 4000).toBeGreaterThan(0.21);
    expect(said / 4000).toBeLessThan(0.29);
    expect(picked).toEqual(new Set(["a", "b", "c"]));
    expect(pickLine({ ...cfg, chance: { move: 0 } }, "move", "x")).toBeNull();
    expect(pickLine({ ...cfg, chance: { move: 1 } }, "move", "x")).not.toBeNull();
    expect(hash("abc")).toBe(hash("abc"));
  });

  it("never say a moment's line twice running, and keep each moment's pick (Eric, Dec 13)", () => {
    const cfg = { lines: { power: ["a", "b", "c"] }, chance: { power: 1 } };
    let last: string | null = null;
    for (let i = 0; i < 200; i++) {
      const l = pickLine(cfg, "power", `power:${i}`);
      expect(l).not.toBe(last);
      expect(pickLine(cfg, "power", `power:${i}`)).toBe(l);
      last = l;
    }
    // (One line: said every time.)
    const one = { lines: { power: ["only"] }, chance: { power: 1 } };
    expect([pickLine(one, "power", "x"), pickLine(one, "power", "y")]).toEqual(["only", "only"]);
  });

  it("pick a moment's line only where it's said: a quiet moment never becomes the line said last (review of #1509)", () => {
    newVisit();
    const cfg = { lines: { capture: ["A", "B"] }, chance: { capture: 1 } };
    // (Three of his captures: the first and third hash to A, the quiet one between to B.)
    const at = (p: number) => (hash(`capture:${p}`) >>> 10) % 2;
    const p1 = [...Array(200).keys()].find((p) => at(p) === 0)!;
    const p2 = [...Array(200).keys()].find((p) => p > p1 && at(p) === 1)!;
    const p3 = [...Array(200).keys()].find((p) => p > p2 && at(p) === 0)!;
    const capture = (p: number) => bossBeat(cfg, { stage: "bossMove", fen: fenAfter([]), history: Array<string>(p).fill("e2e4"), crowdSide: "w", lastMove: { captured: "p" } });
    expect(capture(p1)).toMatchObject({ anim: "capture", key: `capture:${p1}`, talks: true });
    expect(beatLine(cfg, capture(p1))).toBe("A");
    // (The quiet one, a power's moment's move: its beat is worked out, never said, so it picks nothing.)
    capture(p2);
    // (The next one said hashes to A as well: it moves on to B, since A was the last heard. Before the fix bossBeat picked B for the
    // quiet move, so this one said A twice running.)
    expect(beatLine(cfg, capture(p3))).toBe("B");
    // (A beat that doesn't talk has no line.)
    expect(beatLine(cfg, { ...capture(p3), talks: false })).toBeNull();
  });

  it("remember the line said last through a rematch, and forget it with a new visit", () => {
    newVisit();
    const pool = ["a", "b", "c"];
    expect(notTwice(pool, "m1", 0)).toBe("a");
    // (A rematch, or the Hidden Boss's second form: its first moment's line isn't the one the last battle's moment said last.)
    battleStarts();
    expect(notTwice(pool, "m2", 0)).toBe("b");
    // (Its moments' picks are forgotten: a key the last battle used picks again.)
    expect(notTwice(pool, "m1", 0)).toBe("a");
    // (A new visit: nothing said last.)
    newVisit();
    expect(notTwice(pool, "m3", 0)).toBe("a");
  });

  it("Boingo's funhouse: by the battle's pick, never the line it said last", () => {
    newVisit();
    const first = funhouseLine({ key: "funhouse:1", pick: 0 });
    expect(first).toBe(FUNHOUSE_LINES[0]);
    // (The second funhouse of the battle with the same pick: the next line, the same on every device.)
    expect(funhouseLine({ key: "funhouse:2", pick: 0 })).toBe(FUNHOUSE_LINES[1]);
    expect(funhouseLine({ key: "funhouse:1", pick: 0 })).toBe(first);
  });

  it("Dash's Rush and the Dice Block's reactions: never the same line twice in a row", () => {
    newVisit();
    for (const off of [1, 3]) {
      const said = Array.from({ length: 30 }, (_, i) => rushPutLine(off, `rush:put:${i}`));
      for (let i = 1; i < said.length; i++) expect(said[i], `${off} off, piece ${i}`).not.toBe(said[i - 1]);
      expect(rushPutLine(off, "rush:put:29")).toBe(said[29]);
    }
    const rolls = Array.from({ length: 60 }, (_, i) => reactionLine("frozen", `dice:${i}`, "knight"));
    for (let i = 1; i < rolls.length; i++) expect(rolls[i], `roll ${i}`).not.toBe(rolls[i - 1]);
    // (The piece's word always fills in.)
    for (let i = 0; i < 60; i++) expect(reactionLine("piece", `drop:${i}`, "pawn")).not.toContain("{piece}");
  });

  it("are short taunts, never instructions, for every moment he reacts to", () => {
    const moments: Beat[] = ["entrance", "move", "capture", "check", "hurt", "thinking", "smug", "rattled", "defeat", "victory", "strike"];
    for (const m of moments) {
      expect(kit.lines[m]?.length, m).toBeGreaterThan(0);
      for (const l of kit.lines[m]!) {
        expect(l.length, l).toBeLessThanOrEqual(28);
        expect(l, l).not.toMatch(/\b(tap|press|click|pick|play|move your|select)\b/i);
      }
    }
  });

  it("are rare: about one moment in four on his moves", () => {
    const moments: Beat[] = ["move", "thinking"];
    for (const m of moments) expect(kit.chance[m]!).toBeLessThanOrEqual(0.15);
  });
});

describe("his animations and sounds", () => {
  it("has an animation for every moment, and a sound for every cue", () => {
    for (const k of Object.values(BOSS_KITS)) {
      const beats: Beat[] = ["entrance", "idle", "thinking", "move", "capture", "hurt", "check", "smug", "rattled", "defeat", "victory", "strike"];
      for (const b of beats) expect(k.ch.anims[k.anims[b] ?? b], b).toBeTruthy();
      for (const a of Object.values(k.ch.anims)) for (const f of a.frames) if (f.cue) expect(k.sounds[f.cue], f.cue).toBeTruthy();
    }
  });

  it("plays a moment's animation once from its start, then its loop by the clock; defeat holds its last frame", () => {
    const beat = { anim: "capture" as Beat, loop: "idle" as const, key: "capture:9" };
    const since = 1_000_000;
    expect(showing(kit, beat, since, since)).toMatchObject({ anim: "capture", frame: 0 });
    expect(showing(kit, beat, since + 10_000, since).anim).toBe("idle");
    const defeat = { anim: "defeat" as Beat, loop: "defeat" as const, key: "over:crowd" };
    const n = kit.ch.anims.defeat!.frames.length;
    expect(showing(kit, defeat, since + 60_000, since)).toMatchObject({ anim: "defeat", frame: n - 1 });
    // Two devices a moment apart in the loop are on the same frame at the same clock time.
    const idle = { anim: "idle" as Beat, loop: "idle" as const, key: "mood:idle:4" };
    expect(showing(kit, idle, 5_000_123, 0)).toEqual(showing(kit, idle, 5_000_123, 4_000_000));
  });

  // (Dec 17: a looping victory with cues played its sounds and a haptic every cycle for as long as he was shown winning. Each kit's
  // `victory` is a one-shot with the cues; `loops.victory` names the same frames looping silent: sprite.ts cuedOnce, silentLoop.)
  it.each(Object.entries(BOSS_KITS))("%s: winning, his victory's cues play once, and the loop after it is silent", (_name, base) => {
    const kits: BossKit[] = [base, ...(base.powered ? [poweredKit(base)] : []), ...(base.stageOf ? [1, 2, 3, 4, 5].map((s) => stagedKit(base, s)) : [])];
    for (const k of kits) {
      const beat = { anim: "victory" as Beat, loop: "victory" as const, key: "over:boss" };
      const shot = k.ch.anims[beatShot(k, beat)]!;
      const cued = shot.frames.filter((f) => f.cue).length;
      const shotMs = shot.loop ? 0 : shot.frames.reduce((t, f) => t + f.ms, 0);
      const since = 1_000_000;
      const heard = new Set<string>();
      for (let t = 0; t <= 60_000; t += 5) {
        const s = showing(k, beat, since + t, since);
        if (!k.ch.anims[s.anim]!.frames[s.frame]!.cue) continue;
        heard.add(s.tag);
        expect(t, `${s.anim} cue after his victory played`).toBeLessThan(shotMs);
      }
      expect(heard.size).toBeLessThanOrEqual(cued);
    }
  });

  // (Dec 17 review: the loop took its phase from the clock, so the figure jumped from the victory's last frame to any frame of the loop.)
  it.each(Object.entries(BOSS_KITS).filter(([, b]) => b.loops?.victory))("%s: his victory loop starts at its first frame as the one-shot ends", (_name, base) => {
    const kits: BossKit[] = [base, ...(base.powered ? [poweredKit(base)] : []), ...(base.stageOf ? [1, 2, 3, 4, 5].map((s) => stagedKit(base, s)) : [])];
    const beat = { anim: "victory" as Beat, loop: "victory" as const, key: "over:boss" };
    for (const k of kits) {
      const shot = k.ch.anims[beatShot(k, beat)]!;
      if (shot.loop || !k.ch.anims[k.loops!.victory!]) continue;
      const shotMs = shot.frames.reduce((t, f) => t + f.ms, 0);
      for (const since of [1_000_000, 1_000_660, 1_234_567]) {
        expect(showing(k, beat, since + shotMs - 1, since).anim).toBe(beatShot(k, beat));
        expect(showing(k, beat, since + shotMs, since), `since ${since}`).toMatchObject({ anim: k.loops!.victory, frame: 0 });
      }
    }
  });

  it("Big Boy's, Chandy's and the Hidden Boss's victories (Dec 17): their sounds once from the first frame, then a silent loop", () => {
    const won = { anim: "victory" as Beat, loop: "victory" as const, key: "over:boss" };
    const since = 1_000_000;
    for (const name of ["Big Boy", "Chandy", "Hidden Boss"]) {
      const k = BOSS_KITS[name]!;
      const shot = k.ch.anims[k.anims.victory!]!;
      expect(shot.loop, name).toBeFalsy();
      expect(shot.frames.some((f) => f.cue), name).toBe(true);
      expect(showing(k, won, since, since), name).toMatchObject({ anim: k.anims.victory, frame: 0 });
      const loop = k.loops!.victory!;
      const len = shot.frames.reduce((t, f) => t + f.ms, 0);
      expect(showing(k, won, since + len + 1, since).anim, name).toBe(loop);
      // (Every rifle stage's twin too: Chandy's `victoryLoop_s1` to `_s5`.)
      for (const [a, an] of Object.entries(k.ch.anims)) if (a === loop || a.startsWith(`${loop}_s`)) expect(an.frames.filter((f) => f.cue), `${name} ${a}`).toEqual([]);
    }
  });

  it("never sounds louder than a piece's move", () => {
    for (const name of CLOWN_SOUNDS) {
      const s = clownSound(name, 44100);
      let peak = 0;
      let sum = 0;
      for (const v of s) {
        expect(Number.isFinite(v)).toBe(true);
        peak = Math.max(peak, Math.abs(v));
        sum += v * v;
      }
      expect(peak, name).toBeLessThan(MOVE_PEAK / 2);
      expect(10 * Math.log10(sum / s.length), name).toBeLessThan(MOVE_MEAN_DB - 2);
    }
  });
});

describe("every boss Eric meets has his three moments (Eric, Nov 28: a strike, a defeat collapse, a nervous loop)", () => {
  const met = BOSS_ROSTER.filter((b) => b.kit && !b.adminOnly);
  it.each(met.map((b) => [b.name, b.kit!] as const))("%s", (_name, kitName) => {
    const kit = BOSS_KITS[kitName]!;
    const anim = (beat: "idle" | "hurt" | "defeat" | "rattled") => kit.anims[beat] ?? beat;
    // His own attack in the God King's save and on the loss screen, never the default slashes.
    expect(kit.kingAttack?.ch.anims[kit.kingAttack.anim]).toBeDefined();
    // Beaten: an animation of its own (not his rest, not his hurt), and the loop he lies in after it.
    expect(kit.ch.anims[anim("defeat")]).toBeDefined();
    expect(anim("defeat")).not.toBe(anim("idle"));
    expect(anim("defeat")).not.toBe(anim("hurt"));
    expect(kit.ch.anims[kit.loops?.defeat ?? anim("defeat")]).toBeDefined();
    // Rattled (3+ pawns down): an animation of its own, not his rest (a loop, or a one-shot whose last frame holds: Folio's).
    const rattled = kit.loops?.rattled ?? anim("rattled");
    expect(rattled).not.toBe(anim("idle"));
    expect(kit.ch.anims[rattled]).toBeDefined();
    // (A phone's bar draws `bar` when he has one: the same names there.)
    if (kit.bar) for (const n of [anim("defeat"), kit.loops?.defeat ?? anim("defeat"), rattled]) expect(kit.bar.anims[n], n).toBeDefined();
  });
});

// (Dec 17: a tower floor's end screen read only the kit's names for its beats, so 15 of 21 bosses stood idle after every floor.)
describe("every boss's tower-floor end screen plays the battle's end beat: his defeat when you win, his victory when he wins", () => {
  it.each(Object.keys(BOSS_KITS))("%s", (name) => {
    const kit = BOSS_KITS[name]!;
    const idle = kit.anims.idle ?? "idle";
    for (const result of ["crowd", "boss", "draw"] as const) {
      const { anim, then } = overShots(kit, result);
      if (result !== "draw") expect(anim, result).not.toBe(idle);
      // The tower floor's figure (SpriteAnim: `anim` once, then `then`) shows what the battle's end screen (`showing`) shows, frame by frame.
      const beat = { ...overBeat(result), key: "k" };
      const since = 1_000_000;
      for (const t of [0, 100, 400, 1000, 2500, 6000, 60_000]) {
        const a = spriteFrameAt(kit.ch, anim, then, since + t, since);
        const b = showing(kit, beat, since + t, since);
        // (A loop's frame runs by the clock on the battle's screen and from the start on the floor's: the same loop, its own phase.)
        const looped = kit.ch.anims[b.anim]!.loop;
        expect({ anim: a.anim, frame: looped ? 0 : a.frame }, `${result} at ${t}`).toEqual({ anim: b.anim, frame: looped ? 0 : b.frame });
      }
    }
  });
});

// (Dec 17: those end beats reach past the idle the lineup places him by: Ginger's victory 37 px up into the XP line, Don Dough's 39 px right.)
describe("a tower floor's lineup keeps room for every frame its bosses' end beats draw, around the place and size their idles give them", () => {
  (globalThis as { ImageData?: unknown }).ImageData ??= class {
    constructor(
      readonly data: Uint8ClampedArray,
      readonly width: number,
      readonly height: number,
    ) {}
  };
  const box = { w: 220, h: 104 }; // (EndScreen.tsx `LINEUP`: his idle stands centered on its floor, fit to END_SCREEN.frontBoss.)
  it.each(Object.keys(BOSS_KITS))("%s in front", (name) => {
    const kit = BOSS_KITS[name]!;
    const idleName = kit.anims.idle ?? "idle";
    const idle = drawnBox(name, kit.ch, idleName);
    const s = Math.min(END_SCREEN.bossMaxScale, END_SCREEN.frontBoss.w / (idle.right - idle.left), END_SCREEN.frontBoss.h / (idle.bottom - idle.top));
    const turned = placeFacing(kit, kit.ch, "results").mirror;
    for (const [tone, over] of [["win", "crowd"], ["loss", "boss"], ["draw", "draw"]] as const) {
      const room = lineupRoom([name], tone);
      // (Every frame he shows: the idle's box placed at its spot, each drawn pixel's column turned about it as `.es-mirror` turns him.)
      const left = box.w / 2 - ((idle.right - idle.left) * s) / 2;
      const top = box.h - (idle.bottom - idle.top) * s;
      for (const a of resultFigures(kit, over)) {
        const f = drawnBox(name, kit.ch, a);
        const [l, r] = turned ? [idle.right + idle.left - f.right, idle.right + idle.left - f.left] : [f.left, f.right];
        expect(left + (l - idle.left) * s, `${tone} ${a} left`).toBeGreaterThanOrEqual(-room.left);
        expect(left + (r - idle.left) * s, `${tone} ${a} right`).toBeLessThanOrEqual(box.w + room.right);
        expect(top + (f.top - idle.top) * s, `${tone} ${a} top`).toBeGreaterThanOrEqual(-room.top);
        expect(top + (f.bottom - idle.top) * s, `${tone} ${a} bottom`).toBeLessThanOrEqual(box.h + room.bottom);
      }
      // (Only room: nothing his beat doesn't reach. His idle alone needs none, so a boss whose beat stays inside it keeps the lineup's box.)
      if (resultFigures(kit, over).every((a) => a === idleName)) expect(room, tone).toEqual({ top: 0, bottom: 0, left: 0, right: 0 });
    }
  });
  it("the two that reach farthest get it: Ginger's victory over the lineup, Don Dough's too, his two behind him included", () => {
    expect(lineupRoom(["Ginger"], "loss").top).toBeGreaterThanOrEqual(30);
    expect(lineupRoom(["Don Dough", "Tiger", "Timber"], "loss").top).toBeGreaterThanOrEqual(lineupRoom(["Don Dough"], "loss").top);
    expect(lineupRoom(["Don Dough"], "loss").top).toBeGreaterThanOrEqual(24);
  });
});
