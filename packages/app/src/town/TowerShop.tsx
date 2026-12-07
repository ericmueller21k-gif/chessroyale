import type { JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { TIER_WORDS, TOWER_ITEM_IDS, TOWER_SHOP, itemNote, pausedLine, sellPrice, ticketsWords, towerItem, type ShopItemView, type TowerItemId } from "@chessroyale/core";
import { TicketIcon } from "../components/Ticket.tsx";
import { newRequestId } from "../account.ts";
import { TOWER_WORDS, towerApi, type TowerShop as Shop } from "../tower.ts";
import { holdOpening } from "../crate-open/cover.ts";
import { spriteCanvas } from "../characters/sprite-kit.ts";
import type { Character } from "../characters/sprite.ts";
import { pickLine } from "./shops/zebra-lines.ts";
import "../tower.css";

/**
 * The seal's one hint (Eric, Dec 6: "an easy way, but not obnoxious way, to let people know you tap the king to use it"): in his bubble
 * after the first item used from the God King's menu you buy in a run, never again in that run (server tower-shop.ts sealHint).
 */
export const SEAL_HINT = "Tap your king in a match to use it.";

/** The page's line at its foot, until a buy, sale or refresh answers (v2, Dec 7: a new counter after every floor). */
export const SHOP_FOOT = "New items come in after every floor.";
/** The foot's line while some item still unlocks deeper than your best floor (v2: a locked item never takes a slot). */
export const SHOP_MORE = "More items unlock as you climb.";
/**
 * The free refresh's button (Eric, Dec 6: "1 refresh is free every time you go to the shop"), once it's used this visit, and while it can't
 * show anything new (the review of #1316, m2: greyed in the same box).
 */
export const REFRESH_WORDS = { free: "New items", used: "Refreshed", none: "No new items" } as const;
/** An item you hold, chosen: what the seal pays (half its price), or why it can't be sold now. */
export const SELL_WORDS = { why: "The seal pays half its price.", busy: "Finish your floor to sell it." } as const;
/**
 * A Buy's words while the shop rests (PAUSE_SHOP; the review of #1276, m4): greyed, with the paused line itself under the items in the foot,
 * as the button's one line holds only these.
 */
export const SHOP_RESTING = "Shop resting";

/**
 * The seal's shop (Eric, Dec 5: "a rotating shop"; its look, Eric's pick B of three, Dec 5: "not like a menu item, but like an actual shop
 * page"; docs/decisions/2026-12-06-seal-shop-page.md): a page over the lobby (its room stops drawing under it), Back at its top left and
 * your tickets in a purse at its top right; the seal behind his counter saying a line in his bubble (a tap on him: his next line); his
 * three items on a shelf, each its icon, price tag, name and why it's greyed; the chosen one below, its line and one Buy, centered. One
 * size whatever it holds: the slots and the chosen item are there from the start (blank until the server answers), and Buy keeps its
 * size and place greyed or not, so nothing moves as it loads, a slot is chosen or a buy answers. Nothing hidden: an item you can't buy
 * shows greyed with why ("Your hands are full", "Not enough tickets"), and so do Sell and the refresh. Only items built and unlocked
 * take a slot (v2), so a slot left over shows empty. The server decides every state (server tower-shop.ts) and checks a buy again.
 */
export function TowerShop({ seal, says, onClose }: { seal: Character | null; says: readonly string[]; onClose: () => void }) {
  const [shop, setShop] = useState<Shop | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // (The chosen slot: one of the counter's three, or one of the items you hold, on the counter in front of the seal.)
  const [pick, setPick] = useState<{ mine: boolean; k: number }>({ mine: false, k: 0 });
  const [line, setLine] = useState(() => (says.length ? pickLine(says, null) : ""));
  const [talked, setTalked] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    // (The page covers the room: the town and the room draw no frames under it, as under a crate opening.)
    const release = holdOpening();
    void towerApi.shop().then((a) => {
      if (!alive.current) return;
      if (a.ok) setShop(a.body);
      else setMsg(a.body.message ?? TOWER_WORDS.offline);
    });
    return () => {
      alive.current = false;
      release();
    };
  }, []);
  /** A buy, sale or refresh: its answer's card and words (the card as it is now, when refused). */
  const ask = async (go: () => Promise<{ ok: boolean; body: { message?: string | null; shop?: Shop; paused?: string; hint?: true } }>) => {
    if (!shop || busy) return;
    setBusy(true);
    setMsg(null);
    const a = await go();
    if (!alive.current) return;
    setBusy(false);
    const said = a.body;
    if (said.shop) setShop(said.shop);
    // (The first item used from the God King's menu bought in a run: the seal says where it's used, once a run (the server keeps the flag).)
    if (said.hint) {
      setLine(SEAL_HINT);
      setTalked(true);
    }
    // (The shop began resting since the card was read: every button greys now, with why.)
    else if (said.paused === "shop") setShop({ ...shop, paused: true });
    setMsg(said.message ?? (a.ok ? null : TOWER_WORDS.offline));
    return a.ok;
  };
  const buy = (item: ShopItemView) => void ask(() => towerApi.buy(item.id, shop!.roll, shop!.draw, newRequestId()));
  const sell = (id: TowerItemId) =>
    void ask(() => towerApi.sell(id, newRequestId())).then((ok) => {
      // (Sold: the slot it was in may be empty now; the counter's first item is chosen again.)
      if (ok) setPick({ mine: false, k: 0 });
    });
  const refresh = () => void ask(() => towerApi.refresh(shop!.roll));
  const talk = () => {
    if (says.length < 2) return;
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
  // (Why the chosen item can't be bought, or its tier for one you can; for one you hold, what the seal pays or why not now.)
  const note = it ? itemNote(it) : null;
  const paused = !!shop?.paused;
  // (While the shop rests, one you could buy otherwise says so.)
  const why = own ? (paused ? SHOP_RESTING : shop?.busy ? SELL_WORDS.busy : SELL_WORDS.why) : it ? (note ?? (paused ? SHOP_RESTING : `${TIER_WORDS[it.tier]}${towerItem(it.id).perClimb ? " · One a climb" : ""}`)) : null;
  const tier = own ? ownDef!.tier : (it?.tier ?? null);
  const foot = msg ?? (paused ? pausedLine("shop") : shop?.more ? SHOP_MORE : SHOP_FOOT);
  return (
    <div class="tws" data-testid="tower-shop" data-ready={shop ? "" : undefined}>
      <div class="tws-top">
        <button type="button" class="tws-back" aria-label="Back" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h2>Shop</h2>
        <p class="tws-purse" aria-label={shop ? ticketsWords(shop.tickets) : undefined}>
          <PurseIcon />
          <TicketIcon w={24} />
          <span data-testid="tower-tickets">{shop ? shop.tickets : " "}</span>
        </p>
      </div>
      <div class="tws-keeper">
        <button type="button" class="tws-seal" aria-label="Talk to the seal" onClick={talk}>
          {seal && <SealPicture seal={seal} talking={talked} />}
        </button>
        <p class="tws-say" aria-live="polite">
          {line}
        </p>
        <div class="tws-counter" aria-hidden="true" />
        {/* (Your items on the counter (v2): choose one to sell it back to the seal.) */}
        <div class="tws-mine" role="group" aria-label="Your items">
          <span class="tws-mine-head">Your items</span>
          {mine.map((id, k) => (
            <button
              key={k}
              type="button"
              class="tws-own"
              data-item={id ?? undefined}
              data-tier={id ? towerItem(id).tier : undefined}
              aria-pressed={pick.mine && pick.k === k}
              aria-label={id ? `${towerItem(id).name}, sells for ${ticketsWords(sellPrice(towerItem(id)))}` : "Empty"}
              disabled={!id}
              onClick={() => setPick({ mine: true, k })}
            >
              {id && <ItemIcon id={id} />}
            </button>
          ))}
        </div>
      </div>
      <ul class="tws-shelf">
        {rows.map((i, k) => (
          <li key={i?.id ?? k}>
            <button
              type="button"
              class="tws-slot"
              data-item={i?.id}
              data-state={i?.state}
              data-tier={i?.tier}
              aria-pressed={!pick.mine && k === pick.k}
              aria-label={i ? `${i.name}, ${ticketsWords(i.price)}, ${itemNote(i) ?? TIER_WORDS[i.tier]}` : undefined}
              disabled={!i}
              onClick={() => setPick({ mine: false, k })}
            >
              <span class="tws-art">{i && <ItemIcon id={i.id} />}</span>
              <span class="tws-tag">
                {i && (
                  <>
                    <TicketIcon w={16} />
                    {i.price}
                  </>
                )}
              </span>
              <span class="tws-name">{i?.name ?? " "}</span>
              <span class={`tws-note${i && !itemNote(i) ? ` tier-${i.tier}` : ""}`}>{(i && (itemNote(i) ?? TIER_WORDS[i.tier])) ?? " "}</span>
            </button>
          </li>
        ))}
      </ul>
      <div class="tws-pick">
        <span class="tws-pick-art">{(it || own) && <ItemIcon id={(own ?? it!.id) as string} />}</span>
        <h3 class={tier ? `tier-${tier}` : undefined}>{ownDef?.name ?? it?.name ?? " "}</h3>
        <p class="tws-line">{ownDef?.line ?? it?.line ?? " "}</p>
        <p class={`tws-why${it && !note && !paused ? ` tier-${it.tier}` : ""}`}>{why ?? (paused ? SHOP_RESTING : " ")}</p>
        {own ? (
          <button type="button" class="tws-buy" data-sell="" disabled={busy || paused || !!shop?.busy} onClick={() => sell(own)}>
            Sell for <TicketIcon w={22} /> {sellPrice(ownDef!)}
          </button>
        ) : (
          <button type="button" class="tws-buy" disabled={!it || it.state !== "buy" || busy || paused} onClick={() => it && buy(it)}>
            Buy for <TicketIcon w={22} /> {it?.price ?? ""}
          </button>
        )}
        <button type="button" class="tws-refresh" data-refresh={shop?.refresh} disabled={!shop || shop.refresh !== "free" || busy || paused} onClick={refresh}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />
          </svg>
          {REFRESH_WORDS[shop?.refresh ?? "free"]}
          {(shop?.refresh ?? "free") === "free" && <span class="tws-free">FREE</span>}
        </button>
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

/** Each item's placeholder icon, drawn in code (the real icons are a later job), and the glow behind it. */
const ICONS: Record<string, { tint: string; d: JSX.Element }> = {
  // (The Dice Block, Dec 6: the cube in the shop's charcoal and gold, a pawn on its face.)
  "dice-block": {
    tint: "#6a4a8a",
    d: (
      <g stroke="#1a1c24" stroke-width="1.4" stroke-linejoin="round">
        <path d="M16 3.5l11 5.5-11 5.5-11-5.5z" fill="#4a4152" />
        <path d="M5 9l11 5.5V28L5 22.5z" fill="#2b2730" />
        <path d="M27 9l-11 5.5V28l11-5.5z" fill="#3a3441" />
        <path d="M16 3.5l11 5.5-11 5.5-11-5.5zM5 9v13.5L16 28l11-5.5V9M16 14.5V28" fill="none" stroke="#e8b84a" stroke-width="1.3" />
        <circle cx="10.4" cy="15.6" r="1.9" fill="#f4ead2" stroke="none" />
        <path d="M8.6 21.4l1-3.2h1.6l1 3.2z" fill="#f4ead2" stroke="none" />
        <path d="M21.6 15.2l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.3 1.3.4-2.6-1.9-1.8 2.6-.4z" fill="#e8b84a" stroke="none" />
      </g>
    ),
  },
  "extra-pawn": {
    tint: "#2f7d4f",
    d: (
      <>
        <g class="tws-ink">
          <circle cx="15" cy="9" r="4.6" />
          <path d="M10.5 14.5h9l-1.8 2.6 2.6 7.4H9.7l2.6-7.4z" />
          <rect x="6.5" y="24.5" width="17" height="4.5" rx="1.2" />
        </g>
        <circle cx="25" cy="8" r="5.2" fill="#3fbf6a" stroke="#1a1c24" stroke-width="1.4" />
        <path d="M25 5v6M22 8h6" stroke="#fff" stroke-width="1.8" stroke-linecap="round" />
      </>
    ),
  },
  "slow-start": {
    tint: "#3a5a9a",
    d: (
      <>
        <g stroke="#1a1c24" stroke-width="1.6" stroke-linejoin="round">
          <rect x="7" y="3" width="18" height="3.5" rx="1" fill="#c8860d" />
          <rect x="7" y="25.5" width="18" height="3.5" rx="1" fill="#c8860d" />
          <path d="M9.5 6.5h13c0 6-5 7.5-5 9.5s5 3.5 5 9H9.5c0-5.5 5-7 5-9s-5-3.5-5-9.5z" fill="#d9ecff" />
        </g>
        <path d="M12 9.5h8c-1 2.5-4 3.6-4 5.6 0-2-3-3.1-4-5.6zM11.4 24.4c1-2.6 4.6-3.4 4.6-5.4 0 2 3.6 2.8 4.6 5.4z" fill="#f2c14e" />
      </>
    ),
  },
  cleanse: {
    tint: "#2a7a8a",
    d: (
      <path
        d="M16 3l2.6 8.4L27 14l-8.4 2.6L16 25l-2.6-8.4L5 14l8.4-2.6zM25 21l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"
        fill="#e8fbff"
        stroke="#1a1c24"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
    ),
  },
  "reinforcement-bishop": {
    tint: "#8a6a2a",
    d: (
      <g class="tws-ink">
        <path d="M16 3.5c3.6 2.6 6 6.2 6 9.6 0 2.8-1.6 4.4-3.4 5.2l1.4 6.2H12l1.4-6.2c-1.8-.8-3.4-2.4-3.4-5.2 0-3.4 2.4-7 6-9.6z" />
        <rect x="7.5" y="24.5" width="17" height="4.5" rx="1.2" />
        <path d="M18.4 8.4l-3.6 4.2" fill="none" />
      </g>
    ),
  },
  "comeback-knight": {
    tint: "#7a4a9a",
    d: (
      <>
        <g class="tws-ink">
          <path d="M10.5 24.5c.4-4.6 4.6-6.2 5.6-9.4l-3.4 1.6-1.4 1.8-3-1.2.4-2.4 4-5.6.6-3 2 1.6c5.6.4 9.2 4.4 9.2 10.4v6.2z" />
          <rect x="7.5" y="24.5" width="17" height="4.5" rx="1.2" />
        </g>
        <circle cx="14.2" cy="10.6" r="1.1" fill="#1a1c24" />
      </>
    ),
  },
  "extra-life": {
    tint: "#9a2f3f",
    d: <path d="M16 27C6 20 3.5 15 3.5 11a6 6 0 0 1 12.5-2.5A6 6 0 0 1 28.5 11c0 4-2.5 9-12.5 16z" fill="#ff5a6e" stroke="#1a1c24" stroke-width="1.6" stroke-linejoin="round" />,
  },
};
function ItemIcon({ id }: { id: string }) {
  const icon = ICONS[id];
  return (
    <svg class="tws-icon" viewBox="0 0 32 32" style={icon ? { "--tint": icon.tint } : undefined} aria-hidden="true">
      {icon?.d}
    </svg>
  );
}
