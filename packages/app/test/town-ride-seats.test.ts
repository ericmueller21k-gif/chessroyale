import { describe, expect, it } from "vitest";
import { RideSeats } from "../src/town/ride-seats.ts";
import type { Rider } from "../src/town/rides.ts";

/** Who of the others shows their ride in a crowd (ride-seats.ts, Dec 30). */

type P = { id: string; dist: number; friend?: boolean };
type Fake = { key: string; users: number };
function town(max: number, give = 6) {
  const held = new Map<string, Fake>();
  const ready = new Map<string, () => void>();
  const on = new Set<string>();
  const seats = new RideSeats<P>({
    max,
    give,
    dist: (p) => p.dist,
    friend: (p) => !!p.friend,
    coming: () => {},
    ready: (p) => void on.add(p.id),
    off: (p) => void on.delete(p.id),
    leave: (rd) => {
      const f = rd as unknown as Fake;
      if (!--f.users) held.delete(f.key);
    },
  });
  const come = (p: P, key = p.id) =>
    seats.want(p, key, (done) => {
      const f = held.get(key) ?? { key, users: 0 };
      held.set(key, f);
      f.users++;
      ready.set(p.id, () => done(f as unknown as Rider));
      return f as unknown as Rider;
    });
  return { seats, come, held, ready, on, shown: () => [...held.keys()].sort() };
}
const people = (n: number): P[] => Array.from({ length: n }, (_, i) => ({ id: `p${String(i).padStart(2, "0")}`, dist: i + 1 }));

describe("the others' rides in a crowd", () => {
  it("only the nearest different rides are made; the frames of one that no longer shows, or whose rider leaves, are given back", () => {
    const t = town(3);
    const all = people(5);
    for (const p of [...all].reverse()) t.come(p);
    t.seats.settle();
    expect(t.shown()).toEqual(["p00", "p01", "p02"]);
    t.seats.gone(all[0]!);
    expect(t.shown()).toEqual(["p01", "p02"]);
    t.seats.settle();
    expect(t.shown()).toEqual(["p01", "p02", "p03"]);
  });

  it("people who look the same count once", () => {
    const t = town(2);
    const all = people(6);
    all.forEach((p, i) => t.come(p, i < 5 ? "same" : "other"));
    t.seats.settle();
    expect(t.shown()).toEqual(["other", "same"]);
    for (const p of all.slice(0, 4)) t.seats.gone(p);
    expect(t.shown()).toEqual(["other", "same"]);
    t.seats.gone(all[4]!);
    expect(t.shown()).toEqual(["other"]);
  });

  it("two at about the same distance never take turns: one that shows goes only when it's clearly farther", () => {
    const t = town(1);
    const [a, b] = [{ id: "a", dist: 5 }, { id: "b", dist: 6 }];
    t.come(a);
    t.come(b);
    t.seats.settle();
    for (const [da, db] of [[6, 5], [5, 6], [9, 4], [4, 9]] as const) {
      [a.dist, b.dist] = [da, db];
      t.seats.settle();
      expect(t.shown(), `${da} and ${db} squares away`).toEqual(["a"]);
    }
    [a.dist, b.dist] = [12, 5];
    t.seats.settle();
    expect(t.shown()).toEqual(["b"]);
    [a.dist, b.dist] = [5, 8];
    t.seats.settle();
    expect(t.shown()).toEqual(["b"]);
  });

  it("a friend's shows before a nearer stranger's", () => {
    const t = town(2);
    for (const p of people(4)) t.come({ ...p, friend: p.id === "p03" });
    t.seats.settle();
    expect(t.shown()).toEqual(["p00", "p03"]);
  });

  it("frames that come after their rider is back on foot change nothing", () => {
    const t = town(1);
    const a = { id: "a", dist: 1 };
    t.come(a);
    t.come({ id: "b", dist: 3 });
    t.seats.settle();
    a.dist = 20;
    t.seats.settle();
    t.ready.get("a")!();
    t.ready.get("b")!();
    expect([...t.on]).toEqual(["b"]);
  });
});
