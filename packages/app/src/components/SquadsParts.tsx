import type { MatchExit } from "./MatchMenu.tsx";
import { memo } from "preact/compat";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { OnTop } from "../back-steps.ts";
import { useMedia } from "./QuickChat.tsx";
import { SQUADS_LOBBY, type ItemLook } from "@chessroyale/core";
import { Avatar } from "./Items.tsx";
import type { NetBracketMatch, NetSquadsLobby, NetWallet } from "@chessroyale/chess/squads";
import { Coins } from "./SquadsBlocks.tsx";
import { TinyBoard } from "./TinyBoard.tsx";
import { PlayerName } from "./PlayerName.tsx";
import type { SquadsClient } from "../squads.ts";
import { asEnglish, lang, t } from "../i18n/index.ts";
import { Fit, FitWords, useFitLines } from "./Fit.tsx";
import {
  formatName,
  LOW_BANK_MS,
  roundName,
  bankText,
  myBoards,
  placementText,
  points,
  shownMatches,
  squadClocks,
  squadColour,
  squadName,
  standingLine,
  standingsOrder,
  type LocalMatch,
  type SquadClock,
} from "../squads-view.ts";
import { Glyph } from "./Glyph.tsx";

/**
 * Squads' shared pieces (docs/areas/squads.md, "The screens"): a squad's name chip, its team clock (counting down live,
 * red and pulsing in sudden death), the standings (a side panel on a computer, a compact strip on a phone, with a sheet
 * of the whole table), every board in the lobby as tiny boards, and the bracket.
 */

/**
 * The standings' column beside Squads' frame on a computer (board-size.css, "Squads' frame", the same query): only where the frame's board
 * is the window's height less 92 px with it, the width at least the height plus 684 px (the side menu's icons, the standings, the column's
 * least, the gaps and edges take 776 px). Narrower, from 1100 px, the frame has no left column and the standings are the strip in the
 * column, so the board never steps down as the window widens (Dec 18, docs/decisions/2026-12-18-squads-frame-narrow.md). A phone, a
 * tablet upright and a window under 1100 px: the strip. A tablet on its side is the 1366 × 768 laptop's (the strip).
 */
export const SQ_SIDE = "(min-width: 1100px) and (min-height: 600px) and (hover: hover) and (pointer: fine) and (min-width: calc(100vh + 684px))";

/** Now, every `ms` (the clocks: ten times a second, without redrawing the whole screen). */
export function useNow(ms = 100, active = true): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms, active]);
  return now;
}

/** A squad's name with its color. */
export function SquadTag({ id, you, short }: { id: number | null; you?: boolean; short?: boolean }) {
  return (
    <span class={`sq-tag${you ? " you" : ""}`} style={{ "--sq": squadColour(id) }}>
      <i aria-hidden="true" />
      {short ? squadName(id).slice(0, 3) : <FitWords words={squadName(id)} en={asEnglish(() => squadName(id))} hold="least" />}
    </span>
  );
}

/** Every squad's clock now (re-drawn ten times a second by whoever shows it). */
export function useClocks(client: SquadsClient, active = true): SquadClock[] {
  const now = useNow(100, active);
  return squadClocks(client.clocks, client.matches.values(), now);
}

/**
 * A team clock: "3:41" (tenths under ten seconds), a ▼ while draining (▼▼ twice as fast), and at zero sudden death
 * ("Sudden death" where there's room, "SD" in the phone's strip and the standings), red and pulsing.
 */
export function ClockText({ clock, delayMs, short }: { clock: SquadClock | undefined; delayMs?: number; short?: boolean }) {
  if (!clock) return <span class="sq-clock">–</span>;
  if (clock.suddenDeath)
    return (
      <span class="sq-clock sd" title={t("squads.suddenDeathAbout", { n: Math.round((delayMs ?? 3000) / 1000) })}>
        {t(short ? "squads.suddenDeathShort" : "squads.suddenDeath")}
      </span>
    );
  return (
    <span class={`sq-clock${clock.rate ? " running" : ""}${clock.bankMs < LOW_BANK_MS ? " low" : ""}`}>
      {bankText(clock.bankMs)}
      {clock.rate > 0 && <b aria-hidden="true">{clock.rate > 1 ? "▼▼" : "▼"}</b>}
    </span>
  );
}

