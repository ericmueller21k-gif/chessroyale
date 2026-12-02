import { describe, expect, it } from "vitest";
import { LATE_CUE_MS, framesSince, spriteFrameAt } from "../src/components/BossEffect.tsx";
import { PIG } from "../src/characters/pig.ts";
import { BOSS_KITS, bossKit } from "../src/characters/kits.ts";
import { SKIP_STEP_MS, showing, skippedFrames } from "../src/components/BossCharacter.tsx";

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

  it("passes over the throw and the tug in one long frame each: both are still due", () => {
    const throwAt = start("throw");
    const tugAt = start("tug");
    // From just before the throw to well past it (a 200 ms frame), then the same around the tug.
    const a = at(throwAt - 10);
    const b = at(throwAt + 200);
    expect(b.frame - a.frame).toBeGreaterThan(1);
    const due = framesSince(PIG, "lasso", a, b).map((f) => lasso.frames[f.frame]!.cue).filter(Boolean);
    expect(due).toContain("throw");
    const c = at(tugAt - 10);
    const d = at(tugAt + 200);
    expect(framesSince(PIG, "lasso", c, d).map((f) => lasso.frames[f.frame]!.cue)).toContain("tug");
  });

  it("the frame shown is always due, once: none twice when no frame was skipped", () => {
    const a = at(0);
    expect(framesSince(PIG, "lasso", null, a)).toEqual([a]);
    const b = at(lasso.frames[0]!.ms);
    expect(framesSince(PIG, "lasso", a, b)).toEqual([b]);
  });

  it("the one-shot's last frames are due when its loop takes over at once", () => {
    const total = lasso.frames.reduce((s, f) => s + f.ms, 0);
    const a = at(start("tug") - 10);
    const b = at(total + 50);
    expect(b.anim).toBe("idle");
    const due = framesSince(PIG, "lasso", a, b);
    expect(due.filter((f) => f.anim === "lasso").map((f) => lasso.frames[f.frame]!.cue)).toContain("tug");
    expect(due.at(-1)).toEqual(b);
  });

  it("first drawn late (a busy page), a cue passed over since the one-shot began is still due; one older than LATE_CUE_MS is not", () => {
    const throwAt = start("throw");
    const cues = (ms: number) => framesSince(PIG, "lasso", null, at(ms), { now: 1_000 + ms, since: 1_000 }).map((f) => lasso.frames[f.frame]!.cue);
    expect(cues(throwAt + 200)).toContain("throw");
    expect(cues(throwAt + LATE_CUE_MS + 100)).not.toContain("throw");
    // (Drawn on time: only the frame shown.)
    expect(framesSince(PIG, "lasso", null, at(0), { now: 1_000, since: 1_000 })).toEqual([at(0)]);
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

  it("every boss's cued frame lasts over two of the look's steps: none falls between two looks, and a tick that short skips none", () => {
    for (const k of Object.values(BOSS_KITS))
      for (const [name, a] of Object.entries(k.ch.anims)) for (const [i, f] of a.frames.entries()) if (f.cue) expect(f.ms, `${k.ch.id} ${name} ${i}`).toBeGreaterThan(2 * SKIP_STEP_MS);
  });
});
