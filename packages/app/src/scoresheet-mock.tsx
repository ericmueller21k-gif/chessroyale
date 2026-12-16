/**
 * MOCKUP ONLY (branch claude/scoresheet-mockup, Dec 16): Scoresheets, the item trackers that count captures. Nothing here is real: no
 * server, no stored data, made-up copies and counts. Drawn with the game's own pieces, tiles, windows and frames so Eric sees them as they
 * would look. The scenes (scenes.ts, `scoresheet-*`) open each screen; `scripts/scoresheet-mockup.mjs` takes the stills.
 */
import type { JSX } from "preact";
import { useState } from "preact/hooks";
import { frameClass, isShiny, itemDef, itemName, purity, sideOfPawn, tierInfo, SLOT_NAMES, type ItemInstance, type ItemLook } from "@chessroyale/core";
import { Avatar, ItemArt } from "./components/Items.tsx";
import { Glyph } from "./components/Glyph.tsx";
import { Coin } from "./components/Coin.tsx";
import { BackButton } from "./components/FrontDoor.tsx";
import { colorName, finishLine } from "./screens/Crates.tsx";
import { ShopPage } from "./screens/Shop.tsx";
import "./scoresheet-mock.css";
import wp from "./board/pieces/hunchess/wp.svg?url";
import wn from "./board/pieces/hunchess/wn.svg?url";
import wb from "./board/pieces/hunchess/wb.svg?url";
import wr from "./board/pieces/hunchess/wr.svg?url";
import wq from "./board/pieces/hunchess/wq.svg?url";
import wk from "./board/pieces/hunchess/wk.svg?url";
import bp from "./board/pieces/hunchess/bp.svg?url";
import bn from "./board/pieces/hunchess/bn.svg?url";
import bb from "./board/pieces/hunchess/bb.svg?url";
import br from "./board/pieces/hunchess/br.svg?url";
import bq from "./board/pieces/hunchess/bq.svg?url";

// ---------------- The stats ----------------

/**
 * The 18 stats (the director's list of Dec 14, less Checks and Best moves: proposal). `shop`: sold in the shop; every stat can come on a
 * Transcendent item or a rider from a crate. The mark: a dark piece is a piece you took; a light piece with "×" is the piece that took.
 */
export type StatId =
  | "pawns" | "knights" | "bishops" | "rooks" | "queens" | "pieces"
  | "by-pawn" | "by-knight" | "by-bishop" | "by-rook" | "by-queen" | "by-king"
  | "mates" | "promotions" | "en-passant" | "underpromotions" | "wins" | "bosses";
type Mark = { img?: string[]; pre?: string; post?: string; text?: string; glyph?: "medal" | "skull" };
export const STATS: readonly { id: StatId; name: string; mark: Mark; shop: boolean; group: string }[] = [
  { id: "pawns", name: "Pawns taken", mark: { img: [bp] }, shop: true, group: "What you took" },
  { id: "knights", name: "Knights taken", mark: { img: [bn] }, shop: true, group: "What you took" },
  { id: "bishops", name: "Bishops taken", mark: { img: [bb] }, shop: true, group: "What you took" },
  { id: "rooks", name: "Rooks taken", mark: { img: [br] }, shop: true, group: "What you took" },
  { id: "queens", name: "Queens taken", mark: { img: [bq] }, shop: true, group: "What you took" },
  { id: "pieces", name: "Pieces taken", mark: { img: [bp, bn, br] }, shop: true, group: "What you took" },
  { id: "by-pawn", name: "Pawn captures", mark: { img: [wp], post: "×" }, shop: false, group: "What took it" },
  { id: "by-knight", name: "Knight captures", mark: { img: [wn], post: "×" }, shop: false, group: "What took it" },
  { id: "by-bishop", name: "Bishop captures", mark: { img: [wb], post: "×" }, shop: false, group: "What took it" },
  { id: "by-rook", name: "Rook captures", mark: { img: [wr], post: "×" }, shop: false, group: "What took it" },
  { id: "by-queen", name: "Queen captures", mark: { img: [wq], post: "×" }, shop: false, group: "What took it" },
  { id: "by-king", name: "King captures", mark: { img: [wk], post: "×" }, shop: false, group: "What took it" },
  { id: "mates", name: "Checkmates", mark: { text: "#" }, shop: true, group: "Moments" },
  { id: "promotions", name: "Promotions", mark: { pre: "=", img: [wq] }, shop: false, group: "Moments" },
  { id: "en-passant", name: "En passant", mark: { text: "e.p." }, shop: false, group: "Moments" },
  { id: "underpromotions", name: "Underpromotions", mark: { pre: "=", img: [wn] }, shop: false, group: "Moments" },
  { id: "wins", name: "Wins", mark: { glyph: "medal" }, shop: true, group: "Results" },
  { id: "bosses", name: "Bosses beaten", mark: { glyph: "skull" }, shop: false, group: "Results" },
];
const stat = (id: StatId) => STATS.find((s) => s.id === id)!;
export const SCORESHEET_PRICE = 400;