/**
 * The standings as a side panel (a computer) and in the phone's sheet: every squad, best placed first, with its name, members,
 * where it stands in the bracket, and its team clock counting down. Your own squad is pinned at the top too (Nov 1).
 */
export function StandingsPanel({ client, onLeave, exit = null }: { client: SquadsClient; onLeave?: () => void; exit?: MatchExit | null }) {
  const lobby = client.lobby;
  const clocks = useClocks(client);
  if (!lobby || !lobby.squads.length) return null;
  const mine = client.mySquad?.id ?? null;
  const delay = lobby.rules ? lobby.rules.clock.delaySeconds * 1000 : 3000;
  // (Mercenary: every squad's coins, for everyone.)
  const wallets = client.wallets;
  const row = (id: number, tut?: string) => {
    const sq = lobby.squads.find((s) => s.id === id)!;
    const clock = clocks.find((c) => c.squadId === id);
    return (
      <div key={id} class={`sq-row${id === mine ? " you" : ""}${clock?.suddenDeath ? " sd" : ""}${sq.placement && sq.placement !== 1 ? " out" : ""}`} data-tut={tut} style={{ "--sq": squadColour(id) }}>
        <div class="sq-row-top">
          <SquadTag id={id} you={id === mine} />
          <span class="sq-row-pos">{standingLine(lobby, id)}</span>
          {wallets.length > 0 && <SquadCoins wallets={wallets} id={id} />}
          {/* ("SD", as in a phone's strip: "Sudden death" cut who the squad plays, Dec 22.) */}
          <ClockText clock={clock} delayMs={delay} short />
        </div>
        <div class="sq-row-members">
          {sq.seats.map((pid) => (
            <Member key={pid} client={client} id={pid} />
          ))}
        </div>
      </div>
    );
  };
  return (
    <section class="sq-standings" data-tut="sq-standings" aria-label={t("squads.squads")}>
      <h2 class="sq-standings-head">
        {t("squads.squads")} <span class="muted">· {t("squads.teamClocks")}</span>
      </h2>
      {/* (Your own squad first, pinned: then a thicker line, then the whole table as it stands, you in your place too. The rows' box: a
          computer's frame only, from the board's top to its foot, Nov 26; elsewhere no box of its own.) */}
      <div class="sq-standings-rows">
        {mine !== null && (
          <>
            {row(mine, "sq-place")}
            <hr class="sq-pin" aria-hidden="true" />
          </>
        )}
        {standingsOrder(lobby).map((id) => row(id))}
        {onLeave && <LeaveButton client={client} onLeave={onLeave} exit={exit} />}
      </div>
    </section>
  );
}

/**
 * Leaving the lobby. With your squad still in the bracket it's resigning (a loss, and a bot takes your seat for good:
 * the server's rule), so it asks once more and goes as a resign does (`exit`); otherwise you just go home.
 */
function LeaveButton({ client, onLeave, exit }: { client: SquadsClient; onLeave: () => void; exit: MatchExit | null }) {
  const [sure, setSure] = useState(false);
  const resign = exit?.kind === "resign";
  const playing = resign || (!!client.mySquad && !client.placed && client.lobby?.phase !== "results");
  return (
    <button type="button" class={`sq-leave${sure ? " sure" : ""}`} onClick={() => (playing && !sure ? setSure(true) : resign ? exit!.go() : onLeave())}>
      {t(playing && sure ? (resign ? "squads.sureResign" : "squads.sureLeave") : "squads.leaveLobby")}
    </button>
  );
}

/** The robot beside a name whose seat a bot plays: a bot's own, or a person's it took over (until they're back). */
export function BotMark({ client, id }: { client: SquadsClient; id: string }) {
  if (!client.botPlays(id)) return null;
  const own = client.lobby!.players.find((p) => p.id === id)!.isBot;
  return (
    <small class="sq-bot-mark" {...(own ? { "aria-label": t("squads.bot") } : { title: t("squads.botPlays") })}>
      <Glyph id="robot" />
    </small>
  );
}

