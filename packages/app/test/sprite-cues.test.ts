import { describe, expect, it } from "vitest";
import { LATE_CUE_MS, boardFrames, framesSince, spriteFrameAt, type BoardItem } from "../src/components/BossEffect.tsx";
import { PIG } from "../src/characters/pig.ts";
import { EFFECTS } from "../src/characters/power-art.ts";
import { BOSS_KITS, bossKit } from "../src/characters/kits.ts";
import { SKIP_STEP_MS, lookBackFrom, showing, skippedFrames } from "../src/components/BossCharacter.tsx";

/**
 * A sprite's sounds come from its frames' cues as each frame is drawn. A slow frame on a busy phone can jump past a short
 * frame (Wrangler's lasso: the 70 ms "throw", the 60 ms "tug"), and its sound must still play, a moment late, never
 * dropped (pig.spec.ts heard no tug now and then).
 */
describe("a sprite's cue sounds survive a skipped frame", () => {
  const lasso = PIG.anims.lasso!;
  const start = (name: string) => {
    let t = 0;
    for (const f of lasso.frames) {
      if (f.cue === name) return t;
      t += f.ms;
    }
    throw new Error(name);
  };
  const at = (ms: number) => spriteFrameAt(PIG, "lasso", "idle", 1_000 + ms, 1_000);
  /** Due drawing `ms` in, `prev` drawn last. */
  const due = (prev: ReturnType<typeof at> | null, ms: number, s = at(ms)) => framesSince(PIG, "lasso", prev, s, { now: 1_000 + ms, since: 1_000 });

  it("passes over the throw and the tug in one long frame each: both are still due", () => {
    const throwAt = start("throw");
    const tugAt = start("tug");
    // From just before the throw to well past it (a 200 ms frame), then the same around the tug.
    const a = at(throwAt - 10);
    const b = at(throwAt + 200);
    expect(b.frame - a.frame).toBeGreaterThan(1);
    expect(due(a, throwAt + 200).map((f) => lasso.frames[f.frame]!.cue).filter(Boolean)).toContain("throw");
    const c = at(tugAt - 10);
    expect(due(c, tugAt + 200).map((f) => lasso.frames[f.frame]!.cue)).toContain("tug");
  });

  it("the frame shown is always due, once: none twice when no frame was skipped", () => {
    const a = at(0);
    expect(due(null, 0)).toEqual([a]);
    const b = at(lasso.frames[0]!.ms);
    expect(due(a, lasso.frames[0]!.ms)).toEqual([b]);
  });

  it("the one-shot's last frames are due when its loop takes over at once", () => {
    const total = lasso.frames.reduce((s, f) => s + f.ms, 0);
    const a = at(start("tug") - 10);
    const b = at(total + 50);
    expect(b.anim).toBe("idle");
    const d = due(a, total + 50);
    expect(d.filter((f) => f.anim === "lasso").map((f) => lasso.frames[f.frame]!.cue)).toContain("tug");
    expect(d.at(-1)).toEqual(b);
  });

  it("first drawn late (a busy page), a cue passed over since the one-shot began is still due; one older than LATE_CUE_MS is not", () => {
    const throwAt = start("throw");
    const cues = (ms: number) => due(null, ms).map((f) => lasso.frames[f.frame]!.cue);
    expect(cues(throwAt + 200)).toContain("throw");
    expect(cues(throwAt + LATE_CUE_MS + 100)).not.toContain("throw");
    // (Drawn on time: only the frame shown.)
    expect(due(null, 0)).toEqual([at(0)]);
  });

  it("drawn, then no frame for seconds (a tab back from the background): the cues passed over meanwhile are not due, in the run or into its loop", () => {
    const throwAt = start("throw");
    const total = lasso.frames.reduce((s, f) => s + f.ms, 0);
    const cues = (d: ReturnType<typeof due>) => d.filter((f) => f.anim === "lasso").map((f) => lasso.frames[f.frame]!.cue).filter(Boolean);
    // (No loop after: the one-shot holds its last frame, the same run.)
    const held = (ms: number) => spriteFrameAt(PIG, "lasso", undefined, 1_000 + ms, 1_000);
    expect(held(total + 5_000).tag).toBe(held(throwAt - 10).tag);
    expect(cues(due(held(throwAt - 10), total + 5_000, held(total + 5_000)))).toEqual([]);
    // (Its loop after: the one-shot's frames left are not due either.)
    expect(cues(due(at(throwAt - 10), total + 5_000))).toEqual([]);
    // (Within LATE_CUE_MS they still are: the tug, near the end, from a long frame that ends just after the one-shot.)
    expect(cues(due(at(start("tug") - 10), total + 50))).toContain("tug");
  });
});

