import { useEffect, useRef, useState } from "preact/hooks";
import type { Act, Done, Preview } from "./shapes.ts";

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
/** A refusal's own answer, when the server sent one with it. */
const refusal = <T,>(e: unknown): T | null => {
  const data = (e as { data?: { ok?: unknown; message?: unknown } } | null)?.data;
  return data?.ok === false && typeof data.message === "string" ? (data as T) : null;
};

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
        answer(refusal<T>(e), refusal(e) ? null : wordsOf(e));
      }
    }, waitMs);
    return () => clearTimeout(timer);
  }, [key, round]);
  const fresh = key !== null && got.key === key;
  return { data: key === null ? null : got.data, fresh, error: fresh ? got.error : null, again: () => setRound((n) => n + 1) };
}
export const useGet = <T,>(path: string | null, waitMs = 0): Asked<T> => useAsk<T>(path, undefined, waitMs);

const playerPath = (id: string) => `/api/control/players/${encodeURIComponent(id)}`;
export const usePlayer = <T,>(id: string | null) => useGet<T>(id && playerPath(id));
export const usePreview = (to: string | null, act: Act | null) => useAsk<Preview>(to && act && `${playerPath(to)}/preview`, { act }, 120);

/** Does an act. Runs straight from the tap (a phone shows the passkey's box only then), so nothing is waited for before `change`. */
export async function doAct(to: string, form: { request: string; act: Act; why: string; look: string; over?: true }): Promise<Done> {
  try {
    return (await server().change(`${playerPath(to)}/do`, form)) as Done;
  } catch (e) {
    return refusal<Done>(e) ?? { ok: false, message: wordsOf(e) };
  }
}
