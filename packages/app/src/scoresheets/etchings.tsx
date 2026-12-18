/**
 * Scoresheets' shared pieces (Dec 17; docs/areas/scoresheets.md; the approved mockups, branches claude/scoresheet-mockup and
 * claude/forge-mockup): an etching's tier gem, its mark (the game's own pieces, a bit of notation or a glyph), its row (the gem, the mark,
 * its name and its count; a Transcendent's three counts under its name), the item card's Scoresheet plate ("SCORESHEET 3/3" over the rows,
 * the crate's one marked "In game") and the tile's corner mark. The Locker, profiles, trades, the end page, the crate's reveal and the
 * Forge all draw these.
 */
import { CRATE_SLOT, ETCH_TIER_NAMES, TRACKERS, etchingDef, slotsUsed, type EtchCounts, type EtchStat, type EtchTier, type Mover, type Taken } from "@chessroyale/core";
import type { EtchingView } from "../account.ts";
import { Glyph } from "../components/Glyph.tsx";
import "./scoresheets.css";
import wp from "../board/pieces/hunchess/wp.svg?url";
import wn from "../board/pieces/hunchess/wn.svg?url";
import wb from "../board/pieces/hunchess/wb.svg?url";
import wr from "../board/pieces/hunchess/wr.svg?url";
import wq from "../board/pieces/hunchess/wq.svg?url";
import wk from "../board/pieces/hunchess/wk.svg?url";
import bp from "../board/pieces/hunchess/bp.svg?url";
import bn from "../board/pieces/hunchess/bn.svg?url";
import bb from "../board/pieces/hunchess/bb.svg?url";
import br from "../board/pieces/hunchess/br.svg?url";
import bq from "../board/pieces/hunchess/bq.svg?url";

/** Each tier's color (its gem, its sword, its light). */
export const TIER_COLOR: Record<EtchTier, string> = { silver: "#c9d1db", gold: "#f2c75a", platinum: "#9fe8e1", transcendent: "#c4b5fd" };

/** A piece taken is drawn dark; the piece that took, light (with "×"). */
const TAKEN_IMG: Record<Taken, string> = { pawn: bp, knight: bn, bishop: bb, rook: br, queen: bq };
const MOVER_IMG: Record<Mover, string> = { pawn: wp, knight: wn, bishop: wb, rook: wr, queen: wq, king: wk };

const fmt = (n: number) => n.toLocaleString("en-US");

/** The tier's little cut gem (its color; Transcendent's a prism). */
export function TierGem({ tier, size = 12 }: { tier: EtchTier; size?: number }) {
  return <span class={`ss-gem ss-gem-${tier}`} style={{ "--gem": TIER_COLOR[tier], width: `${size}px`, height: `${size}px` }} aria-hidden="true" />;
}

/** An etching's mark: the game's own pieces (a dark piece taken; a light piece with "×" that took), a bit of notation, or a glyph. */
export function EtchMark({ stat }: { stat: EtchStat }) {
  const img = (src: string) => <img src={src} alt="" draggable={false} />;
  const x = <b class="ss-x">×</b>;
  const body =
    stat.kind === "taken" ? (
      stat.piece === "any" ? (
        [img(bp), img(bn), img(br)]
      ) : (
        img(TAKEN_IMG[stat.piece])
      )
    ) : stat.kind === "by" ? (
      <>
        {img(MOVER_IMG[stat.piece])}
        {x}
      </>
    ) : stat.kind === "takenWith" ? (
      <>
        {img(MOVER_IMG[stat.by])}
        {x}
        {img(TAKEN_IMG[stat.taken])}
      </>
    ) : stat.kind === "wins" ? (
      <Glyph id="medal" />
    ) : stat.kind === "bosses" ? (
      <Glyph id="skull" />
    ) : stat.kind === "mates" ? (
      <b class="ss-text">#</b>
    ) : stat.kind === "enPassant" ? (
      <b class="ss-text">e.p.</b>
    ) : stat.kind === "promotions" || stat.kind === "underpromotions" ? (
      <>
        <b>=</b>
        {img(stat.kind === "promotions" ? wq : wn)}
      </>
    ) : (
      img(MOVER_IMG[stat.piece])
    );
  return (
    <span class={`ss-mark${stat.kind === "taken" && stat.piece === "any" ? " ss-many" : ""}`} aria-hidden="true">
      {body}
    </span>
  );
}

