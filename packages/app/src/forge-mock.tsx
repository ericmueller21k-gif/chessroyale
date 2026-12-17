/**
 * MOCKUP ONLY (branch claude/forge-mockup, Dec 16): the walrus's Forge and etchings, Eric's design of Dec 16 night (notes/briefs/
 * item-trackers.md: "THE DESIGN NOW", the "X taken with Y" etchings, "the forge's animation", the forgeable flag and the first quest).
 * Nothing here is real: no server, no stored data, made-up copies and counts. Built on the Scoresheet mockup (scoresheet-mock.tsx: its
 * stat marks, its Locker shell) and drawn with the game's own windows, item art, the rank-up's light (RankUp.tsx, end-screen.css `ru-*`)
 * and the crate's reveal card, so Eric sees them as they would look.
 * - The walrus's card in the town shop (shops.ts TOWN_SHOP.aside, board-cards.tsx `aside`): one buy and the odds. Then the forge's flow,
 *   in Eric's order: (1) the sword (one of three designs, forge-swords.ts): a dull black-gray sword, the light building on it, revealed
 *   in its tier's color; (2) your items
 *   (only the forgeable lit; the rest greyed in place with why), and on a full item the one to replace; (3) the sword comes down on the
 *   item (sparks, a clang) and the etching is named ("Gold · Rooks taken with a knight").
 * - The item card with its etchings (3 slots; "4/3" with a crate etching and a Transcendent), the end page's one line and its popup,
 *   the 1 v 1's pop by a player's name and the tap on a player's pawn; the "Item Forger" quest (Play 5 games) among the dailies, its
 *   rewards and the Forge Crate's reveal.
 * The scenes (scenes.ts `forge-*`) open each; scripts/forge-mockup.mjs takes the stills.
 */
import { SWORD_H, SWORD_W, swordRuns, swordSilhouette, type SwordDesign, type SwordLook } from "./forge-swords.ts";
import type { ComponentChildren, JSX } from "preact";
import { createPortal } from "preact/compat";
import { useEffect, useRef, useState } from "preact/hooks";
import { HUNCHESS_FINISH, frameClass, itemDef, itemName, sideOfPawn, tierInfo, SLOT_NAMES, type ItemInstance, type ItemLook } from "@chessroyale/core";
import { Avatar, ItemArt, MythicCrateArt } from "./components/Items.tsx";
import { Coin } from "./components/Coin.tsx";
import { QuestRow } from "./components/QuestsOverlay.tsx";
import { StreakTrack } from "./components/StreakTrack.tsx";
import type { QuestView, StreakView } from "@chessroyale/core";
import { NotTradeable, finishLine } from "./screens/Crates.tsx";
import { OpenLayer } from "./crate-open/CrateOpenStage.tsx";
import { maskVars } from "./crate-open/masks.ts";
import { holdOpening } from "./crate-open/cover.ts";
import { play, playCrateCues } from "./sound.ts";
import { ShopShell, StatMark, type StatId } from "./scoresheet-mock.tsx";
import "./forge-mock.css";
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

// ---------------- Etchings ----------------

export type EtchTier = "silver" | "gold" | "platinum" | "transcendent";
export const ETCH_TIERS: readonly { id: EtchTier; name: string; color: string; odds: number }[] = [
  { id: "silver", name: "Silver", color: "#c9d1db", odds: 60 },
  { id: "gold", name: "Gold", color: "#f2c75a", odds: 28 },
  { id: "platinum", name: "Platinum", color: "#9fe8e1", odds: 10 },
  { id: "transcendent", name: "Transcendent", color: "#c4b5fd", odds: 2 },
];
const etchTier = (id: EtchTier) => ETCH_TIERS.find((t) => t.id === id)!;
/** The Forge's one price (FORGE.price, tunable). */
export const FORGE_PRICE = 500;
type Single = Exclude<EtchTier, "transcendent">;

/** The singles, by tier (one stat each). */
const SINGLE: Record<Single, { id: StatId; name: string }[]> = {
  silver: [
    { id: "pawns", name: "Pawns taken" },
    { id: "knights", name: "Knights taken" },
    { id: "bishops", name: "Bishops taken" },
    { id: "rooks", name: "Rooks taken" },
    { id: "wins", name: "Wins" },
    { id: "by-pawn", name: "Pawn captures" },
  ],
  gold: [
    { id: "queens", name: "Queens taken" },
    { id: "pieces", name: "Pieces taken" },
    { id: "by-knight", name: "Knight captures" },
    { id: "by-bishop", name: "Bishop captures" },
    { id: "by-rook", name: "Rook captures" },
    { id: "mates", name: "Checkmates" },
    { id: "promotions", name: "Promotions" },
  ],
  platinum: [
    { id: "by-queen", name: "Queen captures" },
    { id: "by-king", name: "King captures" },
    { id: "en-passant", name: "En passant" },
    { id: "underpromotions", name: "Underpromotions" },
    { id: "bosses", name: "Bosses beaten" },
  ],
};

/** The "X taken with Y" etchings (Eric, Dec 16): 30, the taken piece by the piece that took it; a big piece taken by a small one is rarer. */
type Taken = "pawn" | "knight" | "bishop" | "rook" | "queen";
type By = Taken | "king";
const TAKEN_IMG: Record<Taken, string> = { pawn: bp, knight: bn, bishop: bb, rook: br, queen: bq };
const BY_IMG: Record<By, string> = { pawn: wp, knight: wn, bishop: wb, rook: wr, queen: wq, king: wk };
const COMBOS: Record<Single, [Taken, By][]> = {
  silver: [
    ...(["pawn", "knight", "bishop", "rook", "queen"] as const).map((b): [Taken, By] => ["pawn", b]),
    ...(["knight", "bishop", "rook", "queen"] as const).map((b): [Taken, By] => ["knight", b]),
    ...(["knight", "bishop", "rook", "queen"] as const).map((b): [Taken, By] => ["bishop", b]),
  ],
  gold: [
    ["pawn", "king"],
    ["knight", "pawn"],
    ["knight", "king"],
    ["bishop", "pawn"],
    ["bishop", "king"],
    ...(["knight", "bishop", "rook", "queen"] as const).map((b): [Taken, By] => ["rook", b]),
    ["queen", "rook"],
    ["queen", "queen"],
  ],
  platinum: [
    ["rook", "pawn"],
    ["rook", "king"],
    ["queen", "pawn"],
    ["queen", "knight"],
    ["queen", "bishop"],
    ["queen", "king"],
  ],
};
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const comboName = (t: Taken, b: By) => `${cap(t)}s taken with ${b === "king" ? "the" : "a"} ${b}`;
/** How many etchings each tier holds (its singles and its "taken with"s; Transcendent's four). */
const tierCount = (t: EtchTier) => (t === "transcendent" ? 4 : SINGLE[t].length + COMBOS[t].length);

