import { useRef } from "preact/hooks";
import { RANDOM_BOARD, BOARD_SKINS, CRATE_BOARDS, type BoardSide } from "@chessroyale/core";
import { BOARD_SIDES, boardPick, onPrefsChange, type BoardColors } from "../prefs.ts";
import { useRedrawOn } from "../hooks.ts";
import { play } from "../sound.ts";
import { t } from "../i18n/index.ts";
import { Fit, useFitLines } from "./Fit.tsx";

/** The place a tapped board goes in: the board you play on as White, as Black, or both (how the picker opens). */
export type Place = BoardSide | "both";
export const sidesOf = (place: Place): readonly BoardSide[] => (place === "both" ? BOARD_SIDES : [place]);

/** The free three's names (Dec 12: "Gold" became "Classic Gold", beside the board keeper's Gold Board). */
export const FREE_BOARD_NAMES = (): Record<BoardColors, string> => ({ classic: t("settings.boardClassic"), green: t("settings.boardGreen"), gold: t("settings.boardGold") });
/** A board's name by its colors' id; "?" is said in words. */
export const boardName = (colors: string): string =>
  colors === RANDOM_BOARD ? t("locker.randomBoard") : ((FREE_BOARD_NAMES() as Record<string, string>)[colors] ?? [...BOARD_SKINS, ...CRATE_BOARDS].find((b) => b.id === colors)?.name ?? colors);

/** What "?" looks like in a board's place. */
export const RandomBoard = () => (
  <span class="bcol-preview bcol-random" aria-hidden="true">
    <b>?</b>
  </span>
);

/**
 * The two places of the board picker (Eric, Dec 30: "select a default board for W and B, and then can also set ? for either or both"): the
 * board you play on as White and as Black, each small in its colors with that color's king, and Both between them, picked as the picker
 * opens, so one tap on a board changes both. Tap a place, then a board. The locker's Boards tab and the board keeper's card (`BoardKeeper.tsx`) show it.
 */
export function BoardPlaces({ place, onPlace }: { place: Place; onPlace: (p: Place) => void }) {
  useRedrawOn(onPrefsChange);
  const root = useRef<HTMLDivElement>(null);
  // (A word or a board's name too long for its place gets smaller, a long name two rows; the place keeps its size.)
  useFitLines(root, [t("locker.white"), t("locker.black"), ...BOARD_SIDES.map((s) => boardName(boardPick(s)))].join("|"), 10);
  const tap = (p: Place) => () => {
    play("menuSelect");
    onPlace(p);
  };
  const side = (s: BoardSide) => {
    const colors = boardPick(s);
    const label = t(s === "w" ? "locker.white" : "locker.black");
    return (
      <button type="button" role="radio" aria-checked={place === s} aria-label={`${label}: ${boardName(colors)}`} data-place={s} data-board={colors} class={`bplace${place === s ? " on" : ""}`} onClick={tap(s)}>
        {colors === RANDOM_BOARD ? (
          <RandomBoard />
        ) : (
          <span class="bcol-preview hb-pieces" data-board-colors={colors} aria-hidden="true">
            <piece class={`king ${s === "w" ? "white" : "black"}`} />
          </span>
        )}
        <span class="bplace-text">
          <strong data-fit="1">{label}</strong>
          <span class="bplace-name" data-fit="two">{boardName(colors)}</span>
        </span>
      </button>
    );
  };
  return (
    <div ref={root} class="bplaces" role="radiogroup" aria-label={`${t("locker.white")}, ${t("locker.black")}`}>
      {side("w")}
      <button type="button" role="radio" aria-checked={place === "both"} data-place="both" class={`bplace bplace-both${place === "both" ? " on" : ""}`} onClick={tap("both")}>
        <Fit k="locker.bothColors" />
      </button>
      {side("b")}
    </div>
  );
}
