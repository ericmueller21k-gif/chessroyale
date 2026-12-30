import type { Rider } from "./rides.ts";

/**
 * Which of the others show their ride (Dec 30, the director). A set of ride frames is about 14 MB of canvas and as much again on the GPU, and
 * up to 100 others are in the town: only the nearest `max` different ones are made. Beyond them a rider is on foot, in what else they
 * wear. People who look the same share one set, so they count once; yours is never counted. Your friends' go before a stranger's.
 */

/** One look on a ride: how near its nearest person is (squares), and whether a friend of yours wears it. */
export interface RideWant {
  dist: number;
  friend: boolean;
}

/**
 * The looks that show their ride: a friend's first, then the nearest, `max` at most. One in `shown` counts as `give` squares nearer than
 * it is, so it stays until it's clearly farther than one that waits: two at about the same distance never take turns.
 */
export function ridesShown(wants: ReadonlyMap<string, RideWant>, shown: ReadonlySet<string>, max: number, give: number): Set<string> {
  if (wants.size <= max) return new Set(wants.keys());
  const at = (key: string, w: RideWant) => w.dist - (shown.has(key) ? give : 0);
  return new Set(
    [...wants]
      .sort(([a, x], [b, y]) => Number(y.friend) - Number(x.friend) || at(a, x) - at(b, y))
      .slice(0, max)
      .map(([key]) => key),
  );
}

interface Seat<P> {
  p: P;
  key: string;
  take: (done: (rd: Rider) => void) => Rider | null;
  rider: Rider | null;
}

/** The others on rides, each with a share of their ride's frames while it shows (`settle`), given back as it goes or they leave. */
export class RideSeats<P extends { id: string }> {
  private readonly seats = new Map<string, Seat<P>>();
  constructor(
    private readonly o: {
      max: number;
      give: number;
      dist: (p: P) => number;
      friend: (p: P) => boolean;
      /** Their ride is on its way (on foot meanwhile, in its rider's box), then ready. */
      coming: (p: P, rd: Rider) => void;
      ready: (p: P, rd: Rider) => void;
      /** They're on foot from now on; then their share is given back (`leave`). */
      off: (p: P, rd: Rider) => void;
      leave: (rd: Rider) => void;
    },
  ) {}
  /** `p` wears a ride: `key` is its look (the same key, the same frames), `take` a share of its frames. Shown from the next `settle`, if it's among the nearest. */
  want(p: P, key: string, take: Seat<P>["take"]): void {
    this.gone(p);
    this.seats.set(p.id, { p, key, take, rider: null });
  }
  /** `p` left the town, or changes clothes. */
  gone(p: P): void {
    const s = this.seats.get(p.id);
    if (s) this.foot(s);
    this.seats.delete(p.id);
  }
  private foot(s: Seat<P>): void {
    const rd = s.rider;
    if (!rd) return;
    s.rider = null;
    this.o.off(s.p, rd);
    this.o.leave(rd);
  }
  /** Who shows their ride now: those too far put on foot, the nearest asked for (the nearest first: theirs are made first). */
  settle(): void {
    const wants = new Map<string, RideWant>();
    const shown = new Set<string>();
    for (const s of this.seats.values()) {
      const dist = this.o.dist(s.p);
      const w = wants.get(s.key);
      if (w) ((w.dist = Math.min(w.dist, dist)), (w.friend ||= this.o.friend(s.p)));
      else wants.set(s.key, { dist, friend: this.o.friend(s.p) });
      if (s.rider) shown.add(s.key);
    }
    const show = ridesShown(wants, shown, this.o.max, this.o.give);
    for (const s of this.seats.values()) if (!show.has(s.key)) this.foot(s);
    const next = [...this.seats.values()].filter((s) => !s.rider && show.has(s.key)).sort((a, b) => wants.get(a.key)!.dist - wants.get(b.key)!.dist);
    for (const s of next) {
      s.rider = s.take((rd) => s.rider === rd && this.o.ready(s.p, rd));
      if (s.rider) this.o.coming(s.p, s.rider);
    }
  }
}
