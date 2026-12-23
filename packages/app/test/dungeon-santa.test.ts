import { describe, expect, it } from "vitest";
import { KING_ATTACK, KING_ATTACKERS, SANTA_MISSING, kingAttackHits, missingPiece, pieceAt, withPiece } from "@chessroyale/chess";
import { BOSS_ROSTER, adminFirstBosses, chooseBoss, dungeonOnly, guestBosses, hiddenBosses, isDungeonBoss, isMinion, isPlayable, menuBosses, playableBosses, tokenBosses, towerPool, unlockBosses } from "@chessroyale/core";
import { pickLine, type Beat } from "../src/characters/boss-beats.ts";
import { BOSS_KITS } from "../src/characters/kits.ts";
import { EFFECTS } from "../src/characters/power-art.ts";
import { SANTA, SANTA_ATTACK, SANTA_HELD, SANTA_PORTRAIT } from "../src/characters/santa.ts";
import { animLength, frameKeys, renderFrame, type Anim, type Frame } from "../src/characters/sprite.ts";
import { KING_MIDDLE } from "../src/components/KingAttack.tsx";
import { SANTA_CHANCE, SANTA_GOODBYES, SANTA_LINES, SANTA_MISSING_LINES } from "../src/dungeon/holiday/santa-lines.ts";
import { SANTA_SOUNDS, santaSound } from "../src/dungeon/holiday/santa-sounds.ts";
import { MOVE_MEAN_DB, MOVE_PEAK } from "../src/characters/synth.ts";
import { askHoldMs, boardBeforeLanding, missingInAir, missingLines } from "../src/dungeon/holiday/SantaMissing.tsx";
import { typeMs } from "../src/speech.tsx";
import { SPEECH } from "@chessroyale/core";

// Santa, the holiday dungeon's boss, as a plain boss (Eric's brief, Dec 17: "until a power is described he plays without it"; the
// director, Dec 18: his character first, on the path a boss with no powers takes). The shared checks (his face toward the king, his
// place at all 64 squares, his effect his own, his lines' fit in the bar) walk every kit in their own files; these are his own.

const kit = BOSS_KITS.Santa!;
const starts = (a: Anim) => {
  let t = 0;
  return a.frames.map((f) => {
    const s = t;
    t += f.ms;
    return s;
  });
};

describe("Santa on the roster", () => {
  const boss = BOSS_ROSTER.find((b) => b.id === "santa")!;
  it("is met where the dungeon asks for him by id, his dungeon's own boss with his two powers, and is on the server's list of attackers", () => {
    expect(boss).toMatchObject({ name: "Santa", kit: "Santa", powers: { passive: "naughtynice", ultimate: "sleighride" }, dungeon: true, unlock: "dungeon" });
    // (His dungeon's boss, no minion: he has powers. On no menu, tower floor or random pick; on the Boss Battle picker only as his card,
    // locked until his dungeon match is won (Dec 21).)
    expect(isMinion(boss)).toBe(false);
    expect(isDungeonBoss(boss) && dungeonOnly(boss)).toBe(true);
    expect(isPlayable(boss)).toBe(false);
    expect(chooseBoss(0.5, "santa")).toBe(boss);
    for (const list of [playableBosses(), menuBosses({ admin: true, raid: false }), hiddenBosses(), adminFirstBosses(), tokenBosses()]) expect(list).not.toContain(boss);
    expect(unlockBosses()).toContain(boss);
    expect(towerPool(undefined, BOSS_ROSTER, { unfinished: true, admin: true })).not.toContain("santa");
    expect(guestBosses()).not.toContain("santa");
    expect(KING_ATTACKERS).toContain("santa");
    // (His figure by his roster id: an admin's test link and the browser checks open him by it.)
    expect(kit.ch.id).toBe(boss.id);
  });
});

