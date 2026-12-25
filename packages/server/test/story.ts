import { createHash, createHmac } from "node:crypto";
import { vi } from "vitest";
import type { Sql } from "../src/accounts.ts";

/**
 * Random stories told twice (Dec 24): the same steps through the server's real code and through a small model, compared after each step
 * (money-stories.test.ts, trade-stories.test.ts). Everything random comes from one seed, ids and nonces too, so a seed that fails fails
 * again. `STORY_SEEDS=5000 npx vitest run <file>` runs more of them, `STORY_FROM=<seed>` starts at one.
 */

export type Rng = (() => number) & { int(n: number): number; pick<T>(xs: readonly T[]): T; chance(p: number): boolean };
export function seeded(seed: number): Rng {
  let a = (seed * 2654435761) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(next, {
    int: (n: number) => Math.floor(next() * n),
    pick: <T>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)]!,
    chance: (p: number) => next() < p,
  });
}

/** The seeds to play: `n` in CI, and `also` ones that once found a bug; or STORY_SEEDS of them, from STORY_FROM. */
export const seeds = (n: number, ...also: number[]): number[] => [
  ...Array.from({ length: Number(process.env.STORY_SEEDS ?? n) }, (_, i) => Number(process.env.STORY_FROM ?? 1) + i),
  ...(process.env.STORY_SEEDS ? [] : also),
];

/** How long a run of them may take: about 0.1 s a story, and four times that on a slow machine. */
export const STORY_MS = Math.max(120_000, Number(process.env.STORY_SEEDS ?? 0) * 400);

/** Ids and nonces from the seed, and hashes made at once rather than on another thread, so nothing but the seed decides who goes first. */
export function seedCrypto(rng: Rng): void {
  const bytes = <T extends ArrayBufferView>(a: T): T => {
    const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    for (let i = 0; i < u.length; i++) u[i] = rng.int(256);
    return a;
  };
  const buf = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  vi.stubGlobal("crypto", {
    getRandomValues: bytes,
    randomUUID: () => {
      const h = Buffer.from(bytes(new Uint8Array(16))).toString("hex");
      return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20)}`;
    },
    subtle: {
      digest: async (_: string, data: Uint8Array) => buf(createHash("sha256").update(data).digest()),
      importKey: async (_f: string, raw: Uint8Array) => raw,
      sign: async (_: string, key: Uint8Array, data: Uint8Array) => buf(createHmac("sha256", key).update(data).digest()),
    },
  });
}

/** What the story does to one call of one request: it runs; it fails before it's made; it's made and its answer is lost; the request stops there for good. */
export type Fate = "runs" | "fails" | "lost" | "cut";
export class Fault extends Error {}

/**
 * Several requests at once, one call (to the database or to Stripe) at a time, the seed picking whose goes next: every order two requests can
 * meet in. Outside `together`, calls run at once.
 */
export class Turns {
  private waiting: { go: (f: Fate) => void }[] = [];
  private on = false;
  constructor(private rng: Rng) {}
  call<T>(fn: () => Promise<T>): Promise<T> {
    if (!this.on) return fn();
    return new Promise<T>((done, fail) => {
      this.waiting.push({
        go: (f) => {
          if (f === "cut") return;
          if (f === "fails") return fail(new Fault("the call failed"));
          fn().then((v) => (f === "lost" ? fail(new Fault("the answer was lost")) : done(v)), fail);
        },
      });
    });
  }
  sql(sql: Sql): Sql {
    return {
      run: (q, ...p) => this.call(() => sql.run(q, ...p)),
      first: (q, ...p) => this.call(() => sql.first(q, ...p)),
      all: (q, ...p) => this.call(() => sql.all(q, ...p)),
      batch: (s) => this.call(() => sql.batch(s)),
    };
  }
  /** Runs `actors` side by side to their ends; `fault`: the chance that a call goes wrong. A request cut off is left where it stopped. */
  async together(actors: (() => Promise<unknown>)[], fault = 0): Promise<PromiseSettledResult<unknown>[]> {
    this.on = true;
    let open = actors.length;
    const out: PromiseSettledResult<unknown>[] = actors.map(() => ({ status: "rejected", reason: new Fault("cut off") }));
    actors.forEach((a, i) =>
      a().then(
        (value) => ((out[i] = { status: "fulfilled", value }), open--),
        (reason) => ((out[i] = { status: "rejected", reason }), open--),
      ),
    );
    for (let idle = 0; open && idle < 20; ) {
      await new Promise((r) => setImmediate(r));
      if (!this.waiting.length) {
        idle++;
        continue;
      }
      idle = 0;
      const [w] = this.waiting.splice(this.rng.int(this.waiting.length), 1);
      w!.go(this.rng.chance(fault) ? this.rng.pick(["fails", "lost", "cut"] as const) : "runs");
    }
    this.waiting = [];
    this.on = false;
    return out;
  }
}
