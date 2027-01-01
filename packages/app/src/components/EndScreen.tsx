import { createContext, type ComponentChildren, type RefObject } from "preact";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { END_SCREEN as FX, QUESTS, RANKED_1V1, XP, XP_NONE_LINES, rankView, xpShownParts, type RankChange, type RankView, type XpGrant } from "@chessroyale/core";
import { account, playerName } from "../account.ts";
import { t, told } from "../i18n/index.ts";
import { Fit } from "./Fit.tsx";
import { rpStretches, shownAt, startShown, stillStretches, xpStretches, type Stretch } from "../end-bars.ts";
import { bossKit, placeFacing } from "../characters/kits.ts";
import { overShots, restsIn, resultFigures } from "./BossCharacter.tsx";
import { soleRows } from "../characters/body.ts";
import { drawnBox } from "../screens/TowerBar.tsx";
import { pawnLook } from "../looks.ts";
import { usePhoneRoom } from "./phone-room.ts";
import { questRowsBy, questsForYou, questsMovedBy, type QuestMoved } from "../quests.ts";
import { markXpFilled, xpFilled } from "../xp.ts";
import { SpriteAnim } from "./BossEffect.tsx";
import { YourPawn } from "./BossDock.tsx";
import { BossPortrait } from "./BossPortrait.tsx";
import { CoinStrip, type CoinStripApi } from "./CoinStrip.tsx";
import { QuestPicture } from "./QuestsOverlay.tsx";
import { BarRow, fmt, rankColor, unit, type TrackRefs } from "./RankBar.tsx";
import { RankUp } from "./RankUp.tsx";
import { RewardBox } from "./RewardBox.tsx";
import { EndScoresheets, useScoresheetsMoved } from "../scoresheets/EndScoresheets.tsx";
import { pixelCentered } from "../pixel-type.ts";
import { play, questSound, warmSounds, xpPing } from "../sound.ts";
// (Its stylesheet, end-screen.css, is imported in main.tsx after styles.css: home draws its rank row (RankBar.tsx) from it, so it loads with the
// first page, and its place in the cascade is set there, never by which screen first imports this file.)

/**
 * The end screen of every match (Eric, Nov 20; docs/decisions/2026-11-20-end-screen.md; the approved mockup, branch
 * `claude/end-screen-mockup`):
 *
 *   - The headline (EndHeadline): "Victory!" / "Defeat" in the God King's pixel type, and under it the match's line in the same type
 *     ("Floor 3 cleared!" green with a soft blink; "Floor 4 lost · 1 life left" red and still).
 *   - "XP EARNED" (on ranked, "RP EARNED" / "RP LOST" first, in the same spot): the number counts from 0, shrinks and lobs into its
 *     bar's row (mockup B, Dec 13: the rows under the middle, no box); the bar fills from where you were (the number under it counting with it), a rising ping with every step. A level (a division)
 *     reached: the bar flashes full, "Level 3!" pops, your pawn hops in a gold ring, and the bar goes on from 0.
 *   - Each screen's middle between the number and the bar: the floor's bosses 1-2-1 (EndDuo), the podium, the squads.
 *   - The coin strip under the XP bar (CoinStrip, Nov 25): when the fill ends, coins drop into a pile and the count rolls up.
 *   - The quests this match moved, each sliding to its new count after the bars.
 *
 * Nothing shifts: every box (the number's slot, the bars) has its size from the first frame, the game's XP still coming included; the
 * quests alone take their rows as they come (Eric's exception, Nov 26: no empty rows kept, the buttons under them may move once); the sequence only sets transforms, opacity and texts. Buttons work all the time; a tap anywhere else skips to the end (its
 * sounds stop). Reduced motion: the end at once, one ding. Timings: END_SCREEN in settings.ts.
 */

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The count-up's curve: quick, then easing onto the total. */
const easeOut = (t: number) => 1 - (1 - t) ** 3;
/** The fill's: smooth at both ends. */
const smooth = (t: number) => t * t * (3 - 2 * t);
/** "+150", "−14". */
/** A division up's emblem: one small bounce (end-screen.css `.es-bounce`), begun again if it's still going. */
function bounce(el: HTMLElement | null) {
  if (!el) return;
  el.classList.remove("es-bounce");
  void el.offsetWidth;
  el.classList.add("es-bounce");
}
const signed = (n: number) => `${n < 0 ? "−" : "+"}${fmt(Math.abs(n))}`;

// ---- The headline ----

export type EndTone = "win" | "loss" | "draw";

/** A headline title's largest size (px): over 12 characters, end-screen.css `.es-title-long`. */
const titleCap = (title: string) => (title.length > 12 ? "15px" : "22px");

/** `plain`: the line in body type, still. A long line (over 22 characters) a size smaller, so it stays on one line on a phone.
 * `en`: the title in English: the row keeps the height its size gives, whatever size another language's title takes. */
export function EndHeadline({ title, en, line, lineEn = line, tone, plain = false }: { title: ComponentChildren; en?: string; line: string; lineEn?: string; tone: EndTone; plain?: boolean }) {
  return (
    <div class={`es-head es-${tone}${plain ? " es-plain" : ""}`} data-tut="end-head">
      {/* (Its letter count, so a title fits clear of the match's gear: end-screen.css, `.results-top > .es-head > .es-title`.) */}
      <h1
        class={`boss-title es-title${typeof title === "string" && title.length > 12 ? " es-title-long" : ""}`}
        style={typeof title === "string" ? { "--es-n": String(title.length), ...(en && en !== title ? { "--es-en": String(en.length), "--es-en-cap": titleCap(en) } : {}), ...pixelCentered(title) } : undefined}
        data-testid="es-title"
      >
        {title}
      </h1>
      {/* (The match's line when it has one. A screen whose headline has none (you resigned, out in the crowd) never gets one later, so
          no blank line is kept: it was a gap three times the one under the title, Nov 25.) */}
      {line && (
        <p class={`es-line${line.length > 22 ? " es-line-long" : ""}`} data-testid="es-line" style={plain ? undefined : { "--es-n": String(line.length), ...(lineEn !== line ? { "--es-en": String(lineEn.length), "--es-en-px": lineEn.length > 22 ? "5px" : "6px" } : {}), ...pixelCentered(line) }}>
          {line}
        </p>
      )}
    </div>
  );
}