/**
 * A boss's figure where it stands (a computer's cast in place, every beat in a phone's bar) plays its frames' cues as it draws them
 * too: a slow tick that jumps past a short frame still plays its sound (CI main, Dec 2: Smudgy's 60 ms `drip` never played on a
 * computer, smudgy.spec.ts). `skippedFrames` looks again over the gap between two drawings.
 */
describe("a boss figure's cue sounds survive a skipped frame", () => {
  const kit = bossKit("Smudgy")!;
  const strike = kit.ch.anims.strike!;
  const since = 1_000;
  const at = (t: number) => showing(kit, { anim: "strike" as never, loop: "idle", key: "unmask", shot: "strike" }, t, since);
  const cueAt = (name: string) => {
    let t = 0;
    for (const f of strike.frames) {
      if (f.cue === name) return t;
      t += f.ms;
    }
    throw new Error(name);
  };
  const cues = (from: number, to: number) => skippedFrames(at, since + from, since + to).map((s) => kit.ch.anims[s.anim]!.frames[s.frame]!.cue);

  it("a tick from before the drip to past it (its 60 ms frame never drawn): the drip is still due", () => {
    const drip = cueAt("drip");
    expect(at(since + drip - 10).frame + 2).toBeLessThanOrEqual(at(since + drip + 150).frame);
    expect(cues(drip - 10, drip + 150)).toContain("drip");
  });

  it("a tick from the strike's first frame to its loop: the drip and the thump are due", () => {
    const total = strike.frames.reduce((s, f) => s + f.ms, 0);
    expect(at(since + total + 50).anim).toBe("idle");
    expect(cues(10, total + 50)).toEqual(expect.arrayContaining(["drip", "thump"]));
  });

  it("ticks on time skip nothing; a gap older than LATE_CUE_MS isn't looked at", () => {
    for (let t = 0; t < 1_200; t += 16) expect(skippedFrames(at, since + t, since + t + 16)).toEqual([]);
    expect(cues(-LATE_CUE_MS - 500, cueAt("drip") + LATE_CUE_MS + 100)).not.toContain("drip");
  });

  it("a run begun before the last drawing that didn't know of it (a moment shown a slow frame late): its first cue is still due", () => {
    // (Dash's pop-off, Dec 21: his three smacks from `since`, the figure last drawn 200 ms in, before the moment showed.)
    const fit3 = bossKit("Dash")!.ch.anims.fit3!;
    const first = fit3.frames.findIndex((f) => f.cue === "click");
    const run = { key: "dash:popOff:9", since: 5_000 };
    const pick = (t: number) => ({ anim: t < run.since ? "idle" : "fit3", frame: t < run.since ? 0 : frameIn(fit3.frames, t - run.since), tag: t < run.since ? "idle:0" : `${run.key}:0:${frameIn(fit3.frames, t - run.since)}` });
    const from = lookBackFrom(run.since + 200, run, null)!;
    expect(skippedFrames(pick, from, run.since + 216).map((s) => s.frame)).toContain(first);
    // (Once drawn knowing of it, or a run starting after the last drawing: from the last drawing, as ever.)
    expect(lookBackFrom(run.since + 200, run, run.key)).toBe(run.since + 200);
    expect(lookBackFrom(run.since - 50, run, null)).toBe(run.since - 50);
    expect(lookBackFrom(null, run, null)).toBeNull();
  });

  it("every boss's cued frame lasts over two of the look's steps: none falls between two looks, and a tick that short skips none", () => {
    for (const k of Object.values(BOSS_KITS))
      for (const [name, a] of Object.entries(k.ch.anims)) for (const [i, f] of a.frames.entries()) if (f.cue) expect(f.ms, `${k.ch.id} ${name} ${i}`).toBeGreaterThan(2 * SKIP_STEP_MS);
  });
});