/** A member's name ("You" for you; a bot marked): a tap opens their profile. */
export function Member({ client, id }: { client: SquadsClient; id: string }) {
  const p = client.lobby?.players.find((x) => x.id === id);
  if (!p) return null;
  const you = id === client.myId;
  return (
    <span class={`sq-member${you ? " you" : ""}${p.isBot || p.botPlays ? " bot" : ""}${p.left ? " left" : ""}`}>
      <PlayerName name={p.name} uid={p.uid} you={you} bot={p.isBot}>
        {you ? <Fit k="squads.you" hold /> : p.name}
      </PlayerName>
      <BotMark client={client} id={id} />
    </span>
  );
}

/**
 * The standings as a phone's compact strip: every squad's short name and clock in one row (yours ringed, sudden
 * death red and pulsing). A tap opens the whole table.
 */
export function StandingsStrip({ client, onLeave, exit = null }: { client: SquadsClient; onLeave?: () => void; exit?: MatchExit | null }) {
  const [open, setOpen] = useState(false);
  const lobby = client.lobby;
  // (Not where the side panel shows them: every Squads screen is in the arena, which has it there.)
  const hidden = useMedia(SQ_SIDE);
  const clocks = useClocks(client, !hidden);
  // (Escape closes the sheet as its ✕ does, as the gear's list and the party sheet do (the playtest's item 14, Dec 17). A layout effect, as
  // MatchMenu's: listening before the sheet can be seen, so an Escape pressed straight after the tap isn't lost.)
  useLayoutEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [open]);
  if (hidden || !lobby || !lobby.squads.length) return null;
  const mine = client.mySquad?.id ?? null;
  return (
    <>
      <button type="button" class="sq-strip" data-tut="sq-standings" data-tut-room="4 6" aria-label={t("squads.showStandings")} onClick={() => setOpen(true)}>
        {standingsOrder(lobby).map((id) => {
          const sq = lobby.squads.find((s) => s.id === id)!;
          const clock = clocks.find((c) => c.squadId === id);
          return (
            <span key={id} class={`sq-strip-chip${id === mine ? " you" : ""}${clock?.suddenDeath ? " sd" : ""}${sq.placement && sq.placement !== 1 ? " out" : ""}`} data-tut={id === mine ? "sq-place" : undefined} style={{ "--sq": squadColour(id) }}>
              <span class="sq-strip-name">{squadName(id)}</span>
              <ClockText clock={clock} short />
            </span>
          );
        })}
      </button>
      {open && (
        <div class="tower-overlay" role="dialog" aria-label={t("squads.squads")} onClick={() => setOpen(false)}>
          <OnTop game close={() => setOpen(false)} />
          <div class="tower-sheet sq-sheet" onClick={(e) => e.stopPropagation()}>
            <div class="tower-sheet-head">
              <strong>{t("squads.squads")}</strong>
              <button type="button" class="tower-close" onClick={() => setOpen(false)} aria-label={t("squads.close")}>
                ✕
              </button>
            </div>
            <StandingsPanel client={client} />
            {lobby.bracket.length > 0 && <Bracket lobby={lobby} mine={mine} />}
            {onLeave && <LeaveButton client={client} onLeave={onLeave} exit={exit} />}
          </div>
        </div>
      )}
    </>
  );
}