/** The four Transcendent etchings: one per piece, three counts each (its captures, its moves, the checks it gave). */
export const GRAND = [
  { id: "queens-guard", name: "Queen's Guard", piece: wq, of: "queen" },
  { id: "rooks-rampart", name: "Rook's Rampart", piece: wr, of: "rook" },
  { id: "knight-errant", name: "Knight Errant", piece: wn, of: "knight" },
  { id: "bishops-mitre", name: "Bishop's Mitre", piece: wb, of: "bishop" },
] as const;
type GrandId = (typeof GRAND)[number]["id"];

/** One etching on a copy: a single stat, an "X taken with Y" or a Transcendent; from the crate (the item's own) or forged. */
export type Etching =
  | { kind: "single"; tier: Single; stat: StatId; count: number; crate?: boolean }
  | { kind: "combo"; tier: Single; taken: Taken; by: By; count: number; crate?: boolean }
  | { kind: "grand"; id: GrandId; caps: number; moves: number; checks: number; crate?: boolean };
const grand = (id: GrandId) => GRAND.find((g) => g.id === id)!;
const tierOf = (e: Etching): EtchTier => (e.kind === "grand" ? "transcendent" : e.tier);
/** An etching's name ("Rooks taken with a knight", "Queen's Guard"). */
export const etchName = (e: Etching) => (e.kind === "grand" ? grand(e.id).name : e.kind === "combo" ? comboName(e.taken, e.by) : SINGLE[e.tier].find((s) => s.id === e.stat)!.name);
const fmt = (n: number) => n.toLocaleString("en-US");
/** Slots an etching takes: a Transcendent forged takes all three; a crate etching takes one but goes past the limit. */
export const slotsUsed = (list: readonly Etching[]) => list.reduce((n, e) => n + (e.crate ? 1 : e.kind === "grand" ? 3 : 1), 0);

/** The tier's little cut gem (its color; Transcendent's a prism). */
export function TierGem({ tier, size = 12 }: { tier: EtchTier; size?: number }) {
  return <span class={`fg-gem fg-gem-${tier}`} style={{ "--gem": etchTier(tier).color, width: `${size}px`, height: `${size}px` }} aria-hidden="true" />;
}
/** A "taken with" mark: the piece that took (light) × the piece taken (dark). */
function ComboMark({ taken, by }: { taken: Taken; by: By }) {
  return (
    <span class="ss-mark-sym fg-combo-mark" aria-hidden="true">
      <img src={BY_IMG[by]} alt="" draggable={false} />
      <b class="ss-x">×</b>
      <img src={TAKEN_IMG[taken]} alt="" draggable={false} />
    </span>
  );
}
const Mark = ({ e }: { e: Etching }) => (e.kind === "combo" ? <ComboMark taken={e.taken} by={e.by} /> : e.kind === "single" ? <StatMark id={e.stat} /> : null);

/** An etching's row: its tier's gem, its mark, its name and its count (a Transcendent: its name and its three counts under it). */
export function EtchRow({ e, plus }: { e: Etching; plus?: number | readonly [number, number, number] }) {
  const t = etchTier(tierOf(e));
  if (e.kind === "grand") {
    const g = grand(e.id);
    const p = Array.isArray(plus) ? plus : null;
    return (
      <div class="fg-row fg-row-grand" style={{ "--etch": t.color }}>
        <TierGem tier="transcendent" />
        <span class="fg-grand-piece" aria-hidden="true">
          <img src={g.piece} alt="" draggable={false} />
        </span>
        <span class="fg-row-name fg-prism">{g.name}</span>
        {e.crate && <span class="fg-own">In game</span>}
        <span class="fg-grand-counts">
          <span>
            <b>{fmt(e.caps)}</b> captures{p?.[0] ? <i class="fg-plus">+{p[0]}</i> : null}
          </span>
          <span>
            <b>{fmt(e.moves)}</b> moves{p?.[1] ? <i class="fg-plus">+{p[1]}</i> : null}
          </span>
          <span>
            <b>{fmt(e.checks)}</b> checks{p?.[2] ? <i class="fg-plus">+{p[2]}</i> : null}
          </span>
        </span>
      </div>
    );
  }
  return (
    <div class="fg-row" style={{ "--etch": t.color }}>
      <TierGem tier={e.tier} />
      <Mark e={e} />
      <span class="fg-row-name">{etchName(e)}</span>
      {e.crate && <span class="fg-own">In game</span>}
      <strong class="fg-row-count">
        {fmt(e.count)}
        {typeof plus === "number" && plus > 0 && <i class="fg-plus">+{plus}</i>}
      </strong>
    </div>
  );
}

/** The item card's Scoresheet: its head and slots ("3/3", or "4/3" past the limit), its etchings, the crate's one first. */
export function EtchPlate({ list }: { list: readonly Etching[] }) {
  const used = slotsUsed(list);
  return (
    <div class="ss-plate fg-plate" aria-label={`Scoresheet, ${used} of 3`}>
      <span class="ss-plate-head fg-plate-head">
        Scoresheet <span class={`fg-slots${used > 3 ? " over" : ""}`}>{used}/3</span>
      </span>
      {list.map((e, i) => (
        <EtchRow key={i} e={e} />
      ))}
    </div>
  );
}

// ---------------- The made-up copies ----------------

