import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { DUEL_ZONES, QUICK_CHAT, RANKED_1V1, isDuelZone, voteZoneAt, voteZoneBox, voteZoneCentre, voteZoneFor, zoneControl, type BoardSpot, type DuelControl, type DuelZone, type ItemLook } from "@chessroyale/core";
import type { Color } from "@chessroyale/chess/duel";
import { Avatar } from "./Items.tsx";
import { TimerBar } from "./Countdown.tsx";
import { VoteHint, useVoteHint } from "./VoteHint.tsx";
import { VoteZoneHits } from "./VoteZoneHits.tsx";
import { ChatText } from "../chat-emoji.tsx";
import { useTurnChatOn } from "./ChatOptIn.tsx";
import { useBoardAnimations } from "../hooks.ts";
import { play } from "../sound.ts";
import { readMs } from "../speech.tsx";
import { controlShown, type DuelTalk, type PawnLine } from "../duel.ts";
import { useStartDelay } from "./Timed.tsx";
import { asEnglish, t } from "../i18n/index.ts";
import { FitWords } from "./Fit.tsx";

/**
 * 1 v 1's time-control vote, drawn over the game's own board (Eric, Oct 16: "we don't want to move that board"):
 * three zones in the empty middle of the starting position, Bullet on the left, Blitz in the middle, Rapid on the
 * right (the same order from either side: voteZoneFor), and each player's dressed pawn standing off the grid on their
 * own side, on the line between their second and third ranks, so it's plainly out of place. Drag yours into a zone,
 * or tap a zone (VoteZoneHits); the other player's glides live to theirs. Ten seconds, or a beat after both have picked. The board's own
 * squares and pieces stay exactly where they are.
 *
 * Then the start (Eric, Dec 13; docs/decisions/2026-12-13-duel-start.md), on the same layer so the pawns are never drawn again:
 *   - **the vote's result** (RANKED_1V1.overlayMs): the zone the control belongs to (its name's speed: Blitz 3+2 is Blitz's) flashes
 *     green with the 50 v 50 vote's pick (`.vote-zone.win`, the "select" sound), its label the control; each pawn stays where it voted (a
 *     pawn that didn't goes to where it talks);
 *   - **the countdown** (RANKED_1V1.countdownMs): the zones fade, each pawn glides to the left end of its own fourth rank (`duelTalkSpot`),
 *     and 5, 4, 3, 2, 1 pop in the board's middle (Dash's count: `.center-count .cc-num`, smaller, black, white in the dark theme);
 *   - through both, **your lines** (`DuelTalk`): your picked quick lines as buttons along your third rank, one a square, a to h; a
 *     tap says it from your pawn in a speech bubble (the town's look), and the other player's lines come from theirs. Chat off: the
 *     buttons gray and no bubbles show. They all go when play starts.
 * A game with no vote (`fixed`: the Weekly Cup's Blitz 3+2) has no zones: the pawns stand where they talk from the start.
 */

type Orientation = "white" | "black";

/** A point on the board (squares from White's side) on screen, in percent, from this side. */
function onScreen(p: BoardSpot, orientation: Orientation) {
  return orientation === "white" ? { left: p.x * 12.5, top: (8 - p.y) * 12.5 } : { left: (8 - p.x) * 12.5, top: p.y * 12.5 };
}

/** A zone's box on screen (percent), from this side. */
function zoneOnScreen(zone: number, orientation: Orientation) {
  const z = voteZoneBox(zone);
  const a = onScreen({ x: z.x0, y: z.y1 }, orientation);
  const b = onScreen({ x: z.x1, y: z.y0 }, orientation);
  return { left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), width: 25, height: 25 };
}

/**
 * Where a side's pawn starts: off the grid, on the line between its own second and third ranks, between the d- and
 * e-files (White's: y 2 from White's side; Black's: y 6). Outside every zone (they're ranks 4 and 5).
 */
export const duelPawnHome = (c: Color): BoardSpot => ({ x: 4, y: c === "w" ? 2 : 6 });

/**
 * Where a side's pawn stands to talk in the start: the middle of the left end of its own fourth rank, from its own side (White's a4,
 * Black's h5; Dec 13, docs/decisions/2026-12-13-eight-lines.md). Your lines' buttons take the whole third rank under it (`DuelLines`, a
 * to h), and the a-file is outside every zone (files b to g) and clear of the countdown in the board's middle.
 */
export const duelTalkSpot = (c: Color): BoardSpot => (c === "w" ? { x: 0.5, y: 3.5 } : { x: 7.5, y: 4.5 });