/** A stat's mark: the game's own pieces, or a bit of notation ("#", "e.p."), or a glyph. */
export function StatMark({ id }: { id: StatId }) {
  const m = stat(id).mark;
  return (
    <span class={`ss-mark-sym${m.img && m.img.length > 1 ? " ss-many" : ""}`} aria-hidden="true">
      {m.pre && <b>{m.pre}</b>}
      {m.img?.map((src) => <img src={src} alt="" draggable={false} />)}
      {m.post && <b class="ss-x">{m.post}</b>}
      {m.text && <b class="ss-text">{m.text}</b>}
      {m.glyph && <Glyph id={m.glyph} />}
    </span>
  );
}

/** The item card's plate: a strip of scoresheet paper with its stat and the count. */
export function ScoresheetPlate({ id, count }: { id: StatId; count: number }) {
  return (
    <div class="ss-plate" aria-label={`Scoresheet: ${stat(id).name}, ${count}`}>
      <span class="ss-plate-head">Scoresheet</span>
      <span class="ss-plate-row">
        <StatMark id={id} />
        <span class="ss-plate-name">{stat(id).name}</span>
        <strong class="ss-plate-count">{count.toLocaleString("en-US")}</strong>
      </span>
    </div>
  );
}

/** The tile's corner mark (the Locker, a trade, a profile): a little scoresheet, no number. */
export function SheetGlyph({ class: cls = "" }: { class?: string }) {
  return (
    <svg class={`ss-glyph ${cls}`} viewBox="0 0 14 16" aria-hidden="true">
      <path d="M1.5 1.5 H9 L12.5 5 V14.5 H1.5 Z" fill="#fff8e6" stroke="#3a2405" stroke-width="1.5" stroke-linejoin="round" />
      <path d="M9 1.5 V5 H12.5" fill="#e8d3a6" stroke="#3a2405" stroke-width="1.2" stroke-linejoin="round" />
      <path d="M3.6 7.2 H10.4 M3.6 9.6 H10.4 M3.6 12 H8" stroke="#c9820c" stroke-width="1.3" stroke-linecap="round" />
    </svg>
  );
}

// ---------------- The made-up locker ----------------