/** One tiny board, drawn again only when its position, its marks or whether it can be tapped change. */
const SquadTiny = memo(
  function SquadTiny({
  fen,
  lastMove,
  label,
  you,
  next,
  on,
  over,
  won,
  onTap,
}: {
  fen: string;
  lastMove: string | null;
  label: string;
  you: boolean;
  next: boolean;
  on: boolean;
  over: boolean;
  /** A finished board (Nov 5, round 2): the winning squad's color (a border and a check mark), "draw" (½), or null. */
  won: string | null;
  onTap?: () => void;
}) {
  const body = (
    <>
      <TinyBoard fen={fen} lastMove={lastMove} />
      {/* (Its marks stand in a line of their own under it, always there: nothing lies on the board or on the one beside it.) */}
      <span class="sq-foot">
        {you && <span class="sq-mark you">{t("squads.youCaps")}</span>}
        {!you && next && <span class="sq-mark next">{t("squads.nextCaps")}</span>}
        {won === "draw" ? (
          <span class="sq-done draw" aria-hidden="true">
            ½
          </span>
        ) : won ? (
          <span class="sq-done" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="9" height="9">
              <path d="M2.6 8.6l3.4 3.4 7.4-8" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </span>
        ) : null}
      </span>
    </>
  );
  const cls = `sq-tiny${on ? " on" : ""}${over ? " over" : ""}${you ? " is-you" : ""}${won ? (won === "draw" ? " is-draw" : " is-won") : ""}`;
  const style = won && won !== "draw" ? { "--sq-won": won } : undefined;
  return onTap ? (
    <button type="button" class={cls} style={style} aria-label={t("squads.watch", { boards: label })} onClick={onTap}>
      {body}
    </button>
  ) : (
    <span class={cls} style={style} aria-label={label}>
      {body}
    </span>
  );
  },
  // (A new tap handler each time the screen draws is the same handler: it only says which board to open.)
  (a, b) => a.fen === b.fen && a.lastMove === b.lastMove && a.label === b.label && a.you === b.you && a.next === b.next && a.on === b.on && a.over === b.over && a.won === b.won && !a.onTap === !b.onTap,
);

/**
 * Every board in the lobby as tiny boards across the top, match by match: your squad's match ringed, YOU on your board
 * and NEXT on next turn's. Tappable (`onWatch`) only once you've moved this half: one opens full size.
 */
export function SquadsBoards({
  client,
  watching,
  onWatch,
}: {
  client: SquadsClient;
  /** The board on the big board ("key/board"). */
  watching: string | null;
  /** Null: not tappable now (you have a move to make). */
  onWatch: ((key: string, board: number) => void) | null;
}) {
  const list = shownMatches([...client.matches.values()]);
  if (!list.length) return null;
  const mine = client.mySquad?.id ?? null;
  const total = list.reduce((n, m) => n + m.boards.length, 0);
  return (
    <div class={`sq-boards n${Math.min(16, total)}`} role="list" aria-label={t("squads.everyBoard")}>
      {list.map((m) => (
        <MatchBoards key={m.key} m={m} client={client} mine={mine} watching={watching} onWatch={onWatch} />
      ))}
    </div>
  );
}

/** A finished board's mark: the winning squad's color, "draw", or null (still going). */
function wonBy(m: LocalMatch, b: LocalMatch["boards"][number]): string | null {
  if (!b.result) return null;
  if (b.result.winner === null) return "draw";
  const side = b.result.winner === "w" ? b.white : b.white === 0 ? 1 : 0;
  return squadColour(m.sides[side].squadId);
}

function MatchBoards({ m, client, mine, watching, onWatch }: { m: LocalMatch; client: SquadsClient; mine: number | null; watching: string | null; onWatch: ((key: string, board: number) => void) | null }) {
  const ours = m.sides.some((s) => s.squadId === mine);
  // (Your marks follow the board you're on: during the show after a turn's second half, still last turn's.)
  const marks = ours ? myBoards({ ...m, turn: shownTurn(m) }, client.myId) : null;
  return (
    <div role="listitem" data-tut={ours ? "sq-boards" : undefined} class={`sq-match${ours ? " ours" : ""}${m.state === "over" ? " done" : ""}`} style={{ "--sq-a": squadColour(m.sides[0].squadId), "--sq-b": squadColour(m.sides[1].squadId) }}>
      {m.boards.map((b) => (
        <SquadTiny
          key={b.id}
          fen={b.fen}
          lastMove={b.lastMove}
          label={t("squads.boardOf", { a: squadName(m.sides[0].squadId), b: squadName(m.sides[1].squadId), n: b.id + 1 })}
          you={!!marks && marks.you === b.id}
          next={!!marks && marks.next === b.id && marks.next !== marks.you}
          on={watching === `${m.key}/${b.id}`}
          over={!!b.result || m.state === "over"}
          won={wonBy(m, b)}
          onTap={onWatch ? () => onWatch(m.key, b.id) : undefined}
        />
      ))}
    </div>
  );
}

