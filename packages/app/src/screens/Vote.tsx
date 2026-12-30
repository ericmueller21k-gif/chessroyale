import { memo } from "preact/compat";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import {
  heldVotes,
  bossFinalOption,
  clampToZone,
  rosterWithout,
  isMidgameVote,
  voteHomeSpots,
  voteZoneAt,
  voteZoneBox,
  voteZoneCentre,
  voteZoneFor,
  voteZoneSpot,
  VOTE_RESET,
  VOTE_TAGS,
  type BoardSpot,
  type ItemLook,
  type PregameVote,
  type Settings,
} from "@chessroyale/core";
import { START_FEN } from "@chessroyale/chess";
import { Avatar } from "../components/Items.tsx";
import { Board } from "../components/Board.tsx";
import { useBoardEdges } from "../components/Captured.tsx";
import { TimerBar, useNowAt } from "../components/Countdown.tsx";
import { EvalBar } from "../components/EvalBar.tsx";
import { MuteButton } from "../components/MuteButton.tsx";
import { reconnecting, sidesLeft, type GameView, type VoteView } from "../game.ts";
import { pawnLook } from "../looks.ts";
import { underBoardView } from "../prefs.ts";
import { play } from "../sound.ts";
import { useBoardAnimations } from "../hooks.ts";
import { pausedBosses, useServerStatus } from "../status.ts";
import { VoteHint, useVoteHint } from "../components/VoteHint.tsx";
import { VoteZoneTags } from "../components/VoteZoneTags.tsx";
import { VoteZoneHits } from "../components/VoteZoneHits.tsx";
import { UnderBoard, useMedia } from "../components/QuickChat.tsx";
import { CROWD_FRAME } from "../components/MatchMenu.tsx";
import { lang, t, told } from "../i18n/index.ts";

/** No pieces while the votes run: only everyone's pawns. */
const EMPTY_FEN = "8/8/8/8/8/8/8/8 w - - 0 1";
/** How long a pawn takes to glide into its zone (the CSS transition on .vote-pawn). */
const GLIDE_MS = 700;
/** Between the votes: the banner fades over the result's last this-many ms (the pawns stay put: VOTE_RESET). */
const RESET_MS = 650;
/** After the last vote: the pawns and zones fade over the result's last this-many ms… */
const LEAVE_MS = 950;
/** …and the real pieces drop into the starting position (they're down by the time the game's screen takes over). */
const DROP_MS = 700;
/** Time's up: "No vote? You're with the crowd" shows above the board this long after the last of them lands. */
const CROWD_LINE_MS = 1100;

type Orientation = "white" | "black";

/** Where a point on the board (squares from White's side) sits on screen, in percent of the board, from this side. */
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
 * A pawn's pop as a vote after the first opens (VOTE_RESET), as its CSS animation delay, taken once per pop (its own `popAt`) from when
 * it's drawn: a pawn drawn again later picks up where its pop is (a negative delay; LESSONS, Nov 12), and one drawn after its pop is
 * simply there. `popAt` null: no pop.
 */
function usePopDelay(popAt: number | null) {
  const delay = useMemo(() => (popAt === null ? null : popAt - Date.now()), [popAt]);
  return delay === null || delay <= -VOTE_RESET.popMs ? null : delay;
}
/**
 * Every moment at which the vote screen's look changes (each time it compares the time with): the vote's close, each vote showing and
 * its pawn landing, the crowd's walk to the winner and its line, the banner's and the board's cues before the next vote or the game,
 * the "in N…" seconds, and the zone tags' show (VoteZoneTags).
 */
export function voteMoments(vote: VoteView, animate: boolean): number[] {
  const out = [vote.until, vote.startsAt, vote.startsAt + VOTE_TAGS.showMs];
  for (const v of vote.votes) out.push(v.at, v.at + GLIDE_MS);
  const joined = vote.votes.filter((v) => v.joined);
  const walkedAt = joined.length && animate ? Math.max(...joined.map((v) => v.at)) + GLIDE_MS : -Infinity;
  out.push(walkedAt, Math.max(walkedAt, vote.until) + CROWD_LINE_MS);
  const nextAt = vote.nextAt;
  if (nextAt !== undefined && nextAt !== null && Number.isFinite(nextAt)) {
    out.push(nextAt - RESET_MS, nextAt - LEAVE_MS, nextAt - DROP_MS);
    for (let k = 0; k <= 120 && nextAt - k * 1000 > vote.startsAt; k++) out.push(nextAt - k * 1000);
  }
  return out.filter(Number.isFinite);
}