type Copy = ItemInstance & { sheet?: { id: StatId; count: number } };
const copy = (id: string, def: string, color: string, blemish: number, seed: number, sheet?: Copy["sheet"], color2?: string): Copy => ({
  id,
  def,
  color,
  blemish,
  seed,
  ...(color2 ? { color2 } : {}),
  ...(sheet ? { sheet } : {}),
});
/** Two copies with a Scoresheet (the crown, a Transcendent drop; the Moon ride, a rider), and a bought one on a Santa Hat beside its plain twins. */
const MINE: Copy[] = [
  copy("c1", "fire-ice-crown", "pearl", 8, 11, { id: "queens", count: 214 }),
  copy("c2", "moon-ride", "galaxy", 12, 4, { id: "wins", count: 37 }),
  copy("c3", "tommy-gun", "midnight", 33, 7),
  copy("c4", "pirate-hat", "red", 41, 8),
  copy("c5", "santa-hat", "red", 11, 16, { id: "knights", count: 117 }),
  copy("c6", "santa-hat", "red", 20, 17),
  copy("c7", "santa-hat", "red", 48, 18),
  copy("c8", "ski-goggles", "oceanic", 52, 15, undefined, "sage"),
  copy("c9", "candy-cane", "cobalt", 17, 12),
  copy("c10", "antlers", "sage", 31, 17),
  copy("c11", "scarf", "yellow", 45, 18),
  copy("c12", "party-hat", "emerald", 66, 19),
];
/** The locker's tiles: plain copies of an item in one color stack (×2) as today; a copy with a Scoresheet always stands alone. */
function tiles(items: readonly Copy[]): { top: Copy; n: number }[] {
  const out: { top: Copy; n: number }[] = [];
  for (const it of items) {
    const twin = !it.sheet && out.find((t) => !t.top.sheet && t.top.def === it.def && t.top.color === it.color);
    if (twin) twin.n++;
    else out.push({ top: it, n: 1 });
  }
  return out;
}
const WORN: ItemLook = { head: MINE[0]!, ride: MINE[1]! } as ItemLook;
const wornIds = new Set(["c1", "c2"]);

/** The Locker as ShopScreen draws it (the head, the three tabs, the gold backdrop), its panel as LockerPanel draws it. */
function ShopShell({ area, children }: { area: "shop" | "locker"; children: JSX.Element | JSX.Element[] }) {
  return (
    <div class="screen shop">
      <div class="shop-head">
        <BackButton onClick={() => undefined} />
        <button type="button" class="shop-coins shop-coins-buy" aria-label="1,240 coins">
          <Coin size={30} /> 1240
          <span class="shop-coins-plus" aria-hidden="true">
            +
          </span>
        </button>
      </div>
      <div class="area-tabs" role="tablist">
        {(["shop", "crates", "locker"] as const).map((a) => (
          <button type="button" role="tab" key={a} aria-selected={area === a} class={area === a ? "on" : ""}>
            {a === "shop" ? "Shop" : a === "crates" ? "Crates" : "Locker"}
          </button>
        ))}
      </div>
      <div class={`area-backdrop crates-backdrop crates-bg-${area === "shop" ? "mint" : "gold"}`} aria-hidden="true" />
      {children}
    </div>
  );
}

function PeekIcon() {
  return (
    <svg class="peek-icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="10" cy="10" r="6" />
      <path d="M14.5 14.5 20 20" />
    </svg>
  );
}

function LockerTile({ top, n, worn }: { top: Copy; n: number; worn: boolean }) {
  const d = itemDef(top.def)!;
  return (
    <div class="locker-cell">
      <button type="button" class={`locker-item${frameClass(d.tier)}${worn ? " worn" : ""}${isShiny(top.blemish) ? " shiny" : ""}`} style={{ "--tier": tierInfo(d.tier).color }}>
        <span class="locker-art">
          <ItemArt def={top.def} finish={top} />
        </span>
        <strong>{itemName(top)}</strong>
        <span class="small">{colorName(top)}</span>
        <span class="small muted">{purity(top.blemish).toFixed(1)}%</span>
        {worn && <span class="locker-worn">Worn</span>}
        {n > 1 && <span class="locker-count">×{n}</span>}
        {top.sheet && (
          <span class="ss-corner" title="Has a Scoresheet">
            <SheetGlyph />
          </span>
        )}
      </button>
      <button type="button" class="locker-peek" aria-label={`Preview ${itemName(top)}`}>
        <PeekIcon />
      </button>
    </div>
  );
}

