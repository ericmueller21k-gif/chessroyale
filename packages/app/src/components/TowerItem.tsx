import { ITEM_BEATS, withoutPiece } from "@chessroyale/chess";
import { PIECE_ITEMS, isPieceItem, towerItem, type PieceItemId } from "@chessroyale/core";
import { squareXY } from "./GodKing.tsx";
import { PIECE_WORD, SoundAt, type Moment, type MomentProps, type MomentUi, type ShownBoard } from "./PowerParts.tsx";

/**
 * The Battle Tower's piece items on screen (the seal's shop, step 2, Dec 5; chess tower-items.ts lands them):
 * - **The landing** (a moment of its own as your turn begins, "item"): its banner, the item's name over the board with the piece on its
 *   left ("Tower item"), until the piece drops (ITEM_BEATS.dropAt); then the piece falls onto its square as Alfil's Slam's pieces land
 *   (his drop, `.al-layer`, and his thump), and the board holds. The board leaves the piece off until it has landed (itemShownBoard).
 * - **The top bar's chip**: TowerItemChip.tsx.
 */

type Orientation = "white" | "black";
const COLOUR = { w: "white", b: "black" } as const;
const r2 = (v: number) => Math.round(v * 100) / 100;

/** A piece of `side` drawn alone (the banner's face, the chip): the board's own art. */
export function ItemPiece({ side, piece, class: cls = "" }: { side: "w" | "b"; piece: string; class?: string }) {
  return (
    <span class={`hb-pieces ti-piece ${cls}`} aria-hidden="true">
      <piece class={`${COLOUR[side]} ${PIECE_WORD[piece] ?? "pawn"}`} />
    </span>
  );
}

/** The item a moment landed (its id), or null: none known to this app. */
const itemOf = (m: Pick<Moment, "item">): PieceItemId | null => (isPieceItem(m.item) ? m.item : null);

/** What its banner says under the name, and the dock meanwhile. */
const ITEM_SUB: Record<PieceItemId, string> = {
  "extra-pawn": "A pawn joins your side",
  "reinforcement-bishop": "A bishop joins your back rank",
  "comeback-knight": "A knight joins your side",
};

/** The landing: its banner until the drop, then the piece falls onto its square with a thump. */
function itemMoment({ boss, moment, now, t, orientation, banner }: MomentProps) {
  const id = itemOf(moment);
  const square = moment.square;
  const piece = moment.shape ?? (id ? PIECE_ITEMS[id] : "p");
  const side = boss.crowdSide;
  const name = id ? towerItem(id).name : "Tower item";
  const { x, y } = square ? squareXY(square, orientation) : { x: 0, y: 0 };
  const at = { x: x / 8, y: y / 8 };
  const fall = t - ITEM_BEATS.dropAt;
  const u = Math.min(1, Math.max(0, fall / ITEM_BEATS.fallMs));
  return (
    <div class="power-moment pm-item pm-stay" data-item={id ?? ""}>
      {banner(`${name.toUpperCase()}!`, id ? ITEM_SUB[id] : undefined, "item", ITEM_BEATS.dropAt, 0, { label: "Tower item", face: <ItemPiece side={side} piece={piece} class="ti-face" /> })}
      {square && fall >= 0 && fall < ITEM_BEATS.fallMs && (
        <div class="hb-pieces al-layer" aria-hidden="true" data-item-drop="air">
          <piece
            class={`al-piece ${COLOUR[side]} ${PIECE_WORD[piece] ?? "pawn"}`}
            style={{ left: `${r2(at.x - 6.25)}%`, top: `${r2(at.y - 6.25 - 45 * (1 - u * u))}%`, scale: String(r2(0.7 + 0.3 * u)), opacity: String(r2(Math.min(1, u * 3))) }}
            data-square={square}
          />
        </div>
      )}
      {square && <SoundAt id={`${moment.key}:${boss.startMove}:item:${square}`} at={moment.at + ITEM_BEATS.dropAt + ITEM_BEATS.fallMs} now={now} sound="alfilThump" />}
    </div>
  );
}

/** The landing's moment (BossPowers.tsx MOMENT_UI): a screen of its own as your turn begins; no boss animation and no boss line. */
export const ITEM_MOMENT: MomentUi = {
  order: 5,
  own: (boss) => boss.powers?.events.at(-1)?.kind === "item" && !!boss.towerItems?.some((i) => i.landed?.at === boss.crowdMoves),
  // (Its banner says what it is; the dock keeps the turn's own line, never the boss's name over it.)
  line: () => null,
  view: itemMoment,
};

/**
 * What the board shows during a landing (BossPowers.tsx shownBoardOf, before the bosses'): the position without the piece until it has
 * landed (the moment draws it falling), the board still meanwhile. Null: no landing playing.
 */
export function itemShownBoard(moments: readonly Moment[], now: number, fen: string, _orientation: Orientation): ShownBoard | null {
  const m = moments.find((x) => x.kind === "item");
  if (!m || !m.square || now >= m.at + m.ms) return null;
  return { fen: now < m.at + ITEM_BEATS.dropAt + ITEM_BEATS.fallMs ? withoutPiece(fen, m.square) : fen, still: true, under: true };
}
