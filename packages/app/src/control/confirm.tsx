import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { ControlAct, ControlPreview } from "@chessroyale/core";
import { Icon } from "./parts.tsx";
import { playerAt } from "./routes.ts";
import { doAct, usePreview, type Outcome } from "./server.ts";

/** A reason is at least this long (the server's rule: trade-reversal.ts reversalReason). */
const WHY_MIN = 5;
const PHONE = matchMedia("(pointer: coarse)").matches;
type To = { id: string; name: string };

/**
 * The end of every act on a player's account: what will happen in the server's own words, the reason (`children`), and the button. Past the
 * day's limit it asks once more, in the same place. Everything has its place from the start; what doesn't apply yet is greyed.
 */
export function Sure({ to, seen, problem, can, button, send, failed, gift, children }: { to: To | null; seen: ControlPreview | null; /** Why there's nothing to say yes to yet. */ problem: string; can: boolean; button: string; send(over: boolean): Promise<Outcome | null>; /** It wasn't done: look again at what would happen. */ failed(): void; /** It counts toward the day's gifts. */ gift: boolean; children?: (done: boolean) => ComponentChildren }) {
  const [busy, setBusy] = useState(false);
  const [no, setNo] = useState<{ words: string; over: boolean } | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    const out = await send(no?.over ?? false);
    setBusy(false);
    if (!out) return;
    if (out.ok) {
      setNo(null);
      setDone(out.says);
      return;
    }
    setNo({ words: out.message, over: out.over });
    if (!out.over) failed();
  };
  const good = done !== null || seen !== null;
  return (
    <div class="sure" data-testid="confirm">
      <h4>{done ? "Done" : "What will happen"}</h4>
      <ul class={good ? "" : "none"} aria-live="polite">
        {(done ? [done] : (seen?.says ?? [problem])).map((w) => (
          <li key={w}>
            <Icon is={good ? "check" : "go"} size={18} />
            {w}
          </li>
        ))}
      </ul>
      {children?.(done !== null)}
      {done && to ? (
        <a class="btn main xl" href={playerAt(to.id)}>
          See {to.name}'s page
        </a>
      ) : (
        <button type="button" class="btn main xl" disabled={!to || !seen || !can || busy || done !== null} onClick={go}>
          <Icon is="face" size={22} />
          <span>{busy ? "Working on it…" : no?.over ? "Go past today's limit" : button}</span>
        </button>
      )}
      <p class="said" role="status">
        {done ? "" : (no?.words ?? seen?.limit ?? "")}
      </p>
      <p class="mut">
        {PHONE ? "Your phone asks for Face ID first." : "Your computer asks for your face or PIN first."}
        <br />
        {seen && gift ? `${seen.today.gifts.done} of ${seen.today.gifts.max} gifts used today` : "\u00a0"}
      </p>
    </div>
  );
}

/**
 * An act of his own, with one line for why. What was shown goes back with the yes, so if anything changed since, nothing is done and the new
 * words come up. One request id per act: a second tap, or a try again after a lost answer, is still the same act.
 */
export function Confirm({ to, act, button, missing }: { to: To | null; act: ControlAct | null; button: string; missing: string }) {
  const { data: seen, fresh, error, again } = usePreview(to?.id ?? null, act);
  const [why, setWhy] = useState("");
  const key = JSON.stringify([to?.id, act]);
  const request = useRef<{ key: string; id: string } | null>(null);
  if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
  const live = useRef(key);
  useEffect(() => void (live.current = key), [key]);
  const send = async (over: boolean) => {
    const out = await doAct({ player: to!.id, act: act!, request: request.current!.id, why: why.trim(), look: seen!.look, ...(over ? { over } : {}) });
    // (Something else was picked while it was sent: this answer isn't about what's on screen.)
    return live.current === key ? out : null;
  };
  return (
    <Sure key={key} to={to} seen={act && to && !error ? seen : null} problem={act && to ? (error ?? "Checking…") : missing} can={fresh && why.trim().length >= WHY_MIN} button={button} send={send} failed={again} gift={act?.do === "give" || act?.do === "putBack"}>
      {(done) => (
        <>
          <h4>
            <label for="why">Why</label>
          </h4>
          <input id="why" class="field" type="text" maxLength={300} autocomplete="off" placeholder="A few words, for the log" value={why} disabled={done} onInput={(e) => setWhy(e.currentTarget.value)} />
        </>
      )}
    </Sure>
  );
}
