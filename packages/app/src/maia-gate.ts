import type { HumanUciEngine } from "@chessroyale/chess";

/**
 * A solo boss battle's loading step (DECISIONS.md, "Maia's loading step", Oct 14): before the intro, this device's
 * Stockfish is paused (its workers end, their memory freed: Eric's iPhone failed to load Maia beside them) and Maia
 * loads alone; a load that fails short of memory or with no WebAssembly backend is tried once more; then Stockfish
 * starts again and the battle begins. Never longer than `gateMs`: not ready by then, the battle begins anyway (the
 * boss plays Stockfish until Maia is ready, as before).
 */
export type GateEnd = "ready" | "failed" | "timeout" | "stopped";

export interface MaiaGateDeps {
  /** Starts Maia's worker, its load once `after` settles (startMaia); null if it can't run here. */
  start: (after: Promise<void>) => HumanUciEngine | null;
  /** Pauses this device's Stockfish until `until` settles (pauseEngines); resolves once its workers have ended. */
  pause: (until: Promise<void>) => Promise<void>;
  /** The step's length at most (BOSS_BRAIN.loadGateMs). */
  gateMs: number;
}

/** A load worth one more try: onnxruntime found no backend, or memory ran short (iOS Safari: "RangeError: Out of memory"). */
export const retryable = (error: string | null) => !!error && /memory|backend/i.test(error);

export class MaiaGate {
  /** Maia's engine now (a second try is a new one). */
  engine: HumanUciEngine | null = null;
  /** Why the first try failed, when it was tried again (the admins' line). */
  firstError: string | null = null;
  /** How it ended. */
  readonly done: Promise<GateEnd>;
  private release: () => void = () => undefined;
  private stop_: () => void = () => undefined;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly deps: MaiaGateDeps) {
    // (Never stuck: anything unexpected ends the step as a failure, and the battle begins.)
    this.done = this.run().catch(() => {
      this.release();
      return "failed" as const;
    });
  }

  /** Ends the step now (the player left): Stockfish starts again; closing Maia is the caller's. */
  stop(): void {
    this.stop_();
  }

  private async run(): Promise<GateEnd> {
    const released = new Promise<void>((r) => (this.release = r));
    const stopped = new Promise<"stopped">((r) => (this.stop_ = () => r("stopped")));
    const deadline = new Promise<"timeout">((r) => (this.timer = setTimeout(() => r("timeout"), this.deps.gateMs)));
    const end = (e: GateEnd) => {
      if (this.timer) clearTimeout(this.timer);
      this.timer = null;
      this.release();
      return e;
    };
    // Stockfish's workers end first (work already under way finishes), so Maia loads alone: its worker starts now,
    // its load once they've ended (or the time's up).
    const alone = Promise.race([this.deps.pause(released), stopped, deadline]).then(
      () => undefined,
      () => undefined,
    );
    for (let attempt = 0; ; attempt++) {
      const engine = (this.engine = this.deps.start(alone));
      if (!engine) return end("failed");
      const r = await Promise.race([engine.loaded().then((ok) => (ok ? ("ready" as const) : ("failed" as const))), stopped, deadline]);
      if (r !== "failed" || attempt > 0 || !retryable(engine.error)) return end(r);
      // (Once more, from a fresh worker: the failed one's memory goes with it.)
      this.firstError = engine.error;
      engine.close();
    }
  }
}

/** One board's way to a two-board match's shared Maia (sharedMaia; SoloMatch.maiaFrom). */
export interface MaiaSource {
  /**
   * The worker this board's boss plays on: the one held, or a fresh one when there's none or the held one has failed or closed (a
   * load's second try gets a fresh worker); null once a board has dropped it (drop) or where Maia can't run.
   */
  from: (after?: Promise<unknown>) => HumanUciEngine | null;
  /** This board is done with it (its battle over or left): the worker closes once no board uses it. */
  release: () => void;
  /**
   * This device's Stockfish didn't start again beside Maia (pauseEngines' revive): the worker closes for every board, so its memory is
   * freed, and each other board using it is told (its `onDrop`) to play on Stockfish. Until the match closes, none gets a new one.
   */
  drop: () => void;
}

/**
 * One Maia worker for a two-board match's boards (two-boards.ts, Dec 17), so a phone never holds two: started by the first board that
 * asks, answering every board in turn (its requests queue), closed once no board uses it, when a board drops it, or by the match
 * (`close`, at its end or Try again). `start` starts a worker (startMaia).
 */
export function sharedMaia(start: (after?: Promise<unknown>) => HumanUciEngine | null): { board: (onDrop: () => void) => MaiaSource; close: () => void } {
  let engine: HumanUciEngine | null = null;
  let dropped = false;
  /** The boards using it, each with its `onDrop`. */
  const users = new Map<object, () => void>();
  const closeEngine = () => {
    engine?.close();
    engine = null;
  };
  return {
    board: (onDrop) => {
      const me = {};
      return {
        from: (after) => {
          if (dropped) return null;
          if (!engine || engine.status === "failed" || engine.status === "closed") {
            closeEngine();
            engine = start(after);
          }
          users.set(me, onDrop);
          return engine;
        },
        release: () => {
          if (users.delete(me) && !users.size) closeEngine();
        },
        drop: () => {
          if (!users.has(me)) return;
          dropped = true;
          const others = [...users].filter(([k]) => k !== me);
          users.clear();
          closeEngine();
          for (const [, fn] of others) fn();
        },
      };
    },
    close: () => {
      users.clear();
      closeEngine();
      dropped = false;
    },
  };
}
