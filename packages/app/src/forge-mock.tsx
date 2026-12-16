/**
 * MOCKUP ONLY (branch claude/forge-mockup, Dec 16): the walrus's Forge and etchings, Eric's design of Dec 16 night (notes/briefs/
 * item-trackers.md, "THE DESIGN NOW"). Nothing here is real: no server, no stored data, made-up copies and counts. Built on the
 * Scoresheet mockup (scoresheet-mock.tsx: its stat marks, its Locker shell) and drawn with the game's own windows, item art and crate
 * reveal card, so Eric sees them as they would look.
 * - The walrus's card in the town shop (shops.ts TOWN_SHOP.aside, board-cards.tsx `aside`): one buy, the odds, then the forge's layer:
 *   your items (only the forgeable lit), the overwrite step on a full item, the forge moment and the reveal.
 * - The item card with its etchings (3 slots; "4/3" with a crate etching and a Transcendent), the end page's one line and its popup,
 *   and the 1 v 1's pop by a player's name and the tap on a player's pawn.
 * The scenes (scenes.ts `forge-*`) open each; scripts/forge-mockup.mjs takes the stills.
 */
import type { ComponentChildren, JSX } from "preact";
import { useEffect, useState } from "preact/hooks";
import { frameClass, itemDef, itemName, sideOfPawn, tierInfo, SLOT_NAMES, type ItemInstance, type ItemLook } from "@chessroyale/core";
import { Avatar, ItemArt } from "./components/Items.tsx";
import { Coin } from "./components/Coin.tsx";
import { colorName, finishLine } from "./screens/Crates.tsx";
import { OpenLayer } from "./crate-open/CrateOpenStage.tsx";
import { play, playCrateCues } from "./sound.ts";
import { ShopShell, StatMark, type StatId } from "./scoresheet-mock.tsx";
import "./forge-mock.css";
import wq from "./board/pieces/hunchess/wq.svg?url";
import wr from "./board/pieces/hunchess/wr.svg?url";
import wn from "./board/pieces/hunchess/wn.svg?url";
import wb from "./board/pieces/hunchess/wb.svg?url";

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

