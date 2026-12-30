import { restLine } from "../rest-words.ts";
import { useEffect, useRef, useState } from "preact/hooks";
import { TOWER_ITEM_IDS, TOWER_SHOP, sellPrice, towerItem, type ShopItemView, type TowerItemId, type TowerTier } from "@chessroyale/core";
import { TicketIcon } from "../components/Ticket.tsx";
import { TowerItemIcon } from "../components/TowerItemIcon.tsx";
import { newRequestId } from "../account.ts";
import { TOWER_WORDS, towerApi, type TowerShop as Shop } from "../tower.ts";
import { holdOpening } from "../crate-open/cover.ts";
import { play, warmSounds } from "../sound.ts";
import { spriteCanvas } from "../characters/sprite-kit.ts";
import type { Character } from "../characters/sprite.ts";
import { pickLine } from "./shops/zebra-lines.ts";
import { SEAL_CLOSED, SEAL_HINT, sealBuyLine, sealSellLine, sealStart } from "./seal-lines.ts";
import { TIER_WORD, itemLine, itemName, itemNote } from "../tower-words.ts";
import { useFitLines } from "../components/Fit.tsx";
import { pixelCentered } from "../pixel-type.ts";
import { t } from "../i18n/index.ts";
import "../tower.css";

/**
 * The seal's shop (Eric, Dec 5: "a rotating shop"; redrawn Dec 30, "New shop looks much better": docs/decisions/2026-12-30-tower-shop-stand.md):
 * a page over the lobby (its room stops drawing under it), drawn as the tower's lobby. Back, the SHOP sign and your tickets hang on its cream
 * and gold wall; the seal stands behind a gold-topped counter, his line in a bubble from his mouth (a tap on him: his next line). The
 * counter holds his three items in glass cases, each with its icon, name, tier, line and its own Buy with the price: one tap buys. Under it
 * your items, three places, each with its tier and its own Sell (a tap on one: he says what it does), and the free refresh; then a line
 * for what a tap did.
 *
 * Nothing moves: every case, button and place is there from the start in its own size (blank until the server answers), and why a Buy is
 * greyed ("Your hands are full", "Not enough tickets") has its room under it always. Only items built and unlocked take a case (v2), so
 * one left over shows empty. With no climb of yours open the cases are shuttered and nothing is for sale. The server decides every state
 * (server tower-shop.ts) and checks a buy again.
 */
