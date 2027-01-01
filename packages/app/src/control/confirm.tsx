import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "./parts.tsx";
import { playerAt } from "./routes.ts";
import { doAct, usePreview } from "./server.ts";
import type { Act } from "./shapes.ts";

/** A reason is at least this long (the server's rule: trade-reversal.ts reversalReason). */
const WHY_MIN = 5;
const newRequest = () => crypto.randomUUID();
const PHONE = matchMedia("(pointer: coarse)").matches;

/**
 * The last step of every act on a player's account: what will happen in the server's own words, one line for why, and the button. What was
 * shown goes back with the yes, so if anything changed since, nothing is done and the new words come up. One request id per act: a second
 * tap, or a try again after a lost answer, is still the same act. Everything has its place from the start; what doesn't apply yet is greyed.
 */
export function Confirm({ to, act, button, missing }: { to: { id: string; name: string } | null; act: Act | null; button: string; missing: string }) {
  const { data: seen, fresh, error, again } = usePreview(to?.id ?? null, act);
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, say] = useState<{ words: string; over?: boolean } | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const request = useRef(newRequest());
  const key = JSON.stringify([to?.id, act]);
  useEffect(() => {
    request.current = newRequest();
    say(null);
    setDone(null);
  }, [key]);

  const ok = seen?.ok ? seen : null;
  const can = !!to && !!act && !!ok && fresh && !busy && why.trim().length >= WHY_MIN;
  const go = async () => {
    setBusy(true);
    const at = request.current;
    const out = await doAct(to!.id, { request: at, act: act!, why: why.trim(), look: ok!.look, ...(said?.over ? { over: true as const } : {}) });
    setBusy(false);
    // (Something else was picked while it was sent: this answer isn't about what's on screen.)
    if (at !== request.current) return;
    if (out.ok) {
      say(null);
      setDone(out.says);
      return;
    }
    say({ words: out.message, over: out.passkey });
    if (!out.passkey) again();
  };
  const words = done ? [done] : ok && act ? ok.says : [act && to ? (error ?? (seen?.ok === false ? seen.message : "Checking…")) : missing];
  const good = !!done || (!!ok && !!act);
  return (
    <div class="sure" data-testid="confirm">
      <h4>{done ? "Done" : "What will happen"}</h4>
      <ul class={good ? "" : "none"} aria-live="polite">
        {words.map((w) => (
          <li key={w}>
            <Icon is={good ? "check" : "go"} size={18} />
            {w}
          </li>
        ))}
      </ul>
      <h4>
        <label for="why">Why</label>
      </h4>
      <input id="why" class="field" type="text" maxLength={300} autocomplete="off" placeholder="A few words, for the log" value={why} disabled={!!done} onInput={(e) => setWhy(e.currentTarget.value)} />
      {done ? (
        <a class="btn main xl" href={playerAt(to!.id)}>
          See {to!.name}'s page
        </a>
      ) : (
        <button type="button" class="btn main xl" disabled={!can} onClick={go}>
          <Icon is="face" size={22} />
          <span>{busy ? "Working on it…" : said?.over ? "Go past today's limit" : button}</span>
        </button>
      )}
      <p class="said" role="status">
        {said?.words ?? ok?.limit ?? ""}
      </p>
      <p class="mut">
        {PHONE ? "Your phone asks for Face ID first." : "Your computer asks for your face or PIN first."}
        <br />
        {ok?.today ? `${ok.today.gifts} of ${ok.today.of} gifts used today` : "\u00a0"}
      </p>
    </div>
  );
}
