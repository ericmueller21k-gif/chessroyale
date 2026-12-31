import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { TOWER_PARTY } from "@chessroyale/core";
import { cutLabel, myTeam, roundLive, scoreDp, towerView, type GameView, type TeamPick } from "../game.ts";
import { LeaderboardSheet } from "./LeaderboardSheet.tsx";
import { RaceTower } from "./RaceTower.tsx";
import { pickRows } from "../pick-rows.ts";
import type { ChatFloat } from "../chat.ts";
import { foldUnderBoard, onPrefsChange, underBoardView } from "../prefs.ts";
import { t, type Key } from "../i18n/index.ts";

const ROW = 22;
const HEAD = 18;
/** The shortest a party's row gets when its four share the box (TowerFit, MiniTower): its 12 px text with room. */
const PARTY_MIN = 16;

/**
 * A Hidden Boss room's row height (Eric, Dec 6: "you can never have more than 4 players ... make it so that white space isn't there"):
 * its rows, someone who left included, share the box's height under the header, so nothing is empty under them and the rows never
 * change as players leave or bots take seats. A Battle Tower party's four share theirs too, no taller than any list's row: a small
 * phone's box is a little short of four. `party`: his room. 0: more players, or a box too short for every row at PARTY_MIN (the rows that fit then).
 */
function partyRowFor(party: boolean, space: number, rows: number): number {
  if (!rows || rows > TOWER_PARTY.max) return 0;
  const row = Math.min(party ? Infinity : ROW, Math.floor((space - HEAD) / rows));
  return row >= PARTY_MIN ? row : 0;
}

/** A row's height where the box is short of three (a small phone's, Dec 31): the three share it, so none is cut at its foot. */
function rowFor(space: number): number {
  const row = Math.floor((space - HEAD) / 3);
  return row >= PARTY_MIN && row < ROW ? row : ROW;
}

/** The scoreboard's last room under the board (MiniTower): a new one starts from it. */
let lastSpace = 0;

/** The team each match's scoreboard shows (Black, White or All): picked on the scoreboard, your team when it starts. */
const picks = new WeakMap<object, TeamPick>();
const PICK_LABEL: Record<TeamPick, Key> = { b: "match.black", w: "match.white", all: "match.all" };

/** Height the tower takes for a set of rows (rows, "⋯" gaps and the cut line), matching RaceTower's layout. */
function towerHeight(keep: Set<number>, cutoff: number, n: number, row = ROW): number {
  const idx = [...keep].sort((a, b) => a - b);
  let h = HEAD + idx.length * row;
  idx.forEach((i, k) => {
    if (k > 0 && i - idx[k - 1]! > 1) h += row * 0.6;
    if (cutoff < n && i === cutoff) h += 10;
  });
  return h;
}

/**
 * The phone's scoreboard under the board. It never scrolls: it shows as many
 * players as fit (you, the leaders, your neighbors and the cut line first),
 * with position, name, points, average, rating and power-ups. Its header picks
 * the team it shows: Black, White or All (your team when the match starts, in
 * white; the others grey). Tapping the picked one, or the rows, opens the full
 * list for that pick; the header's arrow folds it to that header (the space under the board's one remembered view,
 * prefs.ts: underBoardView).
 *
 * It's placed by the space under the board (components/QuickChat.tsx, UnderBoard), which passes `open` (that view's)
 * and `head` (the fold arrow; with chat, the split buttons and the unread count too), and with chat beside it
 * `narrow` (place, name and points only) and `floats` (emoji just sent, floating above their senders' rows, or from
 * the header when the row isn't shown).
 */