type Copy = ItemInstance & { etch: Etching[]; welcome?: boolean };
const copy = (id: string, def: string, color: string, blemish: number, seed: number, etch: Etching[] = [], more: Partial<Copy> = {}): Copy => ({ id, def, color, blemish, seed, etch, ...more });
/** Your items: the forgeable ones (Legendary, Mythic, riders), a Welcome ride (never forgeable) and the rest, greyed in the pick. */
const MINE: Copy[] = [
  copy("f1", "fire-ice-crown", "pearl", 8, 11, [
    { kind: "single", tier: "gold", stat: "by-rook", count: 1235, crate: true },
    { kind: "combo", tier: "silver", taken: "pawn", by: "knight", count: 412 },
    { kind: "single", tier: "platinum", stat: "en-passant", count: 9 },
  ]),
  copy("f2", "moon-ride", "galaxy", 12, 4, [
    { kind: "single", tier: "silver", stat: "pawns", count: 2087, crate: true },
    { kind: "grand", id: "queens-guard", caps: 318, moves: 4102, checks: 655 },
  ]),
  copy("f3", "tommy-gun", "midnight", 33, 7, [{ kind: "combo", tier: "gold", taken: "rook", by: "bishop", count: 57 }]),
  copy("f4", "pirate-hat", "red", 41, 8),
  copy("f5", "candy-cane", "cobalt", 17, 12),
  { ...copy("f11", "moon-ride-hunchess", HUNCHESS_FINISH.color, 0, 3, [], { welcome: true }), color2: HUNCHESS_FINISH.color2 },
  copy("f6", "santa-hat", "red", 11, 16),
  copy("f7", "ski-goggles", "oceanic", 52, 15),
  copy("f8", "antlers", "sage", 31, 17),
  copy("f9", "scarf", "yellow", 45, 18),
  copy("f10", "party-hat", "emerald", 66, 19),
];
/** Why a copy can't be forged (null: it can). The real build is core's `forgeable()`; here, by hand. */
const whyNot = (c: Copy): string | null => {
  if (c.welcome) return "Welcome items can't be forged";
  const d = itemDef(c.def)!;
  return d.tier === "legendary" || d.tier === "mythic" || d.slot === "ride" ? null : "Can't be forged";
};
/** What a forge of each tier gives in the mockup. */
const ROLL: Record<EtchTier, Etching> = {
  silver: { kind: "combo", tier: "silver", taken: "knight", by: "bishop", count: 0 },
  gold: { kind: "combo", tier: "gold", taken: "rook", by: "knight", count: 0 },
  platinum: { kind: "combo", tier: "platinum", taken: "queen", by: "pawn", count: 0 },
  transcendent: { kind: "grand", id: "rooks-rampart", caps: 0, moves: 0, checks: 0 },
};
/** The room's roll (the scenes give theirs): `?forgeroll=<tier>` in the address, Gold otherwise. */
const roomRoll = (): EtchTier => {
  const t = typeof location !== "undefined" ? new URLSearchParams(location.search).get("forgeroll") : null;
  return ETCH_TIERS.some((x) => x.id === t) ? (t as EtchTier) : "gold";
};

// ---------------- The walrus's card: one buy and its odds ----------------

/** An example of each tier's etchings, under its odds. */
const EXAMPLE: Record<EtchTier, string> = {
  silver: "Knights taken with a bishop",
  gold: "Rooks taken with a knight",
  platinum: "Queens taken with a pawn",
  transcendent: "Queen's Guard",
};
/** The odds, as every paid random reward shows them (the crates' panels): each tier's gem, name, chance, and what it holds. */
function Odds() {
  return (
    <ul class="fg-odds" aria-label="Odds">
      {ETCH_TIERS.map((t) => (
        <li key={t.id} style={{ "--etch": t.color }}>
          <TierGem tier={t.id} />
          <span class="fg-odds-name">
            <span class={t.id === "transcendent" ? "fg-prism" : ""}>{t.name}</span>
            <small>
              {tierCount(t.id)} etchings, like {EXAMPLE[t.id]}
            </small>
          </span>
          <b>{t.odds}%</b>
        </li>
      ))}
    </ul>
  );
}

/** The mockup's switch for the greyed state: `?forgeable=0` in the address means you hold nothing that can be forged. */
const noForgeable = () => typeof location !== "undefined" && new URLSearchParams(location.search).get("forgeable") === "0";

/**
 * The walrus's card (his tap, in the room): its head "Forge" is the room's (the card's title). His line, then which items can be forged
 * (quieter), the odds, and the Forge button at the very bottom, the one you press (Eric, Dec 17). With nothing to forge, or too few
 * coins, the button stays in place, greyed, with the reason under it; otherwise that line shows your coins, so the card keeps its size.
 * Buying opens the forge's flow: the sword first.
 */
