/**
 * A signed-in player's dungeon run, kept on the server too (server dungeon.ts; docs/decisions/2026-12-18-dungeon-server-save.md), so it
 * follows the account to another device. This device's copy (state.ts) stays the truth here: the maze paints from it at once when it's
 * yours, and the server's copy is weighed against it as you come in, before your first move (`weigh`).
 *
 * Saved at checkpoints only (a fight's result, a present opened, a piece picked up, the end, a new run, leaving), never on a move and
 * never from the frame loop. One request at a time, the latest run winning; leaving goes with `keepalive`, so it still goes as the page
 * closes. A guest sends nothing, nor does a visit the server couldn't answer as you came in, and a failure is silent: the next
 * checkpoint carries the latest run anyway.
 *
 * Beside the run, this device keeps a record of it (`Kept`): whose it is, its stamp, and the server's copies it grew from. A save names
 * those copies (`base`), and the server takes it only over one of them, so a run that never saw the account's newer copy (a new device
 * played before the server answered, or a device played offline) can't replace it (#1522's review, S1). And a run of another account's,
 * or a guest's, is never shown or sent (S2).
 */
import { DUNGEON_TOKENS } from "@chessroyale/core";
import { account, limitedGuest } from "../account.ts";
import type { Place } from "./rules.ts";
import { loadRun, saveRun, spend, storeKey, wallAs, type Run } from "./state.ts";

/** A run and its stamp. */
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
 * What this device keeps beside its run of a maze. `user`: the account that played it (null: none was known). `t`: its stamp, when it
 * last changed here (or the server's copy's, taken). `base`: the server's copy this device last agreed on (taken, saved, or found to be
 * its own as it came in; null: none). `sent`: the stamps it sent since then with no answer yet, any of which the server may now hold.
 * `took`: the last copy of another device's taken here (absent: none), which every run played here since grew from.
 */
export interface Kept {
  user: string | null;
  t: number;
  base: number | null;
  sent: number[];
  took?: number;
}
/** The sends kept unanswered, at most: with `base`, under the server's cap on a save's `base` (server dungeon.ts `DUNGEON_LIMITS.base`). */
export const SENT_KEPT = DUNGEON_TOKENS.saveSentKept;

/**
 * The server's answer as you come in, against this device's run (`mine`: there is one, and it's yours: `yours`). "take" the server's
 * copy; "keep" this device's, saving from here; "none": the server couldn't answer (offline, a guest, an error), so this visit sends
 * nothing. This device's run is kept only when the server's copy is one it grew from (`base`, or a send of its own that landed), or its
 * very own (`t`). Any other copy was saved meanwhile from somewhere else, so it's taken, and this device's play since its base goes: the
 * server would refuse it anyway. An answer that's `outdated` says nothing of what the server holds now, so this device's run is kept.
 */
export function weigh(k: Kept | null, mine: boolean, server: ServerCopy | null): "take" | "keep" | "none" {
  if (!server) return "none";
  const s = server.savedAt;
  if (server.run === null || server.run === undefined || s === null) return "keep";
  if (!mine || !k) return "take";
  return s === k.t || s === k.base || k.sent.includes(s) || outdated(k, s) ? "keep" : "take";
}
/**
 * The copy in an answer is older than the one this device agreed on: the server's stamps only rise, so it was read before this device's
 * last save landed, and came after that save's own answer (#1599's second review, nit 1).
 */
const outdated = (k: Kept, savedAt: number): boolean => k.base !== null && savedAt < k.base;

/**
 * The run as the server keeps it: never with a fight waiting for its result (that's played on this device). A run waiting on a fight goes
 * as it stood before the move that met the minion: where the move started, its token given back.
 */
export function forServer(r: Run): Run {
  const f = r.fight;
  return f ? { ...r, at: { ...f.from }, tokens: spend(r.tokens, f.piece, 1), fight: null } : r;
}