/**
 * The class and style a popping pawn adds. Every other vote's pop is a twin animation (`fresh-b`, the same fade under another name):
 * a pawn drawn once for every vote (VotePawn) starts its pop again only when the animation's name changes.
 */
const popClass = (delay: number | null, twin = false) => (delay === null ? "" : twin ? " fresh fresh-b" : " fresh");
const popStyle = (delay: number | null) => (delay === null ? {} : { animationDelay: `${delay}ms`, animationDuration: `${VOTE_RESET.popMs}ms` });

/**
 * Someone else's pawn: faint (a "ghost"), dressed as they are. It glides into a zone when it votes (CSS), and pawns
 * lower on the screen stand in front. Nobody walks back: as the next vote opens it's on its side at once, popping up (a glide only
 * with `.in`, styles.css). Drawn once for all the votes (keyed by the player, Dec 11): a hundred dressed pawns built anew at every
 * vote took a slowed phone about half a second; now a vote only moves them and starts their pops again (`twin`: the vote's parity).
 */
const VotePawn = memo(function VotePawn({ id, left, top, look, side, voted, popAt, twin }: { id: string; left: number; top: number; look?: ItemLook; side: "w" | "b"; voted: boolean; popAt: number | null; twin: boolean }) {
  const delay = usePopDelay(popAt);
  // (Its art as one element, the same from render to render: Preact skips it, so a pawn that only moves isn't gone over again.)
  const art = useMemo(() => <Avatar look={look} side={side} />, [look, side]);
  return (
    <span class={`vote-pawn${voted ? " in" : ""}${popClass(delay, twin)}`} data-id={id} style={{ left: `${left}%`, top: `${top}%`, zIndex: String(Math.round(top * 10)), ...popStyle(delay) }}>
      {art}
    </span>
  );
});

/** Your pawn's pop (first, as the vote opens): its delay taken once, as it's drawn (keyed by the vote). */
function MyPop({ popAt, children }: { popAt: number | null; children: (delay: number | null) => ComponentChildren }) {
  return <>{children(usePopDelay(popAt))}</>;
}

/** A count that pops (a quick scale bump) each time it goes up: the tally bubbling up as votes land. */
function PopCount({ n, class: cls }: { n: number; class: string }) {
  return (
    <span key={`n${n}`} class={`${cls}${n > 0 ? " pop" : ""}`}>
      {n}
    </span>
  );
}

/** Who votes, as the vote board needs them (a Crowd match's standings, or a Squads lobby's players). */
export interface VotePlayer {
  id: string;
  name?: string;
  isYou: boolean;
  isBot: boolean;
  team?: "w" | "b" | null;
  look?: ItemLook;
  /** Cut (a 50 v 50): not in a vote during the game. */
  out?: boolean;
}

/** What the vote board needs from a match: Crowd's (GameView) or Squads' (its lobby, as screens/Squads.tsx adapts it). */
export interface VoteHost {
  standings(): readonly VotePlayer[];
  isYou(id: string): boolean;
  castVote(option: number): void;
  /** (A Crowd match's settings say which votes it holds: pregameVotes, through heldVotes; Squads passes its own `def`.) */
  settings: { voteYouScale?: number } & Partial<Pick<Settings, "mode" | "crowdTeams" | "augments" | "crowdCuts" | "crowdMidgame" | "moveClockSeconds" | "openingMoves" | "crowdStart">>;
  evaluate?: GameView["evaluate"];
  boss?: GameView["boss"];
  /** The connection dropped and is being made again (GameView). */
  reconnecting?: boolean;
}

/**
 * A pre-game vote. The board is empty but for the players: everyone is their own pawn, dressed in their look,
 * White's scattered over ranks 1-2 and Black's over ranks 7-8. Yours is solid and a little bigger (voteYouScale);
 * everyone else's is a faint ghost. Drag your pawn into one of the three zones (or tap a zone, or tap a card) to vote
 * (a tap on a zone takes your pawn there: Eric, Nov 2). Everyone's pawn glides into the zone they vote for as the votes come in, and each zone's count pops
 * as it goes up. When time's up the winning zone lights up and everyone who didn't vote walks into it ("No vote?
 * You're with the crowd"), then the banner names the winner. Between the votes nobody walks back (Eric, Nov 28): the pawns
 * stay in their zones, and as the next vote opens each is gone from there and pops up on its side (VOTE_RESET). After
 * the last one the pawns fade and the real pieces drop into place for the game.
 */
