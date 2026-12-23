import { restLine } from "../rest-words.ts";
import { useEffect, useRef, useState } from "preact/hooks";
import { TOWER_ITEM_IDS, TOWER_SHOP, sellPrice, towerItem, type ShopItemView, type TowerItemId } from "@chessroyale/core";
import { TicketIcon } from "../components/Ticket.tsx";
import { TowerItemIcon } from "../components/TowerItemIcon.tsx";
import { newRequestId } from "../account.ts";
import { TOWER_WORDS, towerApi, type TowerShop as Shop } from "../tower.ts";
import { holdOpening } from "../crate-open/cover.ts";
import { play, warmSounds } from "../sound.ts";
import { spriteCanvas } from "../characters/sprite-kit.ts";
import type { Character } from "../characters/sprite.ts";
import { pickLine } from "./shops/zebra-lines.ts";
import { SEAL_CLOSED, sealBuyLine, sealHint, sealSellLine, sealStart } from "./seal-lines.ts";
import { TIER_WORD, itemLine, itemName, itemNote } from "../tower-words.ts";
import { Fit } from "../components/Fit.tsx";
import { t } from "../i18n/index.ts";
import "../tower.css";

/** The page's line at its foot, until a buy, sale or refresh answers (v2, Dec 7: a new counter after every floor). */
const SHOP_FOOT = "tower.shopFoot";
/**
 * The free refresh's button (Eric, Dec 6: "1 refresh is free every time you go to the shop"; its words and count, Eric, Dec 7): "Refresh
 * items" with "1/1" while it's there, greyed "0/1" once used this visit, and greyed while it can't show anything new (the review of #1316,
 * m2), in the same box.
 */
const REFRESH = "tower.refresh";
/**
 * Why an item you hold can't be sold right now (its Sell greyed mid-floor). Otherwise its line under the picture is its tier, as when it was
 * for sale (Eric, Dec 11: "I don't know why it says the seal pays half what you paid ... We don't need that line there ... if it says rare,
 * then just have it stay rare"): "Sell for N" on the button says what you get.
 */
const SELL_BUSY = "tower.sellBusy";
/**
 * A Buy's words while the shop rests (PAUSE_SHOP; the review of #1276, m4): greyed, with the paused line itself under the items in the foot,
 * as the button's one line holds only these.
 */
const SHOP_RESTING = "tower.shopResting";

/**
 * The seal's shop (Eric, Dec 5: "a rotating shop"; its look, Eric's pick B of three, Dec 5: "not like a menu item, but like an actual shop
 * page"; docs/decisions/2026-12-06-seal-shop-page.md): a page over the lobby (its room stops drawing under it), Back at its top left and
 * your tickets in a purse at its top right. Its boxes (Eric, Dec 7, the mockup he OKed Dec 8; docs/decisions/2026-12-08-tower-shop-icons.md):
 * the seal behind his counter, his line in a bubble from his mouth (a tap on him: his next line); his three items on a shelf, each its
 * icon, price tag, name and why it's greyed, and the chosen one's picture, name, rarity and line under them; then your inventory (three
 * slots: choose one to sell it) with Buy (Sell, for yours) and the refresh side by side, the same size, and a line for what a tap did. A
 * computer: the seal on the left, the shelves and the inventory on the right; a phone: the same boxes stacked. One size whatever it holds: the slots and the chosen item are there from the start (blank until the server answers), and Buy keeps its
 * size and place greyed or not, so nothing moves as it loads, a slot is chosen or a buy answers. Nothing hidden: an item you can't buy
 * shows greyed with why ("Your hands are full", "Not enough tickets"), and so do Sell and the refresh. Only items built and unlocked
 * take a slot (v2), so a slot left over shows empty. The server decides every state (server tower-shop.ts) and checks a buy again.
 */