describe("Santa's sounds (Dec 21: his victory and defeat were silent)", () => {
  it("his own pack: his bell's toll once as he wins, his slump as he's beaten, each under a move's loudness", () => {
    expect(kit.sounds).toEqual({ toll: "santaToll", slump: "santaSlump" });
    expect(kit.loops).toEqual({ victory: "victoryLoop" });
    const cues = (n: string) => SANTA.anims[n]!.frames.map((f) => f.cue ?? null).filter(Boolean);
    expect([cues("victory"), cues("victoryLoop"), cues("defeat")]).toEqual([["toll"], [], ["slump"]]);
    // (No other frame of his sounds: the missing piece's scene keeps its own clock.)
    for (const [n, a] of Object.entries(SANTA.anims)) if (n !== "victory" && n !== "defeat") expect(a.frames.some((f) => f.cue), n).toBe(false);
    // (The loop goes on from the same frames: nothing moves as the toll's pass ends.)
    expect(SANTA.anims.victoryLoop!.frames.map((f) => f.ms)).toEqual(SANTA.anims.victory!.frames.map((f) => f.ms));
    for (const rate of [24000, 44100, 48000])
      for (const name of SANTA_SOUNDS) {
        const s = santaSound(name, rate);
        let peak = 0;
        let sum = 0;
        for (const v of s) {
          expect(Number.isFinite(v)).toBe(true);
          peak = Math.max(peak, Math.abs(v));
          sum += v * v;
        }
        expect(peak, name).toBeLessThan(MOVE_PEAK / 2);
        const db = 10 * Math.log10(sum / s.length);
        expect(db, name).toBeLessThan(MOVE_MEAN_DB - 2);
        expect(db, name).toBeGreaterThan(MOVE_MEAN_DB - 9);
        expect(s.length / rate, name).toBeLessThan(1.6);
      }
  });
});