// ---- The bosses, 1-2-1 ----

/** The lineup's box (px): its size, its row's height with your pawn, what the gap and your pawn add to its width (end-screen.css), the two behind lifted off its floor, the front one's middle (of two: a little right). Set inline. */
const LINEUP = { w: 220, h: 104, row: 108, you: 92, backLift: 14, front: 0.5, frontOfTwo: 0.58 };
/** The two behind, left and right. (Bramble stands on the left and is drawn over the front one, so nobody covers any of him; on the right Wrangler's rope did. Eric, Dec 28.) */
const behind = (names: readonly string[]): readonly string[] => {
  const two = names.slice(1, 3);
  return two[1] && bossKit(two[1])?.barOver ? [two[1], two[0]!] : two;
};
const overOf = (result: EndTone) => (result === "win" ? "crowd" : result === "loss" ? "boss" : "draw");

type Box = { top: number; bottom: number; left: number; right: number };
/**
 * One boss as the lineup draws him: his scale, fit to his idle's drawn part (so he keeps his size against the others, docs/rules/eric.md),
 * that part (`idle`, his place), every figure this result plays him in (`all`: his idle and his end beat, `resultFigures`, as ResultDuo
 * keeps room for) and whether he's turned to face your pawn.
 */
function lineupFigure(name: string, result: EndTone, box: { w: number; h: number }) {
  const kit = bossKit(name);
  if (!kit) return null;
  const idleName = kit.anims.idle ?? "idle";
  const drawn = drawnBox(name, kit.ch, idleName);
  // (Bramble: his hat rises over his place as it does over his bar, so he's as big as he was beside the others; `lineupRoom` keeps its room. Dec 28.)
  const idle = { ...drawn, top: drawn.top + (kit.barOver ?? 0) };
  const all = drawnBox(name, kit.ch, [...new Set([idleName, ...resultFigures(kit, overOf(result))])]);
  const scale = Math.min(FX.bossMaxScale, box.w / (idle.right - idle.left), box.h / (idle.bottom - idle.top));
  return { kit, idle, all, scale, mirror: placeFacing(kit, kit.ch, "results").mirror };
}

/**
 * The room (px) the lineup keeps past its box on each side for what its bosses' end beats draw outside their idles (Dec 17: Ginger's victory
 * rose 37 px into the XP line, Don Dough's reached 39 px right onto your pawn). Each figure stands where his idle puts him; only the room grows.
 */
export function lineupRoom(names: readonly string[], result: EndTone): Box {
  const front = names[0];
  const back = behind(names);
  const room = { top: 0, bottom: 0, left: 0, right: 0 };
  const take = (f: ReturnType<typeof lineupFigure>, x: (w: number) => number, floor: number) => {
    if (!f) return;
    const { idle, all, scale: s } = f;
    const w = (idle.right - idle.left) * s;
    // (Turned about his idle's middle, as `.es-mirror`: what reaches past his left then reaches past his right.)
    const [l, r] = [(idle.left - all.left) * s, (all.right - idle.right) * s];
    const x0 = x(w);
    room.left = Math.max(room.left, (f.mirror ? r : l) - x0);
    room.right = Math.max(room.right, x0 + w + (f.mirror ? l : r) - LINEUP.w);
    room.top = Math.max(room.top, (idle.bottom - idle.top) * s + (idle.top - all.top) * s - (LINEUP.h - floor));
    room.bottom = Math.max(room.bottom, (all.bottom - idle.bottom) * s - floor);
  };
  const at = names.length === 2 ? LINEUP.frontOfTwo : LINEUP.front;
  if (front) take(lineupFigure(front, result, FX.frontBoss), (w) => at * LINEUP.w - w / 2, 0);
  back.forEach((n, i) => take(lineupFigure(n, result, FX.backBoss), (w) => (i === 0 ? 0 : LINEUP.w - w), LINEUP.backLift));
  for (const k of ["top", "bottom", "left", "right"] as const) room[k] = Math.ceil(room[k]);
  return room;
}

/** How far (px) the front boss's soles, as he ends up, are over the lineup's floor (his idle's lowest px, his shadow's): your pawn's line. */
export function lineupSole(names: readonly string[], result: EndTone): number {
  const f = names[0] ? lineupFigure(names[0], result, FX.frontBoss) : null;
  return f ? (f.idle.bottom - f.kit.ch.foot[1] - soleRows(f.kit.ch, restsIn(f.kit, overOf(result)))) * f.scale : 0;
}

/** One boss's figure in his result beat, placed by his idle's drawn part, at `scale` screen px a sprite px; turned to face your pawn. */
function Figure({ name, result, box }: { name: string; result: EndTone; box: { w: number; h: number } }) {
  const [since] = useState(() => Date.now());
  const f = lineupFigure(name, result, box);
  if (!f) return <BossPortrait boss={{ name, icon: "" }} class="es-portrait" label={name} />;
  const { kit, idle: b, scale, mirror } = f;
  const ch = kit.ch;
  // (A win: their defeat; a loss: their victory, gloating; a draw: smug, or standing. The battle's end screen's rule: overShots.)
  const { anim, then } = overShots(kit, overOf(result));
  return (
    <span class={`es-fig${mirror ? " es-mirror" : ""}`} style={{ width: `${(b.right - b.left) * scale}px`, height: `${(b.bottom - b.top) * scale}px` }}>
      <SpriteAnim ch={ch} anim={anim} then={then} since={since} class="es-fig-cv" style={{ width: `${ch.w * scale}px`, height: `${ch.h * scale}px`, left: `${-b.left * scale}px`, top: `${-b.top * scale}px` }} />
    </span>
  );
}

/**
 * The floor's bosses (1 to 3): the first in front, in the middle; the others behind him, one each side, a little smaller and darker
 * (Eric: "overlapped in a 121 style, 1 in front 2 behind"). Its box is the same size for 1, 2 or 3, plus the room their end beats
 * reach past it (`lineupRoom`): its margins (under it, the row's padding, so its feet stay on your pawn's), so your pawn stands clear.
 */