/** The zone a control belongs to: its name's speed (Blitz 3+2 is Blitz's, Rapid 7+2 is Rapid's). */
export const duelResultZone = (c: DuelControl): DuelZone | null => {
  const z = c.name.toLowerCase();
  return isDuelZone(z) ? z : null;
};

/** Where the start is at `now`: the vote still open, its result, or the countdown (and its second, 5 to 1). */
export function duelStartStep(now: number, voteEndsAt: number, startsAt: number | null): { closed: boolean; counting: boolean; secs: number | null } {
  const closed = now >= voteEndsAt;
  const counting = closed && startsAt !== null && now >= startsAt - RANKED_1V1.countdownMs;
  const secs = counting ? Math.ceil((startsAt! - now) / 1000) : null;
  return { closed, counting, secs: secs !== null && secs > 0 ? secs : null };
}

export interface DuelVoteProps {
  you: Color;
  picks: Record<Color, DuelZone | null>;
  looks: Record<Color, ItemLook | null>;
  voteAt: number;
  voteEndsAt: number;
  /** When play starts (the result and the countdown come first; null: not known yet). */
  startsAt: number | null;
  /** The control the vote gave, once it has closed. */
  control: DuelControl | null;
  /** No vote (the Weekly Cup's fixed control): no zones, no flash. */
  fixed?: boolean;
  /** Your lines and both pawns' (null: none). */
  talk: DuelTalk | null;
  /** Focus mode: no pawns and no hint; each pick is a name in its zone (the other player's name). */
  plain?: string | null;
  now: number;
  onPick: (zone: DuelZone) => void;
}

