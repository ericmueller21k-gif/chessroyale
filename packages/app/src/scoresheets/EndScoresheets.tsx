/**
 * The end page's scoresheets (Dec 17; the forge mockup's `forge-end-*`; docs/areas/scoresheets.md): one small line at the
 * foot of the quest box when a copy you wear counted this game: the game's best count, "Rook captures 1,235 +2 ›", or the round number it
 * reached (core `bestCount`; Dec 30). It opens a popup of each worn item with its etchings, each count with this game's +N.
 *
 * What a game added is what the server recorded for it (GET /api/scoresheets?game=, by the game's code; asked once the game's XP has come, or that
 * it gave none: the counts are written by then), so an earlier game's or another device's counts are never in it (Dec 30). Only asked
 * for an online game (a solo game never counts), when something you wear has an etching.
 */
import { num, t } from "../i18n/index.ts";
import { Fit, useFitLines } from "../components/Fit.tsx";
import { createPortal } from "preact/compat";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BackStep } from "../back-steps.ts";
import { bestCount, etchingDef, itemDef, itemName, tierInfo, type BestCount, type EtchCounts, type ItemInstance } from "@chessroyale/core";
import { account, fetchEtchings, noteEtchings, type EtchingView } from "../account.ts";
import { ItemArt } from "../components/Items.tsx";
import { worded } from "../lazy.tsx";
import { EtchRow, Slots, etchingWord } from "./etchings.tsx";

/** One worn copy this game counted on: the copy, its etchings now, and what the game added to each (by the etching's own id). */
export interface SheetMoved {
  it: ItemInstance;
  on: EtchingView[];
  plus: Record<string, EtchCounts>;
}

/** The answer for each grant, asked once: a second end screen for the same game (Squads' card, then its results) shows the same. */
const movedBy = new WeakMap<object, Promise<SheetMoved[]>>();

/** The copies you wear now (your inventory's), each with its etchings. */
function wornEtched(): { it: ItemInstance; id: string }[] {
  const l = account().profile?.locker;
  const s = l?.scoresheets;
  if (!l || !s) return [];
  return Object.values(l.equipped)
    .map((id) => l.items.find((i) => i.id === id))
    .filter((it): it is ItemInstance => !!it && !!s.etchings[it.id]?.length)
    .map((it) => ({ it, id: it.id }));
}

/**
 * The worn copies an online game (`game`: its code) counted on; `grant`: its XP, whose coming says the counts are written. An etching this app
 * doesn't know (an older app) is left out.
 */
export function scoresheetsMovedBy(grant: object, game: string): Promise<SheetMoved[]> {
  let p = movedBy.get(grant);
  if (p) return p;
  const worn = wornEtched();
  if (!worn.length) return Promise.resolve([]);
  p = fetchEtchings(game)
    .then(({ etchings: now, added }) => {
      noteEtchings(now);
      return worn.flatMap(({ it }) => {
        // (Each count as this game left it: what a later game added since is off, or it could say this one reached a round number.)
        const on = (now[it.id] ?? [])
          .filter((e) => etchingDef(e.etching))
          .map((e) => ((l) => (l ? { ...e, count: e.count - l.count, moves: e.moves - l.moves, checks: e.checks - l.checks } : e))(added[e.id]?.later));
        const plus = Object.fromEntries(on.flatMap((e) => (added[e.id] ? [[e.id, added[e.id]!.plus]] : [])));
        return Object.keys(plus).length ? [{ it, on, plus }] : [];
      });
    })
    .catch(() => []);
  movedBy.set(grant, p);
  return p;
}

/** A scene's made-up end page (scenes.ts `scoresheets-end*`): what it counted, and whether its popup starts open. */
let scene: { moved: SheetMoved[]; open: boolean } | null = null;
export const setScoresheetsScene = (s: typeof scene) => (scene = s);