export function BossLineup({ names, result, room = lineupRoom(names, result) }: { names: readonly string[]; result: EndTone; room?: Box }) {
  const front = names[0];
  const back = behind(names);
  const at = names.length === 2 ? LINEUP.frontOfTwo : LINEUP.front;
  return (
    <div
      class={`es-lineup es-n${names.length}`}
      aria-label={t("results.theBosses", { names: names.join(", ") })}
      data-testid="es-lineup"
      style={{ width: `${LINEUP.w}px`, height: `${LINEUP.h}px`, margin: `${room.top}px ${room.right}px 0 ${room.left}px` }}
    >
      {back.map((n, i) => (
        <span key={n} class={`es-back es-back-${i}`} style={{ bottom: `${LINEUP.backLift}px`, zIndex: bossKit(n)?.barOver ? 3 : undefined }}>
          <Figure name={n} result={result} box={FX.backBoss} />
        </span>
      ))}
      {front && (
        <span class="es-front" style={{ left: `${at * 100}%` }}>
          <Figure name={front} result={result} box={FX.frontBoss} />
        </span>
      )}
    </div>
  );
}

/** The row is never drawn less tall than this for a climb's end (px). */
const MIN_DUO_PX = 65;

/** The bosses and your pawn in one row, the pawn facing them. `hopAt`: when a level was reached (its hop and ring). The row's height grows by
 *  the room the bosses' end beats take over and under the lineup. */
export function EndDuo({ names, result, hopAt, side = "w" }: { names: readonly string[]; result: EndTone; hopAt: number; side?: "w" | "b" }) {
  const room = lineupRoom(names, result);
  const tall = LINEUP.row + room.top + room.bottom;
  const wide = LINEUP.w + room.left + room.right + LINEUP.you;
  // (A climb's end on a phone, Dec 24: smaller by what its row of beaten bosses needs to stand whole above the button.)
  const row = usePhoneRoom(".tw-climb-bosses", (el, h) => el.style.setProperty("--es-tall", h === null ? "1" : String(Math.max(MIN_DUO_PX, h) / tall)), [tall]);
  return (
    <div ref={row} class={`es-duo es-is-${result}`} style={{ height: `${tall}px`, paddingBottom: `${room.bottom}px`, "--duo-w": `${wide}px`, "--es-sole": `${lineupSole(names, result)}px` }} data-room={`${room.top} ${room.right} ${room.bottom} ${room.left}`}>
      <BossLineup names={names} result={result} room={room} />
      <EndPawn hopAt={hopAt} side={side} />
    </div>
  );
}

/** Your pawn, as on the board; a level reached: a gold ring bursts from it as it hops (drawn again for each level: its key). */
export function EndPawn({ hopAt, side = "w" }: { hopAt: number; side?: "w" | "b" }) {
  return (
    <div class={`es-pawn${hopAt ? " es-lvl-on" : ""}`} key={hopAt}>
      <span class="es-ring" aria-hidden="true" />
      <YourPawn look={pawnLook({ id: "", isYou: true, isBot: false }).look} side={side} hopAt={hopAt} />
    </div>
  );
}

// ---- The earned numbers and their bars ----

/**
 * "XP EARNED" (or "RP EARNED" / "RP LOST") and its number, in a box of fixed height: the number counts up here, then lobs into its
 * bar. `why`: in place of the number, why there's none ("No XP: test game."). `parts`: what made it, small, under it ("Win +50").
 * `over`: drawn over the whole box, the box keeping its size (a won tower floor's tickets in the XP's place, Eric, Dec 10).
 */
function EarnedSlot({ kind, slot, down, why, parts, games = false, unranked = false, over }: { kind: "xp" | "rp"; slot: RefObject<HTMLSpanElement>; down: boolean; why: string | null; parts: string; games?: boolean; unranked?: boolean; over?: ComponentChildren }) {
  return (
    <div class={`es-earned es-earned-${kind}${down ? " es-down" : ""}${why ? (parts ? " es-why-parts" : " es-why") : ""}`} data-testid={`es-earned-${kind}`}>
      {/* (Placement games earn no RP, Eric, Nov 25: their slot says what they are.) */}
      {(() => {
        const label = t(kind === "xp" ? "results.xpEarned" : games ? "results.placement" : unranked ? "results.unranked" : down ? "results.rpLost" : "results.rpEarned");
        return (
          <span class="es-earned-label" style={pixelCentered(label, 1)}>
            {label}
          </span>
        );
      })()}
      {/* (Keyed: a skip tap before the XP came writes the number's text by hand; the line that comes after must be a new element, or it
          kept that "+0", Nov 25.) */}
      {why ? (
        <span class="es-earned-why" key="why">
          {why}
        </span>
      ) : (
        <span class="es-earned-num" key="num" ref={slot}>
          {down ? "0" : "+0"}
        </span>
      )}
      {/* (What made it, when there's something to say: no blank line kept, Nov 25: one gap between containers.) */}
      {parts && <span class="es-parts">{parts}</span>}
      {/* (Drawn over the box once its number has gone into the bar: a won tower floor's tickets, Dec 10, components/Ticket.tsx.) */}
      {over}
    </div>
  );
}

export interface TrackPlan {
  kind: "xp" | "rp";
  /** What it earned, as one count (XP; RP: rank points): the spot's number and the row's gain. 0: nothing counted. */
  earned: number;
  /** A level's (a division's) size, for the pings' pitch: XP.perLevel, or RANKED_1V1.pointsPerDivision. */
  per: number;
  /**
   * The count, stretch by stretch, and what each crossing does (end-bars.ts): a level or a division reached, a new tier (the rank-up), a
   * division lost. A still rank: one stretch where it stands; placements: none (their bar counts games).
   */
  stretches: readonly Stretch[];
  /** A plan that only shows where you are (placements, the game that places you, a rank with no points named, an unranked game). */
  still?: boolean;
  /** Placements: the bar counts games ("1 of 5 games"), not RP (Eric, Nov 25). */
  games?: { played: number; of: number };
  /** A still rank's words for the spot ("Gold III – 45", "Placement 2/5"). */
  title?: string;
  /** An unranked game (Dec 17): why it didn't count, under "This game didn't count for rank." in the spot. */
  note?: string;
}

function useTrackRefs(): TrackRefs {
  return { box: useRef(null), gain: useRef(null), who: useRef(null), level: useRef(null), fill: useRef(null), pop: useRef(null), now: useRef(null), emblem: useRef(null) };
}