describe("Santa's figure", () => {
  it("has every animation a boss battle plays, each made on first use, the loops looping and the rest playing once", () => {
    // (`drive`: his pose at the reins of his sleigh, for his Ultimate Sleigh Ride: santa-sleigh.test.ts.)
    // (His victory plays once with his bell's toll, then goes on silent in `victoryLoop`, his kit's loop for it: Dec 21.)
    const loops = ["idle", "thinking", "smug", "rattled", "victoryLoop", "drive"];
    // (His missing piece's two, one for the knight and one for the bishop he pulls from his bag: below.)
    const once = ["entrance", "move", "capture", "hurt", "check", "defeat", "victory", "missingKnight", "missingBishop"];
    expect(Object.keys(SANTA.anims).sort()).toEqual([...loops, ...once].sort());
    for (const n of loops) expect(SANTA.anims[n]!.loop, n).toBe(true);
    for (const n of once) expect(SANTA.anims[n]!.loop, n).toBe(false);
    // (The kit's own moment plays an animation he has.)
    for (const a of Object.values(kit.anims ?? {})) expect(SANTA.anims[a as string]).toBeDefined();
    // (A second read gives the same frames: nothing is drawn again.)
    expect(SANTA.anims.idle!.frames).toBe(SANTA.anims.idle!.frames);
    expect(SANTA.boss).toBe(true);
  });

  it("never touches his frame's edge, and every pixel and speck is in his palette", () => {
    for (const [name, a] of Object.entries(SANTA.anims))
      a.frames.forEach((f, i) => {
        const keys = frameKeys(SANTA, f);
        const edge = [...keys[0]!, ...keys[SANTA.h - 1]!, ...keys.map((r) => r[0]), ...keys.map((r) => r[SANTA.w - 1])];
        expect(edge.filter(Boolean), `${name} ${i + 1}`).toEqual([]);
        for (const [, , k] of f.specks ?? []) expect(SANTA.palette[k], `${name} speck ${k}`).toBeDefined();
      });
  });

  it("wears a plain black crown on his gold buckle, only its top (Eric, Dec 18), in every frame", () => {
    const gold = [SANTA.palette.g, SANTA.palette.G];
    const hex = (d: Uint8ClampedArray | Uint8Array, i: number) => `#${[d[i], d[i + 1], d[i + 2]].map((v) => v!.toString(16).padStart(2, "0")).join("")}`;
    for (const [name, a] of Object.entries(SANTA.anims))
      a.frames.forEach((f, n) => {
        const { w, h, data } = renderFrame(SANTA, f);
        // The crown: a black row ten wide with gold either side of it (its band), and its three points two rows above.
        let found = false;
        for (let y = 2; y < h && !found; y++)
          for (let x = 1; x + 10 < w && !found; x++) {
            const row = (yy: number, x0: number, x1: number) => Array.from({ length: x1 - x0 + 1 }, (_, i) => hex(data, (yy * w + x0 + i) * 4));
            if (!row(y, x, x + 9).every((c) => c === SANTA.palette.b)) continue;
            if (!gold.includes(hex(data, (y * w + x - 1) * 4)) || !gold.includes(hex(data, (y * w + x + 10) * 4))) continue;
            const top = row(y - 3, x, x + 9).map((c) => (c === SANTA.palette.b ? "b" : gold.includes(c) ? "." : "?")).join("");
            found = top === "b...bb...b";
          }
        expect(found, `${name} ${n + 1}`).toBe(true);
      });
  });

  it("shows he's losing at a glance: hurt and rattled change his whole outline, never a pixel or two (the director's browser check, Dec 19)", () => {
    // (Before: his hurt and rattled frames were his standing one with his head a pixel or two to one side, and at the dock's size
    // nobody could tell he was losing. Now his hat is askew, his bag slips and he leans back from the board. The measure is his
    // outline: the pixels drawn in one frame and empty in the other. His breathing moves 145 of them and his slow nod 268.)
    const stand = frameKeys(SANTA, SANTA.anims.idle!.frames[0]!);
    const outline = (f: Frame) => {
      let moved = 0;
      frameKeys(SANTA, f).forEach((row, y) => row.forEach((c, x) => void ((c !== null) !== (stand[y]![x] !== null) && moved++)));
      return moved;
    };
    for (const n of ["hurt", "rattled"]) SANTA.anims[n]!.frames.forEach((f, i) => expect(outline(f), `${n} ${i + 1}`).toBeGreaterThan(500));
    // (His other standing poses stay near it: the change is his weakening's own.)
    for (const n of ["idle", "smug", "thinking", "capture"]) SANTA.anims[n]!.frames.forEach((f, i) => expect(outline(f), `${n} ${i + 1}`).toBeLessThan(300));
    // (Sweat on every frame he is rattled, and on the last of his hurt, where he straightens and stares: cold, never comic.
    // A drop's pale foot is four pixels: two drops off his temple, three knocked off his head as he's hurt.)
    const beads = (f: Frame) => frameKeys(SANTA, f).flat().filter((k) => k === "q").length;
    SANTA.anims.rattled!.frames.forEach((f, i) => expect(beads(f), `rattled ${i + 1}`).toBe(8));
    expect(SANTA.anims.hurt!.frames.map(beads)).toEqual([12, 12, 8]);
    expect(beads(SANTA.anims.idle!.frames[0]!)).toBe(0);
    // (Their lengths are as they were: the battle's timing of a hurt didn't move.)
    expect(SANTA.anims.hurt!.frames.map((f) => f.ms)).toEqual([120, 220, 260]);
    expect(SANTA.anims.rattled!.frames.map((f) => f.ms)).toEqual([120, 120, 120, 120]);
  });

  it("reads in the phone's bar, about 90 px tall: he leans back from the board, wipes his brow, and his sweat is white drops 3 px by 5", () => {
    // (The director's second browser check, Dec 19: in the bar he "looks nearly like his standing self", his sweat "1-2 px pale dots",
    // and rattled showed only knit brows. What's measured: where his eyes are, where his mittens are, and what he reaches.)
    const seen = (f: Frame) => {
      const at = { left: Infinity, right: -1, top: Infinity, eyeX: 0, eyes: 0, eyeTop: Infinity, mitten: Infinity };
      frameKeys(SANTA, f).forEach((row, y) =>
        row.forEach((c, x) => {
          if (c === null) return;
          at.left = Math.min(at.left, x);
          at.right = Math.max(at.right, x);
          at.top = Math.min(at.top, y);
          if (c === "x") {
            at.eyeX += x;
            at.eyes++;
            at.eyeTop = Math.min(at.eyeTop, y);
          }
          if (c === "M" || c === "m" || c === "u") at.mitten = Math.min(at.mitten, y);
        }),
      );
      return { ...at, eyeX: at.eyeX / at.eyes };
    };
    const stand = seen(SANTA.anims.idle!.frames[0]!);
    const hurt = SANTA.anims.hurt!.frames.map(seen);
    const rattled = SANTA.anims.rattled!.frames.map(seen);
    // His lean: his eyes 4 px or more to our left of where they are as he stands, knocked back, and still 3 as he straightens.
    for (const f of [...hurt.slice(0, 2), ...rattled]) expect(stand.eyeX - f.eyeX).toBeGreaterThanOrEqual(4);
    expect(stand.eyeX - hurt[2]!.eyeX).toBeGreaterThanOrEqual(3);
    // Rattled, a mitten is above his eyes, at his brow; standing, both are below them.
    for (const f of rattled) expect(f.mitten).toBeLessThan(f.eyeTop);
    expect(stand.mitten).toBeGreaterThan(stand.eyeTop);
    // He reaches no farther than he does standing, wherever he rests (every rattled frame and the last of his hurt), so his size and
    // his place in the bar and beside the board are his standing ones (boss-bar-same.test.ts, battle-desktop.test.ts).
    for (const f of [...rattled, hurt[2]!]) {
      expect(f.left).toBeGreaterThanOrEqual(stand.left);
      expect(f.right).toBeLessThanOrEqual(stand.right);
      expect(f.top).toBeGreaterThanOrEqual(stand.top);
    }
    // A drop: white over a pale foot, 3 px wide and 5 tall, with the figure's dark outline round it.
    const keys = frameKeys(SANTA, SANTA.anims.hurt!.frames[0]!);
    const foot = keys.flatMap((row, y) => row.flatMap((c, x) => (c === "q" && row[x - 1] === "q" && row[x + 1] === "q" ? [[x, y] as const] : [])));
    expect(foot).toHaveLength(3);
    for (const [x, y] of foot) {
      expect([keys[y - 3]![x], keys[y - 2]![x - 1], keys[y - 2]![x], keys[y - 2]![x + 1], keys[y - 1]![x], keys[y + 1]![x]]).toEqual(["i", "i", "i", "i", "i", "q"]);
      expect([keys[y - 4]![x], keys[y + 2]![x], keys[y - 1]![x - 2], keys[y - 1]![x + 2]]).toEqual(["k", "k", "k", "k"]);
    }
    // The crown on his buckle keeps its shape under the lean (the buckle's rows move as one): the buckle test above reads every frame.
  });

  it("never laughs or grins in his match: his mouth stays shut, or a small o when he's hurt or rattled (Eric, Dec 19: dark)", () => {
    // (His mouth is the one thing drawn in its color. Shut, or his thin smile: five pixels; a small o: nine; an open laugh: twenty
    // or more. Only the missing piece's scene, which keeps Eric's own light words, opens it.)
    const mouth = (ch: typeof SANTA, f: (typeof SANTA.anims)[string]["frames"][number]) => frameKeys(ch, f).flat().filter((k) => k === "j").length;
    for (const [name, a] of Object.entries(SANTA.anims)) {
      if (name.startsWith("missing")) continue;
      a.frames.forEach((f, i) => expect(mouth(SANTA, f), `${name} ${i + 1}`).toBeLessThanOrEqual(9));
    }
    for (const n of ["entrance", "smug", "capture", "check", "victory", "drive", "idle", "thinking", "move"]) SANTA.anims[n]!.frames.forEach((f, i) => expect(mouth(SANTA, f), `${n} ${i + 1}`).toBeLessThanOrEqual(5));
    SANTA_ATTACK.anims.kingAttack!.frames.forEach((f, i) => expect(mouth(SANTA_ATTACK, f), `attack ${i + 1}`).toBeLessThanOrEqual(5));
    // (His thin smile shows where he grinned, as he wins and at the reins: his mouth's five pixels on two rows, its middle the lower.
    // Shut, as he stands: one row.)
    const rows = (f: (typeof SANTA.anims)[string]["frames"][number]) => frameKeys(SANTA, f).filter((r) => r.includes("j")).length;
    expect([mouth(SANTA, SANTA.anims.victory!.frames[0]!), rows(SANTA.anims.victory!.frames[0]!)]).toEqual([5, 2]);
    expect([mouth(SANTA, SANTA.anims.drive!.frames[0]!), rows(SANTA.anims.drive!.frames[0]!)]).toEqual([5, 2]);
    expect([mouth(SANTA, SANTA.anims.idle!.frames[0]!), rows(SANTA.anims.idle!.frames[0]!)]).toEqual([5, 1]);
    // (The scene before START! still opens it.)
    expect(Math.max(...SANTA.anims.missingKnight!.frames.map((f) => mouth(SANTA, f)))).toBeGreaterThan(15);
  });

  it("his darker poses keep each animation's frame count and timing, so nothing else moves", () => {
    const ms = (n: string) => SANTA.anims[n]!.frames.map((f) => f.ms);
    expect(ms("entrance")).toEqual([140, 120, 120, 220, 180, 220, 200]);
    expect(ms("smug")).toEqual([320, 240, 240, 240]);
    expect(ms("capture")).toEqual([110, 150, 120, 260]);
    expect(ms("check")).toEqual([120, 160, 300]);
    expect(ms("victory")).toEqual([200, 160, 200, 160]);
    expect(ms("drive")).toEqual([200, 200]);
  });

  it("his defeat ends slumped and holds, and his portrait shows his face", () => {
    const last = SANTA.anims.defeat!.frames.at(-1)!;
    expect(last.ms).toBeGreaterThanOrEqual(600);
    const p = kit.portrait!;
    expect(p).toMatchObject({ ...SANTA_PORTRAIT, anim: "idle", frame: 0 });
    const keys = frameKeys(SANTA, SANTA.anims.idle!.frames[0]!);
    const inside = new Set<string>();
    for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) if (keys[y]![x]) inside.add(keys[y]![x]!);
    // (His eyes, his nose, his beard and his hat's red.)
    for (const k of ["x", "n", "W", "R"]) expect(inside.has(k), k).toBe(true);
    expect(p.x >= 0 && p.y >= 0 && p.x + p.w <= SANTA.w && p.y + p.h <= SANTA.h).toBe(true);
  });
});

