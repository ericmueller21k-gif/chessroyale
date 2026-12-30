/**
 * The end page's scoresheets (Dec 17; the forge mockup's `forge-end-*`; docs/areas/scoresheets.md): one small "Item scoresheets ›" line at
 * the foot of the quest box when a copy you wear counted this game, opening a popup of each worn item with its etchings, each count with
 * this game's +N.
 *
 * What a game added: the etchings' counts now (GET /api/scoresheets, one read, asked once the game's XP has come, as the quests are: the
 * server counted both in the same batch) against the counts this page last read (your locker's as it loaded, then each end page's own), so
 * each game shows its own. Only asked when something you wear has an etching.
 */
import { t } from "../i18n/index.ts";
import { Fit } from "../components/Fit.tsx";
import { createPortal } from "preact/compat";
import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import { BackStep } from "../back-steps.ts";
import { itemDef, itemName, tierInfo, type EtchCounts, type ItemInstance } from "@chessroyale/core";
import { account, fetchEtchings, noteEtchings, type EtchingView } from "../account.ts";
import { ItemArt } from "../components/Items.tsx";
import { worded } from "../lazy.tsx";
import { EtchRow, Slots } from "./etchings.tsx";

/** One worn copy this game counted on: the copy, its etchings now, and what the game added to each (by the etching's own id). */
export interface SheetMoved {
  it: ItemInstance;
  on: EtchingView[];
  plus: Record<string, EtchCounts>;
}

/** The counts this page last read, by etching id, per account. */
let seen: { user: string; at: Record<string, EtchCounts> } | null = null;
const countsOf = (all: Record<string, EtchingView[]>): Record<string, EtchCounts> =>
  Object.fromEntries(Object.values(all).flatMap((list) => list.map((e) => [e.id, { count: e.count, moves: e.moves, checks: e.checks }])));
/** The answer for each grant, asked once: a second end screen for the same game (Squads' card, then its results) shows the same. */
const movedBy = new WeakMap<object, Promise<SheetMoved[]>>();

/** The copies you wear now (your locker's), each with its etchings. */
function wornEtched(): { it: ItemInstance; id: string }[] {
  const l = account().profile?.locker;
  const s = l?.scoresheets;
  if (!l || !s) return [];
  return Object.values(l.equipped)
    .map((id) => l.items.find((i) => i.id === id))
    .filter((it): it is ItemInstance => !!it && !!s.etchings[it.id]?.length)
    .map((it) => ({ it, id: it.id }));
}

/** The worn copies a game's result (`grant`, its XP: the counts are written with it) counted on. */
export function scoresheetsMovedBy(grant: object): Promise<SheetMoved[]> {
  let p = movedBy.get(grant);
  if (p) return p;
  const user = account().profile?.user.id ?? "";
  const worn = wornEtched();
  if (!worn.length) return Promise.resolve([]);
  const before = seen?.user === user ? seen.at : countsOf(account().profile?.locker?.scoresheets?.etchings ?? {});
  p = fetchEtchings()
    .then((now) => {
      seen = { user, at: countsOf(now) };
      noteEtchings(now);
      return worn.flatMap(({ it }) => {
        const on = now[it.id] ?? [];
        const plus: Record<string, EtchCounts> = {};
        for (const e of on) {
          const b = before[e.id];
          if (!b) continue;
          const d = { count: e.count - b.count, moves: e.moves - b.moves, checks: e.checks - b.checks };
          if (d.count > 0 || d.moves > 0 || d.checks > 0) plus[e.id] = d;
        }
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

/** The worn copies this game counted on, once its XP has come (`grant`; null: none, so none). Null until then. */
export function useScoresheetsMoved(grant: object | null | undefined): SheetMoved[] | null {
  const [moved, setMoved] = useState<SheetMoved[] | null>(scene?.moved ?? null);
  useEffect(() => {
    if (!grant || scene) return;
    let live = true;
    void scoresheetsMovedBy(grant).then((m) => live && setMoved(m));
    return () => {
      live = false;
    };
  }, [grant]);
  return moved;
}

/** The popup: every worn item this game counted on, with its etchings, each count with this game's +N. */
export function ScoresheetsPopup({ moved, onClose }: { moved: readonly SheetMoved[]; onClose: () => void }) {
  // (A layout effect and its own Escape, heard first, as the Locker's dialogs'.)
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

/** The end page's one small line, at the foot of the quest box; it opens the popup. Only when a worn copy counted this game. */
export const EndScoresheets = worded(Line, ["scoresheets"], null);
function Line({ moved }: { moved: readonly SheetMoved[] | null }) {
  const [open, setOpen] = useState(!!scene?.open);
  if (!moved?.length) return null;
  return (
    <>
      <button type="button" class="ss-end-line" data-testid="scoresheets-line" onClick={() => setOpen(true)}>
        <Fit k="results.scoresheets" /> <span aria-hidden="true">›</span>
      </button>
      {/* (On the body: the quest box is a layer of its own, and the page's board and gear drew over a window inside it. Dec 24.) */}
      {open && createPortal(<ScoresheetsPopup moved={moved} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}