/** A small eye drawn in pixels (13 × 7): who's watching a board. */
const EYE = ["....XXXXX....", "..XX.....XX..", ".X...XXX...X.", "X...XXXXX...X", ".X...XXX...X.", "..XX.....XX..", "....XXXXX...."];
const EYE_PATH = EYE.flatMap((row, y) => [...row].flatMap((c, x) => (c === "X" ? [`M${x} ${y}h1v1h-1z`] : []))).join("");
export function EyeIcon() {
  return (
    <svg class="sq-eye" viewBox="0 0 13 7" shape-rendering="crispEdges" aria-hidden="true">
      <path d={EYE_PATH} fill="currentColor" />
    </svg>
  );
}

/** One watcher's pawn (their items on), drawn again only when their look or color changes. */
const WatcherPawn = memo(function WatcherPawn({ id, look, side }: { id: string; look: ItemLook | undefined; side: "w" | "b" }) {
  return (
    <span class="sq-watcher" data-id={id}>
      <Avatar look={look} side={side} />
    </span>
  );
});

/**
 * Who else is watching a board full size (Oct 14), over it: a small eye, then their profile pawns (their items on)
 * overlapping in one row, at most SQUADS_LOBBY.watching.shown, then "+N"; their names on hover; nothing when nobody
 * is. `board`: "key/board". `hide`: who never shows ("id,id": you and the board's own players). `colours`: each
 * player's pawn color on this board ("id:w,id:b"; white for anyone outside the match). It listens for who's watching
 * itself (`onViewers`), so a change draws these pawns again and nothing else; static, no animation.
 */
export const Watchers = memo(
  function Watchers({ client, board, hide, colours }: { client: SquadsClient; board: string; hide: string; colours: string }) {
    const [viewers, setViewers] = useState(() => client.viewers.get(board));
    useEffect(() => {
      setViewers(client.viewers.get(board));
      return client.onViewers(() => setViewers(client.viewers.get(board)));
    }, [client, board]);
    const sideOf = useMemo(() => new Map(colours.split(",").map((x) => [x.slice(0, x.lastIndexOf(":")), x.endsWith(":b") ? ("b" as const) : ("w" as const)])), [colours]);
    const skip = new Set(hide.split(","));
    const list = (viewers ?? []).filter((id) => !skip.has(id));
    if (!list.length) return null;
    const shown = list.slice(0, SQUADS_LOBBY.watching.shown);
    const names = list.map((id) => client.nameOf(id)).join(", ");
    return (
      <span class="sq-watchers" title={t("squads.watchingNames", { names })} role="img" aria-label={t("squads.watchingBoard", { names })}>
        <EyeIcon />
        <span class="sq-watchers-pawns">
          {shown.map((id) => (
            <WatcherPawn key={id} id={id} look={client.looks.get(id)} side={sideOf.get(id) ?? "w"} />
          ))}
        </span>
        {list.length > shown.length && <span class="sq-watchers-more">+{list.length - shown.length}</span>}
      </span>
    );
  },
  (a, b) => a.client === b.client && a.board === b.board && a.hide === b.hide && a.colours === b.colours,
);

/** The turn whose boards the screen shows: the one just played while its moves land (the show), else the current one. */
export function shownTurn(m: LocalMatch): number {
  if (m.state === "show" && m.last) {
    const e = m.last.events.find((x) => "turn" in x) as { turn: number } | undefined;
    if (e) return e.turn;
  }
  return m.turn;
}

/**
 * Scrolls the panel the bracket is in (never the page) just enough to show your squad's newest box whole, and never so far that it goes under
 * the card that stays at the panel's top (the box's scroll-margin-top, styles.css).
 */
