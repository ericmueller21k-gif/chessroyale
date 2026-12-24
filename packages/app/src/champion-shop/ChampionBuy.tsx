/**
 * Buying one random champion (Eric, Dec 21; docs/areas/shop.md, "Champions"): the Shop's blue window, as every price in it opens. Buy sends
 * one request (wear.ts buyChampion: the server buys once, a retry included), and only once the opening's file is here; bought, the window
 * gives way to it. Refused, or no answer: its line says so, and Buy asks about the same buy.
 * A price that changed since the page was opened: nothing charged, and the window has the new one (account.ts priceNow).
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { CHAMPION_LINES, PAYMENTS, type ChampionCopy } from "@chessroyale/core";
import { championsOwned, priceNow } from "../account.ts";
import { BackStep } from "../back-steps.ts";
import { CoinRows, Go, ShopPop, moreCoins } from "../screens/Shop.tsx";
import { BuyOdds } from "../components/BuyOdds.tsx";
import { championFacts } from "../components/buy-odds.ts";
import { coinSalesAsked } from "../test-switches.ts";
import { useAccount } from "../screens/Profile.tsx";
import { play } from "../sound.ts";
import { PAWN_PATH } from "../town/render.ts";
import { loadOpening } from "./ChampionGot.tsx";
import { buyChampion, championRoll, reloadLine } from "./wear.ts";

export function ChampionBuyPop({ onClose, onGot }: { onClose: () => void; onGot: (got: ChampionCopy) => void }) {
  const coins = useAccount().profile?.shop?.coins ?? 0;
  const price = priceNow("champion");
  /** Buy's tap: waiting for the opening's file (Cancel still closes: nothing is sent yet), then for the server. */
  const [busy, setBusy] = useState<"file" | "buy" | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  /** The price changed since the page was opened: the refusal says so and stays, even short of the new one. */
  const [moved, setMoved] = useState(false);
  const sending = useRef<"file" | "buy" | null>(null);
  const closeAfter = useRef(false);
  const file = useRef<Promise<boolean> | null>(null);
  const gone = useRef(false);
  useEffect(() => {
    file.current = loadOpening();
    return () => void (gone.current = true);
  }, []);
  /** Bought one this page can't draw: Buy stays greyed until the page is loaded again, so no tap pays for another unseen. */
  const reload = reloadLine();
  const short = !reload && !busy && coins < price;
  const buy = async () => {
    if (sending.current) return;
    setBusy((sending.current = "file"));
    setRefused(null);
    setMoved(false);
    // (The load asked for as the window opened; one that failed is asked for again by the next tap: a newer browser then gets it, an older one only once the page is loaded again.)
    const here = await (file.current ?? loadOpening());
    file.current = null;
    if (gone.current) return;
    if (!here) return setRefused(CHAMPION_LINES.noOpening), setBusy((sending.current = null));
    setBusy((sending.current = "buy"));
    try {
      const got = await buyChampion();
      play("sell");
      onGot(got);
    } catch (e) {
      setRefused(e instanceof Error ? e.message : "Something went wrong.");
      setMoved((e as { price?: number }).price !== undefined);
      setBusy((sending.current = null));
      if (closeAfter.current && !reloadLine()) onClose();
    }
  };
  // (A close asked for while the buy is out waits for its answer: what you paid for is shown.)
  const close = () => (sending.current === "buy" ? (closeAfter.current = true) : onClose());
  return (
    <ShopPop label="Random Champion" onClose={close} class="shop-pop-buy">
      <BackStep onClose={close} />
      <h2 class="ff-title shop-pop-title">Random Champion</h2>
      <span class="shop-pop-art">
        <svg viewBox="7 6 31 37" width="100%" height="100%" aria-hidden="true">
          <path d={PAWN_PATH} fill="#fff" stroke="#0b0b14" stroke-width="1" stroke-linejoin="round" />
        </svg>
      </span>
      <p class="shop-pop-say" role="status">
        {reload ?? (short && !moved ? moreCoins(price - coins) : (refused ?? `Buy a random champion in a random color for ${price} coins?`))}
      </p>
      <CoinRows had={coins} price={price} after={!reload && coins >= price ? coins - price : null} />
      <BuyOdds {...championFacts(championsOwned(), championRoll(), price, PAYMENTS.live || coinSalesAsked())} />
      <span class="shop-pop-note">Random champions can't be returned or traded.</span>
      <div class="locker-dialog-actions">
        <button type="button" class="ff-button small" autoFocus={!short && !reload} disabled={!!busy || short || !!reload} onClick={() => void buy()}>
          <Go />
          Buy
        </button>
        <button type="button" class="ff-button small" autoFocus={short || !!reload} disabled={busy === "buy"} onClick={onClose}>
          <Go />
          Cancel
        </button>
      </div>
    </ShopPop>
  );
}