describe("Santa's lines", () => {
  it("has at least three for every moment of a battle, none said twice, none another boss's", () => {
    const beats = ["entrance", "move", "capture", "check", "hurt", "thinking", "smug", "rattled", "defeat", "victory", "strike", "kingAttack", "ultimateWarn", "ultimate"] as const;
    for (const b of beats satisfies readonly Beat[]) {
      // (The battle's own picker finds one of his.)
      expect(SANTA_LINES[b]).toContain(pickLine({ lines: kit.lines, chance: { [b]: 1 } }, b, "a match"));
      const lines = SANTA_LINES[b]!;
      expect(lines.length, b).toBeGreaterThanOrEqual(3);
      expect(new Set(lines).size, b).toBe(lines.length);
      expect(SANTA_CHANCE[b], b).toBeGreaterThan(0);
      for (const [other, k] of Object.entries(BOSS_KITS)) if (other !== "Santa") for (const l of lines) expect(k.lines[b] ?? [], `${other} ${b}`).not.toContain(l);
    }
    expect(kit.lines).toBe(SANTA_LINES);
    // (His Ultimate Sleigh Ride's two came with it; his missing piece and his hats have no moment of their own, so no line.)
    // (His `championAttack` is said in his king attack's moment, at its chance: champion-boss-words.test.ts.)
    expect(Object.keys(SANTA_LINES).sort()).toEqual([...beats, "championAttack"].sort());
    expect(SANTA_CHANCE.entrance).toBe(1);
    expect(SANTA_CHANCE.defeat).toBe(1);
    expect(SANTA_CHANCE.kingAttack).toBe(1);
  });

  it("is dark and serious: no laugh, no greeting of the season, never a raised voice (Eric, Dec 19)", () => {
    const { ask, verdict, then } = SANTA_MISSING_LINES;
    // (His match's lines and his goodbyes, and the drafts of his missing piece's scene. Eric's own words there stay as he gave them.)
    const drafts = [...Object.values(SANTA_LINES).flat(), ...SANTA_GOODBYES.santa!, ...ask.slice(1), ...verdict.slice(3)];
    for (const l of drafts) {
      expect(l, l).not.toMatch(/ho, ho|merry|jolly|!/i);
      expect(l, l).toMatch(/^[A-Z].*\.$/);
      // (docs/rules/writing.md: no dashes.)
      expect(l, l).not.toMatch(/[\u2014\u2013;]/);
    }
    for (const l of [ask[0]!, ...verdict.slice(0, 3), ...Object.values(then)]) expect(l, l).not.toMatch(/ho, ho|merry/i);
  });

  it("says goodbye in under 60 characters", () => {
    expect(SANTA_GOODBYES.santa!.length).toBeGreaterThanOrEqual(3);
    for (const l of SANTA_GOODBYES.santa!) expect(l.length).toBeLessThan(60);
  });
});