/** The singles, by tier (one stat each). */
const SINGLE: Record<Exclude<EtchTier, "transcendent">, { id: StatId; name: string }[]> = {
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
/** The four Transcendent etchings: one per piece, three counts each (its captures, its moves, the checks it gave). */
export const GRAND = [
  { id: "queens-guard", name: "Queen's Guard", piece: wq, of: "queen" },
  { id: "rooks-rampart", name: "Rook's Rampart", piece: wr, of: "rook" },
  { id: "knight-errant", name: "Knight Errant", piece: wn, of: "knight" },
  { id: "bishops-mitre", name: "Bishop's Mitre", piece: wb, of: "bishop" },
] as const;
type GrandId = (typeof GRAND)[number]["id"];

/** One etching on a copy: a single (its stat and count) or a Transcendent (its three counts); from the crate (the item's own) or forged. */
export type Etching =
  | { kind: "single"; tier: Exclude<EtchTier, "transcendent">; stat: StatId; count: number; crate?: boolean }
  | { kind: "grand"; id: GrandId; caps: number; moves: number; checks: number; crate?: boolean };
const singleName = (e: Extract<Etching, { kind: "single" }>) => SINGLE[e.tier].find((s) => s.id === e.stat)!.name;
const grand = (id: GrandId) => GRAND.find((g) => g.id === id)!;
const tierOf = (e: Etching): EtchTier => (e.kind === "grand" ? "transcendent" : e.tier);
const fmt = (n: number) => n.toLocaleString("en-US");
/** Slots an etching takes: a Transcendent forged takes all three; a crate etching takes none (it's the item's own and goes past the limit). */
export const slotsUsed = (list: readonly Etching[]) => list.reduce((n, e) => n + (e.crate ? 0 : e.kind === "grand" ? 3 : 1), 0) + (list.some((e) => e.crate) ? 1 : 0);

/** The tier's little cut gem (its color; Transcendent's a prism). */
export function TierGem({ tier, size = 12 }: { tier: EtchTier; size?: number }) {
  return <span class={`fg-gem fg-gem-${tier}`} style={{ "--gem": etchTier(tier).color, width: `${size}px`, height: `${size}px` }} aria-hidden="true" />;
}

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
      <StatMark id={e.stat} />
      <span class="fg-row-name">{singleName(e)}</span>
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

type Copy = ItemInstance & { etch: Etching[] };
const copy = (id: string, def: string, color: string, blemish: number, seed: number, etch: Etching[] = []): Copy => ({ id, def, color, blemish, seed, etch });
/** Your items: the forgeable ones (Legendary, Mythic, riders) and the rest, greyed in the pick. */
const MINE: Copy[] = [
  copy("f1", "fire-ice-crown", "pearl", 8, 11, [
    { kind: "single", tier: "gold", stat: "by-rook", count: 1235, crate: true },
    { kind: "single", tier: "silver", stat: "knights", count: 412 },
    { kind: "single", tier: "platinum", stat: "en-passant", count: 9 },
  ]),
  copy("f2", "moon-ride", "galaxy", 12, 4, [
    { kind: "single", tier: "silver", stat: "pawns", count: 2087, crate: true },
    { kind: "grand", id: "queens-guard", caps: 318, moves: 4102, checks: 655 },
  ]),
  copy("f3", "tommy-gun", "midnight", 33, 7, [{ kind: "single", tier: "silver", stat: "wins", count: 57 }]),
  copy("f4", "pirate-hat", "red", 41, 8),
  copy("f5", "candy-cane", "cobalt", 17, 12),
  copy("f6", "santa-hat", "red", 11, 16),
  copy("f7", "ski-goggles", "oceanic", 52, 15),
  copy("f8", "antlers", "sage", 31, 17),
  copy("f9", "scarf", "yellow", 45, 18),
  copy("f10", "party-hat", "emerald", 66, 19),
];
const forgeable = (c: Copy) => {
  const d = itemDef(c.def)!;
  return d.tier === "legendary" || d.tier === "mythic" || d.slot === "ride";
};
/** What the scenes' Forge gives: a Gold "Queens taken" (and the Transcendent for its own scene). */
const ROLLED: Etching = { kind: "single", tier: "gold", stat: "queens", count: 0 };
const ROLLED_GRAND: Etching = { kind: "grand", id: "rooks-rampart", caps: 0, moves: 0, checks: 0 };

// ---------------- The walrus's card: one buy and its odds ----------------

/** The odds, as every paid random reward shows them (the crates' panels): each tier's gem, name and chance. */
function Odds() {
  return (
    <ul class="fg-odds" aria-label="Odds">
      {ETCH_TIERS.map((t) => (
        <li key={t.id} style={{ "--etch": t.color }}>
          <TierGem tier={t.id} />
          <span class={t.id === "transcendent" ? "fg-prism" : ""}>{t.name}</span>
          <b>{t.odds}%</b>
        </li>
      ))}
    </ul>
  );
}

/**
 * The walrus's card (his tap, in the room): its head "Forge" is the room's (the card's title); his line, the one buy and the odds. Buying
 * opens the forge's layer over everything (`ForgeLayer`), your items first.
 */
export function ForgeCard({ coins = 1240, onClose }: { coins?: number; onClose?: () => void }) {
  const [open, setOpen] = useState<null | FlowStep>(null);
  return (
    <div class="fg-card" data-testid="forge-card">
      <p class="fg-card-say">Pick an item and I'll etch a scoresheet onto it. What you get is up to the fire.</p>
      <button type="button" class="town-btn primary fg-buy" disabled={coins < FORGE_PRICE} onClick={() => setOpen("pick")}>
        Forge <Coin size={18} /> {FORGE_PRICE}
      </button>
      <Odds />
      <p class="fg-card-note">Only Legendary and Mythic items and riders can be forged. Your coins: {fmt(coins)}.</p>
      {open && <ForgeLayer start={open} onClose={() => (setOpen(null), onClose?.())} />}
    </div>
  );
}

// ---------------- The forge's layer: your items, the overwrite, the forge moment, the reveal ----------------

export type FlowStep = "pick" | "replace" | "forging" | "reveal" | "reveal-grand";

function PickGrid({ chosen, onPick }: { chosen: string | null; onPick: (c: Copy) => void }) {
  return (
    <div class="fg-pick-grid">
      {MINE.map((c) => {
        const d = itemDef(c.def)!;
        const ok = forgeable(c);
        const used = slotsUsed(c.etch);
        return (
          <button type="button" key={c.id} class={`ss-copy fg-copy${frameClass(d.tier)}${chosen === c.id ? " on" : ""}`} disabled={!ok} style={{ "--tier": tierInfo(d.tier).color }} aria-pressed={chosen === c.id} onClick={() => onPick(c)}>
            <span class="ss-copy-art">
              <ItemArt def={c.def} finish={c} />
            </span>
            <span class="ss-copy-name">{itemName(c)}</span>
            <span class="ss-copy-line">{ok ? `${used}/3 etched` : "Can't be forged"}</span>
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

/** The forge moment: the item on the anvil, three hammer strikes with sparks and a glow in the tier's color, then its light. */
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
        <span class="fg-hammer">
          <HammerArt />
        </span>
        {[0, 1, 2].map((s) => (
          <span key={s} class={`fg-sparks fg-sparks-${s}`}>
            {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ "--a": `${-170 + i * 12 + (s * 7) % 11}deg`, "--r": `${60 + ((i * 37 + s * 13) % 50)}px` }} />)}
          </span>
        ))}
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
function HammerArt() {
  return (
    <svg viewBox="0 0 60 90" aria-hidden="true">
      <rect x="26" y="22" width="8" height="64" rx="3" fill="#b07a43" stroke="#2a1a14" stroke-width="3" />
      <rect x="6" y="4" width="48" height="22" rx="4" fill="#9ba4ae" stroke="#2a1a14" stroke-width="3" />
      <path d="M10 9 H50" stroke="#e1e6eb" stroke-width="3" stroke-linecap="round" />
    </svg>
  );
}

/** The reveal: the crate's reveal card (its look and pop-in), its head the etching's tier, the item, the new etching on it. */
function Reveal({ it, e, onDone, onAgain }: { it: Copy; e: Etching; onDone: () => void; onAgain: () => void }) {
  const tier = tierOf(e);
  const t = etchTier(tier);
  const special = tier === "platinum" || tier === "transcendent";
  return (
    <div class={`ff-window reveal-card fg-reveal${special ? " special" : ""}`} style={{ "--tier": t.color, "--etch": t.color }}>
      <span class={`reveal-tier${tier === "transcendent" ? " fg-prism" : ""}`}>{t.name.toUpperCase()} ETCHING</span>
      <span class="reveal-art fg-reveal-art">
        <ItemArt def={it.def} finish={it} />
      </span>
      <strong class="reveal-name">{itemName(it)}</strong>
      <div class="fg-reveal-etch">
        <EtchRow e={e} />
      </div>
      <span class="reveal-desc">{e.kind === "grand" ? "It takes all three slots and counts from 0." : "Its count starts at 0 in your next online game."}</span>
      <div class="reveal-actions">
        <button type="button" class="ff-button small" onClick={onAgain}>
          ▶ Forge another
        </button>
        <button type="button" class="ff-button small" onClick={onDone}>
          ▶ Done
        </button>
      </div>
    </div>
  );
}

const FORGE_MS = 2900;
/** The hammer's three strikes (ms into the forge moment): the clang with each; the tier's sting as its light comes. */
const STRIKES = [420, 1020, 1620] as const;
const STING_AT = 2150;
const STING: Record<EtchTier, string> = { silver: "sting-rare", gold: "sting-legendary", platinum: "sting-mythic", transcendent: "transcendent" };

/**
 * The forge's layer (the crate opening's own: the whole phone, a computer's middle column), from a step: your items, the overwrite on a
 * full item, the forge moment (FORGE_MS) and the reveal. `still`: the scenes' fixed step and time (no clock).
 */
export function ForgeLayer({ start, onClose, still }: { start: FlowStep; onClose: () => void; still?: { item?: string; at?: number } }) {
  const [step, setStep] = useState<FlowStep>(start);
  const [chosen, setChosen] = useState<string | null>(still?.item ?? (start === "pick" ? null : "f1"));
  const [over, setOver] = useState(1);
  const it = MINE.find((c) => c.id === chosen) ?? MINE[0]!;
  const rolled = step === "reveal-grand" || (still?.item === "f2" && step !== "reveal") ? ROLLED_GRAND : ROLLED;
  const tier = tierOf(rolled);
  useEffect(() => {
    if (step !== "forging" || still) return;
    const ts = STRIKES.map((at) => setTimeout(() => play("strangerClang"), at));
    const stop = playCrateCues([{ at: STING_AT, sound: STING[tier] }], 0);
    const done = setTimeout(() => setStep("reveal"), FORGE_MS);
    return () => (ts.forEach(clearTimeout), clearTimeout(done), stop());
  }, [step]);
  const full = slotsUsed(it.etch.filter((e) => !e.crate)) >= 2 || it.etch.some((e) => e.kind === "grand" && !e.crate);
  const say: Partial<Record<FlowStep, ComponentChildren>> = {
    pick: "Which item should I forge?",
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
      <Reveal it={it} e={rolled} onDone={onClose} onAgain={() => (setStep("pick"), setChosen(null))} />
    );
  const actions =
    step === "pick" ? (
      <>
        <button type="button" class="ff-button small" disabled={!chosen} onClick={() => setStep(full ? "replace" : "forging")}>
          ▶ Forge
        </button>
        <button type="button" class="ff-button small" onClick={onClose}>
          ▶ Cancel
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
        <h2 class="ff-title fg-title">Forge</h2>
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

/** The scenes' switch for the end page's line (EndScreen's quest box reads it). */
let endLine: boolean | "open" = false;
export const setForgeEndLine = (on: boolean | "open") => (endLine = on);

/** What this game added, by worn item: the crown's rook captures and knights; the Moon ride's pawns and its Queen's Guard. */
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
const popWords = (e: Etching) => (e.kind === "grand" ? `${grand(e.id).name.toUpperCase()} ${fmt(e.caps)}` : `${singleName(e).toUpperCase()} ${fmt(e.count)}`);

/**
 * The pop: a small line in the player's strip, over the space between their name and their clock, that fades in, holds a few seconds and
 * fades (never over the board). Both players see it. Off with Focus mode. The scene's: "ROOK CAPTURES 1,236" in your strip.
 */
export function EtchPop({ side }: { side: "w" | "b" }) {
  if (duel.pop !== side) return null;
  const { e } = CRATE_OF[side];
  const shown: Etching = e.kind === "single" ? { ...e, count: e.count + 1 } : e;
  return (
    <span class="fg-duel-pop" style={{ "--etch": etchTier(tierOf(e)).color }} role="status">
      <TierGem tier={tierOf(e)} size={10} />
      {popWords(shown)}
    </span>
  );
}

/** A player's pawn's tap: a small card under their strip with the item that carries their crate etching and its count. */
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
/** Scene: the forge's layer at a step (over the Shop, as it would be over the room). */
export function ForgeFlowScene({ step, at }: { step: FlowStep; at?: number }) {
  return (
    <ShopShell area="shop">
      <span />
      <ForgeLayer start={step} onClose={() => undefined} still={{ item: step === "pick" ? "f4" : step === "reveal-grand" ? "f2" : "f1", ...(at !== undefined ? { at } : {}) }} />
    </ShopShell>
  );
}
/** Scene: the walrus's card alone, as the room shows it (its title the room's), over a stand-in of the room's floor. */
export function ForgeBuyScene() {
  return (
    <div class="fg-buy-scene">
      <div class="town-card town-mid fg-buy-card" role="dialog" aria-label="Forge">
        <h2>Forge</h2>
        <ForgeCard />
      </div>
    </div>
  );
}