/**
 * The checkpoints' sender: nothing goes until it's opened (the server answered as you came in, and this device's run follows its copy);
 * then one request at a time, and while one is on its way, a newer run waits and replaces any run waiting before it. Checkpoints in the
 * same moment (a won fight that lands on a present) go as one. A run no newer than the last one sent isn't sent again. Leaving sends at
 * once (the page may be closing) when nothing is on its way, and right after its answer when something is (#1522's delta review, nit
 * 1: two at once could land in either order), with `keepalive`; once is enough. The sender gives a checkpoint up after
 * `DUNGEON_TOKENS.saveSendMs` (`dungeonSave`), so the queue always moves (final delta review, nit 2). A leave sent
 * because the page was only hidden (`hidden`) is given up too, and marked sent only once it landed, as a checkpoint is: you may come back
 * and play on (#1599's review, nit 1).
 */
export class Checkpoints {
  private waiting: Stamped | null = null;
  /** The run waiting goes as the page leaves; `hidden`: the page was only hidden, and may be shown again. */
  private leaving = false;
  private hidden = false;
  private busy = false;
  private queued = false;
  private sent = 0;
  private opened = false;
  constructor(private readonly send: (s: Stamped, leaving: boolean, hidden: boolean) => Promise<boolean>) {}

  /** Saving may go from now on: a checkpoint waiting goes. */
  open(): void {
    this.opened = true;
    if (this.waiting) this.schedule();
  }

  save(s: Stamped): void {
    if (s.savedAt <= this.sent) return;
    this.waiting = s;
    if (this.opened) this.schedule();
  }

  leave(s: Stamped, hidden = false): void {
    if (!this.opened || s.savedAt <= this.sent) return;
    this.waiting = s;
    this.leaving = true;
    this.hidden = hidden;
    // (Its request starts before this returns when nothing is on its way: a page closing runs nothing after.)
    void this.flush();
  }

  private schedule(): void {
    if (this.busy || this.queued) return;
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      void this.flush();
    });
  }

  private async flush(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      for (let s = this.waiting; s; s = this.waiting) {
        const { leaving, hidden } = this;
        this.waiting = null;
        this.leaving = this.hidden = false;
        if (s.savedAt <= this.sent) continue;
        // (Leaving goes once, whatever its answer: the page may be gone. A checkpoint not sent, offline say, or a leave of a page only
        // hidden, is left unmarked, so the next checkpoint or leaving sends the latest run.)
        if (leaving && !hidden) this.sent = s.savedAt;
        if (await this.send(s, leaving, hidden).catch(() => false)) this.sent = Math.max(this.sent, s.savedAt);
      }
    } finally {
      this.busy = false;
    }
  }
}

const keptKey = (p: Place) => `hunchess.tokenMaze.${p.maze.id}.save.v1`;
/** The records this page couldn't write to storage: read in its place (#1522's review, nit 7: with no storage, nothing was ever sent). */
const memo = new Map<string, Kept>();
/** The latest stamp written on this page, so two writes in the same millisecond still go up. */
let lastStamp = 0;

const stampOf = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0;
/** This device's record of its run of this maze, or null: none. */
export function readKept(p: Place): Kept | null {
  const kept = memo.get(keptKey(p));
  if (kept) return kept;
  try {
    const raw = localStorage.getItem(keptKey(p));
    const k = raw ? (JSON.parse(raw) as Partial<Kept> | null) : null;
    return k && (k.user === null || typeof k.user === "string") && stampOf(k.t) && (k.base === null || stampOf(k.base)) && Array.isArray(k.sent) && k.sent.every(stampOf) && (k.took === undefined || stampOf(k.took)) ? (k as Kept) : null;
  } catch {
    return null;
  }
}
function writeKept(p: Place, k: Kept): void {
  lastStamp = Math.max(lastStamp, k.t);
  try {
    localStorage.setItem(keptKey(p), JSON.stringify(k));
    memo.delete(keptKey(p));
  } catch {
    memo.set(keptKey(p), k);
  }
}