export function DuelVote({ you, picks, looks, voteAt, voteEndsAt, startsAt, control, fixed = false, talk, plain = null, now, onPick }: DuelVoteProps) {
  const animate = useBoardAnimations();
  const orientation: Orientation = you === "w" ? "white" : "black";
  const them: Color = you === "w" ? "b" : "w";
  const open = now >= voteAt && now < voteEndsAt;
  const { closed, counting, secs } = duelStartStep(now, voteEndsAt, startsAt);
  // (The zone the control belongs to: it flashes green as the 50 v 50 vote's pick does, with its sound, once, as the vote closes.)
  const won = closed && !fixed && control ? duelResultZone(control) : null;
  const chimed = useRef(false);
  useLayoutEffect(() => {
    if (!won || chimed.current) return;
    chimed.current = true;
    // (Not for a page opened in the middle of the start: a reload.)
    if (Date.now() - voteEndsAt < RANKED_1V1.overlayMs) play("select");
  }, [won]);
  // Zone k on this screen holds option k's zone from White's side: the options keep their order left to right.
  const zoneOf = (i: number) => voteZoneFor(i, you, DUEL_ZONES.length);
  const optionAt = (zone: number) => voteZoneFor(zone, you, DUEL_ZONES.length);
  const mine = picks[you];
  const hint = useVoteHint(open, !!mine);

  const layer = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const [dragAt, setDragAt] = useState<BoardSpot | null>(null);
  const [selected, setSelected] = useState(false);
  // Where you let go in your zone (it stays there); a tap stands it in the middle of your half.
  const [drop, setDrop] = useState<{ zone: DuelZone; spot: BoardSpot } | null>(null);
  useEffect(() => {
    if (!open) {
      setSelected(false);
      setDragAt(null);
      press.current = null;
    }
  }, [open]);

  const cast = (zone: DuelZone, spot: BoardSpot) => {
    if (!open) return;
    setDrop({ zone, spot });
    setSelected(false);
    if (picks[you] !== zone) onPick(zone);
  };
  const toBoard = (clientX: number, clientY: number): BoardSpot | null => {
    const r = layer.current?.getBoundingClientRect();
    if (!r || !r.width) return null;
    const fx = ((clientX - r.left) / r.width) * 8;
    const fy = ((clientY - r.top) / r.height) * 8;
    return orientation === "white" ? { x: fx, y: 8 - fy } : { x: 8 - fx, y: fy };
  };
  const onDown = (e: PointerEvent) => {
    if (!open) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  };
  const onMove = (e: PointerEvent) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) return;
    p.moved = true;
    setSelected(false);
    setDragAt(toBoard(e.clientX, e.clientY));
  };
  const onUp = (e: PointerEvent) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    press.current = null;
    if (!p.moved) return setSelected((s) => !s);
    const at = toBoard(e.clientX, e.clientY);
    setDragAt(null);
    const zone = at ? voteZoneAt(at) : null;
    // Let go in a zone: your pick, and the pawn stays where you put it (inside the zone's edges). Anywhere else: back.
    if (at && zone !== null) {
      const z = voteZoneBox(zone);
      const m = 0.5;
      cast(DUEL_ZONES[optionAt(zone)]!, { x: Math.min(z.x1 - m, Math.max(z.x0 + m, at.x)), y: voteZoneCentre(zone, you).y });
    }
  };

  const spotFor = (c: Color): BoardSpot => {
    const z = fixed ? null : picks[c];
    // (The start: the countdown, or a pawn with no pick to show, stands where it talks.)
    if (closed && (counting || !z)) return duelTalkSpot(c);
    if (!z) return duelPawnHome(c);
    const zone = zoneOf(DUEL_ZONES.indexOf(z));
    if (c === you && drop?.zone === z) return drop.spot;
    return voteZoneCentre(zone, c);
  };
  const myAt = dragAt ? { x: dragAt.x, y: dragAt.y + (orientation === "white" ? 0.3 : -0.3) } : spotFor(you);
  const theirAt = spotFor(them);
  const over = dragAt ? voteZoneAt(dragAt) : null;
  const pos = (p: BoardSpot) => onScreen(p, orientation);
  // (The flash's three blinks from the vote's close, so a layer drawn again in the middle of it carries on, never starts again.)
  const winDelay = `${Math.min(0, useStartDelay(voteEndsAt))}ms`;
  // Each pawn's latest line in the start, while it's up (its time from its length: the one rule for a line, speech.tsx readMs).
  const said = talk && closed && !talk.off() ? talk.said(voteEndsAt, now) : [];
  const saying = (c: Color): PawnLine | null => {
    const l = said.filter((x) => x.from === c).at(-1);
    return l && now < l.at + readMs(l.text) ? l : null;
  };
  // (The bubble grows away from the board's nearer edge: right from a pawn on the left half, left from one on the right.)
  const bubble = (c: Color, at: BoardSpot) => {
    const l = saying(c);
    return l && <PawnSay key={l.key} line={l} toRight={pos(at).left < 50} />;
  };
  const state = !closed ? (open ? "" : " leaving") : counting ? " dv-sx dv-sx-count" : " dv-sx dv-sx-result";

  return (
    <>
      {open && <TimerBar startsAt={voteAt} deadline={voteEndsAt} total={Math.max(1, voteEndsAt - voteAt)} quiet />}
      <div ref={layer} class={`vote-layer dv-vote${animate ? " animate" : ""}${selected ? " picking" : ""}${dragAt ? " dragging" : ""}${state}${fixed ? " dv-sx-fixed" : ""}`} onClick={() => selected && setSelected(false)}>
        <div class="vote-zones" aria-hidden="true">
          {DUEL_ZONES.map((z, i) => {
            const box = zoneOnScreen(zoneOf(i), orientation);
            const flash = won === null ? "" : won === z ? " win" : " lose";
            return (
              <div
                key={z}
                data-tut={`vote-zone-${z}`}
                class={`vote-zone${flash}${mine === z && !won ? " mine" : ""}${over === zoneOf(i) ? " over" : ""}`}
                style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height}%`, ...(won === z ? { animationDelay: winDelay } : {}) }}
              />
            );
          })}
        </div>
        <div class="vote-labels dv-labels" aria-hidden="true">
          {DUEL_ZONES.map((z, i) => {
            const box = zoneOnScreen(zoneOf(i), orientation);
            // (The zone that won says the control the vote gave: Blitz's says "Blitz 3+2" when Bullet and Blitz met.)
            const label = () => controlShown(won === z && control ? control : zoneControl(z));
            return (
              <div key={z} data-tut={`vote-zone-${z}`} class={`dv-label${won === z ? " win" : won ? " lose" : mine === z ? " mine" : ""}`} style={{ left: `${box.left + box.width / 2}%`, top: `${box.top}%` }}>
                <FitWords words={label()} en={asEnglish(label)} />
              </div>
            );
          })}
        </div>
        {plain === null && (
          <span class={`vote-pawn dv-pawn${picks[them] ? " in" : ""}`} data-side={them} style={{ left: `${pos(theirAt).left}%`, top: `${pos(theirAt).top}%` }}>
            <Avatar look={looks[them] ?? undefined} side={them} />
            {bubble(them, theirAt)}
          </span>
        )}
        {plain !== null && !fixed && !counting && (
          <>
            {picks[them] && <PickName who={plain} at={pos(voteZoneCentre(zoneOf(DUEL_ZONES.indexOf(picks[them]!)), them))} />}
            {mine && <PickName who={t("common.you")} you at={pos(voteZoneCentre(zoneOf(DUEL_ZONES.indexOf(mine)), you))} />}
          </>
        )}
        {/* A tap on a zone puts your pawn there, picked up first or not (Eric's rule, every pawn vote: VoteZoneHits). */}
        {open && (
          <VoteZoneHits
            zones={DUEL_ZONES.map((z, i) => ({ key: z, label: t("duel.pick", { speed: controlShown(zoneControl(z)) }), box: zoneOnScreen(zoneOf(i), orientation) }))}
            onTap={(i) => cast(DUEL_ZONES[i]!, voteZoneCentre(zoneOf(i), you))}
          />
        )}
        {plain === null && <span
          class={`vote-pawn vote-me dv-pawn${dragAt ? " lifted" : ""}${selected ? " selected" : ""}${open ? " can" : ""}${mine ? " in" : ""}`}
          data-side={you}
          style={{ left: `${pos(myAt).left}%`, top: `${pos(myAt).top}%` }}
          role="button"
          aria-label={open ? t("duel.yourPawnDrag") : t("duel.yourPawn")}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => {
            press.current = null;
            setDragAt(null);
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <Avatar look={looks[you] ?? undefined} side={you} live />
          {bubble(you, myAt)}
        </span>}
        {closed && talk && <DuelLines talk={talk} now={now} />}
      </div>
      {/* (Dash's count, the app's big 3-2-1 (.cc-num), smaller and in the theme's ink: one number a second, each popping in big and
          shrinking away. Over the board's middle, clear of the pawns and the lines; it takes no taps.) */}
      {secs !== null && (
        <div class="center-count dv-sx-timer" role="timer" aria-label={t("duel.startsInLabel", { n: secs })} data-secs={secs}>
          <div key={secs} class="cc-num dv-sx-num" aria-hidden="true">
            {secs}
          </div>
        </div>
      )}
      <VoteHint show={hint && !dragAt && plain === null} k="duel.voteHint" class="dv-hint" />
    </>
  );
}

/** Focus mode's pick, in place of a pawn: whose it is, in the zone they picked, on their own half of it. */
function PickName({ who, you, at }: { who: string; you?: boolean; at: { left: number; top: number } }) {
  return (
    <span class={`dv-pick${you ? " mine" : ""}`} data-testid={you ? "pick-you" : "pick-them"} style={{ left: `${at.left}%`, top: `${at.top}%` }}>
      {who}
    </span>
  );
}

/** A pawn's line in the start: the town's speech bubble (white, rounded, a tail at the pawn), over its head. */
function PawnSay({ line, toRight }: { line: PawnLine; toRight: boolean }) {
  return (
    <span class={`dv-sx-say ${toRight ? "dv-sx-say-r" : "dv-sx-say-l"}`} data-from={line.from} role="status">
      <ChatText text={line.text} />
    </span>
  );
}

/**
 * Your lines in the start (Eric, Dec 13: "like 7 things kind of on the lower side of the board, like above where your pawns would sit";
 * then "I like the way you put them inside of the chess pieces [squares], so I guess we need to make it 8"): a button a square along your
 * third rank, a to h from your side, each saying its line from your pawn (on your fourth rank's a square, over the first button).
 * Grayed (never hidden) while a line can't go: chat off, a ban, or QUICK_CHAT's wait.
 */
function DuelLines({ talk, now }: { talk: DuelTalk; now: number }) {
  // (One a square, a to h: QUICK_CHAT.maxLines, 8, for the rank's eight squares.)
  const lines = talk.lines().slice(0, QUICK_CHAT.maxLines);
  // (Chat's opt-in off: the buttons show grayed, and a tap asks to turn chat on, as the chat's field does: "Turn on chat".)
  const optIn = talk.lock() === "off";
  const turnOn = useTurnChatOn();
  return (
    <div class="dv-sx-lines" data-tut="duel-lines" role="group" aria-label={optIn ? t("duel.yourLinesOff") : t("duel.yourLines")}>
      {lines.map((l, i) => (
        <button
          key={l.id}
          type="button"
          data-tut={`duel-line-${l.id}`}
          class={`dv-sx-line${optIn ? " dv-sx-line-off" : ""}`}
          style={{ "--i": String(i), "--c": String(i % 4), "--r": String(Math.floor(i / 4)) }}
          disabled={!optIn && !talk.canSay(l.id, now)}
          onClick={(e) => {
            e.stopPropagation();
            if (optIn) turnOn.ask();
            else talk.say(l.id);
          }}
        >
          <ChatText text={l.text} />
        </button>
      ))}
      {turnOn.notice}
    </div>
  );
}