/** A copy's etchings with what a game added to each (the end page's +N), by the etching's own id. */
export type EtchPlus = Readonly<Record<string, EtchCounts>>;

/**
 * An etching's row: its tier's gem, its mark, its name and its count (a Transcendent: its name, then its three counts under it), with
 * "In game" on the crate's own (the one other players see in a game). `plus`: what this game added (the end page's popup).
 */
export function EtchRow({ e, plus }: { e: Pick<EtchingView, "etching" | "tier" | "slot" | "count" | "moves" | "checks">; plus?: EtchCounts }) {
  const def = etchingDef(e.etching);
  const name = def?.name ?? "Etching";
  const own = e.slot === CRATE_SLOT;
  const add = (n: number | undefined) => (n ? <i class="ss-plus">+{fmt(n)}</i> : null);
  if (def?.stat.kind === "grand") {
    return (
      <div class="ss-row ss-row-grand" style={{ "--etch": TIER_COLOR[e.tier] }} data-testid="etch-row">
        <TierGem tier={e.tier} />
        <EtchMark stat={def.stat} />
        <span class="ss-row-name ss-prism">{name}</span>
        {own && <span class="ss-own">In game</span>}
        <span class="ss-grand-counts">
          <span>
            <b>{fmt(e.count)}</b> captures{add(plus?.count)}
          </span>
          <span>
            <b>{fmt(e.moves)}</b> moves{add(plus?.moves)}
          </span>
          <span>
            <b>{fmt(e.checks)}</b> checks{add(plus?.checks)}
          </span>
        </span>
      </div>
    );
  }
  return (
    <div class="ss-row" style={{ "--etch": TIER_COLOR[e.tier] }} data-testid="etch-row">
      <TierGem tier={e.tier} />
      {def && <EtchMark stat={def.stat} />}
      <span class="ss-row-name">{name}</span>
      {own && <span class="ss-own">In game</span>}
      <strong class="ss-row-count">
        {fmt(e.count)}
        {add(plus?.count)}
      </strong>
    </div>
  );
}

/** "3/3", "4/3": the slots an item's etchings fill (core slotsUsed), past the limit in the Transcendent's colors. */
export function Slots({ list }: { list: readonly Pick<EtchingView, "etching" | "slot">[] }) {
  const used = slotsUsed(list);
  return (
    <span class={`ss-slots${used > TRACKERS.slots ? " over" : ""}`}>
      {used}/{TRACKERS.slots}
    </span>
  );
}

/**
 * The item card's Scoresheet (the Locker's preview, a profile's worn item, a trade's copy): a strip of scoresheet paper, "SCORESHEET 3/3"
 * on its tab, its etchings in slot order (the crate's own first). Nothing when the copy has none.
 */
export function EtchPlate({ list }: { list: readonly EtchingView[] | undefined }) {
  if (!list?.length) return null;
  const used = slotsUsed(list);
  return (
    <div class="ss-plate" role="group" aria-label={`Scoresheet, ${used} of ${TRACKERS.slots} slots`} data-testid="etch-plate">
      <span class="ss-plate-head">
        Scoresheet <Slots list={list} />
      </span>
      {list.map((e) => (
        <EtchRow key={e.id} e={e} />
      ))}
    </div>
  );
}

/** The tile's corner mark (the Locker, a trade): a little scoresheet, no number. Shown on a copy that has an etching. */
export function SheetMark() {
  return (
    <span class="ss-corner" title="Has a scoresheet" data-testid="etch-mark">
      <svg class="ss-glyph" viewBox="0 0 14 16" aria-hidden="true">
        <path d="M1.5 1.5 H9 L12.5 5 V14.5 H1.5 Z" fill="#fff8e6" stroke="#3a2405" stroke-width="1.5" stroke-linejoin="round" />
        <path d="M9 1.5 V5 H12.5" fill="#e8d3a6" stroke="#3a2405" stroke-width="1.2" stroke-linejoin="round" />
        <path d="M3.6 7.2 H10.4 M3.6 9.6 H10.4 M3.6 12 H8" stroke="#c9820c" stroke-width="1.3" stroke-linecap="round" />
      </svg>
    </span>
  );
}

/** A tier's name ("Gold"). */
export const tierName = (t: EtchTier) => ETCH_TIER_NAMES[t];
