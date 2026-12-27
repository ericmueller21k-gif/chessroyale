import { useLayoutEffect, useRef } from "preact/hooks";
import { ChatText } from "../chat-emoji.tsx";
import { medalOf, type Standing } from "../game.ts";
import type { ChatFloat } from "../chat.ts";
import { PlayerName } from "./PlayerName.tsx";
import { LiveNumber } from "./LiveNumber.tsx";
import { clockShown } from "../clock-text.ts";
import { StreakFire } from "./StreakFire.tsx";
import { Glyph } from "./Glyph.tsx";
import { nameEms, useFitLines } from "./Fit.tsx";
import { dec, lang, t } from "../i18n/index.ts";

/** Points with their sign, to `dp` decimals (Crowd 50 v 50's are kept to 2: scoreDp). */
const signed = (x: number, dp: number) => (x >= 0 ? "+" : "") + dec(x, dp);
/**
 * A phase 2 board decided, on its player's row (Standing.board): the word, or on the small rows (a phone's panel, its names
 * already short) a mark with the word as its title. While the board is on, nothing: the row is in, as any player still playing.
 */
const BOARD_WORD = { won: "match.boardWon", lost: "match.boardLost", drawn: "match.boardDrawn" } as const;
const BOARD_MARK = { won: "✓", lost: "✕", drawn: "½" } as const;
/** A row moving more places than this fades in at its new place rather than sliding there. */
const JUMP_ROWS = 4;

/**
 * The live leaderboard, styled like a racing timing tower. Rows slide to their
 * new places after every round; a red line marks the knockout cut, and the
 * players either side of it (the bubble) pulse. `compact` shows the top 5,
 * the bubble, you, and the bottom 5. A row that moves more than JUMP_ROWS places
 * fades in at its new place instead of sliding through the rows in between (a
 * reveal can reorder fifty at once).
 */