/** An amount counted so far as XP, for its ping's pitch (xpPingHz): XP as it is; RP by its bar's share (a full bar as a level). */
const asXp = (plan: { per: number }, counted: number) => (Math.abs(counted) * XP.perLevel) / plan.per;
/** The words after a bar's number: " / 80 RP", or " RP" for an open count (a top tier, Radiant I past 80; home's row says the same). */
const tailOf = (kind: "xp" | "rp", of: number | null) => (of === null ? ` ${unit(kind)}` : ` / ${fmt(of)} ${unit(kind)}`);

/**
 * The bar as a row, no box (Eric's pick of mockup B, Dec 13, on every end page since the same day): one line with the name (RP: the
 * division; XP: your name and level) and the landed gain at its right, then the bar with where you are ("43 / 80 RP") beside it. The RP
 * row's emblem is drawn big at the plate's left, beside both rows.
 */
function Track({ plan, refs, emblem }: { plan: TrackPlan; refs: TrackRefs; emblem?: string | null }) {
  // (Where the count starts; placements count games.)
  const at = plan.stretches.length ? startShown(plan.stretches) : null;
  const g = plan.games;
  const id = plan.kind === "rp" ? (emblem !== undefined ? emblem : (at?.emblem ?? null)) : null;
  const value = g ? g.played : (at?.now ?? 0);
  return (
    <BarRow
      kind={plan.kind}
      down={plan.earned < 0}
      color={plan.kind === "rp" ? rankColor(id) : undefined}
      emblem={plan.kind === "rp" ? id : undefined}
      who={
        <span ref={refs.who} data-testid={`es-who-${plan.kind}`}>
          {g ? t("results.placementGames") : plan.kind === "rp" ? at?.label : playerName()}
        </span>
      }
      level={plan.kind === "xp" ? at?.label : undefined}
      share={g ? Math.min(1, g.played / g.of) : (at?.share ?? 0)}
      now={fmt(value)}
      tail={g ? ` ${t("results.ofPlacementGames", { of: fmt(g.of) })}` : tailOf(plan.kind, at ? at.of : plan.per)}
      refs={refs}
      max={g ? g.of : plan.per}
      value={value}
    />
  );
}

// ---- The quests ----

/**
 * The quests this match moved (every end screen; Eric: "show if your current match impacted any of your current quests"): exactly as
 * many rows as it moved (at most END_SCREEN.questRows), no empty row kept (Eric, Nov 26: "if there's 3 quests that you checked off, then
 * there's 3 quests, and then it starts after that"; the buttons under them may move once as they come). Each row: its picture, name and
 * goal, a bar at the old count, the count, its reward. None moved (or still asking): one centered line.
 *
 * `day` (ranked 1 v 1's end page, Eric, Nov 25: never "No quests moved this game"): every quest you have, the dailies then the weekly
 * (a box of QUESTS.maxDailies + 1 rows, always), each at its count; the ones this game moved lit (`es-q-lit`) and sliding to theirs.
 */
function QuestRows({ moves, box, line, day = false, foot }: { moves: readonly (QuestMoved & { moved?: boolean })[] | null; box: RefObject<HTMLDivElement>; line: string; day?: boolean; /** At the box's foot (Dec 17): the "Item scoresheets ›" line. */ foot?: ComponentChildren }) {
  const one = !moves || moves.length === 0;
  return (
    <div class={`es-quests${one ? " es-quests-one" : ""}`} ref={box} data-testid="es-quests">
      {/* (None, or still asking: one line, "QUESTS" and why beside it, Eric, Nov 25: "we don't need 800 feet of empty space". Rows: as many
          as there are, no empty ones kept.) */}
      {!moves || moves.length === 0 ? (
        <p class="es-quests-none">
          <strong class="es-quests-head">
            <QuestsWord day={day} />
          </strong>{" "}
          {line}
        </p>
      ) : (
        <span class="es-quests-head">
          <QuestsWord day={day} />
        </span>
      )}
      {!moves || moves.length === 0 ? null : (
        moves.slice(0, day ? DAY_ROWS : FX.questRows).map((m) => {
          // (A quest this game didn't move stands at its count; one already done shows done, still.)
          const lit = m.moved !== false;
          const done = !lit && m.quest.progress >= m.quest.target;
          return (
          <div class={`es-q${m.quest.target >= 10 ? " es-q-ten" : ""}${day && lit ? " es-q-lit" : ""}${done ? " es-q-done es-q-still" : ""}`} key={m.quest.id} data-from={m.from} data-to={m.quest.progress} data-target={m.quest.target} data-moved={lit ? "1" : "0"} data-testid="es-q">
            <span class="es-q-pic">
              <QuestPicture icon={m.quest.icon} />
            </span>
            <span class="es-q-text">
              <strong>{m.quest.name}</strong>
              <span class="es-q-goal">{m.quest.goal}</span>
            </span>
            <span class="es-q-bar">
              <span class="es-q-fill" style={{ transform: `scaleX(${m.from / m.quest.target})` }} />
            </span>
            <span class="es-q-count">
              {m.from}/{m.quest.target}
              {done ? " ✓" : ""}
            </span>
            <span class="es-q-reward">{t("quests.xpPlus", { n: fmt(m.quest.reward.xp) })}</span>
          </div>
          );
        })
      )}
      {foot}
    </div>
  );
}

/** The day's quest box: up to QUESTS.maxDailies dailies and the weekly. */
const DAY_ROWS = QUESTS.maxDailies + 1;

// ---- The plans ----

/** Your XP while the game's is still coming (or none came): your profile's, read once, so the bar stands still meanwhile. */
function xpPlan(xp: XpGrant | null | undefined, waited: number): TrackPlan {
  const ok = xp && !xp.none;
  const before = ok ? xp.before : (xp?.before ?? waited);
  const earned = ok ? xp.after - xp.before : 0;
  return { kind: "xp", earned, per: XP.perLevel, stretches: xpStretches(before, earned) };
}

/**
 * A ranked game's plan: its points counted along the ladder, division by division (RANKED_1V1.pointsPerDivision each), into and out of
 * the top tiers too (end-bars.ts). Placements, the game that places you, a rank with no points named and an unranked game (`note`: why)
 * show where you are, still.
 */