describe("Santa attacks a king", () => {
  const ka = kit.kingAttack!;
  const anim = ka.ch.anims[ka.anim]!;
  /** How far right of his feet a frame's pixels go, in squares (`body`: his figure only, without the present in the air). */
  const reach = (f: Frame, body = false): number => {
    let most = -Infinity;
    frameKeys(ka.ch, body ? { ...f, specks: [] } : f).forEach((row, y) =>
      row.forEach((k, x) => {
        if (k && y <= ka.ch.foot[1]) most = Math.max(most, (x - ka.ch.foot[0]) / ka.perSquare);
      }),
    );
    return most;
  };

  it("is his own figure: the same parts, palette and look, nothing redrawn, in a wider and taller frame", () => {
    expect(ka.ch).toBe(SANTA_ATTACK);
    expect(ka.ch.parts).toBe(kit.ch.parts);
    expect(ka.ch.palette).toBe(kit.ch.palette);
    expect(ka.ch.w).toBeGreaterThan(kit.ch.w);
    expect(ka.ch.h).toBeGreaterThan(kit.ch.h);
    expect(ka.ch.id).toBe("santa-attack");
    expect(ka.ch.anims.idle!.frames).toHaveLength(1);
  });

  it("is on the shared beats: empty first and last, landed by landAt, a throw on each of the ten lashes, gone at the end", () => {
    expect(anim.loop).toBe(false);
    expect(animLength(anim)).toBe(KING_ATTACK.ms);
    expect(anim.frames[0]!.layers).toEqual([]);
    expect(anim.frames.at(-1)!.layers).toEqual([]);
    const s = starts(anim);
    for (const t of [KING_ATTACK.landAt, ...kingAttackHits(), KING_ATTACK.leaveAt]) expect(s, `a frame starts at ${t}`).toContain(t);
    // (Silent, like the rest of him: his sounds come in their own change.)
    expect(anim.frames.filter((f) => f.cue)).toEqual([]);
    expect(ka.sounds).toBeUndefined();
  });

  it("never touches his frame's edge, and every speck is in his palette", () => {
    anim.frames.forEach((f, i) => {
      const keys = frameKeys(ka.ch, f);
      const edge = [...keys[0]!, ...keys[ka.ch.h - 1]!, ...keys.map((r) => r[0]), ...keys.map((r) => r[ka.ch.w - 1])];
      expect(edge.filter(Boolean), `frame ${i + 1}`).toEqual([]);
      for (const [, , k] of f.specks ?? []) expect(ka.ch.palette[k], `speck ${k}`).toBeDefined();
    });
  });

  it("stays clear of the king: only his present reaches it, on its square, one at every hit", () => {
    const s = starts(anim);
    const hits = anim.frames.filter((_, i) => kingAttackHits().includes(s[i]!));
    expect(hits).toHaveLength(KING_ATTACK.lashes);
    for (const f of hits) {
      // Past the king's middle, and inside its square.
      expect(reach(f)).toBeGreaterThan(ka.stand);
      expect(reach(f)).toBeLessThan(ka.stand + 0.5);
      expect(f.specks!.length).toBeGreaterThan(20);
    }
    // (His figure and his bag never come onto the king's middle, landed.)
    const landed = anim.frames.filter((f, i) => f.layers.length && s[i]! >= KING_ATTACK.landAt - 110 && s[i]! <= KING_ATTACK.leaveAt);
    expect(landed.length).toBeGreaterThan(KING_ATTACK.lashes);
    for (const f of landed) expect(reach(f, true)).toBeLessThan(ka.stand - KING_MIDDLE);
  });

  it("hits the king's square with his own small effect, from his side, high then low, each about 200 ms and ending empty", () => {
    expect(ka.hit("e1", 0, "L", 7)).toEqual({ square: "e1", name: "giftHit", anim: "hitHL", since: 7 });
    expect(ka.hit("a3", 1, "R", 7).anim).toBe("hitLR");
    const fx = EFFECTS.giftHit;
    expect(fx.covers).toBe("square");
    expect(fx.ch.id).toBe("santa-gift-hit");
    for (let i = 0; i < KING_ATTACK.lashes; i++)
      for (const side of ["L", "R"] as const) {
        const a = fx.ch.anims[ka.hit("e1", i, side, 0).anim!]!;
        expect(a.loop).toBe(false);
        expect(animLength(a)).toBeLessThanOrEqual(KING_ATTACK.lashEveryMs + 50);
        expect(a.frames.at(-1)!.specks ?? []).toEqual([]);
        for (const fr of a.frames) {
          expect(fr.layers).toEqual([]);
          for (const [x, y, k] of fr.specks ?? []) {
            expect(x >= 1 && x <= 30 && y >= 1 && y <= 30, `(${x}, ${y})`).toBe(true);
            expect(fx.ch.palette[k], `key ${k}`).toBeDefined();
          }
        }
        // (Something to see in each of its three steps.)
        for (const fr of a.frames.slice(0, 3)) expect(fr.specks!.length).toBeGreaterThanOrEqual(5);
      }
  });
});