export function RaceTower({
  standings,
  cutoff,
  compact = false,
  mini = false,
  keep: keepOnly,
  done,
  cutLabel = t("match.cutLine"),
  floats,
  bank = true,
  avg = true,
  dp = 1,
  teams = false,
  marks = false,
  pin = false,
  room = false,
  row,
}: {
  standings: readonly Standing[];
  cutoff: number;
  compact?: boolean;
  /** Small rows with just position, name and points (the phone's scoreboard under the board). */
  mini?: boolean;
  /** Show only these players (positions among those still in, 0-based), with "⋯" between gaps. */
  keep?: ReadonlySet<number>;
  /** Players who have moved this round (shown in green while a round is being played). */
  done?: ReadonlySet<string>;
  /** Text on the cut line, e.g. "Cut after round 8". */
  cutLabel?: string;
  /**
   * Quick chat: an emoji someone just sent, floating up from their row for a moment. One whose sender has no row
   * here (the other team's, sent to everyone, or a teammate not shown) floats from the header, with a team chip
   * when it went to everyone.
   */
  floats?: ReadonlyMap<string, ChatFloat>;
  /**
   * The time bank column (off in the Hidden Boss's phase 2, from his phase change: each player's time is their board's
   * own clock then, on its tag, and the bank would show a clock nobody plays on).
   */
  bank?: boolean;
  /** The average column (off in a raid's list, whose names need its room; the phone's leaves it out too). */
  avg?: boolean;
  /** Decimals on the points (scoreDp: 2 in Crowd 50 v 50). */
  dp?: number;
  /** Everyone's rows ("All"): a small mark in each row's name cell for its team (white or black). */
  teams?: boolean;
  /**
   * A phase 2 board's result as its mark (✓, ✕, ½; the word its title), as the small rows show it: a computer's table beside the board,
   * whose names it cut ("Discover…": Nov 14's visual check). The phone's sheet, wider, keeps the word.
   */
  marks?: boolean;
  /**
   * Your own row pinned over the list (Eric, Dec 2: "it should show your name above number 1, pinned there at the top. And it still
   * says what place you're in"): between the header and row 1, outside the list's scroll, so it's always in view; your row stays in its
   * place in the list too. The rows then scroll inside the table (`.tower-scroll`), never the column around it, and only when the
   * player scrolls them. With no row of yours (a spectator), the pinned row's box stays, empty. docs/decisions/2026-12-03-crowd-standings-scroll.md.
   */
  pin?: boolean;
  /**
   * One team's party (the Hidden Boss's room, four players on one side): no place numbers (Eric, Dec 6: "You're all on the same
   * team"), and someone who left keeps their row's place with no gap before it, so the box's rows never move or change height.
   */
  room?: boolean;
  /** Each row's height (px), when its box sets it (TowerFit, the Hidden Boss room's four rows filling the phone's box). */
  row?: number;
}) {
  const pts = (x: number) => signed(x, dp);
  const ROW = row ?? (mini ? 22 : 30);
  const alive = standings.filter((s) => !s.out);
  const knockouts = cutoff < alive.length;
  // The highest-rated player still in, if there's a clear one: the one to fear.
  const best = Math.max(-1, ...alive.map((s) => s.rating ?? -1));
  const topRating = alive.filter((s) => s.rating === best).length === 1 ? best : null;
  let rows: (Standing & { rank: number })[] = standings.map((s, i) => ({ ...s, rank: i + 1 }));
  if (keepOnly) {
    rows = rows.filter((r) => !r.out && keepOnly.has(r.rank - 1));
  } else if (compact) {
    const keep = new Set<number>();
    const n = alive.length;
    for (let i = 0; i < Math.min(5, n); i++) keep.add(i);
    for (let i = Math.max(0, n - 5); i < n; i++) keep.add(i);
    for (let i = cutoff - 2; i <= cutoff + 1; i++) if (i >= 0 && i < n) keep.add(i);
    const me = alive.findIndex((s) => s.isYou);
    if (me >= 0) keep.add(me);
    rows = rows.filter((r) => !r.out && keep.has(r.rank - 1));
  }
  // Positions, leaving room for the knockout line and for "…" between skipped rows.
  const ys = new Map<string, number>();
  const gaps: number[] = [];
  let y = 0;
  let line: number | null = null;
  rows.forEach((r, k) => {
    const prev = rows[k - 1];
    if (prev && r.rank - prev.rank > 1) {
      gaps.push(y);
      y += ROW * 0.6;
    }
    if (knockouts && !r.out && r.rank - 1 === cutoff) {
      line = y;
      y += 10;
    }
    if (r.out && (!prev || !prev.out) && !room) y += 6;
    ys.set(r.id, y);
    y += ROW;
  });
  if (knockouts && line === null && rows.length && !compact && !keepOnly) line = y;
  // Rows that moved far since the last draw: drawn anew (a new key) where they land, fading in.
  const last = useRef(new Map<string, { y: number; n: number }>());
  const keys = new Map<string, string>();
  for (const r of rows) {
    const y1 = ys.get(r.id)!;
    const was = last.current.get(r.id);
    const n = was && Math.abs(y1 - was.y) > JUMP_ROWS * ROW ? was.n + 1 : (was?.n ?? 0);
    last.current.set(r.id, { y: y1, n });
    keys.set(r.id, n ? `${r.id}:${n}` : r.id);
  }
  const shown = new Set(rows.map((r) => r.id));
  // (For the tutorial's light: the first player on a full list with the fire, you aside.)
  const hot = mini ? undefined : rows.find((r) => !r.out && !r.isYou && r.streak !== undefined)?.id;
  const away = floats ? [...floats].filter(([id]) => !shown.has(id)).map(([, f]) => f).slice(-3) : [];
  /** A row's cells: its place, name, points, average, rating, bank and power-ups (the list's rows and the pinned one). */
  const cells = (r: Standing & { rank: number }) => (
    <>
      <span class={`t-pos${!r.out && r.streak !== undefined ? " streak" : ""}`}>
        {/* (A shared place is "T3"; of two digits beside a fire, the number alone: no room for the T.) */}
        <span class={`t-rank${!r.out && r.tie && (r.tie > 9 ? r.streak === undefined : r.streak !== undefined) ? " t-tie" : ""}`}>
          {r.out ? `${r.placement ?? "✕"}` : r.tie ? (r.tie > 9 && r.streak !== undefined ? r.tie : `T${r.tie}`) : r.rank}
        </span>
        {/* (A streak's fire: a badge on the rank square's corner, so the name keeps its room.) */}
        {!r.out && r.streak !== undefined && <StreakFire count={r.streak} />}
      </span>
      {/* (`--ems`: the name's width, so a long one is drawn smaller to fit beside its ✓, there or not yet: styles.css, .t-name-text.) */}
      <span class="t-name" style={{ "--ems": nameEms(r.name).toFixed(3) }}>
        {done?.has(r.id) && <span class="t-check">✓</span>}
        {teams && r.team && <span class={`team-chip ${r.team}`} title={r.team === "w" ? t("match.whiteTeam") : t("match.blackTeam")} />}
        {mini ? <span class="t-name-text">{r.name}</span> : <PlayerName class="t-name-text" name={r.name} uid={r.uid} you={r.isYou} bot={r.isBot} />}
        {r.practice && (
          <span class="t-practice" title={t("match.practiceTitle")}>
            <Glyph id="bulb" />
          </span>
        )}
        {/* (The Hidden Boss's phase 2: their board's result once it ends, after the name; the name gives way, never this.) */}
        {r.board && r.board !== "playing" && (
          <span class={`t-board ${r.board}`} title={t(BOARD_WORD[r.board])}>
            {mini || marks ? BOARD_MARK[r.board] : t(BOARD_WORD[r.board])}
          </span>
        )}
      </span>
      <span class="t-pts">{r.out ? t("match.outShort") : <LiveNumber value={r.points} format={pts} />}</span>
      <span class={`t-avg${!r.out && pts(r.avg).length > 5 ? " long" : ""}`}>{r.out ? "" : pts(r.avg)}</span>
      <span class={`t-elo${r.rating !== null && r.rating === topRating ? " top" : ""}`}>
        {r.rating !== null && r.rating === topRating && <Glyph id="fire" />}
        {r.rating ?? "—"}
      </span>
      <span class="t-bank">{r.out ? "" : clockShown(r.bankMs)}</span>
      <span class="t-pu">{r.out ? "" : r.practice ? "∞" : r.powerUps}</span>
    </>
  );
  // (A longer word than the English gets a smaller font in its column. The spans hold only their words: the header's styles and specs count them.)
  const head = useRef<HTMLDivElement>(null);
  const fits = lang() === "en" ? undefined : "";
  useFitLines(head, `${lang()} ${mini} ${bank} ${avg}`, 6);
  // (Nothing slides until the list has been painted once: its first height comes before its box is measured (MiniTower), and it opened
  // from one row over half a second, Dec 24. Two frames, as the box's first measures land inside the first.)
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = list.current!;
    requestAnimationFrame(() => requestAnimationFrame(() => (el.dataset.painted = "")));
  }, []);
  // (Your row with its real place in this list: Eric, Dec 2.)
  const mine = pin ? standings.map((s, i) => ({ ...s, rank: i + 1 })).find((s) => s.isYou) : undefined;

  return (
    <div
      data-tut={mini ? "scoreboard" : "scoreboard full-list"}
      class={`tower${compact ? " tower-compact" : ""}${mini ? " tower-mini" : ""}${bank ? "" : " tower-nobank"}${avg ? "" : " tower-noavg"}${pin ? " tower-pinned" : ""}${room ? " tower-room" : ""}`}
      style={{ "--row": `${ROW}px` }}
    >
      <div class="tower-head" ref={head}>
        <span data-fit={fits}>{t("match.pos")}</span>
        <span>{t("match.player")}</span>
        <span title={t("match.ptsTitle")} data-fit={fits}>{t("match.pts")}</span>
        <span title={t("match.avgTitle")} data-fit={fits}>{t("match.avg")}</span>
        <span title={t("match.eloTitle")} data-fit={fits}>{t("match.elo")}</span>
        <span title={t("match.bankTitleShort")} data-fit={fits}>{t("match.bank")}</span>
        <span title={t("match.unusedPowerUps")}>
          <Glyph id="bolt" label={t("match.unusedPowerUps")} />
        </span>
      </div>
      {pin && (
        <div class={`tower-row tower-pin${mine ? " you" : " empty"}${mine?.out ? " out" : ""}`}>
          {mine && cells(mine)}
        </div>
      )}
      <div class={pin ? "tower-scroll" : "tower-list"}>
        <div class="tower-rows" ref={list} style={{ height: `${y}px` }}>
          {gaps.map((g) => (
            <div key={`gap${g}`} class="tower-gap" style={{ transform: `translateY(${g}px)` }}>
              ⋯
            </div>
          ))}
          {line !== null && (
            <div class="tower-cut" style={{ transform: `translateY(${line}px)` }}>
              <span>{cutLabel}</span>
            </div>
          )}
          {rows.map((r) => {
            const i = r.rank - 1;
            const zone = !r.out && knockouts && i >= cutoff;
            const bubble = !r.out && knockouts && i >= cutoff - 2 && i <= cutoff + 1;
            const medal = medalOf(r, standings);
            const podium = medal ? ` p${medal}` : "";
            return (
              <div
                key={keys.get(r.id)}
                data-tut={r.id === hot ? "streak-row" : undefined}
                class={`tower-row${keys.get(r.id) !== r.id ? " jump" : ""}${r.isYou ? " you" : ""}${done?.has(r.id) ? " done" : ""}${done && !r.out && !done.has(r.id) ? " thinking" : ""}${zone ? " zone" : ""}${bubble ? " bubble" : ""}${r.out ? " out" : ""}${podium}`}
                style={{ transform: `translateY(${ys.get(r.id)}px)` }}
              >
                {cells(r)}
                {floats?.get(r.id) && (
                  <span key={floats.get(r.id)!.key} class="t-float" aria-hidden="true">
                    <ChatText text={floats.get(r.id)!.text} />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {away.length > 0 && (
        <div class="tower-floats" aria-hidden="true">
          {away.map((f) => (
            <span key={f.key} class="t-float away">
              {f.team && <span class={`team-chip ${f.team}`} />}
              <ChatText text={f.text} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