/** Whether this device keeps a run of this maze. */
export function hasDeviceRun(p: Place): boolean {
  try {
    return localStorage.getItem(storeKey(p)) !== null;
  } catch {
    return false;
  }
}
/**
 * Whether this device's run of this maze is yours (`me`: the account playing now, null: none known): its record says you played it here,
 * or took it from your server copy. Another account's run, a guest's, or one with no record (#1522's delta review, nit 3) isn't: it's
 * never shown, sent, weighed or written over by following the account's wall.
 */
export function yours(p: Place, me: string | null): boolean {
  if (!hasDeviceRun(p)) return false;
  const k = readKept(p);
  return !!k && k.user === me;
}

/**
 * A new stamp above `floor` (the record's own, this page's latest). This device's clock when it's past it. When it isn't (a copy taken
 * from a device whose clock runs ahead), a step above it of up to a second, drawn at random, so two devices playing on from the same
 * copy don't name their runs alike (#1522's delta review, nit 2: one would keep the other's copy as its own).
 */
function freshStamp(floor: number): number {
  const now = Date.now();
  return now > floor ? now : floor + 1 + Math.floor(Math.random() * 1000);
}

/**
 * Stamps this device's run as changed now by `me`, and answers the stamp. Stamps keep rising across page loads (above the record's own,
 * so above a copy taken from a device whose clock runs ahead). A run that wasn't yours starts its own record: it grew from no copy of
 * the server's that this device knows.
 */
export function stampDevice(p: Place, me: string | null): number {
  const k = readKept(p);
  const t = freshStamp(Math.max(k?.t ?? 0, lastStamp));
  writeKept(p, k && k.user === me ? { ...k, t } : { user: me, t, base: null, sent: [] });
  return t;
}

/**
 * The run with this device's stamp, as a checkpoint or leaving sends it, or null: nothing to send. That's a run with no record of yours
 * (never changed here by you), and a run the server already holds as it is (`t` is its `base`: no write that changes nothing, nit 6).
 * Stamped as it left instead, a run nobody has played (you open the maze on a new device and leave before the server answers) would go
 * up and replace the account's real run.
 */
export function stamped(p: Place, me: string | null, run: Run): Stamped | null {
  const k = readKept(p);
  return k && k.user === me && k.t !== k.base ? { run, savedAt: k.t } : null;
}

/** Who's playing: the account's id, or null when none is known (offline, local dev). */
export const playerId = (): string | null => account().profile?.user.id ?? null;
/** An account the server keeps a run for: signed in, or a guest's account where sign-in isn't set up (as the tower's). */
const canSync = () => !!account().profile && !limitedGuest();
const PATH = "/api/dungeon/run";

/**
 * The maze's saving to the server for `me` (the account playing as the maze opened): its checkpoints, leaving, and the server's copy
 * asked for once as you come in (`fetch`, then `arrive` with the answer; `took` once its copy is taken).
 */