function showOwnBox(bracket: HTMLElement) {
  const panel = bracket.closest<HTMLElement>(".sq-panel");
  const own = [...bracket.querySelectorAll(".sq-bcard.ours")].pop();
  if (!panel || !own) return;
  panel.scrollTop = 0;
  const room = panel.getBoundingClientRect();
  const box = own.getBoundingClientRect();
  const past = box.bottom - (room.bottom - parseFloat(getComputedStyle(panel).paddingBottom));
  const under = box.top - room.top - (parseFloat(getComputedStyle(own).scrollMarginTop) || 0);
  panel.scrollTop = Math.min(Math.ceil(past), under);
}

const bracketFormat = (round: number) => formatName((["relay", "pairs", "final"] as const)[round]!);
const bracketTitle = (round: number) => `${roundName(round)} · ${bracketFormat(round)}`;

/**
 * The bracket: round 1's four matches, round 2's two, the final; each with its squads, score and state. `follow` (a phone's panel): your
 * squad's newest box is brought into sight once each time this or that box changes, so it never fights a player who scrolls.
 */
export function Bracket({ lobby, mine, now, follow }: { lobby: NetSquadsLobby; mine: number | null; now?: number; follow?: string }) {
  const at = now ?? Date.now();
  const ref = useRef<HTMLDivElement>(null);
  const newest = lobby.bracket.filter((b) => b.squads.includes(mine as number)).sort((a, b) => a.round - b.round).pop()?.key;
  useLayoutEffect(() => {
    if (follow && ref.current) showOwnBox(ref.current);
  }, [follow, newest]);
  useFitLines(ref, [0, 1, 2].map(bracketTitle).join("\n"), 9);
  return (
    <div class="sq-bracket" aria-label={t("squads.theBracket")} ref={ref}>
      {[0, 1, 2].map((round) => (
        <div key={round} class="sq-bracket-round">
          <div class="sq-bracket-title" data-en={asEnglish(() => bracketTitle(round))}>
            <div data-fit={lang() === "en" ? undefined : ""}>
              {roundName(round)} <span class="muted">· {bracketFormat(round)}</span>
            </div>
          </div>
          {lobby.bracket
            .filter((b) => b.round === round)
            .map((b) => (
              <BracketCard key={b.key} b={b} mine={mine} now={at} />
            ))}
        </div>
      ))}
    </div>
  );
}

function BracketCard({ b, mine, now }: { b: NetBracketMatch; mine: number | null; now: number }) {
  const state =
    b.state === "over"
      ? t(b.how === "time" ? "squads.howTime" : b.how === "coin" ? "squads.howCoin" : b.how === "clinch" ? "squads.howClinch" : b.how === "admin" ? "squads.howEnded" : "squads.howScore")
      : b.state === "playing"
        ? t("squads.playing")
        : b.state === "break"
          ? t("squads.inSeconds", { n: Math.max(0, Math.ceil(((b.startsAt ?? now) - now) / 1000)) })
          : t("squads.waiting");
  return (
    <div data-tut={`sq-bracket-${b.key}`} class={`sq-bcard${b.squads.includes(mine as number) ? " ours" : ""} ${b.state}`}>
      {b.squads.map((id, i) => (
        <div key={i} class={`sq-bline${b.winner !== null && b.winner === id ? " won" : b.winner !== null ? " lost" : ""}`}>
          {id === null ? <span class="muted">—</span> : <SquadTag id={id} you={id === mine} />}
          <span class="sq-bpts">{b.points ? points(b.points[i]!) : ""}</span>
        </div>
      ))}
      <div class="sq-bstate">{state}</div>
    </div>
  );
}

/** "1st", "5th–8th": a placement in words. */
export const placementWords = placementText;

/** Mercenary: a squad's coins in the standings. */
function SquadCoins({ wallets, id }: { wallets: readonly NetWallet[]; id: number }) {
  const w = wallets.find((x) => x.squadId === id);
  return w ? <Coins n={w.coins} class="small" /> : null;
}