export function TowerShop({ seal, says, inParty = false, onClose, api = towerApi }: { seal: Character | null; says: readonly string[]; /** You're in a tower party (a host's guest holds no climb of their own, and still buys for its floors). */ inParty?: boolean; onClose: () => void; /** What answers it: the tower's server, or the tutorial's fixed answers (tutorial/tower/). */ api?: Pick<typeof towerApi, "visit" | "buy" | "refresh" | "sell"> }) {
  const [shop, setShop] = useState<Shop | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // (His first line waits for the card: it's the start tickets', the closed shop's or a stocked shop's.)
  const [line, setLine] = useState("");
  const [talked, setTalked] = useState(false);
  // (The case a buy just dealt a new item into (Eric, Dec 8): it fades in there, nothing else moves. Null: none since the last answer.)
  const [dealt, setDealt] = useState<number | null>(null);
  const alive = useRef(true);
  const page = useRef<HTMLDivElement>(null);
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
      setLine(SEAL_HINT);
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
    void ask(() => api.sell(id, newRequestId(), inParty), undefined, (last) => sealSellLine(id, last)).then((ok) => ok && play("sell"));
  const refresh = () => void ask(() => api.refresh(shop!.roll, inParty));
  // (No climb of yours open and no party: he says to come back, and nothing else shows.)
  const closed = !!shop && shop.climbing === false && !inParty;
  const talk = () => {
    if (says.length < 2 || closed) return;
    setLine((l) => pickLine(says, l));
    setTalked(true);
  };
  // (What an item of yours does, in his words: its name and its line.)
  const tell = (id: TowerItemId) => {
    setLine(`${itemName({ id })}: ${itemLine({ id })}`);
    setTalked(true);
  };
  // (Three cases always: blank ones until the counter is read, and while fewer items are unlocked than the counter holds.)
  const rows: (ShopItemView | null)[] = Array.from({ length: TOWER_SHOP.show }, (_, k) => shop?.items[k] ?? null);
  // (What you hold, one place an item (two Extra Pawns are two), cheapest first; TOWER_SHOP.carry places always, empty ones dashed.)
  const held = shop ? TOWER_ITEM_IDS.flatMap((id) => Array.from({ length: shop.held[id] ?? 0 }, () => id)) : [];
  const mine: (TowerItemId | null)[] = Array.from({ length: TOWER_SHOP.carry }, (_, k) => held[k] ?? null);
  const paused = !!shop?.paused;
  // (Why a Buy is greyed; while the shop rests, one you could buy otherwise says so.)
  const why = (i: ShopItemView | null) => (i ? (itemNote(i) ?? (paused ? t("tower.shopResting") : "")) : "");
  // (Your items can't be sold mid-floor or while the shop rests: every Sell greyed, with why at the foot.)
  const noSale = paused || !!shop?.busy;
  const foot = msg ?? (paused ? restLine("shop") : shop?.busy && held.length ? t("tower.sellBusy") : "");
  const sign = t("tower.shop");
  const sellWord = t("tower.sell");
  const newWords = t("tower.newItems");
  // (A name, tier or Sell too long for its place gets smaller; its place never grows.)
  useFitLines(page, `${rows.map((i) => i && itemName(i) + i.tier)}|${mine}|${closed}`, 9);
  return (
    <div class="tws" ref={page} data-testid="tower-shop" data-ready={shop ? "" : undefined} data-closed={closed ? "" : undefined} data-busy={busy ? "" : undefined}>
      <div class="tws-room">
        <div class="tws-top">
          <button type="button" class="tws-back" data-tut="shop-back" aria-label={t("common.back")} onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <h2 class="tws-sign" style={{ "--n": sign.length }}>
            <span style={pixelCentered(sign)}>{sign}</span>
          </h2>
          <p class="tws-purse" data-tut="shop-purse" aria-label={shop ? t("tower.tickets", { n: shop.tickets }) : undefined}>
            <TicketIcon w={24} />
            <span data-testid="tower-tickets">{shop ? shop.tickets : " "}</span>
          </p>
        </div>
        {/* (The seal and his bubble in one box his size, the bubble's tail at his mouth: Eric, Dec 7.) */}
        <div class="tws-keeper">
          <div class="tws-who">
            <button type="button" class="tws-seal" aria-label={t("tower.talkSeal")} onClick={talk}>
              {seal && <SealPicture seal={seal} talking={talked} />}
            </button>
            <p class="tws-say" aria-live="polite">
              {line}
            </p>
          </div>
        </div>
      </div>
      <div class="tws-counter">
        <ul class="tws-shelf" data-tut="shop-shelf">
          {rows.map((i, k) => (
            // (A case is its place on the counter, whatever is in it: a buy's new item fades in there, and your focus stays on its Buy.)
            <li key={k} class="tws-case" data-item={i?.id} data-state={i?.state} data-tier={i?.tier} data-dealt={k === dealt ? "" : undefined}>
              <span class="tws-art" key={`a${i?.id}`}>
                {i && <TowerItemIcon id={i.id} glow={false} />}
              </span>
              <div class="tws-text" key={`t${i?.id}`}>
                <h3 class="tws-name" data-fit="">
                  {i ? itemName(i) : " "}
                </h3>
                <p class={`tws-tier${i ? ` tier-${i.tier}` : ""}`} data-fit="">
                  {i ? tierWords(i.id, i.tier) : " "}
                </p>
                <p class="tws-line">{i ? itemLine(i) : " "}</p>
              </div>
              <div class="tws-deal">
                <button
                  type="button"
                  class="tws-buy"
                  data-tut={k === 0 ? "shop-buy" : undefined}
                  aria-label={i ? `${t("tower.buy")}: ${itemName(i)}, ${t("tower.tickets", { n: i.price })}` : undefined}
                  aria-describedby={`tws-why-${k}`}
                  disabled={!i || i.state !== "buy" || paused}
                  onClick={() => i && buy(i)}
                >
                  <span class="tws-buy-word">{t("tower.buy")}</span>
                  <TicketIcon w={22} />
                  <span class="tws-price">{i?.price ?? " "}</span>
                </button>
                <p class="tws-why" id={`tws-why-${k}`}>
                  {why(i)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div class="tws-bag">
        <h3 class="tws-bag-head">{t("tower.yourItems")}</h3>
        <div class="tws-mine" data-tut="shop-mine" role="group" aria-label={t("tower.yourItems")}>
          {mine.map((id, k) => (
            <div key={k} class="tws-place" data-tier={id ? towerItem(id).tier : undefined}>
              <button type="button" class="tws-own" data-item={id ?? undefined} aria-label={id ? `${itemName({ id })}, ${t(TIER_WORD[towerItem(id).tier])}` : t("tower.empty")} disabled={!id} onClick={() => id && tell(id)}>
                {id && <TowerItemIcon id={id} glow={false} />}
              </button>
              <p class={`tws-own-tier${id ? ` tier-${towerItem(id).tier}` : ""}`} data-fit="" aria-hidden="true">
                {id ? t(TIER_WORD[towerItem(id).tier]) : " "}
              </p>
              {/* (What it sells for: half its price, what you paid this climb (core sellPrice, as the server pays).) */}
              <button
                type="button"
                class="tws-sell"
                data-two={sellWord.length > 4 ? "" : undefined}
                aria-label={id ? `${sellWord}: ${itemName({ id })}, ${t("tower.tickets", { n: sellPrice(towerItem(id)) })}` : sellWord}
                disabled={!id || noSale}
                onClick={() => id && sell(id)}
              >
                <span>{sellWord}</span>
                <span class="tws-price">
                  <TicketIcon w={15} />
                  {id ? sellPrice(towerItem(id)) : ""}
                </span>
              </button>
            </div>
          ))}
        </div>
        {/* (The free refresh (Eric, Dec 6: one a visit): "1/1" while it's there, greyed "0/1" once used, and greyed while it has nothing new to show.) */}
        <button type="button" class="tws-refresh" data-refresh={shop?.refresh} data-two={newWords.length > 10 ? "" : undefined} disabled={!shop || shop.refresh !== "free" || paused} onClick={refresh}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />
          </svg>
          <span class="tws-new">{newWords}</span>
          <span class="tws-left">{(shop?.refresh ?? "free") === "used" ? "0/1" : "1/1"}</span>
        </button>
      </div>
      <p class="tws-foot" aria-live="polite">
        {foot && <span>{foot}</span>}
      </p>
    </div>
  );
}

/** An item's tier, with "One a climb" where that's all you may buy. */
const tierWords = (id: TowerItemId, tier: TowerTier) => (towerItem(id).perClimb ? t("tower.tierOnce", { tier: t(TIER_WORD[tier]) }) : t(TIER_WORD[tier]));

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
