import { useEffect, useReducer, useState } from "preact/hooks";
import { account, limitedGuest, onAccountChange } from "../account.ts";
import { loadWords, t, wordsHere, type Key } from "../i18n/index.ts";
import { backFromStripe } from "../pay-tab.ts";

/** The whole page of a tab back from Stripe's that has nothing to do but say one thing (Dec 30; pay-tab.ts). */
export function PayTab({ line }: { line: Key }) {
  const [, drawn] = useReducer((n: number) => n + 1, 0);
  const here = wordsHere(["coins"]);
  useEffect(() => {
    if (!here) void loadWords(["coins"]).then(() => drawn(0), () => undefined);
  }, []);
  return (
    <div class="screen center" data-testid="pay-tab">
      {here && <p>{t(line)}</p>}
    </div>
  );
}

/**
 * Back from Stripe's page where nobody is signed in (an iPhone's installed app opens links in a browser of its own): the line that sends
 * them back to the game, whose own tab says how it went. Null anywhere else, and until the account has loaded.
 */
export function useSignedOutReturn(): Key | null {
  const [guest, setGuest] = useState(false);
  const back = backFromStripe();
  useEffect(() => {
    if (!back) return;
    // (Asked once, as the account loads: signing out later in this tab is the app's own to handle.)
    let off = () => {};
    const look = () => {
      if (!account().profile) return;
      off();
      setGuest(limitedGuest());
    };
    off = onAccountChange(look);
    look();
    return () => off();
  }, []);
  return guest ? (back === "canceled" ? "coins.canceled" : "coins.goBack") : null;
}