export function rpPlan(c: RankChange | null, now: RankView | null, note?: string | null): TrackPlan {
  const per = RANKED_1V1.pointsPerDivision;
  const counted = c && !note ? rpStretches(c) : null;
  if (counted) return { kind: "rp", earned: c!.points!, per, stretches: counted };
  const v = c?.after ?? now ?? rankView(null);
  return { kind: "rp", earned: 0, per, stretches: stillStretches(v), still: true, games: v.placement ?? undefined, title: v.label, ...(note ? { note } : {}) };
}

// ---- The sequence ----

/**
 * When the sequence plays. A real game's page has none of this: it plays as its result comes ("play"). A tutorial's waits for the step about it
 * ("wait": every number and bar stands at its old value), and is at its end at once for anyone past that step ("end"). "fill": what was earned
 * stands by its bar at once and the bar fills, with no count first, for a step that lights the bar alone.
 */
export type EndCue = "wait" | "play" | "fill" | "end";
export const EndCued = createContext<EndCue>("play");

interface Step {
  plan: TrackPlan;
  slot: RefObject<HTMLSpanElement>;
  refs: TrackRefs;
}

/**
 * Runs the end screen's sequence once `ready`: for each step (RP then XP on ranked; XP alone elsewhere) the count, the lob and the
 * fill; then the quests (`quests`: their rows drawn). Only transforms, opacity and texts change. A tap anywhere but a button or a field
 * skips to the end, the same as a remount after it ran, or a tutorial gone on past it (`already`). `onLevel`: a level reached (the pawn's hop).
 */
