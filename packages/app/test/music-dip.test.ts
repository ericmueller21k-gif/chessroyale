import { beforeEach, describe, expect, it, vi } from "vitest";

// The music's own gain (sound.ts's musicOut), faked: every move of it is kept.
class FakeParam {
  value = 0.4;
  calls: [string, number, number?][] = [];
  cancelScheduledValues(t: number) {
    this.calls.push(["cancel", t]);
  }
  setValueAtTime(v: number, t: number) {
    this.calls.push(["set", v, t]);
  }
  linearRampToValueAtTime(v: number, t: number) {
    this.calls.push(["ramp", v, t]);
    this.value = v;
  }
}
const bus = vi.hoisted(() => ({ now: 10, out: null as unknown as { gain: { value: number } }, has: true }));
vi.mock("../src/sound.ts", () => ({
  isMuted: () => false,
  isPageHidden: () => false,
  musicBus: () => (bus.has ? { ctx: { currentTime: bus.now }, out: bus.out } : null),
  loadAudioFile: () => Promise.resolve(null),
  onAudioRebuilt: () => () => {},
  onMuteChange: () => () => {},
  forgetAudioFile: () => {},
}));

import { dipMusic, undipMusic } from "../src/music.ts";

describe("the music dip for Gravity Well (Eric, Dec 13)", () => {
  let gain: FakeParam;
  beforeEach(() => {
    gain = new FakeParam();
    bus.out = { gain: gain as unknown as { value: number } };
    bus.now = 10;
    bus.has = true;
    undipMusic(0);
  });

  it("drops the music's gain to the level over the given time, then brings it back to where it was", () => {
    dipMusic(0.5, 300);
    expect(gain.value).toBeCloseTo(0.2);
    expect(gain.calls.at(-1)).toEqual(["ramp", 0.2, 10.3]);
    undipMusic(600);
    expect(gain.value).toBeCloseTo(0.4);
    expect(gain.calls.at(-1)).toEqual(["ramp", 0.4, 10.6]);
  });

  it("a second dip while dipped keeps it dipped, and it comes back as the last of them ends (Gravity Well's, in a tutorial)", () => {
    dipMusic(0.5);
    const after = gain.calls.length;
    dipMusic(0.25);
    undipMusic();
    expect(gain.calls.length).toBe(after);
    undipMusic();
    expect(gain.value).toBeCloseTo(0.4);
  });

  it("dipped again while it's still coming back (one tutorial to the next), it ends at its normal level, not a low one", () => {
    dipMusic(0.5);
    undipMusic(600);
    gain.value = 0.25; // (Partway back.)
    dipMusic(0.5);
    expect(gain.value).toBeCloseTo(0.2);
    undipMusic();
    expect(gain.value).toBeCloseTo(0.4);
  });

  it("an undip without a dip does nothing", () => {
    undipMusic();
    expect(gain.calls).toEqual([]);
  });

  it("does nothing without a bus (no audio yet)", () => {
    bus.has = false;
    dipMusic(0.5);
    bus.has = true;
    undipMusic();
    expect(gain.calls).toEqual([]);
  });
});
