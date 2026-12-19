/**
 * A signed-in player's dungeon run, kept on the server too (server dungeon.ts; docs/decisions/2026-12-18-dungeon-server-save.md), so it
 * follows the account to another device. This device's copy (state.ts) stays the truth here: the maze paints from it at once, and the
 * server's copy is taken only as you come in, when it's newer and you haven't played yet this visit.
 *
 * Saved at checkpoints only (a fight's result, a present opened, a piece picked up, the end, a new run, leaving), never on a move and
 * never from the frame loop. One request at a time, the latest run winning; leaving sends at once with `keepalive`, so it still goes as
 * the page closes. A guest and a device that's offline send nothing, and a failure is silent: the next checkpoint carries the latest run
 * anyway.
 *
 * Each copy carries `savedAt`: when this device last wrote its run (a stamp beside it in storage, so `Run` keeps its shape), or when the
 * server's copy was saved. The newer wins and a tie keeps this device's; a run with no stamp is older than any copy the server holds.
 */
import { account, limitedGuest } from "../account.ts";
import { accountReady } from "../boss-tokens.ts";
import type { Place } from "./rules.ts";
import { spend, storeKey, type Run } from "./state.ts";

/** A run and when it was saved. */
export interface Stamped {
  run: Run;
  savedAt: number;
}
/** The server's copy as it answers (both null: nothing saved). The run is checked against the maze before it's used (state.ts runFrom). */
export interface ServerCopy {
  run: unknown;
  savedAt: number | null;
}

/**
 * Whether to take the server's copy over this device's: only when the server has one and it's newer. `device.has`: this device keeps a
 * run of this maze; `device.savedAt`: its stamp. A run with no stamp was kept before the stamps, so before any copy the server holds: the
 * server's is the newer one. (Kept instead, it would be stamped as it leaves and replace the newer run on the server.)
 */
export function takeServer(device: { has: boolean; savedAt: number | null }, server: ServerCopy | null): boolean {
  if (!server || server.run === null || server.run === undefined || server.savedAt === null) return false;
  if (!device.has || device.savedAt === null) return true;
  return server.savedAt > device.savedAt;
}

/**
 * The run as the server keeps it: never with a fight waiting for its result (that's played on this device). A run waiting on a fight goes
 * as it stood before the move that met the minion: where the move started, its token given back.
 */
export function forServer(r: Run): Run {
  const f = r.fight;
  return f ? { ...r, at: { ...f.from }, tokens: spend(r.tokens, f.piece, 1), fight: null } : r;
}

/**
 * The checkpoints' sender: at most one request on its way, and while it is, a newer run waits and replaces any run waiting before it.
 * Checkpoints in the same moment (a won fight that lands on a present) go as one. A run no newer than the last one sent isn't sent again.
 * Leaving sends at once (the page may be closing), whatever is on its way: the server keeps the newer of the two.
 */
export class Checkpoints {
  private waiting: Stamped | null = null;
  private busy = false;
  private queued = false;
  private sent = 0;
  constructor(private readonly send: (s: Stamped, leaving: boolean) => Promise<boolean>) {}

  save(s: Stamped): void {
    if (s.savedAt <= this.sent) return;
    this.waiting = s;
    if (this.busy || this.queued) return;
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      void this.flush();
    });
  }

  leave(s: Stamped): void {
    if (s.savedAt <= this.sent) return;
    this.waiting = null;
    this.sent = s.savedAt;
    void this.send(s, true).catch(() => false);
  }

  private async flush(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      for (let s = this.waiting; s; s = this.waiting) {
        this.waiting = null;
        if (s.savedAt <= this.sent) continue;
        // (Not sent, offline say: left unmarked, so the next checkpoint or leaving sends the latest run.)
        if (await this.send(s, false).catch(() => false)) this.sent = Math.max(this.sent, s.savedAt);
      }
    } finally {
      this.busy = false;
    }
  }
}

const stampKey = (p: Place) => `hunchess.tokenMaze.${p.maze.id}.savedAt.v1`;
/** The latest stamp written on this page, so two writes in the same millisecond still go up. */
let lastStamp = 0;

/** Whether this device keeps a run of this maze. */
export function hasDeviceRun(p: Place): boolean {
  try {
    return localStorage.getItem(storeKey(p)) !== null;
  } catch {
    return false;
  }
}
/** This device's stamp for its run (null: none). */
export function deviceStamp(p: Place): number | null {
  try {
    const n = Number(localStorage.getItem(stampKey(p)));
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}
/** Stamps this device's run as written now (or `at`: the server's copy taken), and answers the stamp. */
export function stampDevice(p: Place, at?: number): number {
  const t = at ?? Math.max(Date.now(), lastStamp + 1);
  lastStamp = Math.max(lastStamp, t);
  try {
    localStorage.setItem(stampKey(p), String(t));
  } catch {
    /* No storage: the run lasts this visit, and so does its stamp. */
  }
  return t;
}

/**
 * The run with this device's stamp, as a checkpoint or leaving sends it, or null: no stamp, so nothing to send. A run is stamped when it
 * changes here (a move, a result, a new run) or is taken from the server; one with no stamp was never changed on this device. Stamped
 * as it left instead, a run nobody has played (you open the maze on a new device and leave before the server answers) would go up as the
 * newest copy and replace the account's real run.
 */
export function stamped(p: Place, run: Run): Stamped | null {
  const savedAt = deviceStamp(p);
  return savedAt === null ? null : { run, savedAt };
}

/** An account the server keeps a run for: signed in, or a guest's account where sign-in isn't set up (as the tower's). */
const canSync = () => !!account().profile && !limitedGuest();
const PATH = "/api/dungeon/run";

async function post(p: Place, s: Stamped, leaving: boolean): Promise<boolean> {
  if (!canSync()) return false;
  const res = await fetch(PATH, {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ dungeon: p.maze.id, run: forServer(s.run), savedAt: s.savedAt }),
    ...(leaving ? { keepalive: true } : {}),
  });
  return res.ok;
}

/** The maze's saving to the server: its checkpoints, leaving, and the server's copy asked for once as you come in. */
export function dungeonSave(p: Place) {
  const points = new Checkpoints((s, leaving) => post(p, s, leaving));
  return {
    checkpoint: (run: Run) => {
      const s = stamped(p, run);
      if (s) points.save(s);
    },
    leave: (run: Run) => {
      const s = stamped(p, run);
      if (s) points.leave(s);
    },
    /** The server's copy, or null (a guest, offline, an error). */
    async fetch(): Promise<ServerCopy | null> {
      try {
        if (!(await accountReady()) || !canSync()) return null;
        const res = await fetch(`${PATH}?dungeon=${encodeURIComponent(p.maze.id)}`, { credentials: "same-origin" });
        if (!res.ok) return null;
        const b = (await res.json()) as { run?: unknown; savedAt?: unknown };
        return { run: b.run ?? null, savedAt: typeof b.savedAt === "number" ? b.savedAt : null };
      } catch {
        return null;
      }
    },
  };
}