/**
 * The first-time hint for a pawn vote (the 1 v 1 core's, shared: once per device, whichever mode's vote comes first),
 * over the board just above the zones, pointing down at them. One per vote (keyed by it), so a player who meets it in
 * the first vote doesn't see it again in the second.
 */
function FirstVoteHint({ open, done }: { open: boolean; done: boolean }) {
  return <VoteHint show={useVoteHint(open, done)} k="vote.dragHint" class="vh-zones" />;
}

/** A Crowd match's votes, the one held among them (heldVotes: by the message's id, else its settings' pregameVotes). */
function crowdVotes(vote: VoteView, match: VoteHost): readonly PregameVote[] {
  const s = match.settings;
  return heldVotes(vote, { ...s, mode: s.mode ?? "crowd", crowdTeams: s.crowdTeams ?? true, augments: s.augments ?? true, crowdCuts: s.crowdCuts });
}

/** A vote's words in the language shown (they're made in core, and chess for Squads; in English, the vote itself). */
const VOTE_WORDS = ["vote", "squads"] as const;
export const shownVote = (v: PregameVote): PregameVote =>
  lang() === "en" ? v : { ...v, title: told(VOTE_WORDS, v.title), options: v.options.map((o) => ({ ...o, label: told(VOTE_WORDS, o.label), blurb: told(VOTE_WORDS, o.blurb), ...(o.detail ? { detail: told(VOTE_WORDS, o.detail) } : {}) })) };

