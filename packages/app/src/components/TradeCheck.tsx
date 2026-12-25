import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { SIGN_IN, type TradeCheck } from "@chessroyale/core";
import { t, told } from "../i18n/index.ts";
import { roomRound, useKeyboardRoom } from "../keyboard-room.ts";
import { confirmTradeCheck, sendTradeCode } from "../trades.ts";
import { Fit } from "./Fit.tsx";
import { CodeInput, useCodeField } from "./SignIn.tsx";

/**
 * The emailed check in the trade window (Eric, Dec 25; docs/decisions/2026-12-25-trade-check.md): after TRADES.checkEvery items in a week, a
 * code sent to the account's email lets it receive more. It lies over the line under the sides and your locker's first row, which wait for
 * it, so nothing in the window moves. The code's field and its buttons work as the sign-in code's (SignIn.tsx).
 */

const lineOf = (c: TradeCheck) => t(c.full ? "trades.checkFull" : "trades.checkWith", { n: c.n });

export interface TradeCheckProps {
  check: TradeCheck;
  /** Emails the code: whether it's a long one, and the server's line where the newest code still works and none was sent. */
  send: () => Promise<{ long: boolean; kept: string | null }>;
  confirm: (code: string) => Promise<void>;
  /** The sizes page's scenes: the code typed, a refusal showing. */
  scene?: { code?: string; bad?: string };
}

export function TradeCheckCard({ check, send, confirm, scene }: TradeCheckProps) {
  // (A code sent before the card came, still working: it opens ready for it.)
  const code = useCodeField(check.sent ?? false, scene?.code, !!check.long);
  const [msg, setMsg] = useState<{ text: string; good?: boolean } | null>(scene?.bad ? { text: scene.bad } : null);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  useKeyboardRoom(box);
  // (On a short phone the page scrolls once, as the card comes, until all of it is over the bar at the foot. By their places: with
  // a `scroll-margin` for the bar instead, CI's Chrome 141 left the card under it, where a newer Chrome didn't.)
  useLayoutEffect(() => {
    const card = box.current!;
    card.scrollIntoView({ block: "nearest", behavior: "instant" });
    const bar = card.closest(".trade-page")?.querySelector(".trade-bar");
    const under = bar ? card.getBoundingClientRect().bottom + 10 - bar.getBoundingClientRect().top : 0;
    if (under > 0) roomRound(card)?.scrollBy({ top: under, behavior: "instant" });
  }, []);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      if ((e as { long?: boolean }).long) code.setLong(true);
      setMsg({ text: told("signin", (e as Error).message) });
    } finally {
      setBusy(false);
    }
  };
  const sendIt = () =>
    void run(async () => {
      const r = await send();
      code.sent(r.long);
      if (r.kept) setMsg({ text: r.kept, good: true });
    });
  return (
    <form
      ref={box}
      class="trade-check"
      noValidate
      // (Typed again after a refusal: it goes, as on the sign-in forms.)
      onInput={() => msg && !msg.good && setMsg(null)}
      onSubmit={(e) => {
        e.preventDefault();
        if (code.ready && !busy) void run(() => confirm(code.value));
      }}
    >
      <p class={`trade-check-line${msg && !msg.good ? " bad" : ""}`} role="status">
        {msg?.text ?? (code.wasSent ? t("trades.checkSent", { n: SIGN_IN.codeMinutes }) : lineOf(check))}
      </p>
      <button type="button" class={`fd-btn small trade-check-send${code.wasSent ? "" : " primary"}`} disabled={busy || code.inGap} onClick={sendIt}>
        <Fit k={code.wasSent ? "signin.newCode" : "signin.emailCode"} />
      </button>
      <CodeInput code={code} class="signin-field" />
      <button type="submit" class={`fd-btn small${code.wasSent ? " primary" : ""}`} disabled={busy || !code.ready}>
        <Fit k="signin.confirm.go" />
      </button>
    </form>
  );
}

/** The card on a real trade. `onDone`: the check is passed. */
export const TradeCheckLive = ({ id, check, onDone }: { id: string; check: TradeCheck; onDone: () => Promise<void> }) => (
  <TradeCheckCard check={check} send={() => sendTradeCode(id)} confirm={(code) => confirmTradeCheck(id, code).then(onDone)} />
);