export function ForgeCard({ coins = 1240, onClose }: { coins?: number; onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  const why = noForgeable() ? "You need a Legendary, Mythic, rider or top-spin item to forge." : coins < FORGE_PRICE ? `You need ${FORGE_PRICE} coins to forge.` : null;
  return (
    <div class="fg-card" data-testid="forge-card">
      <p class="fg-card-say">Buy a forge and I'll etch a scoresheet onto one of your items. The fire decides how good it is.</p>
      <p class="fg-card-which">Only Legendary and Mythic items, riders and top-spin items can be forged.</p>
      <Odds />
      <button type="button" class="town-btn primary fg-buy" disabled={!!why} aria-describedby="fg-buy-why" onClick={() => setOpen(true)}>
        Forge <Coin size={18} /> {FORGE_PRICE}
      </button>
      <p id="fg-buy-why" class={`fg-card-note${why ? " fg-why" : ""}`}>{why ?? `Your coins: ${fmt(coins)}`}</p>
      {open && <ForgeFlow tier={roomRoll()} onClose={() => (setOpen(false), onClose?.())} />}
    </div>
  );
}

// ---------------- (1) The sword: dull, the light builds on it, revealed in its tier's color ----------------

/**
 * The sword (forge-swords.ts: three designs on a 32 × 96 pixel grid): `?sword=rook|knight|queen` in the address picks the design the
 * flow shows; the Checkered Blade otherwise (Eric's favorite, Dec 17).
 */
export function swordDesign(): SwordDesign {
  const d = typeof location !== "undefined" ? new URLSearchParams(location.search).get("sword") : null;
  return d === "rook" || d === "knight" ? d : "queen";
}
export function SwordArt({ look, design = swordDesign(), cls = "" }: { look: SwordLook; design?: SwordDesign; cls?: string }) {
  return (
    <svg class={`fg-sword ${cls}`} viewBox={`0 0 ${SWORD_W} ${SWORD_H}`} shape-rendering="crispEdges" aria-hidden="true">
      {swordRuns(design, look).map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  );
}
/** The sword's shape as a mask (the light lies on it alone, as the rank-up's on its emblem). */
function swordMask(design: SwordDesign) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${SWORD_W} ${SWORD_H}' shape-rendering='crispEdges'><path d='${swordSilhouette(design)}' fill='black'/></svg>`;
  const u = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  return { maskImage: u, WebkitMaskImage: u, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" };
}

/**
 * The sword's moment (the rank-up's: RankUp.tsx's window and its light, end-screen.css `ru-*`, in the forge's tier color): the dull sword
 * in the middle, the light shining onto it and building until it's all light (no lightning: Eric, Dec 16), the burst, and the sword in its tier's
 * color with its name ("GOLD FORGE"). A tap before the end jumps there; then "Pick an item".
 */
function SwordMoment({ tier, onNext, still }: { tier: EtchTier; onNext: () => void; still?: number }) {
  const root = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => holdOpening(), []);
  useEffect(() => {
    if (still !== undefined) {
      // (A scene: every animation held at `still` ms.)
      for (const a of root.current?.getAnimations({ subtree: true }) ?? []) {
        a.pause();
        a.currentTime = still;
      }
      if (still >= 3900) setShown(true);
    }
  }, []);
  const end = () =>
    root.current
      ?.getAnimations({ subtree: true })
      .filter((a) => a.effect?.getTiming().iterations !== Infinity)
      .forEach((a) => a.finish());
  const t = etchTier(tier);
  const name = `${t.name.toUpperCase()} FORGE`;
  const mask = swordMask(swordDesign());
  return createPortal(
    <div
      ref={root}
      class={`ru-layer fg-sword-layer fg-sword-${tier}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Your forge: ${t.name}`}
      tabIndex={-1}
      data-testid="forge-sword"
      style={{ ...maskVars(), "--ru-c": tier === "transcendent" ? "#c4b5fd" : t.color }}
      onClick={() => (shown ? onNext() : end())}
      onAnimationStart={(e) => {
        if (e.animationName === "ru-flash" && still === undefined) play("acLevel");
      }}
      onAnimationEnd={(e) => {
        if (e.animationName === "ru-name-in") setShown(true);
      }}
    >
      <div class="ff-window ru-window">
        <h2 class="ff-title ru-title">FORGE</h2>
        <div class="ru-stage" aria-hidden="true">
          <div class="ru-light ru-rays">
            {Array.from({ length: 16 }, (_, i) => (
              <i key={i} style={{ "--a": `${(i / 16) * 360 + ((i * 37) % 11) - 5}deg`, "--len": String(0.55 + 0.45 * (((i * 53) % 10) / 10)) }} />
            ))}
          </div>
          <div class="ru-light ru-glow" />
          <div class="ru-light ru-in">
            {Array.from({ length: 14 }, (_, i) => (
              <i key={i} style={{ "--a": `${(i / 14) * 360 + ((i * 29) % 13)}deg`, animationDelay: `${400 + ((i * 233) % 700)}ms` }} />
            ))}
          </div>
          <div class="ru-emblems fg-swords">
            <span class="ru-emblem ru-old fg-sword-box">
              <SwordArt look="dull" />
              <span class="ru-lit" style={mask} />
            </span>
            <span class="ru-emblem ru-new fg-sword-box">
              <SwordArt look={tier} cls={tier === "transcendent" ? "fg-shiny" : ""} />
              <span class="ru-lit" style={mask} />
            </span>
          </div>
          <div class="ru-light ru-flash" />
        </div>
        <p class="ru-names">
          <span class="ru-name ru-name-old fg-sword-name" aria-hidden="true">
            FORGE
          </span>
          <span class={`ru-name ru-name-new fg-sword-name${tier === "transcendent" ? " fg-prism-name" : ""}`}>{name}</span>
        </p>
        <p class="fg-sword-note">{shown ? `If you close this, it waits in your inventory as a ${t.name} Forge.` : " "}</p>
        <button type="button" class="ff-button small ru-done" aria-disabled={shown ? undefined : "true"}>
          ▶ Pick an item
        </button>
      </div>
    </div>,
    document.body,
  );
}

// ---------------- (2) Pick the item; the one to replace ----------------

function PickGrid({ chosen, onPick }: { chosen: string | null; onPick: (c: Copy) => void }) {
  return (
    <div class="fg-pick-grid">
      {MINE.map((c) => {
        const d = itemDef(c.def)!;
        const why = whyNot(c);
        return (
          <button type="button" key={c.id} class={`ss-copy fg-copy${frameClass(d.tier)}${chosen === c.id ? " on" : ""}`} disabled={!!why} style={{ "--tier": tierInfo(d.tier).color }} aria-pressed={chosen === c.id} onClick={() => onPick(c)}>
            <span class="ss-copy-art">
              <ItemArt def={c.def} finish={c} />
            </span>
            <span class="ss-copy-name">{itemName(c)}</span>
            <span class="ss-copy-line">{why ?? `${slotsUsed(c.etch)}/3 etched`}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The overwrite step: the full item's forged etchings, one to pick (the crate's own can't be); the count of the one replaced is lost. */
function Replace({ it, pick, onPick }: { it: Copy; pick: number; onPick: (i: number) => void }) {
  return (
    <div class="fg-replace">
      {it.etch.map((e, i) => (
        <button type="button" key={i} class={`fg-replace-row${pick === i ? " on" : ""}`} disabled={!!e.crate} aria-pressed={pick === i} onClick={() => onPick(i)}>
          <EtchRow e={e} />
          {e.crate && <span class="fg-replace-why">From its crate: this one stays.</span>}
        </button>
      ))}
    </div>
  );
}

// ---------------- (3) The sword comes down on the item; the etching named ----------------

/** The forging (FORGE_MS): the item on the anvil, the sword raised over it and down onto it (a clang, sparks, a flash in its color). */
function Forging({ it, tier }: { it: Copy; tier: EtchTier }) {
  const t = etchTier(tier);
  return (
    <div class={`fg-forge fg-forge-${tier}`} style={{ "--etch": t.color }} aria-label="Forging">
      <div class="fg-glow" />
      <div class="fg-rays">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ "--a": `${i * 30}deg` }} />)}</div>
      <div class="fg-anvil-wrap">
        <span class="fg-item">
          <ItemArt def={it.def} finish={it} />
        </span>
        <AnvilArt />
        <span class="fg-down">
          <SwordArt look={tier} cls={tier === "transcendent" ? "fg-shiny" : ""} />
        </span>
        <span class="fg-sparks fg-sparks-0">
          {Array.from({ length: 22 }, (_, i) => <i key={i} style={{ "--a": `${-178 + i * 8.3}deg`, "--r": `${70 + ((i * 37) % 70)}px` }} />)}
        </span>
        <span class="fg-flash" />
      </div>
    </div>
  );
}
function AnvilArt() {
  return (
    <svg class="fg-anvil" viewBox="0 0 120 64" aria-hidden="true">
      <path d="M6 8 H92 Q112 9 118 16 Q100 20 88 22 L80 30 H40 L30 22 Q14 20 6 14 Z" fill="#5f6873" stroke="#14161b" stroke-width="3" stroke-linejoin="round" />
      <path d="M9 9 H90" stroke="#a6b0bb" stroke-width="3" stroke-linecap="round" />
      <path d="M42 30 H78 L84 54 H36 Z" fill="#3f464f" stroke="#14161b" stroke-width="3" stroke-linejoin="round" />
      <path d="M26 54 H94 V62 H26 Z" fill="#2b3036" stroke="#14161b" stroke-width="3" stroke-linejoin="round" />
    </svg>
  );
}

/** The reveal: the crate's reveal card, its head the etching named ("GOLD · ROOKS TAKEN WITH A KNIGHT"), the item, the etching on it. */
function Reveal({ it, e, onDone }: { it: Copy; e: Etching; onDone: () => void }) {
  const tier = tierOf(e);
  const t = etchTier(tier);
  const special = tier === "platinum" || tier === "transcendent";
  return (
    <div class={`ff-window reveal-card fg-reveal${special ? " special" : ""}`} style={{ "--tier": t.color, "--etch": t.color }}>
      <span class={`reveal-tier${tier === "transcendent" ? " fg-prism" : ""}`}>{t.name.toUpperCase()} ETCHING</span>
      <span class="reveal-art fg-reveal-art">
        <ItemArt def={it.def} finish={it} />
      </span>
      <strong class="reveal-name fg-reveal-named">
        {t.name} · {etchName(e)}
      </strong>
      <div class="fg-reveal-etch">
        <EtchRow e={e} />
      </div>
      <span class="reveal-desc">
        {itemName(it)}. {e.kind === "grand" ? "It takes all three slots and counts from 0." : "Its count starts at 0 in your next online game."}
      </span>
      <div class="reveal-actions">
        <button type="button" class="ff-button small" onClick={onDone}>
          ▶ Done
        </button>
      </div>
    </div>
  );
}

const FORGE_MS = 2300;
/** The sword's strike (ms into the forging): the clang with it; the tier's sting as its light comes. */
const STRIKE_AT = 650;
const STING_AT = 1050;
const STING: Record<EtchTier, string> = { silver: "sting-rare", gold: "sting-legendary", platinum: "sting-mythic", transcendent: "transcendent" };

export type FlowStep = "sword" | "pick" | "replace" | "forging" | "reveal";

/**
 * The forge's flow, in Eric's order: the sword's moment (its own layer, the rank-up's), then the crate opening's layer: your items, the
 * overwrite on a full item, the forging and the etching named. `still`: the scenes' fixed step, item and time (no clock).
 */
export function ForgeFlow({ tier, onClose, still }: { tier: EtchTier; onClose: () => void; still?: { step: FlowStep; item?: string; at?: number } }) {
  const [step, setStep] = useState<FlowStep>(still?.step ?? "sword");
  const [chosen, setChosen] = useState<string | null>(still?.item ?? null);
  const [over, setOver] = useState(1);
  const it = MINE.find((c) => c.id === chosen) ?? MINE[0]!;
  const rolled = ROLL[tier];
  useEffect(() => {
    if (step !== "forging" || still) return;
    const strike = setTimeout(() => play("strangerClang"), STRIKE_AT);
    const stop = playCrateCues([{ at: STING_AT, sound: STING[tier] }], 0);
    const done = setTimeout(() => setStep("reveal"), FORGE_MS);
    return () => (clearTimeout(strike), clearTimeout(done), stop());
  }, [step]);
  if (step === "sword") return <SwordMoment tier={tier} onNext={() => setStep("pick")} still={still?.at} />;
  // (Full: two forged singles, or a forged Transcendent. A Transcendent onto a full item replaces every forged etching: no pick, a confirm.)
  const forged = it.etch.filter((e) => !e.crate);
  const full = forged.some((e) => e.kind === "grand") || forged.length >= 2;
  const t = etchTier(tier);
  const say: Partial<Record<FlowStep, ComponentChildren>> = {
    pick: (
      <>
        <strong>
          Your {t.name} Forge is ready. Which item should it go on?
        </strong>
      </>
    ),
    replace: (
      <>
        <strong>Your {itemName(it)} is full. Pick one to replace.</strong>
        <span>The one you replace and its count are gone for good.</span>
      </>
    ),
  };
  const body: JSX.Element =
    step === "pick" ? (
      <PickGrid chosen={chosen} onPick={(c) => setChosen(c.id)} />
    ) : step === "replace" ? (
      <Replace it={it} pick={over} onPick={setOver} />
    ) : step === "forging" ? (
      <Forging it={it} tier={tier} />
    ) : (
      <Reveal it={it} e={rolled} onDone={onClose} />
    );
  const actions =
    step === "pick" ? (
      <>
        <button type="button" class="ff-button small" disabled={!chosen} onClick={() => setStep(full ? "replace" : "forging")}>
          ▶ Forge
        </button>
        <button type="button" class="ff-button small" onClick={onClose}>
          ▶ Later
        </button>
      </>
    ) : step === "replace" ? (
      <>
        <button type="button" class="ff-button small" onClick={() => setStep("forging")}>
          ▶ Replace and forge
        </button>
        <button type="button" class="ff-button small" onClick={() => setStep("pick")}>
          ▶ Back
        </button>
      </>
    ) : null;
  const frozen = still?.at !== undefined ? { "--fz": `-${still.at}ms` } : undefined;
  return (
    <OpenLayer label="The forge">
      <div class={`fg-layer fg-step-${step}${frozen ? " fg-frozen" : ""}`} style={frozen} data-testid="forge-layer">
        <h2 class="ff-title fg-title">
          <span class="fg-title-sword">
            <SwordArt look={tier} cls={tier === "transcendent" ? "fg-shiny" : ""} />
          </span>
          {t.name} Forge
        </h2>
        {say[step] && (
          <p class="fg-say" role="status">
            {say[step]}
          </p>
        )}
        <div class="fg-body">{body}</div>
        {actions && <div class="fg-actions">{actions}</div>}
      </div>
    </OpenLayer>
  );
}

// ---------------- The item card with its etchings ----------------

function ItemCard({ it }: { it: Copy }) {
  const d = itemDef(it.def)!;
  const t = tierInfo(d.tier);
  return (
    <div class="locker-dialog-back">
      <div class="ff-window locker-dialog item-preview fg-item-card" role="dialog" aria-modal="true" style={{ "--tier": t.color }}>
        <span class={`item-preview-stage${frameClass(d.tier)}`} data-tier={d.tier}>
          <Avatar look={{ [d.slot]: it } as ItemLook} side={sideOfPawn("white")} ride outlined />
        </span>
        <strong>{itemName(it)}</strong>
        <span class="small item-preview-tier">
          {t.name} · {SLOT_NAMES[d.slot]}
        </span>
        <span class="small">{finishLine(it)}</span>
        <EtchPlate list={it.etch} />
        <div class="locker-dialog-actions">
          <button type="button" class="ff-button small">
            ▶ Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------- The end page's line and its popup ----------------

/** The scenes' switch for the end page's line (EndScreen's quest box reads it); "open": its popup open. */
let endLine: boolean | "open" = false;
export const setForgeEndLine = (on: boolean | "open") => (endLine = on);

/** What this game added, by worn item: the crown's rook captures and pawns taken with a knight; the Moon ride's pawns and its Queen's Guard. */
const GAME: { it: Copy; plus: (number | readonly [number, number, number])[] }[] = [
  { it: MINE[0]!, plus: [2, 1, 0] },
  { it: MINE[1]!, plus: [3, [1, 14, 2]] },
];

/** The popup: every worn item with its etchings, each count with this game's +N. */
export function ScoresheetsPopup({ onClose }: { onClose: () => void }) {
  return (
    <div class="locker-dialog-back fg-pop-back" onClick={onClose}>
      <div class="ff-window locker-dialog fg-pop" role="dialog" aria-modal="true" aria-label="Item scoresheets" onClick={(e) => e.stopPropagation()}>
        <h2 class="ff-title fg-pop-title">Item scoresheets</h2>
        <div class="fg-pop-list">
          {GAME.map(({ it, plus }) => (
            <section key={it.id} class="fg-pop-item">
              <span class="fg-pop-art" style={{ "--tier": tierInfo(itemDef(it.def)!.tier).color }}>
                <ItemArt def={it.def} finish={it} />
              </span>
              <div class="fg-pop-rows">
                <strong class="fg-pop-name">
                  {itemName(it)} <span class={`fg-slots${slotsUsed(it.etch) > 3 ? " over" : ""}`}>{slotsUsed(it.etch)}/3</span>
                </strong>
                {it.etch.map((e, i) => (
                  <EtchRow key={i} e={e} plus={plus[i]} />
                ))}
              </div>
            </section>
          ))}
        </div>
        <div class="locker-dialog-actions">
          <button type="button" class="ff-button small" onClick={onClose}>
            ▶ Close
          </button>
        </div>
      </div>
    </div>
  );
}

/** The end page's one small line, at the foot of the quest box; it opens the popup. Shown only when a worn item has etchings. */
export function ForgeEndLineView() {
  const [on] = useState(endLine);
  const [open, setOpen] = useState(endLine === "open");
  if (!on) return null;
  return (
    <>
      <button type="button" class="fg-end-line" data-testid="forge-end-line" onClick={() => setOpen(true)}>
        Item scoresheets <span aria-hidden="true">›</span>
      </button>
      {open && <ScoresheetsPopup onClose={() => setOpen(false)} />}
    </>
  );
}

// ---------------- The 1 v 1: the pop by a name and the tap on a pawn ----------------

/** The scenes' switch for the 1 v 1's pop (DuelStrip reads it): which side shows it, and whether a pawn's tap card is open. */
let duel: { pop: "w" | "b" | null; tap: "w" | "b" | null } = { pop: null, tap: null };
export const setForgeDuel = (d: typeof duel) => (duel = d);

/** A player's crate etching in the scene's game: yours, the crown's Rook captures; theirs, a Moon ride's Pawns taken. */
const CRATE_OF: Record<"w" | "b", { it: Copy; e: Etching }> = {
  w: { it: MINE[0]!, e: MINE[0]!.etch[0]! },
  b: { it: MINE[1]!, e: MINE[1]!.etch[0]! },
};
const popWords = (e: Etching) => `${etchName(e).toUpperCase()} ${fmt(e.kind === "grand" ? e.caps : e.count)}`;

/**
 * The pop: a small line in the player's strip, beside their clock, that fades in, holds a few seconds and fades (never over the board).
 * Both players see it. Off with Focus mode. The scene's: "ROOK CAPTURES 1,236" in your strip, held (`fg-held`).
 */
export function EtchPop({ side }: { side: "w" | "b" }) {
  if (duel.pop !== side) return null;
  const { e } = CRATE_OF[side];
  const shown: Etching = e.kind !== "grand" ? { ...e, count: e.count + 1 } : e;
  return (
    <span class="fg-duel-pop fg-held" style={{ "--etch": etchTier(tierOf(e)).color }} role="status">
      <TierGem tier={tierOf(e)} size={10} />
      {popWords(shown)}
    </span>
  );
}

/** A player's pawn's tap: a small card by their strip with the item that carries their crate etching and its count. */
export function EtchTapCard({ side }: { side: "w" | "b" }) {
  if (duel.tap !== side) return null;
  const { it, e } = CRATE_OF[side];
  return (
    <div class="fg-tap" role="dialog" aria-label="Etching">
      <span class="fg-tap-art" style={{ "--tier": tierInfo(itemDef(it.def)!.tier).color }}>
        <ItemArt def={it.def} finish={it} />
      </span>
      <span class="fg-tap-text">
        <strong>{itemName(it)}</strong>
        <EtchRow e={e} />
      </span>
    </div>
  );
}

// ---------------- The "Item Forger" quest (Play 5 games), its rewards and the Forge Crate ----------------

/** Its rewards (Eric, Dec 16 late: no coins, so a script can't farm them): +250 XP, a Forge and the Forge Crate. */
const FIRST = { xp: 250 } as const;
/** The Forge Crate's picture (a stand-in: the Mythic Crate's art). */
const ForgeCrateArt = () => <MythicCrateArt />;
/** A new account's sample dailies and weekly, drawn by the real quests card's rows. */
const SAMPLE_QUESTS: readonly QuestView[] = [
  { id: "warm-up", period: "daily", name: "Warm Up", goal: "Finish 3 games", progress: 2, target: 3, icon: { kind: "board", piece: "pawn" }, reward: { xp: 300 }, canReroll: true },
  { id: "winner", period: "daily", name: "Winner", goal: "Win 2 online games", progress: 1, target: 2, icon: { kind: "board", piece: "rook" }, reward: { xp: 300, crates: 1 }, canReroll: true },
  { id: "regular", period: "weekly", name: "Regular", goal: "Complete 10 games", progress: 3, target: 10, icon: { kind: "board", piece: "knight" }, reward: { xp: 1500, crates: 1, keys: 1 }, canReroll: false },
];
const NEW_STREAK: StreakView = { days: 1, today: true, forgivenRecently: false, savedYesterday: false, week: 1, played: 1, todayCell: 1, best: 1 };

/**
 * The quests card as a new account sees it (QuestsOverlay's card and rows): "Item Forger" first among the dailies, 3 of 5, with its
 * rewards; then the day's two dailies and the weekly. It stays until it's done; it can't be rerolled (its button greyed in place).
 */
function FirstQuestCard() {
  const at = 3;
  return (
    <div class="qo-back">
      <div class="qo-card qo-quests" role="dialog" aria-modal="true" aria-labelledby="fg-first-title">
        <span class="qo-crest" aria-hidden="true">
          <img class="qo-crest-img" src="/icons/icon.svg" alt="" />
        </span>
        <header class="qo-head">
          <h2 id="fg-first-title" class="qo-title">
            Daily Quests
          </h2>
          <span class="qo-when">New quests in 12h</span>
        </header>
        <StreakTrack streak={NEW_STREAK} onAbout={() => undefined} />
        <ul class="qo-rows">
          <li class="qo-row fg-forger" data-quest="item-forger">
            <span class="qo-pic fg-forger-pic">
              <SwordArt look="dull" />
            </span>
            <div class="qo-text">
              <div class="qo-name-line">
                <strong class="qo-name">Item Forger</strong>
                <button type="button" class="qo-reroll" disabled aria-label="Reroll (this quest can't be swapped)" title="This quest can't be swapped">
                  <RerollGlyph />
                </button>
              </div>
              <span class="qo-goal">Play 5 games</span>
              <div class="qo-progress">
                <span class="qo-bar" role="progressbar" aria-label="Item Forger progress" aria-valuemin={0} aria-valuemax={5} aria-valuenow={at}>
                  <span class="qo-fill" style={{ transform: `scaleX(${at / 5})` }} />
                </span>
                <span class="qo-count">{at}/5</span>
              </div>
            </div>
            <FirstRewards />
          </li>
          {SAMPLE_QUESTS.filter((q) => q.period === "daily").map((q) => (
            <QuestRow key={q.id} q={q} onReroll={() => undefined} />
          ))}
        </ul>
        <div class="qo-label">
          <span>Weekly</span>
          <span class="qo-label-when">Resets in 4d</span>
        </div>
        <ul class="qo-rows">
          {SAMPLE_QUESTS.filter((q) => q.period === "weekly").map((q) => (
            <QuestRow key={q.id} q={q} onReroll={() => undefined} />
          ))}
        </ul>
        <button type="button" class="fd-btn primary qo-ok">
          Got it
        </button>
      </div>
    </div>
  );
}
/** The reroll's two arrows (QuestsOverlay's). */
const RerollGlyph = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8" />
    <path d="M4 3v5h5" />
    <path d="M4 13a8 8 0 0 0 14.3 4.9L20 16" />
    <path d="M20 21v-5h-5" />
  </svg>
);
/** Its rewards, drawn as a quest's: the XP in gold, then the Forge and the Forge Crate with their pictures. */
function FirstRewards() {
  return (
    <div class="qo-reward" aria-label={`Reward: ${FIRST.xp} XP, a Forge, a Forge Crate`}>
      <span class="qo-reward-tag" aria-hidden="true">
        Reward
      </span>
      <span class="qo-xp" aria-hidden="true">
        +{FIRST.xp} XP
      </span>
      <span class="qo-things" aria-hidden="true">
        <span class="qo-thing fg-thing-sword">
          <SwordArt look="dull" />
          <small>Forge</small>
        </span>
        <span class="qo-thing">
          <ForgeCrateArt />
          <small>Forge Crate</small>
        </span>
      </span>
    </div>
  );
}
/** The pop-up as it finishes: what you got, where to take your Forge, and "Go there". */
function FirstQuestDone() {
  return (
    <div class="locker-dialog-back">
      <div class="ff-window locker-dialog fg-first-done" role="dialog" aria-modal="true" aria-label="Item Forger done">
        <h2 class="ff-title">Quest complete!</h2>
        <p class="fg-first-line">Item Forger: you played 5 games. Here's what you got:</p>
        <ul class="fg-first-list">
          <li>
            <span class="fg-first-pic fg-first-xp">XP</span>
            <span>+{FIRST.xp} XP</span>
          </li>
          <li>
            <span class="fg-first-pic">
              <SwordArt look="dull" />
            </span>
            <span>A Forge</span>
          </li>
          <li>
            <span class="fg-first-pic">
              <ForgeCrateArt />
            </span>
            <span>A Forge Crate</span>
          </li>
        </ul>
        <p class="fg-first-go">Take your Forge to the blacksmith in the town shop.</p>
        <div class="locker-dialog-actions">
          <button type="button" class="ff-button small">
            ▶ Go there
          </button>
          <button type="button" class="ff-button small">
            ▶ Later
          </button>
        </div>
      </div>
    </div>
  );
}
/** The Forge Crate's reveal: no spin, the one item straight in the crate's reveal card, "Not tradeable" under it. */
function StarterReveal() {
  const it = MINE[3]!;
  const t = tierInfo(itemDef(it.def)!.tier);
  return (
    <div class="fg-starter">
      <div class="ff-window reveal-card special" style={{ "--tier": t.color }}>
        <span class="reveal-tier">{t.name}</span>
        <span class="reveal-art">
          <ItemArt def={it.def} finish={it} />
        </span>
        <strong class="reveal-name">{itemName(it)}</strong>
        <span class="reveal-finish">{finishLine(it)}</span>
        <NotTradeable />
        <span class="reveal-desc">From your Forge Crate. You can forge it at the blacksmith.</span>
        <div class="reveal-actions">
          <button type="button" class="ff-button small">
            ▶ Wear
          </button>
          <button type="button" class="ff-button small">
            ▶ Done
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------- Scenes ----------------

/** Scene: the item card over the Locker: "three" (a crate etching and 2 forged) or "four" (a crate etching and a Transcendent: 4/3). */
export function ForgeCardScene({ which }: { which: "three" | "four" }) {
  return (
    <ShopShell area="locker">
      <div class="locker" />
      <ItemCard it={which === "four" ? MINE[1]! : MINE[0]!} />
    </ShopShell>
  );
}
/** Scene: the forge's flow at a step, a tier and a time (over the Shop, as it would be over the room). */
export function ForgeFlowScene({ step, tier = "gold", item, at }: { step: FlowStep; tier?: EtchTier; item?: string; at?: number }) {
  return (
    <ShopShell area="shop">
      <span />
      <ForgeFlow tier={tier} onClose={() => undefined} still={{ step, item: item ?? (step === "pick" ? "f4" : "f1"), ...(at !== undefined ? { at } : {}) }} />
    </ShopShell>
  );
}
/** Scene: the quests card with "Item Forger" 3 of 5 among the dailies, or its finish pop-up; or the Forge Crate's reveal. */
export function FirstQuestScene({ which }: { which: "list" | "done" | "crate" }) {
  return which === "list" ? <FirstQuestCard /> : which === "done" ? <FirstQuestDone /> : <StarterReveal />;
}

// ---------------- The sword designs, for Eric to pick from ----------------

const LOOKS: readonly SwordLook[] = ["dull", "silver", "gold", "platinum", "transcendent"];
const LOOK_NAMES: Record<SwordLook, string> = { dull: "Before (dull)", silver: "Silver", gold: "Gold", platinum: "Platinum", transcendent: "Transcendent" };
const DESIGN_NAMES: Record<SwordDesign, string> = { rook: "A. Rook's Guard", knight: "B. Knight's Hilt", queen: "C. Checkered Blade" };
const DESIGN_NOTES: Record<SwordDesign, string> = {
  rook: "A crossguard built like a rook's battlements, a tower collar with a gem, a wrapped grip, and a wheel pommel with the king's cross.",
  knight: "One arm of the guard rises into a knight's head (like a dragon-hilt sword), the other curls down; a wrapped grip and a crown pommel.",
  queen: "A plain, heavy guard with a gem, a wrapped grip, the king's crown upside down for the pommel, and a checkerboard down the blade that fades toward the point.",
};
/** Scene: one design's sheet (dull, Silver, Gold, Platinum, Transcendent at the size the forge shows them, and a big Gold close-up), or the three Gold ones side by side. */
export function SwordSheet({ design }: { design: SwordDesign | "compare" }) {
  if (design === "compare")
    return (
      <div class="ff-window fg-sheet">
        <h2 class="ff-title">The three designs in Gold</h2>
        <p class="fg-sheet-note">Each at twice the size the forge shows it, and at its real size beside it.</p>
        <div class="fg-sheet-row">
          {(["rook", "knight", "queen"] as const).map((d) => (
            <figure key={d}>
              <div class="fg-sheet-row" style={{ gap: "14px" }}>
                <span class="fg-sword-box fg-mid">
                  <SwordArt look="gold" design={d} />
                </span>
                <span class="fg-sword-box">
                  <SwordArt look="gold" design={d} />
                </span>
              </div>
              <figcaption>{DESIGN_NAMES[d]}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    );
  return (
    <div class="ff-window fg-sheet">
      <h2 class="ff-title">{DESIGN_NAMES[design]}</h2>
      <p class="fg-sheet-note">{DESIGN_NOTES[design]}</p>
      <div class="fg-sheet-row">
        <figure>
          <span class="fg-sword-box fg-big">
            <SwordArt look="gold" design={design} />
          </span>
          <figcaption>Gold, close up</figcaption>
        </figure>
        {LOOKS.map((l) => (
          <figure key={l}>
            <span class="fg-sword-box">
              <SwordArt look={l} design={design} cls={l === "transcendent" ? "fg-shiny" : ""} />
            </span>
            <figcaption>{LOOK_NAMES[l]}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
