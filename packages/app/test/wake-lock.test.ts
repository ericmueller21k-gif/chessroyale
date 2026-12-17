import { describe, expect, it } from "vitest";
import { wakeLock } from "../src/wake-lock.ts";

/** Screen wake lock (docs/decisions/2026-12-11-screen-wake-lock.md): held while wanted and the page shows, released otherwise. */

/** A fake Wake Lock API: `requests` and `releases` counted; `refuse` makes the next requests fail; `hide()` drops the lock as a browser does. */
function fake() {
  const f = {
    requests: 0,
    releases: 0,
    refuse: false,
    throws: false,
    visibility: "visible",
    held: [] as { released: boolean; release(): Promise<void> }[],
    listeners: [] as (() => void)[],
    hide() {
      f.visibility = "hidden";
      for (const s of f.held) s.released = true;
      f.held = [];
      f.listeners.forEach((l) => l());
    },
    show() {
      f.visibility = "visible";
      f.listeners.forEach((l) => l());
    },
  };
  const nav = {
    wakeLock: {
      request(type: "screen") {
        expect(type).toBe("screen");
        if (f.throws) throw new Error("not allowed");
        f.requests++;
        if (f.refuse) return Promise.reject(new Error("low battery"));
        const s = {
          released: false,
          release: async () => {
            s.released = true;
            f.releases++;
            f.held = f.held.filter((x) => x !== s);
          },
        };
        f.held.push(s);
        return Promise.resolve(s);
      },
    },
  };
  const doc = {
    get visibilityState() {
      return f.visibility;
    },
    addEventListener: (_: "visibilitychange", fn: () => void) => void f.listeners.push(fn),
  };
  return { f, lock: wakeLock(nav, doc) };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe("wake lock", () => {
  it("is taken when wanted, once, and released when not", async () => {
    const { f, lock } = fake();
    lock.set(true);
    lock.set(true);
    await tick();
    expect(f.requests).toBe(1);
    expect(f.held).toHaveLength(1);
    lock.set(false);
    await tick();
    expect(f.releases).toBe(1);
    expect(f.held).toHaveLength(0);
  });

  it("is taken again when the page shows after being hidden, only while still wanted", async () => {
    const { f, lock } = fake();
    lock.set(true);
    await tick();
    f.hide();
    await tick();
    expect(f.requests).toBe(1);
    f.show();
    await tick();
    expect(f.requests).toBe(2);
    expect(f.held).toHaveLength(1);
    lock.set(false);
    await tick();
    f.hide();
    f.show();
    await tick();
    expect(f.requests).toBe(2);
    expect(f.held).toHaveLength(0);
  });

  it("isn't asked for while the page is hidden", async () => {
    const { f, lock } = fake();
    f.hide();
    lock.set(true);
    await tick();
    expect(f.requests).toBe(0);
    f.show();
    await tick();
    expect(f.requests).toBe(1);
  });

  it("a lock that arrives after it's no longer wanted is released at once", async () => {
    const { f, lock } = fake();
    lock.set(true);
    lock.set(false);
    await tick();
    expect(f.requests).toBe(1);
    expect(f.releases).toBe(1);
    expect(f.held).toHaveLength(0);
  });

  it("a refused or throwing request is ignored quietly, and tried again later", async () => {
    const { f, lock } = fake();
    f.refuse = true;
    lock.set(true);
    await tick();
    expect(f.held).toHaveLength(0);
    f.throws = true;
    f.hide();
    f.show();
    await tick();
    f.throws = false;
    f.refuse = false;
    f.hide();
    f.show();
    await tick();
    expect(f.held).toHaveLength(1);
  });

  it("does nothing without the Wake Lock API", () => {
    const lock = wakeLock({}, { visibilityState: "visible", addEventListener: () => {} });
    expect(() => {
      lock.set(true);
      lock.set(false);
    }).not.toThrow();
  });
});