/**
 * The board's effects (BoardEffects: Smudgy's paint, fire tiles, Big Boy's blocks) play their cues as the sprites do: Smudgy's drip
 * (`drip` on its 70 ms first frame) first drawn 300 ms into it on a busy page (Dec 15, smudgy.spec.ts under load) still sounds.
 */
describe("a board effect's cue sounds survive a skipped frame", () => {
  const drip: BoardItem = { square: "d5", name: "paintDrip", since: 1_000 };
  const sounds = (items: BoardItem[], ms: number, last = new Map()) => boardFrames(items, last, 1_000 + ms).cues.map((c) => c.sound);

  it("first drawn after its cue frame: the drip is still due, once; older than LATE_CUE_MS it is not", () => {
    expect(sounds([drip], 300)).toEqual(["smudgyDrip"]);
    expect(sounds([drip], 0)).toEqual(["smudgyDrip"]);
    expect(sounds([drip], LATE_CUE_MS + 100)).toEqual([]);
    const first = boardFrames([drip], new Map(), 1_000 + 300);
    expect(boardFrames([drip], first.seen, 1_000 + 400).cues).toEqual([]);
  });

  it("drawn on time then a long frame: the frames passed over are due; a quiet item's never are", () => {
    // (The pie's splat: its `splat` cue on its third frame, 120 ms in.)
    const pie: BoardItem = { square: "e4", name: "pieSplat", since: 1_000 };
    const a = boardFrames([pie], new Map(), 1_000 + 10);
    expect(a.cues).toEqual([]);
    expect(boardFrames([pie], a.seen, 1_000 + 260).cues.map((c) => c.sound)).toEqual([EFFECTS.pieSplat.sounds.splat]);
    expect(sounds([{ ...drip, quiet: true }], 300)).toEqual([]);
  });

  it("a `whole` item first drawn late plays whole from that drawing (Smudgy's rook-taken drip); within LATE_CUE_MS only", () => {
    const frame = (it: BoardItem, ms: number) => boardFrames([it], new Map(), 1_000 + ms).want!.get("d5")!.key;
    const whole: BoardItem = { ...drip, since: 5_000, whole: LATE_CUE_MS };
    // (Plain, 600 ms late: its last, empty frame. Whole: its first, then on from there.)
    expect(boardFrames([{ ...drip, since: 5_000 }], new Map(), 5_600).want!.get("d5")!.key).toBe("paintDrip:drip:6;");
    expect(boardFrames([whole], new Map(), 5_600).want!.get("d5")!.key).toBe("paintDrip:drip:0;");
    expect(boardFrames([whole], new Map(), 5_600 + 160).want!.get("d5")!.key).toBe("paintDrip:drip:2;");
    expect(boardFrames([whole], new Map(), 5_600).cues.map((c) => c.sound)).toEqual(["smudgyDrip"]);
    expect(frame({ ...drip, whole: LATE_CUE_MS, since: 1_000 - LATE_CUE_MS - 1 }, 0)).toBe("paintDrip:drip:6;");
    // (Later than its own `whole` ms (what the hold leaves Smudgy's drip): on its clock.)
    expect(boardFrames([{ ...whole, since: 9_000, whole: 500 }], new Map(), 9_600).want!.get("d5")!.key).toBe("paintDrip:drip:6;");
  });

  it("drawn, then no frame for seconds (a tab back): none of the cues passed over meanwhile; a frame with nothing changed draws and plays nothing", () => {
    const pie: BoardItem = { square: "e4", name: "pieSplat", since: 1_000 };
    const a = boardFrames([pie], new Map(), 1_000 + 10);
    expect(boardFrames([pie], a.seen, 1_000 + 5_000).cues).toEqual([]);
    const b = boardFrames([pie], a.seen, 1_000 + 11);
    expect(b.want).toBeNull();
    expect(b.cues).toEqual([]);
    // (An item gone: drawn again, its square cleared.)
    expect(boardFrames([], a.seen, 1_000 + 11).want).toEqual(new Map());
  });
});

/** Which of `frames` shows `t` ms in. */
function frameIn(frames: readonly { ms: number }[], t: number): number {
  let acc = 0;
  for (let i = 0; i < frames.length; i++) if (t < (acc += frames[i]!.ms)) return i;
  return frames.length - 1;
}