function MockLocker() {
  return (
    <div class="locker">
      <div class="ff-window locker-preview">
        <span class="locker-avatar">
          <Avatar look={WORN} side={sideOfPawn("white")} ride outlined />
        </span>
        <p class="locker-saving small" role="status" />
        <div class="locker-pawn-pick" role="group" aria-label="Your default pawn color">
          <button type="button" class="locker-pawn-letter white on">W</button>
          <button type="button" class="locker-pawn-letter black">B</button>
        </div>
      </div>
      <div class="shop-tabs locker-tabs" role="tablist">
        {["All", "Head", "Face", "Skin", "Weapon", "Ride"].map((t, i) => (
          <button type="button" role="tab" key={t} aria-selected={i === 0} class={i === 0 ? "on" : ""}>
            {t}
          </button>
        ))}
      </div>
      <div class="locker-grid">
        {tiles(MINE).map((t) => (
          <LockerTile key={t.top.id} top={t.top} n={t.n} worn={wornIds.has(t.top.id)} />
        ))}
      </div>
    </div>
  );
}

/** The item card (ItemPreview, Crates.tsx) with its Scoresheet plate between the finish line and Close. */
function ItemCard({ it }: { it: Copy }) {
  const d = itemDef(it.def)!;
  const t = tierInfo(d.tier);
  return (
    <div class="locker-dialog-back">
      <div class="ff-window locker-dialog item-preview" role="dialog" aria-modal="true" style={{ "--tier": t.color }}>
        <span class={`item-preview-stage${frameClass(d.tier)}`} data-tier={d.tier}>
          <Avatar look={{ [d.slot]: it } as ItemLook} side={sideOfPawn("white")} ride outlined />
        </span>
        <strong>{itemName(it)}</strong>
        <span class="small item-preview-tier">
          {t.name} · {SLOT_NAMES[d.slot]}
        </span>
        <span class="small">{finishLine(it)}</span>
        {it.sheet && <ScoresheetPlate id={it.sheet.id} count={it.sheet.count} />}
        <div class="locker-dialog-actions">
          <button type="button" class="ff-button small">
            ▶ Close
          </button>
        </div>
      </div>
    </div>
  );
}

/** Scene: the Locker with its three marked copies (two worn). */
export function ScoresheetLockerScene() {
  return (
    <ShopShell area="locker">
      <MockLocker />
    </ShopShell>
  );
}
/** Scene: the item card of the crown, open over the Locker. `which`: "crown" (Queens taken 214) or "ride" (Wins 37). */
export function ScoresheetCardScene({ which = "crown" }: { which?: "crown" | "ride" }) {
  return (
    <ShopShell area="locker">
      <MockLocker />
      <ItemCard it={which === "ride" ? MINE[1]! : MINE[0]!} />
    </ShopShell>
  );
}

// ---------------- The shop: buy one and put it on a copy ----------------

/** The shop's card for it: beside the crates, its own art (a scoresheet on a clipboard), price SCORESHEET_PRICE. */
export function ScoresheetCardArt() {
  return (
    <svg class="ss-card-art" viewBox="0 0 64 64" aria-hidden="true">
      <rect x="12" y="8" width="40" height="52" rx="4" fill="#8a5a1c" stroke="#3a2405" stroke-width="3" />
      <rect x="17" y="14" width="30" height="41" rx="1.5" fill="#fff8e6" stroke="#3a2405" stroke-width="2" />
      <rect x="24" y="4" width="16" height="9" rx="2" fill="#c9cdd6" stroke="#3a2405" stroke-width="2.5" />
      <path d="M21 22 H43 M21 28 H43 M21 34 H43 M21 40 H43 M21 46 H35" stroke="#c9820c" stroke-width="2" stroke-linecap="round" />
      <path d="M32 19 V50" stroke="#3a2405" stroke-width="1.2" opacity=".45" />
      <text x="24" y="27" font-size="5.5" font-weight="900" fill="#3a2405" font-family="ui-monospace,monospace">1.</text>
    </svg>
  );
}
export function ScoresheetShopCard() {
  return (
    <div class="shop-card ss-shop-card" data-offer="scoresheet">
      <span class="shop-card-art">
        <ScoresheetCardArt />
      </span>
      <strong>Scoresheet</strong>
      <span class="shop-card-line">Counts one stat on an item you own.</span>
      <button type="button" class="shop-price" aria-label={`${SCORESHEET_PRICE} coins`}>
        <Coin />
        <b>{SCORESHEET_PRICE}</b>
      </button>
    </div>
  );
}

