import { describe, expect, it } from "vitest";
import { afterDrawn, type FrameClock } from "../src/hooks.ts";

/**
 * The opening's replay steps once each ply has been drawn (main run 48786116042, Dec 11: a ply never showed, as a timer ran two
 * steps between frames on a page that drew no frame for 100 ms or more). `afterDrawn` starts a step's wait in the next frame
 * drawn, so a late frame holds the step back; a hidden page draws nothing, so there it goes by the clock.
 */

/** A page whose frames, timers and visibility the test drives. */
function page(hidden = false) {
  let now = 0;
  let frames: (() => void)[] = [];
  let timers: { at: number; fn: () => void }[] = [];
  let hiders: (() => void)[] = [];
  const clock: FrameClock = {
    frame: (fn) => (frames.push(fn), () => (frames = frames.filter((f) => f !== fn))),
    timer: (fn, ms) => {
      const t = { at: now + ms, fn };
      timers.push(t);
      return () => (timers = timers.filter((x) => x !== t));
    },
    hidden: () => hidden,
    onHidden: (fn) => (hiders.push(fn), () => (hiders = hiders.filter((h) => h !== fn))),
  };
  return {
    clock,
    /** Time passes with no frame drawn: the timers due run. */
    pass(ms: number) {
      now += ms;
      for (const t of timers.filter((x) => x.at <= now)) (timers = timers.filter((x) => x !== t)), t.fn();
    },
    draw() {
      const due = frames;
      frames = [];
      for (const f of due) f();
    },
    hide() {
      hidden = true;
      for (const h of hiders) h();
    },
    get waiting() {
      return { frames: frames.length, timers: timers.length, hiders: hiders.length };
    },
  };
}

describe("afterDrawn: a replay's next step waits until the one on screen has been drawn", () => {
  it("a page drawing no frames for longer than the step never steps: the wait starts in the next frame", () => {
    const p = page();
    let steps = 0;
    afterDrawn(90, () => steps++, p.clock);
    p.pass(500);
    expect(steps, "no frame drawn yet: no step").toBe(0);
    p.draw();
    p.pass(89);
    expect(steps).toBe(0);
    p.pass(1);
    expect(steps, "90 ms after the frame").toBe(1);
    expect(p.waiting).toEqual({ frames: 0, timers: 0, hiders: 0 });
  });

  it("cancelled before its frame or its timer: never runs, and leaves nothing waiting", () => {
    const p = page();
    let steps = 0;
    afterDrawn(90, () => steps++, p.clock)();
    p.draw();
    p.pass(200);
    const stop = afterDrawn(90, () => steps++, p.clock);
    p.draw();
    stop();
    p.pass(200);
    expect(steps).toBe(0);
    expect(p.waiting).toEqual({ frames: 0, timers: 0, hiders: 0 });
  });

  it("a hidden page draws nothing, so its steps go by the clock: hidden from the start, or hidden while it waits", () => {
    const hidden = page(true);
    let steps = 0;
    afterDrawn(90, () => steps++, hidden.clock);
    hidden.pass(90);
    expect(steps).toBe(1);
    const p = page();
    afterDrawn(90, () => steps++, p.clock);
    p.pass(300);
    p.hide();
    p.pass(90);
    expect(steps, "the page hidden: the clock alone").toBe(2);
    p.draw();
    p.pass(500);
    expect(steps, "once only").toBe(2);
  });
});
