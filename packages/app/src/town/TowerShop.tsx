import { useEffect, useRef, useState } from "preact/hooks";
import { TOWER_SHOP, itemNote, pausedLine, ticketsWords, type ShopItemView } from "@chessroyale/core";
import { TicketIcon } from "../components/Ticket.tsx";
import { newRequestId } from "../account.ts";
import { TOWER_WORDS, towerApi, type TowerShop as Shop } from "../tower.ts";
import "../tower.css";

/** The card's line under the items, until a buy answers (Eric, Dec 5: the three re-roll each time you clear a floor). */
export const SHOP_FOOT = "New items each time you clear a floor.";
/**
 * A Buy's words while the shop rests (PAUSE_SHOP; the review of #1276, m4): greyed, with the paused line itself under the items in the foot,
 * as the button's one line holds only these.
 */
export const SHOP_RESTING = "Shop resting";

/**
 * The seal's shop's card (Eric, Dec 5: "a rotating shop"; docs/decisions/2026-12-05-tower-tickets.md): your tickets, the three items on
 * his counter (each its name, what it does, its price and its button), the line saying when they change, and his Talk. In the middle of
 * the room as the clerk's panel is (`town-mid`), one size whatever it holds: three rows from the start (blank until the server answers),
 * so nothing moves as it loads or a buy answers. An item you can't buy shows greyed with why ("Coming soon", "Unlocks after floor 5"):
 * nothing hidden. The server decides every state (server tower-shop.ts) and checks a buy again.
 */
export function TowerShop({ onTalk }: { onTalk: () => void }) {
  const [shop, setShop] = useState<Shop | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    void towerApi.shop().then((a) => {
      if (!alive.current) return;
      if (a.ok) setShop(a.body);
      else setMsg(a.body.message ?? TOWER_WORDS.offline);
    });
    return () => void (alive.current = false);
  }, []);
  const buy = async (item: ShopItemView) => {
    if (!shop || busy) return;
    setBusy(true);
    setMsg(null);
    const a = await towerApi.buy(item.id, shop.roll, newRequestId());
    if (!alive.current) return;
    setBusy(false);
    const said = a.body as { message?: string | null; shop?: Shop; paused?: string };
    if (said.shop) setShop(said.shop);
    // (The shop began resting since the card was read: every Buy greys now, with why.)
    else if (said.paused === "shop") setShop({ ...shop, paused: true });
    setMsg(said.message ?? (a.ok ? null : TOWER_WORDS.offline));
  };
  // (Three rows always: blank ones until the counter is read.)
  const rows: (ShopItemView | null)[] = shop ? shop.items : Array.from({ length: TOWER_SHOP.show }, () => null);
  return (
    <div class="tws" data-testid="tower-shop" data-ready={shop ? "" : undefined}>
      <h2>Shop</h2>
      <p class="tws-count">
        <TicketIcon w={26} />
        <span data-testid="tower-tickets">{shop ? ticketsWords(shop.tickets) : " "}</span>
      </p>
      <ul class="tws-items">
        {rows.map((i, k) => (
          <li key={i?.id ?? k} class="tws-item" data-item={i?.id} data-state={i?.state}>
            <p class="tws-name">
              <span>{i?.name ?? " "}</span>
              {i && (
                <span class="tws-price" aria-label={ticketsWords(i.price)}>
                  <TicketIcon w={16} />
                  {i.price}
                </span>
              )}
            </p>
            <p class="tws-line">{i?.line ?? " "}</p>
            {/* (While the shop rests (PAUSE_SHOP), a Buy greys with why: nothing hidden. The review of #1276, m4.) */}
            <button type="button" class="town-btn tws-buy" disabled={!i || i.state !== "buy" || busy || !!shop?.paused} onClick={() => i && void buy(i)}>
              {i ? (itemNote(i) ?? (shop?.paused ? SHOP_RESTING : "Buy")) : " "}
            </button>
          </li>
        ))}
      </ul>
      <p class="tws-foot" aria-live="polite">
        {msg ?? (shop?.paused ? pausedLine("shop") : SHOP_FOOT)}
      </p>
      <button type="button" class="town-btn primary" onClick={onTalk}>
        Talk
      </button>
    </div>
  );
}