export function MiniTower({
  match,
  narrow = false,
  head,
  open: openProp,
  floats,
  chatTab,
}: {
  match: GameView;
  narrow?: boolean;
  head?: ComponentChildren;
  open?: boolean;
  floats?: ReadonlyMap<string, ChatFloat>;
  /** A phone's 50 v 50 (Nov 1): the header's Chat tab, its unread count, and what a tap on it does (chat replaces the list). */
  chatTab?: { unread: number; onOpen: () => void };
}) {
  // (Without `open` from its place, the space under the board's view, kept in step.)
  const [own, setOwn] = useState(() => underBoardView().open);
  useLayoutEffect(() => (openProp === undefined ? onPrefsChange(() => setOwn(underBoardView().open)) : undefined), [openProp === undefined]);
  const open = openProp ?? own;
  const [sheet, setSheet] = useState(false);
  // (Measured before the first paint, from the room it last had: a scoreboard drawn anew (the chat tab's Back, a screen
  // of its own) shows the rows that fit at once, not three until it has measured and the rest wiping in. Off the page (a
  // phone's 50 v 50 box through a cut) it keeps its last room.)
  const [space, setSpace] = useState(lastSpace);
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const fit = () => {
      if (el.isConnected) setSpace((lastSpace = el.clientHeight));
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    return () => ro.disconnect();
  }, [open]);

  // (In a team match, the header picks the team; a boss battle and a match without teams show what they always did.)
  const you = myTeam(match);
  const teamed = !match.boss && you !== null;
  const [, redraw] = useState(0);
  const pick: TeamPick = picks.get(match) ?? you ?? "all";
  const choose = (p: TeamPick) => {
    picks.set(match, p);
    redraw((n) => n + 1);
  };
  const view = towerView(match, teamed ? pick : undefined);
  const standings = view.standings;
  const cutoff = view.cutoff;
  const alive = standings.filter((s) => !s.out);
  const rank = alive.findIndex((s) => s.isYou);
  // On a computer-sized panel the box has a fixed height; fill it too.
  // (The Hidden Boss's room: its four share the box's height, no places, as in TowerFit.)
  const party = !!match.hiddenRoom;
  const partyRow = partyRowFor(party, space, standings.length);
  const row = partyRow || rowFor(space);
  const keep = partyRow ? undefined : pickRows(alive.length, rank, cutoff, (k) => towerHeight(k, cutoff, alive.length, row) <= Math.max(space, HEAD + row * 3));

  const toggle = (e: Event) => {
    e.stopPropagation();
    foldUnderBoard(!open);
  };

  return (
    // (Alone against a boss: your own row, no more; the panel holds just that, not a crowd's worth of empty space.)
    <section class={`mini-tower${open ? "" : " closed"}${narrow ? " narrow" : ""}${standings.length === 1 ? " one" : ""}`} aria-label={t("match.leaderboard")}>
      <div class="mini-tower-head">
        {teamed ? (
          // (Black · White · All: the picked one in white, the others grey. A tap on another picks it; a tap on the picked
          // one opens the full list. The picked one carries the title's class: the list's tap target.)
          <div class="mini-picks" role="group" aria-label={t("match.showOnBoard")}>
            {(["b", "w", "all"] as const).map((p) => (
              <button
                key={p}
                type="button"
                class={`mini-pick${pick === p ? " on mini-tower-title" : ""}`}
                aria-pressed={pick === p}
                onClick={() => (pick === p ? setSheet(true) : choose(p))}
              >
                {t(PICK_LABEL[p])}
              </button>
            ))}
          </div>
        ) : (
          <button type="button" class="mini-tower-title" onClick={() => setSheet(true)}>
            {view.teamLabel ?? t("match.leaderboard")}
          </button>
        )}
        {chatTab && (
          <button type="button" class="mini-pick mini-chat-tab" data-tut="chat" onClick={chatTab.onOpen} aria-label={t("match.chat")} title={chatTab.unread ? t("match.newCount", { n: chatTab.unread }) : t("match.chat")}>
            {t("match.chat")}
            {chatTab.unread > 0 && <span class="mini-unread" aria-hidden="true">{chatTab.unread}</span>}
          </button>
        )}
        {head}
        {openProp === undefined && (
          <button type="button" class="mini-tower-toggle" onClick={toggle} aria-expanded={open} aria-label={open ? t("match.minimizeBoard") : t("match.showLeaderboard")}>
            {open ? "▾" : "▴"}
          </button>
        )}
      </div>
      {open && (
        <div class="mini-tower-body" ref={body} onClick={() => setSheet(true)}>
          <RaceTower standings={standings} cutoff={cutoff} mini keep={keep} row={row} room={party} done={roundLive(match) ? match.done : undefined} cutLabel={cutLabel(match)} floats={floats} dp={scoreDp(match.settings)} teams={view.teams} />
        </div>
      )}
      {sheet && <LeaderboardSheet match={match} pick={teamed ? pick : undefined} onClose={() => setSheet(false)} />}
    </section>
  );
}

/** The panel scoreboard's last height (TowerFit). */
let lastFit = 0;

/**
 * The scoreboard's rows that fit their box, as the phone's scoreboard shows them (you, the leaders, your neighbors and the
 * cut line first), never scrolling: the boss battle's panel under the board (MovePanel.tsx, "Players"). A tap calls `onOpen`.
 */
export function TowerFit({ match, floats, onOpen }: { match: GameView; floats?: ReadonlyMap<string, ChatFloat>; onOpen?: () => void }) {
  // (Starting from the last box it had: a switch back to "Players" mounts it anew, and its first frame shows the rows that
  // fit, not a few until it has measured.)
  const [space, setSpace] = useState(lastFit);
  const body = useRef<HTMLDivElement>(null);
  // (Measured before the first paint: a switch back to "Players" shows the rows that fit at once.)
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const fit = () => setSpace((lastFit = el.clientHeight));
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    return () => ro.disconnect();
  }, []);
  const view = towerView(match);
  const alive = view.standings.filter((s) => !s.out);
  const rank = alive.findIndex((s) => s.isYou);
  // (The Hidden Boss's room: its four share the box's height, no places: partyRowFor.)
  const party = !!match.hiddenRoom;
  const partyRow = partyRowFor(party, space, view.standings.length);
  const all = partyRow > 0;
  const keep = all ? undefined : pickRows(alive.length, rank, view.cutoff, (k) => towerHeight(k, view.cutoff, alive.length) <= Math.max(space, HEAD + ROW));
  return (
    <div class={`bp-tower${party && all ? " bp-party" : ""}`} ref={body} onClick={onOpen}>
      <RaceTower standings={view.standings} cutoff={view.cutoff} mini keep={keep} row={all ? partyRow : undefined} room={party} done={roundLive(match) ? match.done : undefined} cutLabel={cutLabel(match)} floats={floats} dp={scoreDp(match.settings)} />
    </div>
  );
}