describe("Santa's missing piece, the scene before START!", () => {
  const knight = SANTA.anims.missingKnight!;
  const bishop = SANTA.anims.missingBishop!;
  /** The rows a line takes in the bar's bubble on a small phone: 20 characters a row, words wrapping whole (boss-bar-lines.test.ts). */
  const rows = (text: string) => {
    let n = 1;
    let len = 0;
    for (const word of text.split(/\s+/).filter(Boolean)) {
      if (len === 0) len = word.length;
      else if (len + 1 + word.length <= 20) len += 1 + word.length;
      else {
        n++;
        len = word.length;
      }
    }
    return n;
  };

  it("his bag animation runs the scene's length, and his throw leaves his hand as the piece starts to fly", () => {
    for (const a of [knight, bishop]) {
      expect(animLength(a)).toBe(SANTA_MISSING.ms);
      const s = starts(a);
      for (const t of [SANTA_MISSING.bagAt, SANTA_MISSING.reachAt, SANTA_MISSING.pullAt, SANTA_MISSING.throwAt, SANTA_MISSING.landAt, SANTA_MISSING.verdictAt]) expect(s, `a frame starts at ${t}`).toContain(t);
      // (Silent, like the rest of him: a cue needs a sound of his own, boss-character.test.ts.)
      expect(a.frames.filter((f) => f.cue)).toEqual([]);
    }
  });

  it("holds the piece up only between pulling it out and throwing it: the knight's frames and the bishop's differ only then", () => {
    const at = starts(knight);
    expect(starts(bishop)).toEqual(at);
    const same = (i: number) => {
      const a = renderFrame(SANTA, knight.frames[i]!).data;
      const b = renderFrame(SANTA, bishop.frames[i]!).data;
      return a.length === b.length && a.every((v, k) => v === b[k]);
    };
    const held = at.map((t, i) => (same(i) ? null : t)).filter((t): t is number => t !== null);
    expect(held.length).toBeGreaterThanOrEqual(2);
    expect(held[0]).toBe(SANTA_MISSING.pullAt);
    for (const t of held) expect(t >= SANTA_MISSING.pullAt && t < SANTA_MISSING.throwAt, String(t)).toBe(true);
    // (The thrown piece leaves from the piece he held up, SANTA_HELD: inside the pixels where the knight's frame and the bishop's differ.)
    const i = at.indexOf(SANTA_MISSING.pullAt);
    const a = renderFrame(SANTA, knight.frames[i]!).data;
    const b = renderFrame(SANTA, bishop.frames[i]!).data;
    const xs: number[] = [];
    const ys: number[] = [];
    for (let k = 0; k < a.length; k += 4)
      if (a[k] !== b[k] || a[k + 1] !== b[k + 1] || a[k + 2] !== b[k + 2] || a[k + 3] !== b[k + 3]) {
        xs.push((k / 4) % SANTA.w);
        ys.push(Math.floor(k / 4 / SANTA.w));
      }
    expect(SANTA_HELD.x).toBeGreaterThanOrEqual(Math.min(...xs));
    expect(SANTA_HELD.x).toBeLessThanOrEqual(Math.max(...xs));
    expect(SANTA_HELD.y).toBeGreaterThanOrEqual(Math.min(...ys));
    expect(SANTA_HELD.y).toBeLessThanOrEqual(Math.max(...ys));
  });

  it("has four things to ask and four to say after, each part in two rows, none said elsewhere", () => {
    const { ask, verdict, then } = SANTA_MISSING_LINES;
    expect(ask.length).toBeGreaterThanOrEqual(4);
    expect(verdict.length).toBeGreaterThanOrEqual(4);
    const all = [...ask, ...verdict, ...Object.values(then)];
    expect(new Set(all).size).toBe(all.length);
    for (const l of all) expect(rows(l), l).toBeLessThanOrEqual(2);
    for (const first of Object.keys(then)) expect(verdict).toContain(first);
    const kitLines = new Set(Object.values(SANTA_LINES).flat());
    for (const l of all) expect(kitLines.has(l), l).toBe(false);
    // (Eric's own words, from his brief.)
    expect(ask[0]).toBe("Oh, where's that missing piece?");
    expect(verdict.slice(0, 3)).toEqual(["Yep, that looks right.", "Yep, seems legit to me.", "Oh, I don't have time to fix that."]);
    expect(then["Oh, I don't have time to fix that."]).toBe("I've got Christmas to take care of.");
  });

  it("his question has faded by the time he speaks again, whichever he asks", () => {
    for (const l of SANTA_MISSING_LINES.ask) {
      const ends = SANTA_MISSING.askAt + typeMs(l) + askHoldMs(l) + SPEECH.fadeMs;
      expect(ends, l).toBeLessThan(SANTA_MISSING.verdictAt);
      expect(askHoldMs(l), l).toBeGreaterThanOrEqual(1000);
    }
  });

  it("picks his lines once for a battle, from that battle's pawn, piece and square", () => {
    const boss = { id: "santa", startMove: 1 };
    const m = { pawn: "d7", piece: "n", square: "e4" } as const;
    const first = missingLines(boss, m);
    expect(missingLines(boss, m)).toEqual(first);
    expect(SANTA_MISSING_LINES.ask).toContain(first.ask);
    expect(SANTA_MISSING_LINES.verdict).toContain(first.verdict);
    expect(first.then).toBe(SANTA_MISSING_LINES.then[first.verdict] ?? null);
    // (Every verdict is reached over a run of battles.)
    const seen = new Set<string>();
    for (let i = 0; i < 80; i++) seen.add(missingLines({ id: "santa", startMove: 1 }, { pawn: "abcdefgh"[i % 8] + "7", piece: i % 2 ? "n" : "b", square: "abcdefgh"[(i * 3) % 8] + String(3 + (i % 4)) }).verdict);
    expect([...seen].sort()).toEqual([...SANTA_MISSING_LINES.verdict].sort());
  });

  it("shows the piece's square empty until it lands, and only while his piece is the one on it", () => {
    const made = missingPiece("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", "b", 7)!;
    expect(pieceAt(made.fen, made.square)).toEqual({ color: "b", type: made.piece });
    const before = boardBeforeLanding(made.fen, made, "b");
    expect(pieceAt(before, made.square)).toBeNull();
    // (Nothing else changes: his pawn is already gone, every other piece is where it was.)
    expect(withPiece(before, made.square, { color: "b", type: made.piece })).toBe(made.fen);
    // (A game replayed from further in, another piece on that square by then: shown as it was played.)
    const later = withPiece(before, made.square, { color: "w", type: "q" });
    expect(boardBeforeLanding(later, made, "b")).toBe(later);
    expect(boardBeforeLanding(before, made, "b")).toBe(before);
    expect(missingInAir(-2600)).toBe(true);
    expect(missingInAir(SANTA_MISSING.landAt - 1)).toBe(true);
    expect(missingInAir(SANTA_MISSING.landAt)).toBe(false);
  });
});
