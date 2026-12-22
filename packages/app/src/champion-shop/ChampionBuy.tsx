/**
 * Buying one random champion (Eric, Dec 21; docs/areas/shop.md, "Champions"): the Shop's blue window, as every price in it opens. Buy sends
 * one request (wear.ts buyChampion: the server buys once, a retry included); bought, the window gives way to his opening. Refused, or no
 * answer: its line says so, and Buy asks about the same buy.
 */
import { useRef, useState } from "preact/hooks";
import { SHOP, type ChampionCopy } from "@chessroyale/core";
import { BackStep } from "../back-steps.ts";
import { CoinRows, Go, ShopPop, moreCoins } from "../screens/Shop.tsx";
import { useAccount } from "../screens/Profile.tsx";
import { play } from "../sound.ts";
import { PAWN_PATH } from "../town/render.ts";
import { buyChampion, reloadLine } from "./wear.ts";

export function ChampionBuyPop({ onClose, onGot }: { onClose: () => void; onGot: (got: ChampionCopy) => void }) {
  const coins = useAccount().profile?.shop?.coins ?? 0;
  const { price } = SHOP.champions;
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const sending = useRef(false);
  const closeAfter = useRef(false);
  /** Bought one this page can't draw: Buy stays greyed until the page is loaded again, so no tap pays for another unseen. */
  const reload = reloadLine();
  const short = !reload && !busy && coins < price;
  const buy = async () => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setRefused(null);
    try {
      const got = await buyChampion();
      play("sell");
      onGot(got);
    } catch (e) {
      setRefused(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(false);
      sending.current = false;
      if (closeAfter.current && !reloadLine()) onClose();
    }
  };
  // (A close asked for while the buy is out waits for its answer: what you paid for is shown.)
  const close = () => (sending.current ? (closeAfter.current = true) : onClose());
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
        {reload ?? (short ? moreCoins(price - coins) : (refused ?? `Buy a random champion in a random color for ${price} coins?`))}
      </p>
      <CoinRows had={coins} price={price} after={!reload && coins >= price ? coins - price : null} />
      <span class="shop-pop-note">Random champions can't be returned.</span>
      <div class="locker-dialog-actions">
        <button type="button" class="ff-button small" autoFocus={!short && !reload} disabled={busy || short || !!reload} onClick={() => void buy()}>
          <Go />
          Buy
        </button>
        <button type="button" class="ff-button small" autoFocus={short || !!reload} disabled={busy} onClick={onClose}>
          <Go />
          Cancel
        </button>
      </div>
    </ShopPop>
  );
}