function useEndSequence(o: { ready: boolean; already: boolean; /** No count and no lob: the cue "fill". */ straight: boolean; steps: readonly Step[]; coins: RefObject<CoinStripApi>; quests: RefObject<HTMLDivElement>; questsIn: () => Promise<void>; root: RefObject<HTMLElement>; spot?: RefObject<HTMLDivElement>; onLevel: () => void; onEmblem: (id: string | null) => void; onUp: (up: { from: RankView; to: RankView }) => Promise<void>; closeUp: () => void; onStart: () => void; onDone: () => void }) {
  const opts = useRef(o);
  opts.current = o;
  // (The skip, from the first frame: a tap before the game's XP has come skips too.)
  const skipped = useRef(false);
  const skip = useRef<() => void>(() => void (skipped.current = true));
  useLayoutEffect(() => {
    const tap = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (t?.closest?.("button, a, input, select, textarea, label, [role='button'], [role='dialog'], .mm-corner")) return;
      skip.current();
    };
    document.addEventListener("pointerdown", tap, true);
    return () => document.removeEventListener("pointerdown", tap, true);
  }, []);
  useLayoutEffect(() => {
    if (o.already) skip.current();
  }, [o.already]);

  useLayoutEffect(() => {
    if (!o.ready) return;
    const { steps, quests, questsIn, root } = opts.current;
    const set = (s: "run" | "done") => {
      root.current?.setAttribute("data-es", s);
      if (s === "done") opts.current.onDone();
    };
    const timers: number[] = [];
    const frames: number[] = [];
    // (The ranked page's one spot (Eric, Dec 13): RP's number shows first, then XP's in its place.)
    const show = (kind: "xp" | "rp") => {
      const spot = opts.current.spot?.current;
      spot?.setAttribute("data-show", kind === "rp" && spot.querySelector(".es-earned-rp") ? "rp" : "xp");
    };
    let anim: Animation | null = null;
    let stopped = false;
    const sound = (name: "xpPing" | "xpLand" | "xpDing" | "acLevel" | "questTick" | "questDone", xp?: number, count?: boolean) => {
      if (stopped) return;
      if (name === "xpPing") xpPing(xp ?? 0, count);
      else if (name === "questTick" || name === "questDone") questSound(name === "questTick" ? "tick" : "done");
      else play(name);
    };
    const wait = (ms: number) => new Promise<void>((r) => timers.push(window.setTimeout(r, ms)));
    const run = (ms: number, frame: (k: number) => void) =>
      new Promise<void>((r) => {
        const s = performance.now();
        const f = (now: number) => {
          if (stopped) return;
          // (Never below 0: a frame's time is its vsync, which on a busy main thread comes before a run begun just ahead of that
          // frame, and smooth() of a negative k runs past 1 (smooth(-1) is 5): the bar shot full for a frame, then fell back
          // (main, Nov 26).)
          const k = Math.min(1, Math.max(0, (now - s) / ms));
          frame(k);
          if (k < 1) frames.push(requestAnimationFrame(f));
          else r();
        };
        frames.push(requestAnimationFrame(f));
      });

    /**
     * The row at a count: the fill, the number and the words after it ("/ 80 RP", or " RP" for an open count); `all`: its name and emblem
     * too. A crossing sets them all at once, so the name and the number never disagree (the Dec 17 playtest's F13: "Gold III, 0 / 80").
     */
    const draw = (st: Step, s: Stretch, n: number, all = false) => {
      const { plan, refs } = st;
      const v = shownAt(s, n);
      if (refs.fill.current) refs.fill.current.style.transform = `scaleX(${v.share})`;
      const box = refs.now.current;
      if (box?.firstChild) box.firstChild.textContent = fmt(v.now);
      const tail = box?.querySelector("small");
      const words = tailOf(plan.kind, v.of);
      if (tail && tail.textContent !== words) tail.textContent = words;
      if (!all) return;
      if (plan.kind === "rp") {
        if (refs.who.current) refs.who.current.textContent = v.label;
        opts.current.onEmblem(v.emblem);
      } else if (refs.level.current) refs.level.current.textContent = v.label;
    };
    const shownNum = (st: Step, v: number) => (st.plan.kind === "rp" && st.plan.earned < 0 ? fmt(Math.abs(v)) : signed(v));
    const endState = (st: Step) => {
      const { plan, refs, slot } = st;
      if (plan.still) return;
      if (slot.current) {
        slot.current.getAnimations?.().forEach((a) => a.cancel());
        slot.current.textContent = shownNum(st, plan.earned);
        slot.current.classList.add("es-settled");
      }
      if (refs.gain.current && plan.earned !== 0) {
        refs.gain.current.textContent = `${signed(plan.earned)} ${unit(plan.kind)}`;
        refs.gain.current.classList.add("on");
      }
      const last = plan.stretches.at(-1)!;
      draw(st, last, last.to, true);
    };
    let questsShown = false;
    const questsEnd = () => {
      if (questsShown) return;
      questsShown = true;
      for (const row of quests.current?.querySelectorAll<HTMLElement>(".es-q") ?? []) {
        const to = Number(row.dataset.to);
        const target = Number(row.dataset.target);
        row.querySelector<HTMLElement>(".es-q-fill")!.style.transform = `scaleX(${Math.min(1, to / target)})`;
        row.querySelector<HTMLElement>(".es-q-count")!.textContent = to >= target ? `${to}/${target} ✓` : `${to}/${target}`;
        row.classList.toggle("es-q-done", to >= target);
      }
    };
    // (Skipped, reduced motion, or already run: every number at its end; the quests at theirs once they're drawn.)
    const finish = (ding: boolean) => {
      stopped = true;
      opts.current.closeUp();
      timers.forEach(clearTimeout);
      frames.forEach(cancelAnimationFrame);
      anim?.cancel();
      for (const st of steps) endState(st);
      // (The last step's: XP, or an unranked game's line.)
      show(steps.at(-1)!.plan.kind);
      if (ding) play("xpDing");
      // (The coins at their end too; reduced motion: one clink.)
      opts.current.coins.current?.end(ding);
      void questsIn().then(() => {
        questsEnd();
        set("done");
      });
    };
    skip.current = () => finish(false);
    if (skipped.current || o.already) {
      finish(false);
      return () => void (stopped = true);
    }
    opts.current.onStart();
    if (reduced()) {
      finish(true);
      return () => void (stopped = true);
    }
    set("run");
    warmSounds(["acLevel", "questDone"]);

    const count = async (st: Step) => {
      const { plan, slot } = st;
      const el = slot.current;
      if (!el || plan.still || plan.earned === 0) return;
      el.parentElement?.classList.add("es-live");
      let last = -1;
      let lastPing = 0;
      await run(FX.countMs, (k) => {
        const v = Math.round(plan.earned * easeOut(k));
        if (v === last) return;
        last = v;
        el.textContent = shownNum(st, v);
        const now = performance.now();
        if (v !== 0 && now - lastPing >= FX.pingGapMs) {
          lastPing = now;
          sound("xpPing", asXp(plan, v), true);
        }
      });
    };

    const lob = async (st: Step) => {
      const el = st.slot.current;
      const to = st.refs.gain.current;
      if (!el || !to || st.plan.still || st.plan.earned === 0) return;
      const a = el.getBoundingClientRect();
      const b = to.getBoundingClientRect();
      const dx = b.left + b.width / 2 - (a.left + a.width / 2);
      const dy = b.top + b.height / 2 - (a.top + a.height / 2);
      // (Up and over: the arc's top is above both ends.)
      const lift = FX.lobLift;
      anim = el.animate(
        [
          { transform: "translate(0, 0) scale(1)", offset: 0 },
          { transform: `translate(${dx * 0.12}px, ${-lift * 0.55}px) scale(0.86)`, offset: 0.2, easing: "ease-out" },
          { transform: `translate(${dx * 0.5}px, ${Math.min(0, dy) - lift}px) scale(0.6)`, offset: 0.52, easing: "ease-in" },
          { transform: `translate(${dx}px, ${dy}px) scale(${FX.lobEndScale})`, offset: 1 },
        ],
        { duration: FX.lobMs, fill: "forwards" },
      );
      await anim.finished.catch(() => undefined);
      if (stopped) return;
      anim.cancel();
      anim = null;
      land(st);
    };

    /** The number is by its bar. */
    const land = (st: Step) => {
      const el = st.slot.current;
      const to = st.refs.gain.current;
      if (!el || !to || st.plan.still || st.plan.earned === 0) return;
      sound("xpLand");
      // (The slot keeps its record: the total, quieter, faded back in.)
      el.textContent = shownNum(st, st.plan.earned);
      el.classList.add("es-settled");
      to.textContent = `${signed(st.plan.earned)} ${unit(st.plan.kind)}`;
      to.classList.add("on");
      st.refs.box.current?.classList.add("es-landed");
    };

    const fill = async (st: Step) => {
      const { plan, refs } = st;
      if (plan.still || plan.earned === 0) return;
      const gain = Math.abs(plan.earned);
      const ms = Math.round(FX.fillMs.min + (FX.fillMs.max - FX.fillMs.min) * Math.min(1, gain / plan.per));
      const first = plan.stretches[0]!.from;
      let lastPing = 0;
      let lastShown = first;
      // (Stretch by stretch (end-bars.ts), each crossing a pause: a level or a division reached, a new tier, a division lost.)
      for (const [i, s] of plan.stretches.entries()) {
        const was = plan.stretches[i - 1];
        if (was?.then === "tier") {
          // (A new tier (Eric, Dec 16): the full bar held, then the rank-up over the page; the new rank under it as it closes.)
          await wait(FX.rankUpWaitMs);
          if (stopped) return;
          await opts.current.onUp({ from: was.frame.view!, to: s.frame.view! });
          if (stopped) return;
          draw(st, s, s.from, true);
        } else if (was?.then === "up") {
          // (A level or a division reached: the full bar flashes and "Level 3!" pops; then the new one's name, emblem and empty bar
          // together. Exactly on the edge it ends there, at 0 (Eric, Dec 17: never "80 / 80").)
          refs.box.current?.classList.remove("es-lvl");
          void refs.box.current?.offsetWidth;
          refs.box.current?.classList.add("es-lvl");
          if (refs.pop.current) refs.pop.current.textContent = `${s.frame.label}!`;
          sound("acLevel");
          if (plan.kind === "xp") opts.current.onLevel();
          await wait(FX.levelMs);
          if (stopped) return;
          draw(st, s, s.from, true);
          // (A division up: its new emblem's one small bounce, Eric, Dec 16.)
          if (plan.kind === "rp") bounce(refs.emblem.current);
        } else if (was?.then === "down") {
          // (A division lost: the lower one at its top (79) at once, a beat, then on down.)
          draw(st, s, s.from, true);
          await wait(FX.levelMs);
          if (stopped) return;
        }
        lastShown = s.from;
        if (s.to === s.from) continue;
        const a = s.from;
        await run(Math.max(FX.stretchMinMs, (ms * Math.abs(s.to - a)) / gain), (k) => {
          const shown = Math.round(a + (s.to - a) * smooth(k));
          if (shown === lastShown) return;
          lastShown = shown;
          draw(st, s, shown);
          const now = performance.now();
          if (now - lastPing >= FX.pingGapMs) {
            lastPing = now;
            sound("xpPing", asXp(plan, shown - first));
          }
        });
        if (stopped) return;
      }
      sound("xpDing");
    };

    const questRun = async () => {
      await questsIn();
      if (stopped) return;
      questsShown = true;
      // (Only the rows this game moved: a day's box shows the others still.)
      const rows = [...(quests.current?.querySelectorAll<HTMLElement>(".es-q") ?? [])].filter((r) => Number(r.dataset.from) < Number(r.dataset.to));
      for (const row of rows) {
        const from = Number(row.dataset.from);
        const to = Number(row.dataset.to);
        const target = Number(row.dataset.target);
        const f = row.querySelector<HTMLElement>(".es-q-fill")!;
        const c = row.querySelector<HTMLElement>(".es-q-count")!;
        row.classList.add("es-q-moving");
        let shown = from;
        await run(FX.questMs, (k) => {
          const v = from + (to - from) * smooth(k);
          f.style.transform = `scaleX(${Math.min(1, v / target)})`;
          const n = Math.floor(v + 1e-6);
          if (n === shown) return;
          shown = n;
          c.textContent = `${n}/${target}`;
          if (n < target) sound("questTick");
        });
        if (stopped) return;
        row.classList.remove("es-q-moving");
        if (to >= target) {
          c.textContent = `${to}/${target} ✓`;
          row.classList.add("es-q-done");
          sound("questDone");
        }
        await wait(FX.questGapMs);
      }
    };

    const { straight } = opts.current;
    void (async () => {
      await wait(FX.startMs);
      for (const [i, st] of steps.entries()) {
        if (stopped) return;
        if (i > 0 && !straight) await wait(FX.gapMs);
        show(st.plan.kind);
        if (straight) land(st);
        else {
          await count(st);
          if (stopped) return;
          if (!st.plan.still && st.plan.earned !== 0) await wait(FX.holdMs);
          await lob(st);
        }
        await fill(st);
      }
      if (stopped) return;
      // (The coins when the XP fill ends: the eye goes XP, then coins.)
      await opts.current.coins.current?.play();
      if (stopped) return;
      await wait(FX.gapMs);
      await questRun();
      if (stopped) return;
      stopped = true;
      set("done");
    })();
    return () => {
      stopped = true;
      timers.forEach(clearTimeout);
      frames.forEach(cancelAnimationFrame);
      anim?.cancel();
      opts.current.coins.current?.end(false);
    };
  }, [o.ready]);
}