type BuyStep = "stat" | "copy" | "confirm" | "done";
const PICK_STAT: StatId = "knights";
const PICK_COPY = MINE[5]!; // the Santa Hat (Red) at 80.0%, the purer of its two plain twins

function StatPick() {
  const groups = [
    { head: "In the shop", list: STATS.filter((s) => s.shop) },
    { head: "Only from crates", list: STATS.filter((s) => !s.shop) },
  ];
  return (
    <div class="ss-pick">
      {groups.map((g) => (
        <section key={g.head}>
          <h3 class="ss-pick-head">{g.head}</h3>
          <div class="ss-stat-grid">
            {g.list.map((s) => (
              <button type="button" key={s.id} class={`ss-stat${s.id === PICK_STAT ? " on" : ""}`} disabled={!s.shop} aria-pressed={s.id === PICK_STAT}>
                <StatMark id={s.id} />
                <span>{s.name}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function CopyPick() {
  const list = MINE;
  return (
    <div class="ss-pick">
      <div class="ss-copy-grid">
        {list.map((c) => {
          const d = itemDef(c.def)!;
          const has = !!c.sheet;
          return (
            <button type="button" key={c.id} class={`ss-copy${frameClass(d.tier)}${c.id === PICK_COPY.id ? " on" : ""}`} disabled={has} style={{ "--tier": tierInfo(d.tier).color }} aria-pressed={c.id === PICK_COPY.id}>
              <span class="ss-copy-art">
                <ItemArt def={c.def} finish={c} />
              </span>
              <span class="ss-copy-name">{itemName(c)}</span>
              <span class="ss-copy-line">{has ? "Has one" : `${colorName(c)} · ${purity(c.blemish).toFixed(1)}%`}</span>
              {has && <SheetGlyph class="ss-copy-glyph" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The buy pop-up's steps, one size through all of them (as BuyPop): what it counts, which copy, the confirm, done. */
function BuyFlow({ step }: { step: BuyStep }) {
  const name = stat(PICK_STAT).name;
  const item = `${itemName(PICK_COPY)} (${colorName(PICK_COPY)}, ${purity(PICK_COPY.blemish).toFixed(1)}%)`;
  const had = 1240;
  const say: Record<BuyStep, JSX.Element | string> = {
    stat: "What should it count?",
    copy: "Which item should it go on?",
    confirm: (
      <>
        <strong>
          Put a {name} Scoresheet on your {item} for {SCORESHEET_PRICE} coins?
        </strong>
        <span>Once it's on, it's part of this item for good. It can't be moved, taken off or returned.</span>
      </>
    ),
    done: (
      <>
        <strong>Your {itemName(PICK_COPY)} has a Scoresheet now.</strong>
        <span>It counts the knights you take in online games while you wear it.</span>
      </>
    ),
  };
  return (
    <div class="locker-dialog-back">
      <div class={`ff-window locker-dialog shop-pop ss-pop ss-pop-${step}`} role="dialog" aria-modal="true" aria-label="Scoresheet">
        <h2 class="ff-title shop-pop-title">Scoresheet</h2>
        <ol class="ss-steps" aria-label="Steps">
          {["Stat", "Item", "Confirm"].map((s, i) => {
            const at = step === "stat" ? 0 : step === "copy" ? 1 : 2;
            return (
              <li key={s} class={i === at && step !== "done" ? "on" : i < at || step === "done" ? "past" : ""}>
                {s}
              </li>
            );
          })}
        </ol>
        <p class="shop-pop-say ss-say" role="status">
          {say[step]}
        </p>
        <div class="ss-body">
          {step === "stat" && <StatPick />}
          {step === "copy" && <CopyPick />}
          {(step === "confirm" || step === "done") && (
            <div class="ss-confirm">
              <span class="ss-confirm-art" style={{ "--tier": tierInfo(itemDef(PICK_COPY.def)!.tier).color }}>
                <ItemArt def={PICK_COPY.def} finish={PICK_COPY} />
              </span>
              <ScoresheetPlate id={PICK_STAT} count={0} />
              <dl class="shop-pop-rows">
                <div>
                  <dt>{step === "done" ? "Your coins before" : "Your coins"}</dt>
                  <dd>
                    <Coin size={16} /> {had.toLocaleString("en-US")}
                  </dd>
                </div>
                <div>
                  <dt>Price</dt>
                  <dd>
                    <Coin size={16} /> {SCORESHEET_PRICE}
                  </dd>
                </div>
                <div class="shop-pop-after">
                  <dt>{step === "done" ? "Your coins now" : "After"}</dt>
                  <dd>
                    <Coin size={16} /> {(had - SCORESHEET_PRICE).toLocaleString("en-US")}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>
        <div class="locker-dialog-actions ss-actions">
          {step === "done" ? (
            <>
              <button type="button" class="ff-button small">
                ▶ Go to Locker
              </button>
              <button type="button" class="ff-button small">
                ▶ Done
              </button>
            </>
          ) : (
            <>
              <button type="button" class="ff-button small">
                ▶ {step === "confirm" ? "Buy" : "Next"}
              </button>
              <button type="button" class="ff-button small">
                ▶ {step === "stat" ? "Cancel" : "Back"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Scene: the Shop tab with the Scoresheet's card, and the buy pop-up at `step` over it. */
export function ScoresheetBuyScene({ step }: { step: BuyStep | "page" }) {
  return (
    <ShopShell area="shop">
      <ShopPage onCrates={() => undefined} extra={<ScoresheetShopCard />} />
      {step !== "page" ? <BuyFlow step={step} /> : <span />}
    </ShopShell>
  );
}

// ---------------- The end page ----------------

/** The scenes' switch for the end page's row (EndScreen's quest box reads it): which worn copy's count went up, and by how much. */
let endRow: { it: Copy; plus: number } | null = null;
export const setScoresheetEndRow = (on: boolean) => (endRow = on ? { it: MINE[0]!, plus: 2 } : null);
export const scoresheetEndRow = () => endRow;

/**
 * The end page's one line, as a row of the quest box (its last; the box's head stays QUESTS): the worn item's picture where a quest's
 * picture goes, the stat, and its count with what this game added. Shown only when a worn copy's count went up; it comes with the
 * result, so the box has it from its first paint and nothing moves.
 */
export function ScoresheetEndRowView() {
  const [r] = useState(endRow);
  if (!r) return null;
  const s = r.it.sheet!;
  return (
    <div class="es-q ss-es-row" data-testid="ss-row">
      <span class="es-q-pic ss-es-pic">
        <ItemArt def={r.it.def} finish={r.it} />
      </span>
      <span class="es-q-text">
        <strong>
          <SheetGlyph class="ss-inline" /> {stat(s.id).name}
        </strong>
        <span class="es-q-goal">Your {itemName(r.it)}'s Scoresheet</span>
      </span>
      <span class="ss-es-count">
        <StatMark id={s.id} /> {(s.count + r.plus).toLocaleString("en-US")}
      </span>
      <span class="es-q-reward ss-es-plus">+{r.plus}</span>
    </div>
  );
}