/** The worn copies this game (its code; none: a solo game) counted on, once its XP has come (`grant`; one that says it gave none, too). Null until then. */
export function useScoresheetsMoved(grant: object | null | undefined, game: string | null | undefined): SheetMoved[] | null {
  const [moved, setMoved] = useState<SheetMoved[] | null>(scene?.moved ?? null);
  useEffect(() => {
    if (!grant || !game || scene) return;
    let live = true;
    void scoresheetsMovedBy(grant, game).then((m) => live && setMoved(m));
    return () => {
      live = false;
    };
  }, [grant, game]);
  return moved;
}

/** The popup: every worn item this game counted on, with its etchings, each count with this game's +N. */
export function ScoresheetsPopup({ moved, onClose }: { moved: readonly SheetMoved[]; onClose: () => void }) {
  // (A layout effect and its own Escape, heard first, as the Inventory's dialogs'.)
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), onClose());
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  return (
    <div class="locker-dialog-back ss-pop-back" onClick={onClose}>
      <BackStep onClose={onClose} />
      <div class="ff-window locker-dialog ss-pop" role="dialog" aria-modal="true" aria-label={t("results.scoresheets")} data-testid="scoresheets-popup" onClick={(e) => e.stopPropagation()}>
        <h2 class="ff-title ss-pop-title"><Fit k="results.scoresheets" /></h2>
        <div class="ss-pop-list">
          {moved.map(({ it, on, plus }) => (
            <section key={it.id} class="ss-pop-item">
              <span class="ss-pop-art" style={{ "--tier": tierInfo(itemDef(it.def)?.tier ?? "common").color }}>
                <ItemArt def={it.def} finish={{ ...it, color2: it.color2 ?? undefined }} kept />
              </span>
              <div class="ss-pop-rows">
                <strong class="ss-pop-name">
                  {itemName(it)} <Slots list={on} />
                </strong>
                {on.map((e) => (
                  <EtchRow key={e.id} e={e} plus={plus[e.id]} />
                ))}
              </div>
            </section>
          ))}
        </div>
        <div class="locker-dialog-actions">
          <button type="button" class="ff-button small" autoFocus onClick={onClose}>
            ▶ {t("results.close")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** The best count in words: "Rook captures 1,235" (a Transcendent's: "Queen's Guard 319 captures"), or the round number it reached. */
function bestWords(b: BestCount<EtchingView>): string {
  const etching = etchingWord(b.e.etching);
  const n = b.round ?? b.total;
  const shown = b.e.tier !== "transcendent" ? num(n) : t(b.of === "count" ? "scoresheets.captures" : b.of === "checks" ? "scoresheets.checks" : "scoresheets.moves", { n, shown: num(n) });
  return b.round ? t("scoresheets.reached", { etching, round: shown }) : `${etching} ${shown}`;
}

/** The end page's one small line, at the foot of the quest box; it opens the popup. Only when a worn copy counted this game. */
export const EndScoresheets = worded(Line, ["scoresheets"], null);
function Line({ moved }: { moved: readonly SheetMoved[] | null }) {
  const [open, setOpen] = useState(!!scene?.open);
  const line = useRef<HTMLButtonElement>(null);
  const best = moved && bestCount(moved.flatMap(({ on, plus }) => on.flatMap((e) => (plus[e.id] ? [{ e, plus: plus[e.id]! }] : []))));
  const words = best ? bestWords(best) : "";
  // (One line always, as wide as the quest box in every language: a long one gets smaller words.)
  useFitLines(line, words, 11);
  if (!moved || !best) return null;
  return (
    <>
      <button ref={line} type="button" class="ss-end-line" data-testid="scoresheets-line" onClick={() => setOpen(true)}>
        <span class="ss-end-words" data-fit>
          {words}
          {!best.round && <i class="ss-plus">+{num(best.plus)}</i>}
          <span class="ss-end-go" aria-hidden="true">›</span>
        </span>
      </button>
      {/* (On the body: the quest box is a layer of its own, and the page's board and gear drew over a window inside it. Dec 24.) */}
      {open && createPortal(<ScoresheetsPopup moved={moved} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}