// ---- The rewards block: the numbers, the middle, the bars and the quests ----

export interface EndRp {
  /** The game's rank change: undefined while it's coming, null for none (fair play holding your rank). */
  change: RankChange | null | undefined;
  /** Your rank now, for a game with no change. */
  now: RankView | null;
  /** An unranked game (Dec 17): why it didn't count for rank ("Only 3 games a day with the same person are ranked."). */
  unranked?: string | null;
  /** A small 50 v 50 that reached the daily limit on rank points (core SMALL_CROWD): a line under the points it gave says so. */
  limited?: boolean;
}

/**
 * The rewards of every end screen, in order (Eric's mockup B on every end page, Dec 13): one spot for the earned numbers (ranked: "RP
 * EARNED" first, then "XP EARNED" in its place), the screen's own `middle` (given the time a level was reached: the pawn's hop), the plate
 * (ranked: the rank's emblem big at its left, the rank's row over the level's; otherwise the level's row alone), the coin strip (the game's
 * coins, from the same grant), the quests. `xp`: the game's grant (undefined: still coming; null: none came,
 * for `none`'s reason). The toast for what the bars and rows don't show (crates, keys) once it has run.
 */
export function EndRewards({ xp, game, none = t("results.noXp"), left, rp, middle, day = false, onDone, xpOver }: { xp: XpGrant | null | undefined; /** An online game's code: what it added to your etchings is asked by it. */ game?: string | null; none?: string; /** Said in place of "you were removed from the match". */ left?: string; rp?: EndRp; middle?: (hopAt: number) => ComponentChildren; day?: boolean; /** The sequence has run (or was skipped): a Battle Tower floor's tickets come then (Dec 7). */ onDone?: () => void; /** Over the "XP EARNED" box (a won tower floor's tickets, Dec 10): EarnedSlot's `over`. */ xpOver?: ComponentChildren }) {
  const root = useRef<HTMLDivElement>(null);
  const qBox = useRef<HTMLDivElement>(null);
  const xpSlot = useRef<HTMLSpanElement>(null);
  const rpSlotRef = useRef<HTMLSpanElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const xpRefs = useTrackRefs();
  const coins = useRef<CoinStripApi>(null);
  const rpRefs = useTrackRefs();
  const [hopAt, setHopAt] = useState(0);
  const [emblem, setEmblem] = useState<string | null | undefined>(undefined);
  // (A new tier's rank-up (Eric, Dec 16): the ranks it shows while it's up, and the sequence's wait for its close.)
  const [up, setUp] = useState<{ from: RankView; to: RankView } | null>(null);
  const upClosed = useRef<(() => void) | null>(null);
  const closeUp = () => {
    setUp(null);
    upClosed.current?.();
    upClosed.current = null;
  };
  // (Your XP as your profile had it when the screen appeared, read once: a profile refreshed while waiting never moves the bar.)
  const [waited] = useState(() => account().profile?.xp ?? 0);
  // (Whether this grant already ran on an earlier screen (Squads' card, then its results): decided once, as it first comes.)
  const already = useRef<boolean | null>(null);
  if (xp !== undefined && already.current === null) already.current = !!xp && xpFilled(xp);
  const counted = !!xp && !xp.none;
  // (Scoresheets, Dec 17: the copies you wear this game counted on, asked once its XP has come, as the quests are; a game that gave none (under
  // 10 moves, the day's limit) too, since its etchings may have counted: Dec 30.)
  const sheets = useScoresheetsMoved(xp, game);
  // The quests this game moved: asked once its XP has come (the server counted them in the same batch).
  const [moves, setMoves] = useState<(QuestMoved & { moved?: boolean })[] | null>(null);
  const yours = questsForYou();
  const drawn = useRef<{ p: Promise<void>; done: () => void } | null>(null);
  if (!drawn.current) {
    let done!: () => void;
    drawn.current = { p: new Promise<void>((r) => (done = r)), done };
  }
  useEffect(() => {
    if (xp === undefined) return;
    if (yours === false || (!counted && !day)) {
      setMoves([]);
      return;
    }
    let live = true;
    const give = (m: (QuestMoved & { moved?: boolean })[]) => live && setMoves((was) => was ?? m);
    // (A day's box: every quest, a game with no XP too, none of them moved then.)
    void (day ? questRowsBy(counted ? xp : null) : questsMovedBy(xp!)).then(give);
    const giveUp = setTimeout(() => give([]), FX.questWaitMs);
    return () => {
      live = false;
      clearTimeout(giveUp);
    };
  }, [xp]);
  // (The rows are drawn: the sequence's quests can go.)
  useLayoutEffect(() => {
    if (moves) drawn.current!.done();
  }, [moves]);
  // (Ready once the quests' answer is in too (at most FX.questWaitMs): their rows are the one box that takes its size late (Eric, Nov 26:
  // no empty rows kept), so the stack settles before anything counts, never while a bar fills.)
  const cue = useContext(EndCued);
  const ready = cue !== "wait" && xp !== undefined && moves !== null && (!rp || rp.change !== undefined);
  const xpP = xpPlan(xp, waited);
  const rpP = rp ? rpPlan(rp.change ?? null, rp.now, rp.unranked) : null;
  const rpStep: Step[] = rpP ? [{ plan: rpP, slot: rpSlotRef, refs: rpRefs }] : [];
  // (RP first, then XP in its place; an unranked game's line, or a daily limit's, last, so the spot ends on why.)
  const limit = rp?.limited && rp.change ? t("results.smallLimit") : "";
  const steps: Step[] = rpP?.note || limit ? [{ plan: xpP, slot: xpSlot, refs: xpRefs }, ...rpStep] : [...rpStep, { plan: xpP, slot: xpSlot, refs: xpRefs }];
  const [ended, setEnded] = useState(false);
  useEndSequence({
    ready,
    already: !!already.current || cue === "end",
    straight: cue === "fill",
    steps,
    coins,
    quests: qBox,
    questsIn: () => drawn.current!.p,
    root,
    spot,
    onLevel: () => setHopAt(Date.now()),
    onEmblem: setEmblem,
    onUp: (u) =>
      new Promise<void>((r) => {
        upClosed.current = r;
        setUp(u);
      }),
    closeUp,
    onStart: () => {
      if (xp) markXpFilled(xp);
    },
    onDone: () => {
      setEnded(true);
      onDone?.();
    },
  });
  const why = xp === undefined ? null : xp === null ? told("results", none) : xp.none === "left" && left ? left : xp.none ? told("results", XP_NONE_LINES[xp.none]) : null;
  const parts = xp === undefined ? t("results.countingXp") : counted ? xpShownParts(xp.parts).map((p) => (p.xp === null ? told("results", p.label) : `${told("results", p.label)} +${fmt(p.xp)}`)).join(" · ") : "";
  const rpWhy = rp && rp.change === undefined ? null : rpP?.still ? (rpP.note ? t("results.notRanked") : rp!.change?.placed ? t("results.placed") : (rpP.title ?? null)) : null;
  // (The RP slot only for a rank that counts RP (a top tier's too, since Dec 17) or an unranked game's line: decided as the screen first
  // draws, from the change if it's here, else your rank now. A placement game has only its card, which says where you are (Nov 25: no
  // "Placement 1/5" line over the same card).)
  const [rpSlot] = useState(() => {
    if (!rp) return false;
    if (rp.change === undefined) return !!rp.now && !rp.now.placement;
    const p = rpPlan(rp.change, rp.now, rp.unranked);
    return !p.still || !!p.note;
  });
  const questLine = t(yours === false ? "results.questsSignIn" : xp === undefined || ((counted || day) && !moves) ? "results.questsChecking" : day ? "results.questsNone" : "results.questsNoneMoved");
  return (
    <div class="es-rewards" ref={root} data-es="wait" data-testid="es-rewards">
      {/* (One spot: RP's number, then XP's in its place, the two drawn in one cell so it keeps one size: the sequence sets which shows.) */}
      <div class="es-spot" ref={spot} data-show={rpP && rpSlot ? "rp" : "xp"} data-testid="es-spot" data-tut="end-earned">
        {rpP && rpSlot && <EarnedSlot kind="rp" slot={rpSlotRef} down={rpP.earned < 0} why={rpWhy} parts={rp!.change === undefined ? t("results.updatingRank") : (rpP.note ?? limit)} games={!!rpP.games} unranked={!!rpP.note} />}
        <EarnedSlot kind="xp" slot={xpSlot} down={false} why={why} parts={parts} over={xpOver} />
      </div>
      {middle?.(hopAt)}
      {/* (The plate, mockup B: a mode with a rank of its own has its emblem big at the left and the rank's row over the level's; a game with
          no rank, the level's row alone, the plate's full width.) */}
      <div class={`es-plate${rpP ? " es-plate-rank" : ""}`} data-testid="es-plate" data-tut="end-plate">
        {rpP && <Track plan={rpP} refs={rpRefs} emblem={emblem} />}
        <Track plan={xpP} refs={xpRefs} />
      </div>
      <CoinStrip xp={xp} none={none} api={coins} />
      <QuestRows moves={moves} box={qBox} line={questLine} day={day} foot={<EndScoresheets moved={sheets} />} />
      {/* (What the bars and rows don't show, once the sequence has ended: a level's or the daily reward's crates and keys.) */}
      {ended && counted && xp!.rewards && <RewardBox xp={xp!} endScreen />}
      {up && <RankUp from={up.from} to={up.to} onClose={closeUp} />}
    </div>
  );
}

/**
 * The quests tab's word, centered on its ink (pixelCentered) inside the tab's own padding. Until Dec 13 the ink's padding was on the tab
 * itself, where it took the place of the tab's 14 px on that side: the word sat 2 px from its left edge and 15 px from its right (Eric,
 * Dec 11: "The quests here is not centered in that little box").
 */
function QuestsWord({ day }: { day: boolean }) {
  const k = day ? "results.yourQuests" : "results.quests";
  return (
    <span style={pixelCentered(t(k).toUpperCase())}>
      <Fit k={k} />
    </span>
  );
}