export function VoteScreen({
  match,
  vote,
  def: given = crowdVotes(vote, match)[vote.index]!,
  next,
  evalBar = true,
  extra,
  below,
  frame,
  chime = true,
  menu,
  firstHint = true,
}: {
  match: VoteHost;
  vote: VoteView;
  /** The votes being held (Crowd's by default, crowdVotes: the rework's CROWD_VOTES; Squads' own). */
  def?: PregameVote;
  /** What comes after the last vote ("The game begins"), and the next vote's title. */
  next?: (index: number) => string;
  /** Crowd's board has its eval bar beside it; Squads has no engine in the game. */
  evalBar?: boolean;
  /** Beside the title (Squads' test control). */
  extra?: ComponentChildren;
  /** Under the cards (Squads' standings on a phone). */
  below?: ComponentChildren;
  /**
   * The 50 v 50's opening vote (its match): its computer frame, the game's (board-size.css, "The 50 v 50's frame"), so nothing moves when
   * the game begins. On a computer the column ends in the game's chat, the same component in the same place (UnderBoard). `true`: the
   * frame without a chat (Squads' votes, Nov 26: their column ends in `below`'s list of the votes).
   */
  frame?: GameView | true;
  /** The result's three tones and the timer's ticks (Crowd's); Squads has neither. */
  chime?: boolean;
  /** At the top line's end: the match's control (Sound, and Leave: MatchMenu); without one, the sound button. */
  menu?: ComponentChildren;
  /** The device's one first-vote hint (VoteHint): off in the tutorial's match, which must not use it up. */
  firstHint?: boolean;
}) {
  // The Crowd's boss final while its boss is resting (a kill switch, status.ts): another boss stands in, so the card
  // names none (bossFinalOption without him).
  useServerStatus();
  const off = pausedBosses();
  const def = shownVote(
    off.length && given.id === "format"
      ? { ...given, options: given.options.map((o) => (o.id === "boss" ? { ...bossFinalOption(rosterWithout(off)), ...(o.disabled ? { disabled: true } : {}) } : o)) }
      : given,
  );
  // (Its look changes only at moments it knows: drawn again at each of them, not every frame (Dec 3, perf-battle-2: a hundred pawns
  // drawn every frame took a slowed phone's whole main thread). `voteMoments`: every moment the code below compares the time with.)
  const animate = useBoardAnimations();
  const now = useNowAt(voteMoments(vote, animate));
  const computerFrame = useMedia(CROWD_FRAME) && !!frame;
  const side = match.standings().find((s) => s.isYou)?.team ?? "w";
  const orientation: Orientation = side === "w" ? "white" : "black";
  // Option to zone and back, for this screen: the options run left to right whichever side you're on (voteZoneFor).
  const zoneOf = (option: number) => voteZoneFor(option, side, def.options.length);
  const counting = vote.result === null;
  const open = counting && now < vote.until;
  const last = vote.index + 1 >= vote.count;
  const nextAt = vote.nextAt ?? Infinity;
  // After the result: the banner goes before the next vote, or (after the last) the game takes over.
  const resetting = !counting && !last && now >= nextAt - RESET_MS;
  const leaving = !counting && last && now >= nextAt - LEAVE_MS;
  const dropping = !counting && last && now >= nextAt - DROP_MS;
  // (The pieces that drop in: the game's own start, Freestyle's shuffled back rows when the start vote chose it.)
  const start = vote.start ?? START_FEN;
  // A vote during a 50 v 50 (CROWD_MIDGAME): the pre-game vote's own empty board over the game's, in its place (Eric, Dec 3: "just make
  // a fake board overlay on top of the real board, then remove it after voting"); the players still in vote. Counted, the pawns fade
  // and the game's pieces drop back in, as after the pre-game votes: the same position, or after a restart the new game's start.
  const mid = isMidgameVote(vote.id) && !!vote.fen;
  const restarted = mid && !!vote.patch?.crowdStageFrom;
  const after = mid && !restarted ? vote.fen! : start;
  const boardFen = dropping ? after : EMPTY_FEN;
  // A vote after the first: each pawn pops up on its side as it opens, one after another (VOTE_RESET; yours first). None without
  // animations. (The pawns stay in their zones until then; after the last vote they fade where they stand.)
  const popFrom = animate && vote.index > 0 ? vote.startsAt : null;
  // The game's screen makes its board bigger when the space under it is folded (that space's own setting): so does this.
  const [towerClosed] = useState(() => !underBoardView().open);

  // Everyone in the match (during the game, everyone still in), their look, and their starting spot (seeded by id: the same in every vote).
  const players = useMemo(() => match.standings().filter((p) => !mid || !p.out), [vote.key]);
  // (A vote during the game: who's really in it, both sides counted, "34 v 35".)
  const midStage = mid ? sidesLeft(players) : "";
  const me = players.find((p) => p.isYou) ?? null;
  const spots = useMemo(() => voteHomeSpots(players.map((p) => ({ id: p.id, side: p.team === "b" ? "b" : "w" }))), [players]);
  // (Each look kept from vote to vote while it's the same: a pawn drawn once isn't gone over again for a look that's new only on paper.)
  const kept = useRef(new Map<string, { key: string; look: ReturnType<typeof pawnLook> }>());
  const looks = useMemo(
    () =>
      new Map(
        players.map((p) => {
          const look = pawnLook(p);
          const key = JSON.stringify(look.look ?? null);
          const had = kept.current.get(p.id);
          if (had?.key === key) return [p.id, had.look];
          kept.current.set(p.id, { key, look });
          return [p.id, look];
        }),
      ),
    [players],
  );

  const visible = vote.votes.filter((v) => v.at <= now || match.isYou(v.playerId));
  const votedIds = new Set(visible.map((v) => v.playerId));
  const mine = visible.find((v) => match.isYou(v.playerId)) ?? null;
  // Time's up: everyone who didn't vote joins the winner (closePregameVote). They walk there, and the banner waits
  // until they've landed: it covers the zones.
  const joined = vote.votes.filter((v) => v.joined);
  const youJoined = joined.some((v) => match.isYou(v.playerId));
  const walkedAt = joined.length && animate ? Math.max(...joined.map((v) => v.at)) + GLIDE_MS : -Infinity;
  // A vote counts (and its count pops) as its pawn lands in the zone; yours at once; all of them once it's counted
  // (but those who join the winner as they land).
  const landed = (v: VoteView["votes"][number]) => !animate || (!counting && !v.joined) || match.isYou(v.playerId) || v.at + GLIDE_MS <= now;
  const counts = def.options.map((_, i) => visible.filter((v) => v.option === i && landed(v)).length);
  // (A vote during the game is the players still in: someone cut watches, the cards greyed. The review of #1186, S1.)
  const canAct = open && !(mid && !me) && (!mine || !!vote.changeAllowed);

  // Where each voter lands in their zone: the next free spot on their side's half, in the order the votes arrive.
  const landing = useRef<{ key: string; spot: Map<string, { option: number; k: number }>; next: Map<string, number> }>({ key: "", spot: new Map(), next: new Map() });
  if (landing.current.key !== vote.key) landing.current = { key: vote.key, spot: new Map(), next: new Map() };
  for (const v of [...visible].sort((a, b) => a.at - b.at)) {
    const had = landing.current.spot.get(v.playerId);
    if (had?.option === v.option) continue;
    const slot = `${v.option}${v.side}`;
    const k = landing.current.next.get(slot) ?? 0;
    landing.current.next.set(slot, k + 1);
    landing.current.spot.set(v.playerId, { option: v.option, k });
  }

  // Your pawn: where you dropped it (or the middle of your half of the zone you tapped), and the drag in progress.
  const [myDrop, setMyDrop] = useState<{ key: string; option: number; spot: BoardSpot } | null>(null);
  const [dragAt, setDragAt] = useState<BoardSpot | null>(null);
  const [selected, setSelected] = useState(false);
  const layer = useRef<HTMLDivElement>(null);
  useBoardEdges(layer);
  const press = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  useEffect(() => {
    // A new vote: nothing carried over.
    setSelected(false);
    setDragAt(null);
    press.current = null;
  }, [vote.key]);
  useEffect(() => {
    if (!canAct) {
      setSelected(false);
      setDragAt(null);
    }
  }, [canAct]);

  const winner = vote.result === null ? null : def.options[vote.result]!;
  useEffect(() => {
    if (vote.result !== null && chime) play("select");
  }, [vote.result]);

  const cast = (option: number, spot: BoardSpot) => {
    // ("Coming soon": shown, but nobody's vote lands there; a pawn dropped on it walks back.)
    if (!canAct || mine?.option === option || def.options[option]?.disabled) return;
    setMyDrop({ key: vote.key, option, spot });
    setSelected(false);
    match.castVote(option);
  };

  /** A point under the finger, in squares from White's side. */
  const toBoard = (clientX: number, clientY: number): BoardSpot | null => {
    const r = layer.current?.getBoundingClientRect();
    if (!r || !r.width) return null;
    const fx = ((clientX - r.left) / r.width) * 8;
    const fy = ((clientY - r.top) / r.height) * 8;
    return orientation === "white" ? { x: fx, y: 8 - fy } : { x: 8 - fx, y: fy };
  };
  const onDown = (e: PointerEvent) => {
    if (!canAct) return;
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
    if (!p.moved) {
      // A tap: pick your pawn up (then tap a zone), or put it down again.
      setSelected((s) => !s);
      return;
    }
    const at = toBoard(e.clientX, e.clientY);
    setDragAt(null);
    const zone = at ? voteZoneAt(at) : null;
    // Let go in a zone: that's your vote, and the pawn stays where you put it. Anywhere else, it walks back.
    if (at && zone !== null) cast(zoneOf(zone), clampToZone(zone, at, side));
  };
  const onCancel = () => {
    press.current = null;
    setDragAt(null);
  };

  // Your pawn's place: under your finger while dragging (a little above it, so you can see it), in your zone once
  // you've voted (or joined the winner), else your starting spot.
  // (Yours is a little bigger than the others: its spot keeps it inside the board's edge.)
  const seeded = me ? spots.get(me.id) : undefined;
  const myHome = seeded && { x: Math.min(7.64, Math.max(0.36, seeded.x)), y: seeded.y };
  const myVoted = mine ? (myDrop?.key === vote.key && myDrop.option === mine.option ? myDrop.spot : voteZoneCentre(zoneOf(mine.option), side)) : null;
  const myAt = dragAt ? { x: dragAt.x, y: dragAt.y + (orientation === "white" ? 0.3 : -0.3) } : (myVoted ?? myHome);
  const myLook = me ? looks.get(me.id)! : pawnLook({ id: "", isYou: true, isBot: false });
  const overZone = dragAt ? voteZoneAt(dragAt) : null;
  const overOption = overZone === null ? null : zoneOf(overZone);

  const nextLabel = next ? next(vote.index + 1) : mid ? (restarted ? t("vote.newGame") : t("vote.goesOn")) : told("vote", (vote.index + 1 < vote.count && crowdVotes(vote, match)[vote.index + 1]?.title) || t("vote.gameBegins"));
  const nextIn = vote.nextAt ? Math.max(0, Math.ceil((vote.nextAt - now) / 1000)) : null;
  const hint = winner
    ? // (Only to someone who didn't vote: Dec 21.)
      youJoined && now < Math.max(walkedAt, vote.until) + CROWD_LINE_MS
      ? t("vote.noVote")
      : nextIn ? t("vote.nextIn", { next: nextLabel, n: nextIn }) : `${nextLabel}…`
    : !open
      ? t("vote.counting")
      : mid && !me
        ? t("vote.stillIn")
        : mine
        ? vote.changeAllowed
          ? t("vote.inDrag")
          : t("vote.inWatch")
        : selected
          ? t("vote.tapZone")
          : vote.id === "restart"
            ? t("vote.scoreSame")
            : t("vote.dragOrTap");

  return (
    <div class={`screen game vote-screen${towerClosed ? " tower-closed" : ""}${frame ? " cf-vote" : ""}`}>
      {/* The same frame as the game's screens (the top line, the line above the board, the board beside its eval
          bar), so the board stays exactly where it is when the game begins. */}
      <div class="hud-row vote-hud">
        <div class="hud vote-title">
          <span class="vote-step">{mid ? midStage : t("vote.step", { n: vote.index + 1, of: vote.count })}</span>
          <h1>{def.title}</h1>
        </div>
        {extra}
        {menu ?? <MuteButton />}
      </div>
      <div class="board-area">
        <div class={`opening-name vote-hint${match.reconnecting ? " link-down" : ""}`} aria-live="polite">
          {match.reconnecting ? reconnecting() : hint}
        </div>
        <div class={`board-row vote-board-row${dropping ? " dropping" : ""}`}>
          {evalBar && <EvalBar fen={after} orientation={side} evaluate={match.evaluate ? (f) => match.evaluate!(f) : undefined} read={!!match.boss} />}
          <Board fen={boardFen} orientation={orientation} animate={false}>
            {counting && <TimerBar startsAt={vote.startsAt} deadline={vote.until} total={Math.max(1, vote.until - vote.startsAt)} quiet={!chime} />}
            <div
              ref={layer}
              class={`vote-layer${animate ? " animate" : ""}${leaving ? " leaving" : ""}${selected ? " picking" : ""}${dragAt ? " dragging" : ""}`}
              style={{ "--vp-me": `calc(var(--vp) * ${match.settings.voteYouScale ?? 1})` }}
              onClick={() => selected && setSelected(false)}
            >
              <div class="vote-zones" aria-hidden="true">
                {def.options.map((o, i) => {
                  const box = zoneOnScreen(zoneOf(i), orientation);
                  const state = vote.result === null ? "" : vote.result === i ? " win" : " lose";
                  return (
                    <div
                      key={o.id}
                      data-tut={`vote-zone-${o.id}`}
                      class={`vote-zone${state}${mine?.option === i ? " mine" : ""}${overOption === i && !o.disabled ? " over" : ""}${o.disabled ? " disabled" : ""}`}
                      style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height}%` }}
                    />
                  );
                })}
              </div>
              <div class="vote-pawns" aria-hidden="true">
                {players.map((p, i) => {
                  if (p.isYou) return null;
                  const at = landing.current.spot.get(p.id);
                  const voted = !!at && votedIds.has(p.id);
                  const pawnSide = p.team === "b" ? "b" : "w";
                  const spot = voted ? voteZoneSpot(zoneOf(at!.option), pawnSide, at!.k) : spots.get(p.id)!;
                  const { left, top } = onScreen(spot, orientation);
                  const look = looks.get(p.id)!;
                  const popAt = popFrom === null ? null : popFrom + ((VOTE_RESET.spreadMs - VOTE_RESET.popMs) * (i + 1)) / players.length;
                  return <VotePawn key={p.id} id={p.id} left={left} top={top} look={look.look} side={pawnSide} voted={voted} popAt={popAt} twin={vote.index % 2 === 0} />;
                })}
              </div>
              {/* Each zone's count, on its far half (the other team's): your team's votes and your pawn land on the near
                  half, in full view. (No icons: the votes' emoji were taken off, Eric, Nov 2.) */}
              <div class="vote-labels" aria-hidden="true">
                {def.options.map((o, i) => {
                  const box = zoneOnScreen(zoneOf(i), orientation);
                  const state = vote.result === null ? "" : vote.result === i ? " win" : " lose";
                  return (
                    <div key={o.id} class={`vote-label${state}${o.disabled ? " disabled" : ""}`} style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height / 2}%` }}>
                      {o.disabled ? <span class="vote-zone-soon">{t("vote.soon")}</span> : <PopCount n={counts[i]!} class="vote-zone-count" />}
                    </div>
                  );
                })}
              </div>
              {/* Each zone's name as a tag for 3 s as the vote opens, gone once your vote is in (Eric, Nov 25, VOTE_TAGS). */}
              {counting && (
                <VoteZoneTags
                  tags={def.options.map((o, i) => ({ key: o.id, label: o.label, box: zoneOnScreen(zoneOf(i), orientation) }))}
                  startsAt={vote.startsAt}
                  now={now}
                  voted={!!mine}
                />
              )}
              {/* A tap on a zone puts your pawn there: your vote (Eric's rule, every pawn vote: VoteZoneHits). */}
              {canAct && (
                <VoteZoneHits
                  zones={def.options.map((o, i) => ({ key: o.id, label: t("vote.pick", { option: o.label }), box: zoneOnScreen(zoneOf(i), orientation), disabled: o.disabled }))}
                  onTap={(i) => cast(i, voteZoneCentre(zoneOf(i), side))}
                />
              )}
              {myAt && (
                <MyPop key={vote.key} popAt={popFrom}>
                  {(delay) => (
                    <span
                      data-tut="your-pawn"
                      class={`vote-pawn vote-me${dragAt ? " lifted" : ""}${selected ? " selected" : ""}${canAct ? " can" : ""}${mine ? " in" : ""}${popClass(delay)}`}
                      style={{ left: `${onScreen(myAt, orientation).left}%`, top: `${onScreen(myAt, orientation).top}%`, ...popStyle(delay) }}
                      role="button"
                      aria-label={canAct ? t("vote.yourPawnDrag") : t("vote.yourPawn")}
                      onPointerDown={onDown}
                      onPointerMove={onMove}
                      onPointerUp={onUp}
                      onPointerCancel={onCancel}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Avatar look={myLook.look} side={side} live />
                    </span>
                  )}
                </MyPop>
              )}
            </div>
            {counting && firstHint && <FirstVoteHint key={vote.key} open={open} done={!!mine} />}
            {winner && now >= walkedAt && (
              <div class={`vote-banner${winner.detail ? " with-detail" : ""}${resetting || leaving ? " leaving" : ""}`} role="status">
                <strong>{winner.label}</strong>
                <span>{winner.blurb}</span>
                {winner.detail && <span class="vote-banner-detail">{winner.detail}</span>}
              </div>
            )}
          </Board>
        </div>
      </div>
      <div class={`vote-cards${leaving ? " leaving" : ""}`} role="radiogroup" aria-label={def.title}>
        {def.options.map((o, i) => {
          const total = Math.max(1, counts.reduce((s, x) => s + x, 0));
          const state = vote.result === null ? "" : vote.result === i ? " win" : " lose";
          return (
            <button
              type="button"
              role="radio"
              aria-checked={mine?.option === i}
              key={o.id}
              data-tut={`vote-card-${o.id}`}
              class={`vote-card${mine?.option === i ? " on" : ""}${state}${o.disabled ? " disabled" : ""}`}
              disabled={!canAct || !!o.disabled}
              aria-disabled={o.disabled ? true : undefined}
              onClick={() => cast(i, voteZoneCentre(zoneOf(i), side))}
            >
              {/* Its share of the votes, rising from the card's foot (Eric, Nov 26): slid up from its foot, the card's box never changes. */}
              {!o.disabled && <i class="vote-card-fill" aria-hidden="true" style={{ "--fill": String(counts[i]! / total) }} />}
              <strong>{o.label}</strong>
              <span class="vote-card-blurb">{o.blurb}</span>
              {!o.disabled && <PopCount n={counts[i]!} class="vote-card-count" />}
            </button>
          );
        })}
      </div>
      {computerFrame && frame !== true && <UnderBoard match={frame!} />}
      {below}
    </div>
  );
}

