import type { ComponentChildren, RefObject } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { END_SCREEN as FX, QUESTS, RANKED_1V1, XP, XP_NONE_LINES, divisionTitle, levelOf, rankView, xpShownParts, type RankChange, type RankView, type XpGrant } from "@chessroyale/core";
import { account, playerName } from "../account.ts";
import { bossKit, placeFacing } from "../characters/kits.ts";
import { overShots, resultFigures } from "./BossCharacter.tsx";
import { drawnBox } from "../screens/TowerBar.tsx";
import { pawnLook } from "../looks.ts";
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

/** `plain`: the line in body type, still. A long line (over 22 characters) a size smaller, so it stays on one line on a phone. */
export function EndHeadline({ title, line, tone, plain = false }: { title: ComponentChildren; line: string; tone: EndTone; plain?: boolean }) {
  return (
    <div class={`es-head es-${tone}${plain ? " es-plain" : ""}`}>
      {/* (Its letter count, so a title fits clear of the match's gear: end-screen.css, `.results-top > .es-head > .es-title`.) */}
      <h1
        class={`boss-title es-title${typeof title === "string" && title.length > 12 ? " es-title-long" : ""}`}
        style={typeof title === "string" ? { "--es-n": String(title.length), ...pixelCentered(title) } : undefined}
        data-testid="es-title"
      >
        {title}
      </h1>
      {/* (The match's line when it has one. A screen whose headline has none (you resigned, out in the crowd) never gets one later, so
          no blank line is kept: it was a gap three times the one under the title, Nov 25.) */}
      {line && (
        <p class={`es-line${line.length > 22 ? " es-line-long" : ""}`} data-testid="es-line" style={plain ? undefined : pixelCentered(line)}>
          {line}
        </p>
      )}
    </div>
  );
}

// ---- The bosses, 1-2-1 ----

/** The lineup's box (px): its size, its row's height with your pawn, the two behind lifted off its floor, the front one's middle (of two: a little right). Set inline. */
const LINEUP = { w: 220, h: 104, row: 108, backLift: 14, front: 0.5, frontOfTwo: 0.58 };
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
  const idle = drawnBox(name, kit.ch, idleName);
  const all = drawnBox(name, kit.ch, [...new Set([idleName, ...resultFigures(kit, overOf(result))])]);
  const scale = Math.min(FX.bossMaxScale, box.w / (idle.right - idle.left), box.h / (idle.bottom - idle.top));
  return { kit, idle, all, scale, mirror: placeFacing(kit, kit.ch, "results").mirror };
}

/**
 * The room (px) the lineup keeps past its box on each side for what its bosses' end beats draw outside their idles (Dec 17: Ginger's victory
 * rose 37 px into the XP line, Don Dough's reached 39 px right onto your pawn). Each figure stands where his idle puts him; only the room grows.
 */