export function TowerShop({ seal, says, inParty = false, onClose, api = towerApi }: { seal: Character | null; says: readonly string[]; /** You're in a tower party (a host's guest holds no climb of their own, and still buys for its floors). */ inParty?: boolean; onClose: () => void; /** What answers it: the tower's server, or the tutorial's fixed answers (tutorial/tower/). */ api?: Pick<typeof towerApi, "visit" | "buy" | "refresh" | "sell"> }) {
  const [shop, setShop] = useState<Shop | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // (The chosen slot: one of the counter's three, or one of the items you hold, on the counter in front of the seal.)
  const [pick, setPick] = useState<{ mine: boolean; k: number }>({ mine: false, k: 0 });
  // (His first line waits for the card: it's the start tickets', the closed shop's or a stocked shop's.)
  const [line, setLine] = useState("");
  const [talked, setTalked] = useState(false);
  // (The spot a buy just dealt a new item into (Eric, Dec 8): it fades in there, nothing else moves. Null: none since the last answer.)
  const [dealt, setDealt] = useState<number | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    // (The page covers the room: the town and the room draw no frames under it, as under a crate opening.)
    const release = holdOpening();
    warmSounds(["acReroll", "sell"]);
    void api.visit().then((a) => {
      if (!alive.current) return;
      const stocked = says.length ? pickLine(says, null) : "";
      if (!a.ok) {
        setMsg(a.body.message ?? TOWER_WORDS.offline);
        setLine(stocked);
        return;
      }
      const { start, ...card } = a.body;
      setShop(card);
      if (card.climbing === false && !inParty) setLine(SEAL_CLOSED);
      else if (start && start.earned > 0) {
        setLine(sealStart(start.earned));
        setTalked(true);
      } else setLine(stocked);
    });
    return () => {
      alive.current = false;
      release();
    };
  }, []);
  /**
   * A buy, sale or refresh: its answer's card and words (the card as it is now, when refused). `spot`: a buy's, whose new item (the server
   * deals one into it) fades in, in the same render as the card. `says`: his line if it went through (a buy's or a sale's, Dec 11), unless
   * he has the God King's hint to give.
   */
  const ask = async (go: () => Promise<{ ok: boolean; body: { message?: string | null; shop?: Shop; paused?: string; hint?: true } }>, spot?: number, says?: (last: string) => string) => {
    if (!shop || busy) return;
    setBusy(true);
    setMsg(null);
    const a = await go();
    if (!alive.current) return;
    setBusy(false);
    const said = a.body;
    if (said.shop) setShop(said.shop);
    setDealt(a.ok && spot !== undefined && said.shop?.items[spot] && said.shop.items[spot]!.id !== shop.items[spot]?.id ? spot : null);
    // (The first item used from the God King's menu bought in a run: the seal says where it's used, once a run (the server keeps the flag).)
    if (said.hint) {
      setLine(sealHint());
      setTalked(true);
    } else if (a.ok && says) {
      setLine(says);
      setTalked(true);
    }
    // (The shop began resting since the card was read: every button greys now, with why.)
    else if (said.paused === "shop") setShop({ ...shop, paused: true });
    setMsg(said.message ?? (a.ok ? null : TOWER_WORDS.offline));
    return a.ok;
  };
  // (A buy the server took: auto chess's reroll sound, and a sale: auto chess's sell sound (Eric, Dec 9: "change it to the exact sound that
  // we currently have set for re-rolling in auto chess. And then the sell back sound should be the sound when you sell a piece in auto chess").)
  const buy = (item: ShopItemView) =>
    void ask(
      () => api.buy(item.id, shop!.roll, shop!.draw, newRequestId(), inParty),
      shop!.items.findIndex((i) => i.id === item.id),
      (last) => sealBuyLine(item.id, last),
    ).then((ok) => ok && play("acReroll"));
  const sell = (id: TowerItemId) =>
    void ask(() => api.sell(id, newRequestId(), inParty), undefined, (last) => sealSellLine(id, last)).then((ok) => {
      // (Sold: the slot it was in may be empty now; the counter's first item is chosen again.)
      if (!ok) return;
      play("sell");
      setPick({ mine: false, k: 0 });
    });
  const refresh = () => void ask(() => api.refresh(shop!.roll, inParty));
  // (No climb of yours open and no party: he says to come back, and nothing else shows.)
  const closed = !!shop && shop.climbing === false && !inParty;
  const talk = () => {
    if (says.length < 2 || closed) return;
    setLine((l) => pickLine(says, l));
    setTalked(true);
  };
  // (Three slots always: blank ones until the counter is read, and while fewer items are unlocked than the counter holds.)
  const rows: (ShopItemView | null)[] = Array.from({ length: TOWER_SHOP.show }, (_, k) => shop?.items[k] ?? null);
  // (What you hold, one slot an item (two Extra Pawns are two), cheapest first; TOWER_SHOP.carry slots always, empty ones dashed.)
  const held = shop ? TOWER_ITEM_IDS.flatMap((id) => Array.from({ length: shop.held[id] ?? 0 }, () => id)) : [];
  const mine: (TowerItemId | null)[] = Array.from({ length: TOWER_SHOP.carry }, (_, k) => held[k] ?? null);
  const it = pick.mine ? null : (rows[pick.k] ?? null);
  const own = pick.mine ? (mine[pick.k] ?? null) : null;
  const ownDef = own ? towerItem(own) : null;
  // (What an item you hold sells for: half its price, what you paid this climb (core sellPrice, as the server pays).)
  const sellFor = (id: TowerItemId) => sellPrice(towerItem(id));
  // (Why the chosen item can't be bought, or its tier for one you can; for one you hold, its tier too, or why it can't be sold now.)
  const note = it ? itemNote(it) : null;
  const paused = !!shop?.paused;
  const tierWords = (id: TowerItemId) => (towerItem(id).perClimb ? t("tower.tierOnce", { tier: t(TIER_WORD[towerItem(id).tier]) }) : t(TIER_WORD[towerItem(id).tier]));
  // (While the shop rests, one you could buy otherwise says so.)
  const why = own ? (paused ? t(SHOP_RESTING) : shop?.busy ? t(SELL_BUSY) : tierWords(own)) : it ? (note ?? (paused ? t(SHOP_RESTING) : tierWords(it.id))) : null;
  const tier = own ? ownDef!.tier : (it?.tier ?? null);
  const foot = msg ?? (paused ? restLine("shop") : t(SHOP_FOOT));
  return (
    <div class="tws" data-testid="tower-shop" data-ready={shop ? "" : undefined} data-closed={closed ? "" : undefined}>
      <div class="tws-top">
        <button type="button" class="tws-back" data-tut="shop-back" aria-label={t("common.back")} onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h2>{t("tower.shop")}</h2>
        <p class="tws-purse" data-tut="shop-purse" aria-label={shop ? t("tower.tickets", { n: shop.tickets }) : undefined}>
          <PurseIcon />
          <TicketIcon w={24} />
          <span data-testid="tower-tickets">{shop ? shop.tickets : " "}</span>
        </p>
      </div>
      <div class="tws-keeper">
        {/* (The seal and his bubble in one box his size, the bubble's tail at his mouth: Eric, Dec 7.) */}
        <div class="tws-who">
          <button type="button" class="tws-seal" aria-label={t("tower.talkSeal")} onClick={talk}>
            {seal && <SealPicture seal={seal} talking={talked} />}
          </button>
          <p class="tws-say" aria-live="polite">
            {line}
          </p>
        </div>
        <div class="tws-counter" aria-hidden="true" />
      </div>
      {/* (The shelves, and the chosen item's picture, name, rarity and line under them: Eric, Dec 7.) */}
      <div class="tws-stock">
        <ul class="tws-shelf" data-tut="shop-shelf">
          {rows.map((i, k) => (
            <li key={i?.id ?? k}>
              <button
                type="button"
                class="tws-slot"
                data-item={i?.id}
                data-state={i?.state}
                data-tier={i?.tier}
                data-dealt={k === dealt ? "" : undefined}
                aria-pressed={!pick.mine && k === pick.k}
                aria-label={i ? `${itemName(i)}, ${t("tower.tickets", { n: i.price })}, ${itemNote(i) ?? t(TIER_WORD[i.tier])}` : undefined}
                disabled={!i}
                onClick={() => setPick({ mine: false, k })}
              >
                <span class="tws-art">{i && <TowerItemIcon id={i.id} />}</span>
                <span class="tws-tag">
                  {i && (
                    <>
                      <TicketIcon w={16} />
                      {i.price}
                    </>
                  )}
                </span>
                <span class="tws-name">{i ? itemName(i) : " "}</span>
                <span class={`tws-note${i && !itemNote(i) ? ` tier-${i.tier}` : ""}`}>{(i && (itemNote(i) ?? t(TIER_WORD[i.tier]))) ?? " "}</span>
              </button>
            </li>
          ))}
        </ul>
        <div class="tws-pick">
          <span class="tws-pick-art">{(it || own) && <TowerItemIcon id={own ?? it!.id} />}</span>
          <h3 class={tier ? `tier-${tier}` : undefined}>{own ? itemName({ id: own }) : it ? itemName(it) : " "}</h3>
          <p class={`tws-why${it && !note && !paused ? ` tier-${it.tier}` : own && !paused && !shop?.busy ? ` tier-${tier}` : ""}`}>{why ?? (paused ? t(SHOP_RESTING) : " ")}</p>
          <p class="tws-line">{own ? itemLine({ id: own }) : it ? itemLine(it) : " "}</p>
        </div>
      </div>
      {/* (Your inventory and the two buttons: Eric, Dec 7. Choose an item of yours to sell it back to the seal.) */}
      <div class="tws-inv">
        <h3 class="tws-inv-head">{t("tower.inventory")}</h3>
        <div class="tws-mine" data-tut="shop-mine" role="group" aria-label={t("tower.yourItems")}>
          {mine.map((id, k) => (
            <button
              key={k}
              type="button"
              class="tws-own"
              data-item={id ?? undefined}
              data-tier={id ? towerItem(id).tier : undefined}
              aria-pressed={pick.mine && pick.k === k}
              aria-label={id ? t("tower.sellsFor", { item: itemName({ id }), n: sellFor(id) }) : t("tower.empty")}
              disabled={!id}
              onClick={() => setPick({ mine: true, k })}
            >
              {id && <TowerItemIcon id={id} />}
            </button>
          ))}
        </div>
        <div class="tws-acts">
          {own ? (
            <button type="button" class="tws-buy" data-sell="" disabled={busy || paused || !!shop?.busy} onClick={() => sell(own)}>
              <Fit k="tower.sellFor" /> <TicketIcon w={22} /> {sellFor(own)}
            </button>
          ) : (
            <button type="button" class="tws-buy" data-tut="shop-buy" disabled={!it || it.state !== "buy" || busy || paused} onClick={() => it && buy(it)}>
              <Fit k="tower.buyFor" /> <TicketIcon w={22} /> {it?.price ?? ""}
            </button>
          )}
          <button type="button" class="tws-refresh" data-refresh={shop?.refresh} disabled={!shop || shop.refresh !== "free" || busy || paused} onClick={refresh}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />
            </svg>
            <Fit k={REFRESH} />
            <span class="tws-left">{(shop?.refresh ?? "free") === "used" ? "0/1" : "1/1"}</span>
          </button>
        </div>
        <p class="tws-foot" aria-live="polite">
          {foot}
        </p>
      </div>
    </div>
  );
}

/** The seal as his room draws him, at a few times his size: his wave as the page opens, his talk once you've tapped him. */
function SealPicture({ seal, talking }: { seal: Character; talking: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const src = talking ? spriteCanvas(seal, "talk", 1) : spriteCanvas(seal, "wave", 2);
    if (!c) return;
    c.width = src.width;
    c.height = src.height;
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(src, 0, 0);
  }, [seal, talking]);
  return <canvas ref={ref} aria-hidden="true" />;
}

/** Your purse (the tickets' corner): a small leather pouch with a gold tie. */
function PurseIcon() {
  return (
    <svg class="tws-bag" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M11 6h10l-2 5h-6z" fill="#a8742e" stroke="#4a3218" stroke-width="1.4" />
      <path d="M13 11h6c5 3 8 8 8 12 0 4-3 6-11 6S5 27 5 23c0-4 3-9 8-12z" fill="#c48a3e" stroke="#4a3218" stroke-width="1.4" />
      <path d="M12 11h8" stroke="#f2c14e" stroke-width="2.4" stroke-linecap="round" />
    </svg>
  );
}
