import { useEffect, useRef, useState } from "preact/hooks";
import type { ControlAct, ControlDoIt, ControlDone, ControlPlayer, ControlPreview, ControlRefusal } from "@chessroyale/core";

/**
 * The Control Room's way to the server: `window.control`, which the server puts on every one of its pages (control-client.ts). `get` reads,
 * `send` is for what touches no account, and `change` asks for the passkey for exactly this request, then sends it once. Each throws an
 * Error whose message is for the person. The dev server has none, and made-up answers stand in there.
 */
interface Client {
  get(path: string): Promise<unknown>;
  send(path: string, body: unknown): Promise<unknown>;
  change(path: string, body: unknown): Promise<unknown>;
}
declare global {
  interface Window {
    control?: Client;
  }
}
let client = window.control;
const ready: Promise<void> = import.meta.env.DEV && !client ? import("./made-up.ts").then((m) => void (client = m.madeUp)) : Promise.resolve();
function server(): Client {
  if (!client) throw new Error("The Control Room didn't load fully. Reload the page.");
  return client;
}

export const wordsOf = (e: unknown): string => (e instanceof Error && e.message ? e.message : "Something went wrong.");
export interface Asked<T> {
  /** The last answer, kept while it's asked again. */
  data: T | null;
  /** It's the answer to what's asked now. */
  fresh: boolean;
  error: string | null;
  again(): void;
}
/** Asks `path` (with `body`, as a note) and again whenever either changes; null: nothing to ask. A late answer to an earlier question is dropped. */
export function useAsk<T>(path: string | null, body?: unknown, waitMs = 0): Asked<T> {
  const key = path === null ? null : `${path} ${JSON.stringify(body) ?? ""}`;
  const [got, set] = useState<{ key: string | null; data: T | null; error: string | null }>({ key: null, data: null, error: null });
  const [round, setRound] = useState(0);
  const turn = useRef(0);
  useEffect(() => {
    const mine = ++turn.current;
    if (path === null) return;
    const answer = (data: T | null, error: string | null) => mine === turn.current && set({ key, data, error });
    const timer = setTimeout(async () => {
      try {
        await ready;
        answer((await (body === undefined ? server().get(path) : server().send(path, body))) as T, null);
      } catch (e) {
        answer(null, wordsOf(e));
      }
    }, waitMs);
    return () => clearTimeout(timer);
  }, [key, round]);
  const fresh = key !== null && got.key === key;
  return { data: key === null ? null : got.data, fresh, error: fresh ? got.error : null, again: () => setRound((n) => n + 1) };
}
export const useGet = <T,>(path: string | null, waitMs = 0): Asked<T> => useAsk<T>(path, undefined, waitMs);

/** A list in pages (`?before=` the last one's `more`): the first is asked at once, and `next` adds another under it. */
export function usePages<T, P extends { more: string | null }>(path: string, rowsOf: (page: P) => T[]) {
  const first = useGet<P>(path);
  const [older, setOlder] = useState<{ of: P | null; rows: T[]; more: string | null; busy: boolean; error: string | null }>({ of: null, rows: [], more: null, busy: false, error: null });
  // (The first page asked again starts the list over.)
  const mine = older.of === first.data && first.data ? older : { of: first.data, rows: [], more: first.data?.more ?? null, busy: false, error: null };
  const next = async () => {
    if (!mine.more || mine.busy) return;
    setOlder({ ...mine, busy: true });
    try {
      const page = (await server().get(`${path}?before=${encodeURIComponent(mine.more)}`)) as P;
      setOlder((o) => (o.of === mine.of ? { of: mine.of, rows: [...mine.rows, ...rowsOf(page)], more: page.more, busy: false, error: null } : o));
    } catch (e) {
      setOlder((o) => (o.of === mine.of ? { ...mine, busy: false, error: wordsOf(e) } : o));
    }
  };
  return { first, rows: [...(first.data ? rowsOf(first.data) : []), ...mine.rows], more: mine.more !== null, busy: mine.busy, error: mine.error, next };
}

export const playerPath = (id: string) => `/api/control/players/${encodeURIComponent(id)}`;
export const usePlayer = (id: string | null) => useGet<ControlPlayer>(id && playerPath(id));
export const usePreview = (player: string | null, act: ControlAct | null) => useAsk<ControlPreview>(player && act && "/api/control/preview", { player, act }, 120);

/** A note: it touches no account, so it asks for no passkey. */
export const send = async (path: string, body: unknown) => server().send(path, body);

/** What came of a yes: done, or the words for why not. `over`: a second yes takes it past the day's limit. */
export type Outcome = { ok: true; id: string; says: string } | { ok: false; message: string; over: boolean };
/** Sends a yes. Runs straight from the tap (a phone shows the passkey's box only then), so nothing is waited for before `change`. */
export async function sayYes(path: string, body: unknown): Promise<Outcome> {
  try {
    return { ...((await server().change(path, body)) as ControlDone), ok: true };
  } catch (e) {
    return { ok: false, message: wordsOf(e), over: (e as { data?: ControlRefusal } | null)?.data?.over === true };
  }
}
export const doAct = (form: ControlDoIt) => sayYes("/api/control/do", form);