export function lineupRoom(names: readonly string[], result: EndTone): Box {
  const [front, ...back] = names;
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
  back.slice(0, 2).forEach((n, i) => take(lineupFigure(n, result, FX.backBoss), (w) => (i === 0 ? 0 : LINEUP.w - w), LINEUP.backLift));
  for (const k of ["top", "bottom", "left", "right"] as const) room[k] = Math.ceil(room[k]);
  return room;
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
  const [front, ...back] = names;
  const at = names.length === 2 ? LINEUP.frontOfTwo : LINEUP.front;
  return (
    <div
      class={`es-lineup es-n${names.length}`}
      aria-label={`The bosses: ${names.join(", ")}`}
      data-testid="es-lineup"
      style={{ width: `${LINEUP.w}px`, height: `${LINEUP.h}px`, margin: `${room.top}px ${room.right}px 0 ${room.left}px` }}
    >
      {back.slice(0, 2).map((n, i) => (
        <span key={n} class={`es-back es-back-${i}`} style={{ bottom: `${LINEUP.backLift}px` }}>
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

/** The bosses and your pawn in one row, the pawn facing them. `hopAt`: when a level was reached (its hop and ring). The row's height grows by
 *  the room the bosses' end beats take over and under the lineup. */
export function EndDuo({ names, result, hopAt, side = "w" }: { names: readonly string[]; result: EndTone; hopAt: number; side?: "w" | "b" }) {
  const room = lineupRoom(names, result);
  return (
    <div class={`es-duo es-is-${result}`} style={{ height: `${LINEUP.row + room.top + room.bottom}px`, paddingBottom: `${room.bottom}px` }} data-room={`${room.top} ${room.right} ${room.bottom} ${room.left}`}>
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
function EarnedSlot({ kind, slot, down, why, parts, games = false, over }: { kind: "xp" | "rp"; slot: RefObject<HTMLSpanElement>; down: boolean; why: string | null; parts: string; games?: boolean; over?: ComponentChildren }) {
  return (
    <div class={`es-earned es-earned-${kind}${down ? " es-down" : ""}${why ? " es-why" : ""}`} data-testid={`es-earned-${kind}`}>
      {/* (Placement games earn no RP, Eric, Nov 25: their slot says what they are.) */}
      {(() => {
        const label = kind === "xp" ? "XP EARNED" : games ? "PLACEMENT" : down ? "RP LOST" : "RP EARNED";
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
  /** Where you were and what you earned, as one running count (XP: your total; RP: your ladder points). */
  before: number;
  earned: number;
  /** A level's (a division's) size: XP.perLevel, or RANKED_1V1.pointsPerDivision. */
  per: number;
  /** The label of the level or division a count is in ("Level 2", "Gold 2"). */
  label: (at: number) => string;
  /** RP: the emblem's id for a count (the division's). */
  emblem?: (at: number) => string | null;
  /** A plan that only shows where you are (placements, a top tier): no count, no fill. */
  still?: boolean;
  /** Placements: the bar counts games ("1 of 5 games"), not RP (Eric, Nov 25). */
  games?: boolean;
  /** RP: the tier a count is in ("Gold"), so the fill knows a new tier from a new division. */
  tier?: (at: number) => string;
  /**
   * RP: the game took you up a tier (Eric, Dec 16): where you were and the new rank. A counting bar opens the rank-up as it crosses into the
   * new tier; a still one (Radiant I to Pearlescent, Pearlescent to Transcendent) shows where you were until its rank-up has shown.
   */
  up?: { from: RankView; to: RankView } | null;
}

function useTrackRefs(): TrackRefs {
  return { box: useRef(null), gain: useRef(null), who: useRef(null), level: useRef(null), fill: useRef(null), pop: useRef(null), now: useRef(null), emblem: useRef(null) };
}

/** An amount counted so far as XP, for its ping's pitch (xpPingHz): XP as it is; RP by its bar's share (a full bar as a level). */
const asXp = (plan: { per: number }, counted: number) => (Math.abs(counted) * XP.perLevel) / plan.per;
const within = (at: number, per: number) => ((at % per) + per) % per;

/**
 * The bar as a row, no box (Eric's pick of mockup B, Dec 13, on every end page since the same day): one line with the name (RP: the
 * division; XP: your name and level) and the landed gain at its right, then the bar with where you are ("43 / 80 RP") beside it. The RP
 * row's emblem is drawn big at the plate's left, beside both rows.
 */
function Track({ plan, refs, emblem }: { plan: TrackPlan; refs: TrackRefs; emblem?: string | null }) {
  const w = plan.still ? plan.before : within(plan.before, plan.per);
  // (A still rank that went up a tier shows where you were until the rank-up has shown: the sequence then writes the new one.)
  const was = plan.still && plan.up ? plan.up.from : null;
  const lvl = was ? was.label : plan.label(plan.before);
  const id = plan.kind === "rp" ? (emblem !== undefined ? emblem : was ? was.emblem : (plan.emblem?.(plan.before) ?? null)) : null;
  return (
    <BarRow
      kind={plan.kind}
      down={plan.earned < 0}
      color={plan.kind === "rp" ? rankColor(id) : undefined}
      emblem={plan.kind === "rp" ? id : undefined}
      who={
        <span ref={refs.who} data-testid={`es-who-${plan.kind}`}>
          {plan.games ? "Placement games" : plan.kind === "rp" ? lvl : playerName()}
        </span>
      }
      level={plan.kind === "xp" ? lvl : undefined}
      share={Math.min(1, w / plan.per)}
      now={fmt(w)}
      tail={plan.games ? ` of ${fmt(plan.per)} placement games` : ` / ${fmt(plan.per)} ${unit(plan.kind)}`}
      refs={refs}
      max={plan.per}
      value={w}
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
          <div class={`es-q${day && lit ? " es-q-lit" : ""}${done ? " es-q-done es-q-still" : ""}`} key={m.quest.id} data-from={m.from} data-to={m.quest.progress} data-target={m.quest.target} data-moved={lit ? "1" : "0"} data-testid="es-q">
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
            <span class="es-q-reward">+{fmt(m.quest.reward.xp)} XP</span>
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
const levelLabel = (at: number) => `Level ${levelOf(at)}`;
function xpPlan(xp: XpGrant | null | undefined, waited: number): TrackPlan {
  const ok = xp && !xp.none;
  return { kind: "xp", before: ok ? xp.before : (xp?.before ?? waited), earned: ok ? xp.after - xp.before : 0, per: XP.perLevel, label: levelLabel };
}

/** A ladder count's division ("Gold III", as the pill names it) and emblem. */
const ladderView = (at: number): RankView => rankView({ games: RANKED_1V1.placements.games, ladder: Math.max(0, at) });

/**
 * A ranked game's plan: its points counted along the ladder, division by division (RANKED_1V1.pointsPerDivision each). Placements, the
 * game that places you, and the top tiers (whose RP count on past a division) show where you are, still.
 */
export function rpPlan(c: RankChange | null, now: RankView | null): TrackPlan {
  const per = RANKED_1V1.pointsPerDivision;
  const b = c?.before;
  const a = c?.after ?? now;
  const up = tierUp(c);
  const counts = !!c && c.points !== null && !c.placed && b!.ladder !== null && a!.ladder !== null && b!.division !== null && a!.division !== null && b!.points < per && a!.points < per;
  if (counts) return { kind: "rp", before: b!.ladder!, earned: c!.points!, per, label: (at) => divisionTitle(ladderView(at)), emblem: (at) => ladderView(at).emblem, tier: (at) => ladderView(at).tier, up };
  // (Still: placements fill by games played; a placed or top-tier rank shows its points.)
  const v = a ?? rankView(null);
  const p = v.placement;
  return { kind: "rp", before: p ? p.played : Math.min(per, v.points), earned: 0, per: p ? p.of : per, label: () => v.label, emblem: () => v.emblem, still: true, games: !!p, up };
}

/** Every tier, lowest first (Wood … Radiant, Pearlescent, Transcendent). */
const TIER_ORDER = [...RANKED_1V1.tiers, ...RANKED_1V1.topTiers].map((t) => t.name);

/**
 * A game that took you up a tier (Gold to Paragon, Radiant to Pearlescent; Eric, Dec 16): where you were and where you are. A division up
 * inside a tier, a demotion, placements and the game that places you are none.
 */
export function tierUp(c: RankChange | null | undefined): { from: RankView; to: RankView } | null {
  if (!c || c.placed || c.before.placement || c.after.placement) return null;
  return TIER_ORDER.indexOf(c.after.tier) > TIER_ORDER.indexOf(c.before.tier) ? { from: c.before, to: c.after } : null;
}

// ---- The sequence ----

interface Step {
  plan: TrackPlan;
  slot: RefObject<HTMLSpanElement>;
  refs: TrackRefs;
}

/**
 * Runs the end screen's sequence once `ready`: for each step (RP then XP on ranked; XP alone elsewhere) the count, the lob and the
 * fill; then the quests (`quests`: their rows drawn). Only transforms, opacity and texts change. A tap anywhere but a button or a field
 * skips to the end, the same as a remount after it ran (`already`). `onLevel`: a level reached (the pawn's hop).
 */
function useEndSequence(o: { ready: boolean; already: boolean; steps: readonly Step[]; coins: RefObject<CoinStripApi>; quests: RefObject<HTMLDivElement>; questsIn: () => Promise<void>; root: RefObject<HTMLElement>; spot?: RefObject<HTMLDivElement>; onLevel: () => void; onEmblem: (id: string | null) => void; onUp: (up: { from: RankView; to: RankView }) => Promise<void>; closeUp: () => void; onStart: () => void; onDone: () => void }) {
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
    const run = (ms: number, draw: (k: number) => void) =>
      new Promise<void>((r) => {
        const s = performance.now();
        const f = (now: number) => {
          if (stopped) return;
          // (Never below 0: a frame's time is its vsync, which on a busy main thread comes before a run begun just ahead of that
          // frame, and smooth() of a negative k runs past 1 (smooth(-1) is 5): the bar shot full for a frame, then fell back
          // (main, Nov 26).)
          const k = Math.min(1, Math.max(0, (now - s) / ms));
          draw(k);
          if (k < 1) frames.push(requestAnimationFrame(f));
          else r();
        };
        frames.push(requestAnimationFrame(f));
      });

    const label = (st: Step, at: number) => {
      const { plan, refs } = st;
      if (plan.kind === "rp") {
        if (refs.who.current) refs.who.current.textContent = plan.label(at);
        // (The emblem: the division's, drawn again by its own state.)
        if (plan.emblem) opts.current.onEmblem(plan.emblem(at));
      } else if (refs.level.current) refs.level.current.textContent = plan.label(at);
    };
    const setNow = (st: Step, w: number) => {
      const t = st.refs.now.current?.firstChild;
      if (t) t.textContent = fmt(w);
    };
    const shownNum = (st: Step, v: number) => (st.plan.kind === "rp" && st.plan.earned < 0 ? fmt(Math.abs(v)) : signed(v));
    // (A still rank that went up a tier: the new one, as the rank-up leaves it.)
    const stillUp = (st: Step) => {
      const { plan, refs } = st;
      if (!plan.still || !plan.up) return;
      if (refs.who.current) refs.who.current.textContent = plan.label(plan.before);
      if (plan.emblem) opts.current.onEmblem(plan.emblem(plan.before));
    };
    const endState = (st: Step) => {
      const { plan, refs, slot } = st;
      if (plan.still) return stillUp(st);
      const after = plan.before + plan.earned;
      const w = within(after, plan.per);
      if (slot.current) {
        slot.current.getAnimations?.().forEach((a) => a.cancel());
        slot.current.textContent = shownNum(st, plan.earned);
        slot.current.classList.add("es-settled");
      }
      if (refs.gain.current && plan.earned !== 0) {
        refs.gain.current.textContent = `${signed(plan.earned)} ${unit(plan.kind)}`;
        refs.gain.current.classList.add("on");
      }
      if (refs.fill.current) refs.fill.current.style.transform = `scaleX(${w / plan.per})`;
      setNow(st, w);
      label(st, after);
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
      show("xp");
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
      sound("xpLand");
      anim.cancel();
      anim = null;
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
      const dir = Math.sign(plan.earned);
      let level = Math.floor(plan.before / plan.per);
      let lastPing = 0;
      let lastShown = -1;
      const to = plan.before + plan.earned;
      let start = plan.before;
      // (A level crossed pauses the fill at full: the run split at each crossing.)
      while (!stopped) {
        const edge = dir > 0 ? (level + 1) * plan.per : level * plan.per;
        const stop = dir > 0 ? Math.min(to, edge) : Math.max(to, edge);
        const a = start;
        // (Where in this stretch's level: its full end shown full, never as the next level's 0, either way.)
        const base = level * plan.per;
        await run(Math.max(FX.stretchMinMs, (ms * Math.abs(stop - a)) / gain), (k) => {
          const shown = Math.round(a + (stop - a) * smooth(k));
          const w = Math.max(0, Math.min(plan.per, shown - base));
          if (refs.fill.current) refs.fill.current.style.transform = `scaleX(${w / plan.per})`;
          if (shown === lastShown) return;
          lastShown = shown;
          setNow(st, w);
          const now = performance.now();
          if (now - lastPing >= FX.pingGapMs) {
            lastPing = now;
            sound("xpPing", asXp(plan, shown - plan.before));
          }
        });
        if (stopped) break;
        // (Landing exactly on a level's end going up reaches the next level, as levelOf and rankView count it: 57 + 23 of 80 is the next
        // division at 0, never "80 / 80" (Eric, Dec 17). Going down, exactly 0 stays in the level.)
        const reached = dir > 0 && stop === edge;
        if (stop === to && !reached) break;
        // A level (or a division) reached, or a division lost (RP down): the flash and the pop going up; the label; then on from the
        // bar's other end.
        level += dir;
        const at = dir > 0 ? level * plan.per : level * plan.per + plan.per - 1;
        // (A new tier (Eric, Dec 16): the bar full, then the rank-up over the page in place of the emblem's change; the new rank under it
        // as it closes, and on.)
        const newTier = dir > 0 && !!plan.up && !!plan.tier && plan.tier(at) !== plan.tier(at - 1);
        if (newTier) {
          await wait(FX.rankUpWaitMs);
          if (stopped) return;
          await opts.current.onUp({ from: ladderView(at - 1), to: ladderView(at) });
          if (stopped) return;
          label(st, at);
        } else {
          if (dir > 0) {
            refs.box.current?.classList.remove("es-lvl");
            void refs.box.current?.offsetWidth;
            refs.box.current?.classList.add("es-lvl");
            if (refs.pop.current) refs.pop.current.textContent = `${plan.label(at)}!`;
            sound("acLevel");
            if (plan.kind === "xp") opts.current.onLevel();
            // (A division up: its new emblem's one small bounce, Eric, Dec 16.)
            if (plan.kind === "rp") bounce(refs.emblem.current);
          }
          label(st, at);
          await wait(FX.levelMs);
        }
        start = dir > 0 ? level * plan.per : level * plan.per + plan.per;
        if (refs.fill.current) refs.fill.current.style.transform = `scaleX(${dir > 0 ? 0 : 1})`;
        if (stop === to) {
          // (Landed exactly on the edge: the new level's empty bar, at 0.)
          setNow(st, 0);
          break;
        }
      }
      if (stopped) return;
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

    void (async () => {
      await wait(FX.startMs);
      for (const [i, st] of steps.entries()) {
        if (stopped) return;
        if (i > 0) await wait(FX.gapMs);
        show(st.plan.kind);
        await count(st);
        if (stopped) return;
        if (!st.plan.still && st.plan.earned !== 0) await wait(FX.holdMs);
        await lob(st);
        await fill(st);
        // (A still rank that went up a tier: its rank-up in its turn, then the new rank on the plate.)
        if (!stopped && st.plan.still && st.plan.up) {
          await wait(FX.rankUpWaitMs);
          if (stopped) return;
          await opts.current.onUp(st.plan.up);
          if (stopped) return;
          stillUp(st);
        }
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
}

/**
 * The rewards of every end screen, in order (Eric's mockup B on every end page, Dec 13): one spot for the earned numbers (ranked: "RP
 * EARNED" first, then "XP EARNED" in its place), the screen's own `middle` (given the time a level was reached: the pawn's hop), the plate
 * (ranked: the rank's emblem big at its left, the rank's row over the level's; otherwise the level's row alone), the coin strip (the game's
 * coins, from the same grant), the quests. `xp`: the game's grant (undefined: still coming; null: none came,
 * for `none`'s reason). The toast for what the bars and rows don't show (crates, keys) once it has run.
 */
export function EndRewards({ xp, none = "No XP for this game.", rp, middle, day = false, onDone, xpOver }: { xp: XpGrant | null | undefined; none?: string; rp?: EndRp; middle?: (hopAt: number) => ComponentChildren; day?: boolean; /** The sequence has run (or was skipped): a Battle Tower floor's tickets come then (Dec 7). */ onDone?: () => void; /** Over the "XP EARNED" box (a won tower floor's tickets, Dec 10): EarnedSlot's `over`. */ xpOver?: ComponentChildren }) {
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
  // (Scoresheets, Dec 17: the copies you wear this game counted on, asked once its XP has come, as the quests are.)
  const sheets = useScoresheetsMoved(counted ? xp : null);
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
    const t = setTimeout(() => give([]), FX.questWaitMs);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [xp]);
  // (The rows are drawn: the sequence's quests can go.)
  useLayoutEffect(() => {
    if (moves) drawn.current!.done();
  }, [moves]);
  // (Ready once the quests' answer is in too (at most FX.questWaitMs): their rows are the one box that takes its size late (Eric, Nov 26:
  // no empty rows kept), so the stack settles before anything counts, never while a bar fills.)
  const ready = xp !== undefined && moves !== null && (!rp || rp.change !== undefined);
  const xpP = xpPlan(xp, waited);
  const rpP = rp ? rpPlan(rp.change ?? null, rp.now) : null;
  const steps: Step[] = [...(rpP ? [{ plan: rpP, slot: rpSlotRef, refs: rpRefs }] : []), { plan: xpP, slot: xpSlot, refs: xpRefs }];
  const [ended, setEnded] = useState(false);
  useEndSequence({
    ready,
    already: !!already.current,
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
  const why = xp === undefined ? null : xp === null ? none : xp.none ? XP_NONE_LINES[xp.none] : null;
  const parts = xp === undefined ? "Counting your XP…" : counted ? xpShownParts(xp.parts).map((p) => (p.xp === null ? p.label : `${p.label} +${fmt(p.xp)}`)).join(" · ") : "";
  const rpWhy = rp && rp.change === undefined ? null : rpP?.still ? (rp!.change?.placed ? "Placed!" : rpP.label(0)) : null;
  // (The RP slot only for a rank that counts RP: decided as the screen first draws, from the change if it's here, else your rank now. A
  // placement game or a top tier has only its card, which says where you are (Nov 25: no "Placement 1/5" line over the same card).)
  const [rpSlot] = useState(() => !!rp && !(rp.change === undefined ? !rp.now || !!rp.now.placement || rp.now.division === null : rpPlan(rp.change, rp.now).still));
  const questLine = yours === false ? "Sign in to do quests." : xp === undefined || ((counted || day) && !moves) ? "Checking your quests…" : day ? "No quests right now." : "No quests this game.";
  return (
    <div class="es-rewards" ref={root} data-es="wait" data-testid="es-rewards">
      {/* (One spot: RP's number, then XP's in its place, the two drawn in one cell so it keeps one size: the sequence sets which shows.) */}
      <div class="es-spot" ref={spot} data-show={rpP && rpSlot ? "rp" : "xp"} data-testid="es-spot">
        {rpP && rpSlot && <EarnedSlot kind="rp" slot={rpSlotRef} down={rpP.earned < 0} why={rpWhy} parts={rp!.change === undefined ? "Updating your rank…" : ""} games={!!rpP.games} />}
        <EarnedSlot kind="xp" slot={xpSlot} down={false} why={why} parts={parts} over={xpOver} />
      </div>
      {middle?.(hopAt)}
      {/* (The plate, mockup B: a mode with a rank of its own has its emblem big at the left and the rank's row over the level's; a game with
          no rank, the level's row alone, the plate's full width.) */}
      <div class={`es-plate${rpP ? " es-plate-rank" : ""}`} data-testid="es-plate">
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
  return <span style={pixelCentered(day ? "YOUR QUESTS" : "QUESTS")}>{day ? "Your quests" : "Quests"}</span>;
}