export function dungeonSave(p: Place, me: string | null) {
  /** A save was refused: the server holds a copy saved from somewhere else meanwhile. Nothing more goes this visit. */
  let stale = false;
  const ours = () => !stale && me !== null && canSync() && playerId() === me;
  /** The copies a record names: the one agreed on and the sends since, which its run grew from. */
  const named = (k: Kept) => [...new Set([...(k.base === null ? [] : [k.base]), ...k.sent])];
  /**
   * This visit's run as the device's record names it: its stamp (`own`), and the last copy of another device's it grew from (`from`).
   * The record is the device's, and another visit writes it too: another tab, or the next visit while a leave of this one still waits.
   * A stamp that isn't `own` is that visit's run, so this one has nothing to send (`toSend`). And once that visit has taken another
   * device's copy, this visit's run is older than it: it's neither sent nor written on the device (`follows`), or it would name that copy
   * as its base and replace it. Another tab's own play stops nothing: the tab played last wins (#1599's reviews).
   */
  const was = readKept(p);
  let own = was?.user === me ? was.t : null;
  let from = was?.user === me ? was.took : undefined;
  const follows = (k: Kept | null): k is Kept => !!k && k.user === me && k.took === from;
  const toSend = (run: Run): Stamped | null => (!stale && readKept(p)?.t === own ? stamped(p, me, run) : null);
  const points = new Checkpoints(async (s, leaving, hidden) => {
    const k = readKept(p);
    if (!ours() || !follows(k)) return false;
    const base = named(k);
    // (A later run of this device's went up while this one waited, from another tab: the server's stamps only rise, so it would refuse this
    // one, and the visit would go silent. The next checkpoint goes over it.)
    if (base.some((t) => t > s.savedAt)) return false;
    // (This one joins them, as it may land without an answer.)
    writeKept(p, { ...k, sent: [...k.sent.filter((x) => x !== s.savedAt), s.savedAt].slice(-SENT_KEPT) });
    const res = await fetch(PATH, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ dungeon: p.maze.id, run: forServer(s.run), savedAt: s.savedAt, base }),
      // (Given up after `saveSendMs`, so a request whose answer never comes can't hold back the sends after it, leaving among them: #1522's
      // final delta review, nit 2. Leaving goes with `keepalive`, and with no limit unless the page was only hidden: it may be closing.)
      ...(leaving ? { keepalive: true } : {}),
      ...((!leaving || hidden) && typeof AbortSignal.timeout === "function" ? { signal: AbortSignal.timeout(DUNGEON_TOKENS.saveSendMs) } : {}),
    });
    if (!res.ok) return false;
    const b = (await res.json()) as { saved?: unknown; savedAt?: unknown };
    const now = readKept(p);
    // (Not saved, but the server holds this very stamp and this device had sent it before: that send landed with its answer lost, and the
    // run has changed since under the same stamp (the account's wall of ice, `followed`). It's this device's own copy: #1602's review.)
    const landed = b.savedAt === s.savedAt && base.includes(s.savedAt);
    if (b.saved !== true && !landed) {
      const held = b.savedAt;
      const known = follows(now) && typeof held === "number";
      // (The two were on their way at once, and the later one landed first: it's this device's own, still named or saved over since, so the
      // next checkpoint goes over it.)
      if (known && held !== s.savedAt && (named(now).includes(held) || outdated(now, held))) return false;
      stale = true;
      // (Refused, and the server holds a copy named as this device's run: another device's, stamped alike. This device's run is named
      // again, so its next visit takes that copy rather than keep it as its own: nit 2. Not once the record is a
      // later visit's, which took that copy: named again, it would go up over it with nothing changed.)
      if (known && (now.t === held || now.sent.includes(held)))
        writeKept(p, { ...now, t: now.t === held ? freshStamp(Math.max(now.t, lastStamp)) : now.t, sent: now.sent.filter((x) => x !== held) });
      return false;
    }
    // (Saved: it's the copy agreed on now, unless a later one of this device's already is. A change since stays to send.)
    if (now && now.user === me && (now.base === null || s.savedAt > now.base)) writeKept(p, { ...now, base: s.savedAt, sent: now.sent.filter((x) => x > s.savedAt) });
    return true;
  });
  return {
    /** Whether the server is asked as you come in (an account it keeps runs for): the maze waits for its answer only then. */
    asks: ours(),
    /**
     * The run changed (a move, a result, a new run): written on this device and stamped as yours. False: another tab has taken another
     * device's copy meanwhile, so nothing is written, and nothing goes up from here for the rest of the visit (`from`).
     */
    changed(run: Run): boolean {
      const k = readKept(p);
      if (k?.user !== me) from = undefined;
      else if (!follows(k)) return false;
      saveRun(p, run);
      own = stampDevice(p, me);
      return true;
    },
    checkpoint: (run: Run) => {
      const s = toSend(run);
      if (s) points.save(s);
    },
    /** `hidden`: the page was only hidden, and may be shown again (`Checkpoints`). */
    leave: (run: Run, hidden = false) => {
      const s = toSend(run);
      if (s) points.leave(s, hidden);
    },
    /** The server's copy, or null (a guest, offline, an error). */
    async fetch(): Promise<ServerCopy | null> {
      try {
        if (!ours()) return null;
        const res = await fetch(`${PATH}?dungeon=${encodeURIComponent(p.maze.id)}`, { credentials: "same-origin" });
        if (!res.ok) return null;
        const b = (await res.json()) as { run?: unknown; savedAt?: unknown };
        return { run: b.run ?? null, savedAt: typeof b.savedAt === "number" ? b.savedAt : null };
      } catch {
        return null;
      }
    },
    /**
     * The server's answer as you came in (`fetch`), weighed against this device's run (`mine`: `yours` as the maze opened). "keep": saving
     * goes from here, from the copy agreed on. "take": the screen takes the server's copy (`took`), or, when it can't (you've played,
     * the answer coming after the wait), nothing goes this visit and its line says so. "device": this visit opened with no run of yours, and
     * another tab has played here since, and the copy in the answer is its own: the screen takes this device's run (`joined`), not that copy,
     * which may be older (#1602's review, nit 1) or, stamped alike, without the fight waiting here (#1614's). "none": nothing goes this visit.
     */
    arrive(server: ServerCopy | null, mine: boolean): "take" | "device" | "keep" | "none" {
      const how = weigh(readKept(p), mine, server);
      const k = readKept(p);
      const s = server?.savedAt ?? null;
      if (how === "take" && !mine && s !== null && k && k.t >= s && k.t !== own && yours(p, me) && weigh(k, true, server) === "keep") return "device";
      if (how !== "keep" || !ours()) return how;
      // (Nothing on the server yet, or an answer out of date: the record stays as it is. A send of this device's may still land after it.)
      if (mine && k && k.user === me && s !== null && !outdated(k, s)) writeKept(p, { ...k, base: s, sent: k.sent.filter((x) => x > s) });
      points.open();
      return how;
    },
    /**
     * This device's run, played in another tab since this one opened ("device" from `arrive`): this visit's from now on, its record left
     * as it is. A fight waiting there is that tab's, so this one stands where the fight's move started.
     */
    joined(): Run {
      const k = readKept(p)!;
      own = k.t;
      from = k.took;
      if (ours()) points.open();
      return forServer(loadRun(p));
    },
    /** The server's copy taken (its stamp): it's this device's run now, and yours. */
    took(savedAt: number) {
      const k = readKept(p);
      // (This device's own: another tab's first moves here, saved since this one opened with no run. It's no other device's copy then.)
      const itsOwn = k?.user === me && (k.t === savedAt || named(k).includes(savedAt));
      own = savedAt;
      from = itsOwn ? k.took : savedAt;
      writeKept(p, { user: me, t: savedAt, base: savedAt, sent: itsOwn ? k.sent.filter((x) => x > savedAt) : [], ...(from === undefined ? {} : { took: from }) });
      if (ours()) points.open();
    },
    /**
     * The run following the account's word (the wall of ice), not played: kept on this device only when its run is yours (#1522's delta
     * review, S1), and this visit's (another tab's play isn't written over). Over another account's run it would go up into theirs as they
     * came back. The screen keeps it meanwhile, and your first move writes it as yours. Only the wall changes in the run kept here: this
     * visit's may have `joined` it without the fight waiting in it (#1614's review).
     */
    followed(run: Run) {
      if (yours(p, me) && readKept(p)?.t === own) saveRun(p, wallAs(loadRun(p), !!run.wallDown));
    },
  };
}
