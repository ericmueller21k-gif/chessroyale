import { Fit } from "./Fit.tsx";
import { t as say } from "../i18n/index.ts";
import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { Fragment, createPortal, memo } from "preact/compat";
import { BOSS_PARTY, BOSS_POWERS, championDown, isTowerItem, type ItemLook } from "@chessroyale/core";
import { BOARD_SIZED, PARTY_COLORS } from "../board/logic.ts";
import { bossRules, hangOnClock, hangOnTimeline, stormOn } from "@chessroyale/chess";
import { account } from "../account.ts";
import { adminTools } from "../admin-tools.ts";
import { aloneFrame, bossAlone, bossTeam, reconnecting, type GameView, type StrikeState } from "../game.ts";
import { pawnLook } from "../looks.ts";
import { kingSay, kingVoice, setKingFallen, type KingCue } from "../godKing.ts";
import { useKingGesture } from "../king-gesture.ts";
import { championName, championWho, TheChampion } from "../champion-on.ts";
import { championCant, championOn, litBox } from "../characters/champions.ts";
import { GOD_KING_MADE, play, playKing, warmChampion, warmSounds } from "../sound.ts";
import { TICK_FROM_SECONDS, useFrameNow } from "./Countdown.tsx";
import { soleRows } from "../characters/body.ts";
import { bigScale, stackScale } from "../characters/side-size.ts";
import { GodKingFallen, GodKingSprite, kingCommandAct, kingGestureAct, kingRiseAct } from "./GodKing.tsx";
import { clipEdges } from "./BossCharacter.tsx";
import { Avatar } from "./Items.tsx";
import { Chevrons, type useHistoryView } from "./HistoryNav.tsx";
import { COMPUTER_LAYOUT } from "./MatchMenu.tsx";
import { Bolt } from "./PowerUpButton.tsx";
import { useMedia } from "./QuickChat.tsx";
import { LONGEST_LINE } from "../power-tips.ts";
import { VoiceBubble } from "../speech.tsx";
import { Long, Say, useFitWords } from "./DockWords.tsx";
import { clockShown } from "../clock-text.ts";
import { bulletIncrementOn, bulletOn, kingBlocked, mockKingHelp } from "./Recluse.tsx";
import { RaceBadge } from "./Hopper.tsx";
import { diceRow } from "./DiceBlock.tsx";
import { itemRows, type ItemRow } from "./TowerItemChip.tsx";
import { TowerItemIcon } from "./TowerItemIcon.tsx";
import { Glyph, type GlyphId } from "./Glyph.tsx";
import { usePane } from "../pane.ts";
import type { Taken } from "../captures.ts";
import { ACROSS_CLASS } from "../tablet-across.ts";
import { TakenSide } from "./Captured.tsx";
import { useStartDelay } from "./Timed.tsx";

/** What a boss screen tells its dock (a two-board match's board passes them on: pane.ts). */
export interface BossDockProps {
  match: GameView;
  /** Your move: step back through the game (the arrows are grayed out elsewhere). */
  nav?: { view: ReturnType<typeof useHistoryView>; total: number };
  canCall?: boolean;
  strike?: StrikeState;
  status: ComponentChildren;
  /** What each side has taken, beside the arrows, or in a line of its own over the row (captures.ts takenAt). */
  taken?: Taken;
  /** The status takes the whole row, no « » (Hollow's Lights out: his prompt and the crowd's meter need the room). */
  wide?: boolean;
  /** The crowd's color, for the God King's armor. */
  side?: "w" | "b";
  /** What just happened, most important first: he may say something about the first that speaks. */
  cues?: { cue: KingCue; key: string }[];
  /** He's on the board right now (summoned), not standing by. */
  away?: boolean;
  /** His Last Stand: he leaps up out of the dock onto the board. */
  leaping?: boolean;
  /** He's commanding from his spot (KingCommand): what, and when he started (a Date.now() value). */
  command?: { mode: "move" | "strike"; startAt: number };
  /** He has fallen (after his Last Stand); by default, once it has happened. The reveal where it happens times it. */
  fallen?: boolean;
  /** He gets up again, from this time (a Date.now() value): a Battle Tower floor's Last Stand (championDown). */
  risesAt?: number;
  /** The crowns to show, if not the battle's (the reveal of his Last Stand shows the ones he had until he leaps). */
  charges?: number;
  /**
   * Your move, once he has fallen: the ⚡ power-ups he left you can be used (`enabled`), and whether one is in use
   * this move (its arrows are on the board). Other screens just show how many you hold.
   */
  powerUp?: { enabled: boolean; inUse: boolean };
  /**
   * What he shows instead of standing by: "benched", in his place but greyed and never to be called, his bubble hidden
   * (the Hidden Boss's phase change and phase 2: Eric, Nov 14, "the king will still be with you, but you can't use him
   * anymore").
   */
  king?: KingShow;
  /**
   * Your clock at the status box's right (DockClock): your move's, counting down. Left out, it holds where your last move
   * stopped it (the boss's turn, the reveal, the waiting); null: none on this screen.
   */
  clock?: DockClockRun | null;
  /**
   * Dash's "Hang on" started at this time (Nov 26): the clock shows what his gag shows, ticking down and then given back
   * (hangOnClock), a display only: what it holds is untouched.
   */
  gagAt?: number;
  /**
   * A phone: the panel under the row, left of the God King (MovePanel.tsx, BossPanel: the scoreboard and the moves), he at
   * the strip's far right (Eric, Oct 25). Left out (the Hidden Boss's phase change and phase 2), he stands under the row in
   * its middle as before. Screens pass it only in a phone's locked layout (MovePanel.tsx, STRIP_LAYOUT): a computer has its
   * moves and scoreboard beside the board, and a phone on its side keeps its old dock.
   */
  panel?: ComponentChildren;
  /**
   * A two-board match's own dock (TwoBoards.tsx): your pawn and the God King alone, this many times a phone strip's size (each board has
   * its own row under it: pane.ts).
   */
  figures?: number;
}

/**
 * Boss battle: everything below the board, the same on every screen (your move,
 * the reveal, the boss's turn) so nothing moves from one to the next:
 *
 * - one row, the board's width and lined up with its edges: the arrows for
 *   stepping through the game either side of a status box. In the box, centered,
 *   what's happening right now (one line: Eric, Oct 25), or which move you're looking
 *   at while you step back; at its right, your clock, always there (DockClock); during Chub & Chirp's carrot race,
 *   the race's count (RaceBadge): at the box's left where it has the room, else at the left of the God King's line;
 * - the God King himself, standing by and breathing, with his charges at his
 *   feet: on a phone, on a line of his own under the row (beside it where the
 *   screen has room right of the board). He says a few words now and then (`cues`). Tap him
 *   and his commands pop up above his head, like an old Final Fantasy battle
 *   menu: play this move, or strike the boss. Tap him again to close it.
 *   After his Last Stand he lies there fallen, and the charges he had left are
 *   the crowd's power-ups: a ⚡ button with the count, above his fallen figure,
 *   where his menu was (the engine's top 3 moves, as in Crowd).
 *
 * On a computer (styles.css, .boss-dock) the God King stands by the board's
 * bottom-right corner instead, facing the boss across the board (Eric, Oct 11);
 * his words and menu open outwards there.
 *
 * Boss alone also has your own pawn, as your profile wears it, at his size and on his line: left of him in a phone's strip,
 * by the board's corner with him to its right on a computer (Eric, Oct 28; YourPawn). Where the phone's strip is tall enough,
 * the two stand in one column instead, he on top, each as big as the strip's height lets them be (Eric, Nov 11: `dk-stack`,
 * stackScale).
 */
export function BossDock(props: BossDockProps) {
  const {
    match,
    nav,
    canCall = false,
    strike,
    status,
    taken,
    wide = false,
    side = "w",
    cues = [],
    away = false,
    leaping = false,
    command,
    fallen: fallenNow,
    risesAt,
    charges: chargesShown,
    powerUp,
    king,
    clock,
    gagAt,
    panel,
    figures,
  } = props;
  const boss = match.boss;
  // (One board of a two-board match: its row alone, and what it asks of the God King goes to the match's one dock.)
  const pane = usePane();
  useLayoutEffect(() => pane?.dock(props));
  const fallen = fallenNow ?? championDown(boss);
  const charges = fallen ? 0 : (chargesShown ?? boss?.kingCharges ?? 0);
  // His leftover charges, as your power-ups (one in use this move already counts as spent).
  const held = match.practice ? Infinity : (match.standings().find((s) => s.isYou)?.powerUps ?? 0);
  const inUse = !!powerUp?.inUse;
  const left = inUse ? Math.max(0, held - 1) : held;
  const enabled = !!powerUp?.enabled && !inUse && left > 0;
  const [menu, setMenu] = useState(false);
  // (His unit is drawn again only when what it shows changes: the same values, the same objects and callbacks.)
  const power = useMemo(() => (fallen && (left > 0 || inUse) ? { left, inUse, enabled } : null), [fallen, left, inUse, enabled]);
  const onPower = useCallback(() => {
    play("menuSelect");
    match.usePowerUp();
  }, [match]);
  const onTap = useCallback(() => {
    play(menu ? "menuClose" : "menuOpen");
    setMenu(!menu);
  }, [menu]);
  // (A computer has the admins' testing items in the title line instead: Hud.tsx, .match-tools.)
  const computer = useMedia(COMPUTER_LAYOUT);
  // (The God King beside the row, not under it: lineUpWithBoard measures the room.)
  const [beside, setBeside] = useState(false);
  // Chub & Chirp's carrot race count: in the status box where it has the room (a computer, or the God King beside the
  // row), else at the left of the God King's line under the row (a phone: the box keeps the room for its words).
  const strip = !!panel || (!!figures && !computer);
  // Your pawn, in Boss alone's and a party's screens (the Hidden Boss's phase change and phase 2 too: Eric, Nov 14, "your pawns
  // aren't here anymore"), where there's a strip or a computer's corner for it.
  const pawn = !!boss && !pane && (bossAlone(match) || !!match.party) && (strip || computer);
  // (A Boss Battle party's battle takes Boss alone's frame and sizes (aloneFrame; Eric, Dec 17: the boss "should stay the same"): your
  // pawn and the God King where and as big as alone, your teammates behind your pawn (`dk-team`). A tower party's floor and the Hidden
  // Boss's room keep the raid's corner (`dk-party`).)
  const team = pawn && bossTeam(match) && aloneFrame(match);
  // (Beside him on a computer it stands on his soles' line: how many of his px they reach under his box, whose foot is his foot row's.)
  const champion = championOn().ch;
  const sole = useMemo(() => (pawn && computer ? soleRows(champion, "idle") - 1 : 0), [pawn && computer, champion]);
  const raceInBox = computer || (beside && !strip);
  const view = nav?.view;
  const moveNo = (p: number) => `${Math.ceil(p / 2)}${p % 2 === 1 ? "" : "…"}`;
  // (No clock: what your clock held is let go, so the next one starts fresh. DockClock.)
  if (clock === null) dockClockMs(match, null, 0);
  // (His commands, while he has a charge; your items under them on a Battle Tower floor (Eric, Dec 6: "everything comes from the menu
  // item, which is like when you tap on the king"): the Dice Block's row, live on your turn, greyed with why. With items, his menu opens
  // with no charges left too, his commands greyed.)
  // (v2, Dec 7: every item you carried in is listed there, each with its state; with any, his menu opens with no charges left too.)
  // (Through every turn of the Stranger's storm he can't be tapped at all: Eric, Dec 26, "disable tapping of your champion altogether while
  // his ult is in effect". Before, his menu opened and closed again as each turn's fire or ice began.)
  const storming = !!boss?.powers && stormOn(boss.powers.stranger, boss.powers.turn);
  const kingReady = canCall && !storming && charges > 0 && !match.kingCalled && !fallen && !king;
  const holder = match.towerParty ? (account().profile?.user.id ?? null) : "you";
  const itemsOn = canCall && !storming && !fallen && !king && !match.kingCalled && (match.tower || match.towerParty);
  const yours = itemsOn ? itemRows(boss, holder, diceRow(match, holder), { play: match.phase.kind === "play", struck: !!boss?.staggerNext || !!strike?.at, picked: (match.myPick ?? null) !== null }) : [];
  const ready = kingReady || yours.length > 0;
  const cueKey = cues.map((c) => c.key).join("|");
  // Fallen, he says nothing more (but his last words, and his return if the crowd wins).
  useEffect(() => void (!pane && setKingFallen(fallen)), [fallen]);
  useEffect(() => {
    for (const c of cues) if (kingSay(c.cue, c.key)) break;
  }, [cueKey]);
  // The menu closes by itself once he can't be called (time ran out, the move went in).
  useEffect(() => {
    if (!ready) setMenu(false);
  }, [ready]);
  const dockRef = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  useFitWords(words, !wide);
  // (A phone's strip, not a party's: your pawn and he in one column where its height has room (stackScale), bigger on a tablet (bigScale).)
  const [stack, setStack] = useState<Figures>("");
  const stacks = strip && !figures && (!match.party || team);
  useLayoutEffect(() => figures ? undefined : lineUpWithBoard(dockRef.current!, strip ? undefined : setBeside, stacks ? setStack : undefined), [strip, stacks, pawn]);
  // (His "can't" made ahead in the sound worker, so its first tap never stalls a slow phone.)
  // (His sounds and the battle's START!, made in code: made ahead in the sound worker, never on a frame that plays one.)
  useEffect(() => {
    warmSounds(["kingCant", "bannerStart", ...GOD_KING_MADE]);
    warmChampion();
  }, []);
  // (Two boards have theirs on each board's edge: TakenLine. In Hollow's Lights out the status takes the row: their line's room stays.)
  const sides = taken && boss && !pane && !wide ? taken : null;
  const row = (
      <div class={`history-nav boss-dock-main${view?.browsing ? " browsing" : ""}${wide ? " wide" : ""}`}>
        {!wide && (
          <button type="button" class="nav-btn" aria-label={say("boss.prevMove")} disabled={!view || view.ply === 0} onClick={() => view?.go(view.ply - 1)}>
            <Chevrons back />
          </button>
        )}
        {sides && <TakenSide taken={sides} by={boss!.crowdSide} end="left" />}
        <div class="boss-dock-status">
          {/* (Chub & Chirp's carrot race: the count and your moves left, at the box's left, for as long as it's on.) */}
          {!wide && raceInBox && <RaceBadge boss={boss} />}
          <div class="dk-text" role="status" aria-live="polite" ref={words}>
            {view?.browsing ? (
              <button type="button" class="history-label" onClick={() => view.live()} aria-label={say("boss.backLiveSaid")}>
                {say("boss.moveNo", { n: moveNo(view.ply) })}<Long> · {view.ply}/{nav!.total}</Long> · {say("boss.backLive")}
              </button>
            ) : match.reconnecting ? (
              <strong class="link-down">{reconnecting()}</strong>
            ) : (
              (pane?.ask ? <span class="dock-line"><Say>{pane.ask}</Say></span> : status)
            )}
          </div>
          {/* (Lights out's prompt takes the whole box, as it takes the arrows' room.) */}
          {!wide && !pane && clock !== null && <DockClock match={match} boss={boss} run={clock} gagAt={gagAt} />}
        </div>
        {sides && <TakenSide taken={sides} by={boss!.crowdSide === "w" ? "b" : "w"} end="right" />}
        {!wide && (
          <button type="button" class="nav-btn" aria-label={say("boss.nextMove")} disabled={!view?.browsing} onClick={() => view?.go(view.ply + 1)}>
            <Chevrons />
          </button>
        )}
      </div>
  );
  if (pane)
    return (
      <div class="boss-dock" ref={dockRef}>
        {row}
      </div>
    );
  return (
    <>
    <div class={`boss-dock${strip ? " dk-strip" : ""}${pawn ? " dk-pawn" : ""}${pawn && match.party ? (team ? " dk-team" : " dk-party") : ""}${strip && figures ? " dk-stack" : stacks ? stack : ""}`} ref={dockRef} style={{ ...(figures ? { "--dk-k": figures, "--king-k": figures } : {}), ...(sole ? { "--gk-sole": sole } : {}) }}>
      {!figures && row}
      {!wide && !raceInBox && <RaceBadge boss={boss} below />}
      {strip && <div class="dk-panel">{panel}</div>}
      {/* (Your seat's disc only beside teammates: a battle of one on the server, Santa's or the Abominable Snowman's, is a party too, and
          alone the color tells nobody apart. Eric, Dec 22: "if you're solo, even if it's in a mode, … you don't need that shadow".) */}
      {pawn && (
        <YourPawn look={pawnLook({ id: "", isYou: true, isBot: false }).look} side={boss.crowdSide} hopAt={hopAt(match)} seat={match.party && match.myId && Object.keys(match.party.seats).length > 1 ? match.party.seats[match.myId] : undefined}>
          {team && <PartyMates match={match} side={boss.crowdSide} />}
        </YourPawn>
      )}
      {pawn && match.party && !team && <PartyMates match={match} side={boss.crowdSide} />}
      <GodKingUnit
        // (Two boards: his words keep one place, two-boards.css.)
        speaker={figures ? undefined : ".gk-canvas"}
        show={king}
        side={side}
        charges={charges}
        ready={ready}
        still={storming}
        away={away}
        leaping={leaping}
        command={command}
        fallen={fallen}
        risesAt={risesAt}
        power={power}
        onPower={onPower}
        menu={
          menu && ready ? (
            <CommandMenu
              strike={strike}
              struck={!!boss?.staggerNext}
              kingOff={!kingReady}
              items={yours}
              onPick={(s) => {
                play("menuSelect");
                setMenu(false);
                // (Your Dice Block: rolled now, the menu closed. An item of yours (v2): used now.)
                if (s === "dice") return match.rollDice?.();
                if (typeof s === "object") return match.useItem?.(s.item);
                // (The Hidden Boss: the God King's help doesn't work against him. He mocks the try, and it spends the
                // charge as if it had worked: callKing.)
                if (boss && kingBlocked(boss)) mockKingHelp(boss);
                match.callKing(s);
              }}
            />
          ) : null
        }
        onTap={onTap}
      />
      {/* (Admins' testing: tiny icons beside the God King's head, styles.css .gk-tool; a computer has them in its title line, and
          a two-board match in its top line.) */}
      {!computer && !figures && <UltimateTest match={match} icon />}
      {!computer && !figures && <EngineMove match={match} icon />}
      {!computer && !figures && !match.party && <WinForm match={match} icon />}
    </div>
    {/* (A phone keeps the brain's line in the page, hidden: its words are the 🐟 icon's title, and the tests read them.) */}
    {!computer && !figures && <BrainDebug match={match} hidden />}
    </>
  );
}

/** How long your pawn's idle bob takes (ms): the God King's own breath, 24 frames of 100 ms. */
const BOB_MS = 2400;
/** How long its hop takes as your move lands (ms; styles.css, .you-pawn-hop). */
const HOP_MS = 600;

/** Which move of yours went in last, per match (a key), and when (a Date.now() value). */
const landed = new WeakMap<object, { key: string; at: number }>();

/**
 * When your last move went in (a Date.now() value, 0 before): it shows on the board at once (the "scoring" phase, Boss alone's
 * own move, with its move; a time-out has none), noted as each screen's dock draws. The boss's replies never count.
 */
function hopAt(match: GameView): number {
  const p = match.phase;
  let h = landed.get(match);
  if (!h) landed.set(match, (h = { key: "", at: 0 }));
  if (p.kind === "scoring" && p.move) {
    const key = `${p.board.id}:${p.board.ply}:${p.move}`;
    if (key !== h.key) {
      h.key = key;
      h.at = Date.now();
    }
  }
  return h.at;
}

/**
 * Your pawn beside the God King (Boss alone), dressed as your profile has it (`Avatar`, as the move list's rows and the town
 * draw it): a slow, slight bob like his breathing, and one small hop as your move goes in. CSS transforms only; it's drawn once
 * (memo) and again only for a hop, never per frame. It doesn't react to the King's save, a boss's power or the result.
 */
export const YourPawn = memo(function YourPawn({ look, side, hopAt, seat, children }: { look: ItemLook | undefined; side: "w" | "b"; hopAt: number; seat?: number; children?: ComponentChildren }) {
  // (The bob keeps the clock's phase, so a screen's new dock carries on where the last one was.)
  const [phase] = useState(() => Date.now() % BOB_MS);
  const age = Date.now() - hopAt;
  const hop = hopAt > 0 && age < HOP_MS;
  // (Its hop from when the move went in, kept from the pawn's first drawing of it: a delay set anew at each drawing would retime it.)
  const hopDelay = useStartDelay(hopAt);
  return (
    <div data-tut="you-pawn" class="you-pawn" aria-hidden={children ? undefined : "true"} style={seat !== undefined ? { "--pt-c": PARTY_COLORS[seat] ?? PARTY_COLORS[0] } : undefined}>
      {seat !== undefined && <span class="pt-disc" aria-hidden="true" />}
      <span class="you-pawn-bob" aria-hidden="true" style={{ animationDelay: `-${phase}ms` }}>
        <span key={hop ? hopAt : 0} class={`you-pawn-hop${hop ? " hop" : ""}`} style={hop ? { animationDelay: `${hopDelay}ms` } : undefined}>
          <Avatar look={look} side={side} live />
        </span>
      </span>
      {/* (A Boss Battle party's teammates, behind you: PartyMates, `dk-team`.) */}
      {children}
    </div>
  );
});

/**
 * A Boss Battle party's teammates in the battle (Eric, Oct 29: "two small icons for teammates, small versions of their
 * pawns, no names"; docs/decisions/2026-10-30-boss-party.md): each one's pawn on a disc of their seat's color (their
 * arrows' color), over its head a check once they've picked this turn or "…" while they think. For whoever may kick (the
 * leader; those who have picked, when it's the leader who hasn't) a small "Kick" by each one who hasn't picked: grey
 * for the turn's first minute after its first pick, then live; a first tap asks ("Kick?"), a second kicks. It stands in the "…"'s place,
 * over the hat (Dec 30: under them it was off a small phone's screen, and over a weapon or the list on others). A Boss Battle
 * party's battle (`dk-team`, Eric, Dec 17): behind your pawn, one each side, in its box, so every figure keeps Boss alone's
 * size. A tower party's floor and the Hidden Boss's room (`dk-party`): a phone's under your pawn and the God King; a
 * computer's stacked by the board's corner, the God King in his place, you above him, your teammates above you.
 */
function PartyMates({ match, side }: { match: GameView; side: "w" | "b" }) {
  const party = match.party!;
  const me = match.myId ?? null;
  const [asking, setAsking] = useState<string | null>(null);
  const [, tick] = useState(0);
  const playing = match.phase.kind === "play";
  const now = Date.now();
  const picks = playing ? (match.livePicks() ?? []).filter((p) => p.at <= now) : [];
  const picked = (id: string) => picks.some((p) => p.playerId === id);
  const firstAt = picks.length ? Math.min(...picks.map((p) => p.at)) : null;
  const liveAt = firstAt === null ? null : firstAt + BOSS_PARTY.afkKickSec * 1000;
  // (Redrawn once when the kick goes live, not every frame.)
  useEffect(() => {
    if (liveAt === null || now >= liveAt) return;
    const t = setTimeout(() => tick((n) => n + 1), liveAt - now + 20);
    return () => clearTimeout(t);
  }, [liveAt]);
  useEffect(() => setAsking(null), [match.phase.kind]);
  const leader = party.leader;
  // (Online only: solo's party is bots, who always pick, and has no `partyKick`.)
  const mayKick = (id: string) => !!match.partyKick && playing && !!me && !picked(id) && (me === leader || (!!leader && !picked(leader) && picked(me)) || (leader === id && picked(me)));
  const mates = Object.entries(party.seats)
    // (Once the Hidden Boss's phase 1 ends, the match places everyone, "out": in his phase change and phase 2 they're still your
    // team, on the four boards, so they stay. Eric, Nov 14: "your pawns aren't here anymore".)
    .filter(([id]) => id !== me && match.standings().some((s) => s.id === id && (!s.out || !!match.simul)))
    .sort((a, b) => a[1] - b[1]);
  const standing = (id: string) => match.standings().find((s) => s.id === id);
  return (
    <div class="dk-mates" role="group" aria-label={say("boss.yourTeam")}>
      {mates.map(([id, seat]) => {
        const st = standing(id);
        const live = liveAt !== null && now >= liveAt;
        const can = mayKick(id);
        const name = match.nameOf(id);
        return (
          <div class="dk-mate" key={id} style={{ "--pt-c": PARTY_COLORS[seat] ?? PARTY_COLORS[0] }} aria-label={say(picked(id) ? "boss.picked" : "boss.thinkingMate", { name })}>
            <span class="pt-disc" aria-hidden="true" />
            <span class="dk-mate-art" aria-hidden="true">
              <Avatar look={st ? pawnLook(st).look : undefined} side={side} />
            </span>
            {playing && (picked(id) ? (
              <span class="dk-mate-state done" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </span>
            ) : can && firstAt !== null ? (
              <span class="dk-mate-state ask">
                <button
                  type="button"
                  class={`dk-kick${live ? "" : " off"}`}
                  aria-disabled={!live || undefined}
                  aria-label={say("boss.kickName", { name })}
                  onClick={() => {
                    if (!live) return;
                    if (asking !== id) return setAsking(id);
                    setAsking(null);
                    match.partyKick?.(id);
                  }}
                >
                  <Fit k={asking === id ? "boss.kickAsk" : "boss.kick"} />
                </button>
              </span>
            ) : (
              <span class="dk-mate-state think" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/** The room right of the board the God King needs to stand beside the dock's row on a phone: his 58 px and a gap. */
export const KING_BESIDE_PX = 66;

/** Where an element's box starts across the page, without transforms (a board that shakes or turns keeps its place). */
function pageLeft(el: HTMLElement): number {
  let x = 0;
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) x += e.offsetLeft;
  return x;
}

/**
 * The dock's row lined up with the board (Eric, Oct 15: "exactly the board's width and aligned with the board's left and
 * right edges", on every screen): the board as drawn (its squares, a whole number of device pixels, written by the board
 * itself) or, when the board's place holds more than one (the Hidden Boss's phase 2 on a computer), that place. Written
 * on the dock as --dk-left and --dk-w before the first paint, and again whenever either changes size (the scoreboard
 * opened or closed, the window turned); styles.css places the row and the God King by them. Where the screen's column
 * has KING_BESIDE_PX right of the board, the God King stands beside the row (`dk-beside`); otherwise under it (Eric,
 * Oct 15: decided by the room there is, not the device).
 */
type Figures = "" | " dk-stack" | " dk-big";
function lineUpWithBoard(dock: HTMLElement, onBeside?: (beside: boolean) => void, onStack?: (cls: Figures) => void): (() => void) | void {
  // (With the panel's strip under the row (`onBeside` left out), he's always in the strip: never beside.)
  const wrap = dock.parentElement?.querySelector<HTMLElement>(".board-area .board-row > .board-wrap");
  if (!wrap) return;
  const board = wrap.querySelector<HTMLElement>(":scope > .hb > .hb-container") ?? wrap;
  const place = () => {
    const left = pageLeft(board) - pageLeft(dock);
    const width = board.offsetWidth;
    dock.style.setProperty("--dk-left", `${left}px`);
    dock.style.setProperty("--dk-w", `${width}px`);
    // (The board's size for what's beside it on a computer: the move list stops above the God King, styles.css .mv-side.)
    dock.parentElement?.style.setProperty("--board-px", `${width}px`);
    // (Where the drawn board starts in the column, and what its place leaves empty under it: a phone's boss bar and row go by them.)
    dock.parentElement?.style.setProperty("--board-x", `${left}px`);
    dock.parentElement?.style.setProperty("--board-slack", `${Math.max(0, wrap.offsetHeight - board.offsetHeight)}px`);
    // (Room in the screen's column right of the board for the God King: he stands beside the row, not under it.)
    const beside = !!onBeside && dock.clientWidth - left - width >= KING_BESIDE_PX;
    dock.classList.toggle("dk-beside", beside);
    onBeside?.(beside);
    // (Your pawn and the God King stacked in a phone's strip, as big as its height lets them be: stackScale. Set before the
    // first paint, the class with it, then kept by the dock's own render.)
    if (onStack) {
      // (The strip's height, less the gap between his row and your pawn's.)
      const height = dock.querySelector<HTMLElement>(":scope > .dk-panel")?.offsetHeight ?? 0;
      const room = height - (parseFloat(getComputedStyle(dock).rowGap) || 0);
      const right = document.documentElement.clientWidth - (dock.getBoundingClientRect().left + left + width);
      const stack = dock.classList.contains("dk-pawn") ? stackScale(room, right) : 0;
      const k = Math.floor((stack || bigScale(width, height, right)) * 100) / 100;
      const cls: Figures = !k ? "" : stack ? " dk-stack" : " dk-big";
      if (k) dock.style.setProperty("--dk-k", String(k));
      for (const c of ["dk-stack", "dk-big"]) dock.classList.toggle(c, cls === ` ${c}`);
      onStack(cls);
    }
  };
  place();
  const watch = new ResizeObserver(place);
  watch.observe(board);
  watch.observe(dock);
  // (And as the board sizes itself, so a turned phone's first frame has the bar and the row at its new width.)
  wrap.addEventListener(BOARD_SIZED, place);
  return () => {
    wrap.removeEventListener(BOARD_SIZED, place);
    watch.disconnect();
  };
}

/** Your move's clock (BossDock's `clock`): it runs from `startsAt` to `deadline`, standing still while `frozen`. */
export type DockClockRun = { startsAt: number; deadline: number; frozen?: { at: number; until: number } };

/**
 * The battle's one clock as the dock's run (Settings.bossMatchClockSeconds: the Abominable Snowman's, Dec 21: "a timer that never stops
 * running"), from its start to its end, through both sides' turns and nobody's: what every boss screen shows in place of your move's
 * clock. None: no such clock, or not started yet (his entrance).
 */
export const matchClockRun = (boss: { clockEndsAt?: number } | null | undefined): DockClockRun | undefined =>
  boss?.clockEndsAt !== undefined ? { startsAt: 0, deadline: boss.clockEndsAt } : undefined;

/** What's left on a running clock at `now` (ms). */
export const clockLeft = (run: DockClockRun, now: number): number =>
  Math.max(0, run.deadline - (run.frozen && now >= run.frozen.at && now < run.frozen.until ? run.frozen.until : Math.max(now, run.startsAt)));


/** Where each match's dock clock stopped: it holds there between your moves, whichever screen shows it. */
const held = new WeakMap<object, { run: DockClockRun | null; ms: number | null }>();

/**
 * What the dock's clock shows for `match` at `now`, and what it holds: a run's time left, else where the last run stopped (null before
 * any). A null `clock` (no move is anyone's: the Hidden Boss's phase change and phase 2's countdown) lets go of it, so phase 2's boards
 * never show what was left of phase 1's clock (Eric, Dec 6: 1:07 in the dock, 10:00 on every board).
 */
export function dockClockMs(match: object, run: DockClockRun | null | undefined, now: number, movedAt?: number): number | null {
  if (run === null) return (held.delete(match), null);
  let h = held.get(match);
  if (!h) held.set(match, (h = { run: null, ms: null }));
  // (The first look after your move went in: it holds what was left when the move went in (`movedAt`, the scoring phase's), not at
  // this look, which a slow device draws a few hundred ms later: the held clock read a second under what the next move started from,
  // main e2e recluse.spec, Dec 20.)
  if (run) h.run = run;
  const at = !run && h.run && movedAt !== undefined ? Math.min(now, movedAt) : now;
  const real = h.run ? clockLeft(h.run, at) : h.ms;
  if (!run && h.run) h.run = null;
  h.ms = real;
  return real;
}

/** How long the "+10" of a clock's increment shows beside the clock as your move begins (ms). */
export const DOCK_PLUS_MS = 1600;

/**
 * Your clock, bold at the status box's right, the same on every boss battle screen (Eric, Oct 15: "never disappears or
 * jumps between moves"): on your move, counting down (red from TICK_FROM_SECONDS); otherwise, dimmed, what you had
 * left when your move went in. On a clock with an increment (Boss Battle's 10 + 10, the Hidden Boss's bullet clock once
 * he adds one), a move begins with it added, and a brief "+10" over the number says so (ClockPlus: on the page's top layer). It
 * re-renders itself, once each time the second shown changes; the screen around it doesn't.
 */
export function DockClock({ match, boss, run, gagAt }: { match: GameView; boss: GameView["boss"]; run?: DockClockRun; gagAt?: number }) {
  const now = Date.now();
  const real = dockClockMs(match, run, now, match.phase.kind === "scoring" ? match.phase.movedAt : undefined);
  // (Dash's "Hang on" while he thinks: his gag's clock, shown only; it holds `real` all the while.)
  const gag = !run && gagAt !== undefined && real !== null && now >= gagAt && now < gagAt + hangOnTimeline().total ? now - gagAt : null;
  const ms = gag !== null ? hangOnClock(real!, gag) : real;
  const [, setShown] = useState(0);
  const timeRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!run) return;
    const t = setInterval(() => setShown(Math.ceil(clockLeft(run, Date.now()) / 1000)), 200);
    return () => clearInterval(t);
  }, [run?.startsAt, run?.deadline, run?.frozen?.until]);
  useEffect(() => {
    if (gagAt === undefined || run) return;
    // (Drawn again through his gag, and once more as it ends: the clock back where it holds.)
    const t = setInterval(() => setShown(Date.now()), 100);
    const end = setTimeout(() => clearInterval(t), Math.max(0, gagAt + hangOnTimeline().total - Date.now()) + 150);
    return () => (clearInterval(t), clearTimeout(end));
  }, [gagAt, !run]);
  // (Before your first move of the battle there's nothing to hold yet: none, and the words have the whole box.)
  if (ms === null) return null;
  // (The increment: the bullet clock's once it's on, else Boss Battle's 10 + 10's.)
  const inc = !run ? 0 : bulletOn(boss) ? bulletIncrementOn(boss) : match.settings.bossClock ? match.settings.timeIncrementSeconds : 0;
  const plus = inc > 0 && now - run!.startsAt < DOCK_PLUS_MS;
  const low = !!run && Math.ceil(ms / 1000) <= TICK_FROM_SECONDS;
  // (His gag's clock looks as if it runs, until it's given back.)
  const ticking = !!run || (gag !== null && gag < hangOnTimeline().upAt);
  return (
    <span data-tut="clock" class={`dk-clock${ticking ? " running" : " held"}${low ? " low" : ""}${plus ? " plus" : ""}`} role="timer" aria-label={say("boss.yourClock", { time: clockShown(ms) })} data-gag={gag !== null ? "" : undefined}>
      <span ref={timeRef} class="dk-time" aria-hidden="true">
        {clockShown(ms)}
      </span>
      {plus && <ClockPlus key={run!.startsAt} inc={inc} since={run!.startsAt} anchor={timeRef} />}
    </span>
  );
}

/**
 * The increment's "+10" rising over your clock as a move begins (Eric, Nov 16: "layered properly so that plus 10 is actually layered
 * above everything else"; the status box clipped it): on the page's top layer (a portal, fixed, over the dock, the panels and the
 * boards), placed once from the clock's number as it shows, then CSS. Its time from the move's start, so a dock drawn again mid-way
 * (the screens are rebuilt at a phase change) carries on where it was rather than rising twice.
 */
function ClockPlus({ inc, since, anchor }: { inc: number; since: number; anchor: { current: HTMLElement | null } }) {
  const ref = useRef<HTMLSpanElement>(null);
  const delay = Math.min(0, useStartDelay(since));
  useLayoutEffect(() => {
    const place = () => {
      const el = ref.current;
      const r = anchor.current?.getBoundingClientRect();
      if (!el || !r) return;
      // (From the page's own corner: on a tablet on its side the page is moved down the window, this with it.)
      const root = document.documentElement;
      const page = root.classList.contains(ACROSS_CLASS) ? root.getBoundingClientRect() : { left: 0, top: 0 };
      el.style.setProperty("--px", `${r.right - page.left}px`);
      el.style.setProperty("--py", `${r.top - page.top}px`);
      // (At the clock's own digit size.)
      el.style.setProperty("--plus-size", getComputedStyle(anchor.current!).fontSize);
    };
    // (Once the dock has lined its row up with the board, before the paint: its own layout effect, a parent's, runs after this one, so
    // a screen drawn anew as the move begins had it 12 px off. And again a frame later, should the board settle then.)
    queueMicrotask(place);
    const raf = requestAnimationFrame(place);
    return () => cancelAnimationFrame(raf);
  }, []);
  if (typeof document === "undefined") return null;
  return createPortal(
    <span ref={ref} class="dk-plus" aria-hidden="true" style={{ animationDelay: `${delay}ms` }}>
      +{inc}
    </span>,
    document.body,
  );
}

/**
 * Testing, admins only (ADMIN_EMAILS, as for the fair-play review; online the server checks too): a small plain button
 * that brings the boss's ultimate as the next crowd turn begins, without the warning. Grayed out while one is on its
 * way or under way (its effect still running); ready again once it's over, as the meter fills again. Gone once a
 * once-a-battle ultimate has come (`ultimateOnce`: Chub & Chirp's Carrot Patch), or the last of a boss's few
 * (`ultimateMax`: Smudgy's second Repaint), whose trigger then refuses: a press would wait for nothing.
 * BOSS_POWERS.ultimateTestButton false removes it. A phone: a tiny ⚡ beside the God King; a computer: in the title line (Hud.tsx).
 */
export function UltimateTest({ match, icon = false }: { match: GameView; icon?: boolean }) {
  const boss = match.scripted ? null : match.boss;
  const p = boss?.powers;
  // (A press is for the next ultimate only: once it has come, the button is ready again.)
  const key = boss ? `${boss.id}:${boss.startMove}:${boss.board.generation}:${p?.ults ?? 0}` : "";
  const [pressed, setPressed] = useState("");
  // (The Hidden Boss's phase 2 has no ultimate since Nov 16: the trigger cuts one of your hearts, the slash on demand; greyed off your
  // move.)
  const simul = match.simul;
  if (BOSS_POWERS.ultimateTestButton && adminTools() && simul) {
    if (!simul.playing || simul.decided) return null;
    const mine = simul.boards.find((b) => b.you);
    const can = !!mine && !mine.result && mine.toMove === "crowd" && mine.turnAt !== null && simul.paused == null;
    return <TestButton cls="ult-test" icon={icon} glyph="bolt" label="Lose a heart (testing)" disabled={!can} onClick={() => match.triggerUltimate()} />;
  }
  if (!BOSS_POWERS.ultimateTestButton || !adminTools() || !boss || !p || boss.result || match.bossNote != null || (bossRules(boss)?.ultimateOnce && p.ults) || (p.ults ?? 0) >= Math.min(bossRules(boss)?.ultimateMax ?? Infinity, p.ultMax ?? Infinity)) return null;
  // (Hollow's Lights out: the full meter has it on its way until the test has begun.)
  const lights = p.ultimate === "lightsout";
  const underWay = p.ultAt !== null && (!lights || (p.lightsAt != null && p.lightsAt >= p.ultAt));
  const coming = !underWay && (!!p.ultNext || p.warned || (lights && p.ultAt !== null) || pressed === key);
  return (
    <TestButton
      cls="ult-test"
      icon={icon}
      glyph="bolt"
      label={underWay ? "Ultimate under way (testing)" : coming ? "Ultimate next turn (testing)" : "Trigger ultimate (testing)"}
      disabled={underWay || coming}
      onClick={() => {
        setPressed(key);
        match.triggerUltimate();
      }}
    />
  );
}

/**
 * One of the admins' testing buttons: its words (a computer's title line), or on a phone a tiny icon beside the God King
 * (styles.css, .gk-tool), named by the same words: its accessible name and its title.
 */
function TestButton({ cls, icon, glyph, label, title, disabled, onClick }: { cls: string; icon: boolean; glyph: GlyphId; label: string; title?: string; disabled: boolean; onClick: () => void }) {
  return icon ? (
    <button type="button" class={`${cls} gk-tool`} aria-label={label} title={title ?? label} disabled={disabled} onClick={onClick}>
      <Glyph id={glyph} />
    </button>
  ) : (
    <button type="button" class={cls} disabled={disabled} onClick={onClick}>
      {label}
    </button>
  );
}

/** The boss brain's line, as the admins' testing shows it (BrainDebug; the 🐟 icon's title): the brain, and Wrangler's showdown note. */
function brainLine(match: GameView): string {
  const p = match.boss?.powers;
  const outside = p?.showdown?.outside && p.showdown.turn === p.turn ? "Showdown (test: outside the band)" : null;
  return [match.brainLine, outside].filter(Boolean).join(" · ");
}

/**
 * The 🐟's title (Nov 2): what plays your move first, "Engine move (Stockfish)", then the boss's brain line (Maia's, often: the
 * boss's, not the cheat's), so the one isn't taken for the other.
 */
export const engineMoveTitle = (brain: string): string => (brain ? `Engine move (Stockfish) · Boss: ${brain}` : "Engine move (Stockfish)");

/**
 * Testing, admins only, Boss alone (Eric, Oct 14): "Engine move" plays Stockfish's best move for you (SoloMatch.engineMove:
 * Stockfish at full strength, never Maia, Nov 2). Waits while it searches and when it isn't your move. A phone: a tiny 🐟
 * beside the God King, whose title says so and then gives the boss's brain line; a computer: in the title line (Hud.tsx).
 */
export function EngineMove({ match, icon = false }: { match: GameView; icon?: boolean }) {
  // (The Hidden Boss's phase 2 too: on your board, while it's your move there.)
  const simul = match.simul;
  if (!match.engineMoveShown || !match.engineMove || (match.boss?.result && !simul)) return null;
  if (simul && (simul.decided || !simul.playing)) return null;
  const ready = simul ? simul.playing && simul.boards[0]?.toMove === "crowd" : match.phase.kind === "play";
  const line = brainLine(match);
  return (
    <TestButton
      cls="engine-move"
      icon={icon}
      glyph="fish"
      label="Engine move"
      title={engineMoveTitle(line)}
      disabled={!ready || !!match.engineThinking}
      onClick={() => match.engineMove?.()}
    />
  );
}

/**
 * Testing, admins only, any boss battle (Eric, Nov 20: "a button that lets me just end the current match as like a victory, so I can
 * test going up each floor"; the Hidden Boss's per-form one since Nov 13): "Win this match" (SoloMatch.winForm, online the server's
 * winFormTrigger): pressed, your next move wins, the same end a mate takes (the result, a Battle Tower floor's write and the elevator
 * up follow). Against the Hidden Boss "Win this form": his adult form (his fall and phase change follow as for a mate) or, in phase
 * 2, every board. A tiny 🏆 beside the God King on a phone; in the title line on a computer. Greyed once pressed, and whenever
 * nothing is left to win.
 */
export function WinForm({ match, icon = false }: { match: GameView; icon?: boolean }) {
  if (!match.winFormShown || !match.winForm) return null;
  const simul = match.simul;
  const p = match.phase.kind;
  const open = simul ? simul.playing && !simul.decided : p !== "phaseChange" && !match.boss?.result;
  return <TestButton cls="win-form" icon={icon} glyph="trophy" label={winFormLabel(!!simul || match.boss?.id === "recluse", !!match.winFormArmed)} disabled={!open || !!match.winFormArmed} onClick={() => match.winForm?.()} />;
}

/** The 🏆's words: the Hidden Boss's per form (`form`), every other boss's the match. */
export const winFormLabel = (form: boolean, armed: boolean): string => {
  const what = form ? "this form" : "this match";
  return armed ? `Your next move wins ${what} (testing)` : `Win ${what} (testing)`;
};

/**
 * Testing, admins (Boss alone): the boss's brain at work, e.g. "Maia 1450 · no guard · Maia's #1 · 120 ms"; and
 * Wrangler's showdown when the test trigger fired it outside the band (none inside it found), so it isn't taken for one
 * a player would get. A phone: hidden (`hidden`; its words are the 🐟 icon's title); a computer: a small pill in the title line
 * (Hud.tsx), the first thing to shrink there.
 */
export function BrainDebug({ match, hidden = false }: { match: GameView; hidden?: boolean }) {
  const line = brainLine(match);
  if (!line || !adminTools()) return null;
  return (
    <div class="brain-debug" hidden={hidden} aria-label="Boss brain (testing)" title={line}>
      <Glyph id="brain" /> {line}
    </div>
  );
}

/** His charges at his feet: a crown each (a space when none, so the row keeps its height). */
function Crowns({ n }: { n: number }) {
  return n > 0 ? <>{Array.from({ length: n }, (_, i) => <Glyph key={i} id="crown" />)}</> : <>{"\u00a0"}</>;
}

/** The God King's place in the dock shown another way (BossDock's `king`): greyed, never to be called (the Hidden Boss's phase change and phase 2). */
export type KingShow = "benched";

/** How long his "can't" shake and dimming last (ms; styles.css, .gk-unit.nope). */
const NOPE_MS = 400;

/**
 * The God King standing by: breathing, his sword swaying, his charges at his feet; his words in a bubble above. Drawn
 * again when what it shows changes (memo), not with the screen around it (a boss screen draws every frame).
 */
const GodKingUnit = memo(function GodKingUnit({
  speaker,
  show,
  side,
  charges,
  ready,
  still = false,
  away,
  leaping,
  command,
  fallen,
  risesAt,
  power,
  onPower,
  menu,
  onTap,
}: {
  /** Whose head his words are placed by (speech-place.ts); none, their place is the stylesheet's. */
  speaker?: string;
  show?: KingShow;
  side: "w" | "b";
  charges: number;
  ready: boolean;
  /** Not tappable at all for now, not even for his "can't" (the Stranger's storm). */
  still?: boolean;
  away: boolean;
  leaping: boolean;
  command?: { mode: "move" | "strike"; startAt: number };
  fallen: boolean;
  risesAt?: number;
  power: { left: number; inUse: boolean; enabled: boolean } | null;
  onPower: () => void;
  menu: ComponentChildren;
  onTap: () => void;
}) {
  // He draws again every frame only while a command or his "can't" plays. Otherwise he rests: his figure animates
  // itself (GodKingSprite), his words keep themselves current (VoiceBubble).
  const now = Date.now();
  const [nopeAt, setNopeAt] = useState(0);
  const nope = nopeAt > 0 && now - nopeAt < NOPE_MS;
  // (Another champion's own animation for it, in the shake's place and time.)
  const cant = nope && championCant();
  // (A wordless reaction, champion-reacts.ts: a wince is his "can't", with a grunt; the others his sword. Never over a command or his fall.)
  const gesture = useKingGesture();
  const gestures = gesture && !command && !leaping && !away && !fallen && risesAt === undefined && show !== "benched" ? gesture : null;
  useEffect(() => {
    if (!gestures) return;
    if (gestures.kind === "wince") setNopeAt(gestures.at);
    if (gestures.kind !== "point") playKing(gestures.kind === "wince" ? "gkLastGrunt1" : "gkHyuah");
  }, [gestures?.at]);
  const signs = gestures && gestures.kind !== "wince" ? kingGestureAct(gestures.kind, gestures.at, now) : undefined;
  useFrameNow(!!command || nope || !!signs || risesAt !== undefined);
  // Commanding from his spot: his sword raised, then his bolt or his slashes (in step with KingCommand on the board).
  const act = command ? kingCommandAct(command.mode, command.startAt, now) : risesAt !== undefined ? kingRiseAct(risesAt, now) : signs;
  // His leap (his Last Stand) plays from when it starts.
  const leapAt = useMemo(() => (leaping ? Date.now() : 0), [leaping]);
  if (fallen) {
    // After his Last Stand: his fallen figure, on his side, cracked and grayed. No menu, no crowns; the charges he
    // had left are your power-ups, in a ⚡ button above him (the whole column is the button).
    const count = power ? (power.left === Infinity ? "∞" : String(power.left)) : "";
    return (
      <div class={`gk-unit fallen${power ? " has-power" : ""}`}>
        <VoiceBubble voice={kingVoice} class="gk-bubble" speaker={speaker} longest={LONGEST_LINE} />
        {power && (
          <button
            type="button"
            class={`gk-power${power.enabled ? " ready" : ""}${power.inUse ? " in-use" : ""}`}
            disabled={!power.enabled}
            onClick={onPower}
            aria-label={
              power.inUse ? say("boss.powerInUse") : say(power.enabled ? "boss.powerUse" : "boss.powerCount", { n: count })
            }
          >
            <span class="gk-power-pill">
              <Bolt />
              {count}
            </span>
          </button>
        )}
        <span data-tut="champion-fallen" class="gk-unit-btn" role="img" aria-label={say("boss.kingFallen", { name: TheChampion() })}>
          <GodKingFallen side={side} />
        </span>
        {!power && <span class="gk-unit-charges" />}
      </div>
    );
  }
  // No charges left (Eric, Oct 15): a tap gets his soft "can't" and a tiny shake, dimmed a moment; nothing else.
  const spent = charges <= 0 && !away && !leaping && !act;
  // (The Hidden Boss's phase 2, Eric, Nov 14: "the king will still be with you, but you can't use him anymore": in his place,
  // greyed, his button off.)
  if (show === "benched")
    return (
      <div class="gk-unit benched">
        {/* (Silent: his words in this fight ended with phase 1.) */}
        <VoiceBubble voice={kingVoice} class="gk-bubble" speaker={speaker} longest={LONGEST_LINE} hidden />
        <button type="button" class="gk-unit-btn" disabled aria-label={say("boss.kingNotNow", { name: championName() })}>
          <GodKingSprite side={side} anim="idle" since={0} class="idle" />
        </button>
        <span class="gk-unit-charges" aria-hidden="true">
          <Crowns n={charges} />
        </span>
      </div>
    );
  return (
    <div data-tut="champion" class={`gk-unit${ready ? " ready" : ""}${away ? " away" : ""}${leaping ? " leaping" : ""}${act && !signs ? " acting" : ""}${charges <= 0 ? " spent" : ""}${menu ? " open" : ""}${nope && !cant ? " nope" : ""}`}>
      {menu}
      <VoiceBubble voice={kingVoice} class="gk-bubble" speaker={speaker} longest={LONGEST_LINE} hidden={!!menu || away || leaping} />
      <button
        type="button"
        class="gk-unit-btn"
        disabled={still || (!ready && !spent)}
        onClick={() => {
          if (ready) return onTap();
          playKing("kingCant");
          setNopeAt(Date.now());
        }}
        aria-label={ready ? say("boss.kingTap", { name: championName(), champion: championWho() }) : spent ? say("boss.kingSpent", { name: championName() }) : championName()}
      >
        <GodKingSprite
          side={side}
          anim={leaping ? "leap" : (act?.anim ?? (cant ? "cant" : "idle"))}
          since={leaping ? leapAt : (act?.since ?? (cant ? nopeAt : 0))}
          then={leaping ? undefined : (act?.then ?? (cant ? "idle" : undefined))}
          class={leaping ? "leap" : act ? "act" : "idle"}
        />
        <span class="gk-whole" data-tut="champion-whole" data-tut-room="0" aria-hidden="true" style={litBox()} />
      </button>
      <span class="gk-unit-charges" aria-label={say("boss.chargesLeft", { n: charges })}>
        <Crowns n={charges} />
      </span>
    </div>
  );
});

/**
 * His commands, in a little window above his head like an old Final Fantasy
 * battle menu: a ▶ cursor on the command you're pointing at.
 */
type MenuPick = boolean | "dice" | { item: string };
function CommandMenu({ strike, struck, kingOff = false, items: yours = [], onPick }: { strike?: StrikeState; struck: boolean; kingOff?: boolean; items?: readonly ItemRow[]; onPick: (pick: MenuPick) => void }) {
  const strikeOff = struck || !!strike?.mine;
  const items: { key: string; label: string; note: string; off: boolean; pick: MenuPick | null; dice?: true; item?: string; icon?: string }[] = [
    { key: "move", label: say("boss.playMove"), note: say(kingOff ? "boss.noCharges" : "boss.fullStrength"), off: kingOff, pick: false },
    { key: "strike", label: say("boss.strike"), note: kingOff ? say("boss.noCharges") : struck ? say("boss.alreadyStruck") : strike?.mine ? say("boss.called", { n: strike.calls, of: strike.needed }) : say("boss.weakens"), off: kingOff || strikeOff, pick: true },
    // (Your items under them, headed "Items" (v2; Eric, Dec 9): the Dice Block's Roll, live on your turn; every other item greyed with its state.)
    ...yours.map((r) => ({ key: `item:${r.id}`, label: r.label, note: r.note, off: r.off, pick: r.dice ? ("dice" as const) : r.use ? { item: r.id } : null, icon: r.id, ...(r.dice ? { dice: true as const } : { item: r.id }) })),
  ];
  // (The cursor starts on the first command that can be picked.)
  const [at, setAt] = useState(() => Math.max(0, items.findIndex((it) => !it.off)));
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => fitCommandMenu(box.current), []);
  return (
    <div ref={box} class={`gk-command${yours.length ? " gk-with-items" : ""}`} role="menu" aria-label={say("boss.commands", { name: championName() })}>
      {items.map((it, i) => (
        <Fragment key={it.key}>
          {i === 2 && (
            <>
              <span class="gk-command-sep" aria-hidden="true" />
              <span class="gk-command-head">{say("boss.items")}</span>
            </>
          )}
          <button
            type="button"
            role="menuitem"
            class={`gk-command-item${at === i ? " at" : ""}`}
            disabled={it.off}
            data-tut={it.dice ? "cmd-dice" : it.item ? undefined : it.pick ? "cmd-strike" : "cmd-move"}
            data-command={it.dice ? "dice" : it.item ? "item" : it.pick ? "strike" : "move"}
            data-item={it.item}
            onPointerEnter={() => !it.off && at !== i && (play("menuOpen"), setAt(i))}
            onFocus={() => setAt(i)}
            onClick={() => it.pick !== null && onPick(it.pick)}
          >
            {/* (Eric's layout, Dec 9: the icon and the name side by side, centered as one, the note centered under them.) */}
            <span class="gk-command-label">
              {/* (Each item's own icon, the shop's (Dec 7).) */}
              {it.icon && isTowerItem(it.icon) && <TowerItemIcon id={it.icon} class="gk-item-icon" />}
              <span class="gk-command-name">{it.label}</span>
            </span>
            <span class="gk-command-note">{it.note}</span>
          </button>
        </Fragment>
      ))}
    </div>
  );
}

/** The menu's sizes beside the board, largest first: twice its old size where it fits (Eric, Dec 8: "like twice as big"), else the largest that does. */
const MENU_SCALES = [2, 1.75, 1.5, 1.25, 1] as const;
/** Room kept between the menu and the screen's edges, and between it and his drawing (px). */
const MENU_MARGIN = 8;

/** His drawn pixels' box on the page (his canvas's alpha, the frame showing now), or null. */
function drawnBox(cv: HTMLCanvasElement): { left: number; top: number; right: number } | null {
  const g = cv.getContext("2d");
  const r = cv.getBoundingClientRect();
  if (!g || !r.width) return null;
  const d = g.getImageData(0, 0, cv.width, cv.height).data;
  let x0 = cv.width, x1 = -1, y0 = -1;
  for (let y = 0; y < cv.height; y++)
    for (let x = 0; x < cv.width; x++)
      if (d[(y * cv.width + x) * 4 + 3]! > 0) {
        if (y0 < 0) y0 = y;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
      }
  if (x1 < 0) return null;
  const k = r.width / cv.width;
  return { left: r.left + x0 * k, top: r.top + y0 * (r.height / cv.height), right: r.left + (x1 + 1) * k };
}

/**
 * His menu sized and placed as it opens, before it's painted (Eric, Dec 8): the largest of MENU_SCALES that is whole inside the screen (and
 * whatever box round it cuts), off the board where he stands beside it (a computer), and above his drawing; moved left or right to fit
 * and up off his head where it must (`transform`). Measured once, as it opens.
 */
function fitCommandMenu(m: HTMLElement | null) {
  const unit = m?.parentElement;
  const screen = m?.closest(".screen");
  if (!m || !unit || !screen) return;
  const sr = screen.getBoundingClientRect();
  const cut = clipEdges(screen);
  const u = unit.getBoundingClientRect();
  const board = screen.querySelector(".board-row .board-wrap")?.getBoundingClientRect();
  const cv = unit.querySelector<HTMLCanvasElement>(".gk-canvas");
  const him = cv ? drawnBox(cv) : null;
  let left = Math.max(sr.left, cut.left, 0) + MENU_MARGIN;
  const right = Math.min(sr.right, cut.right, document.documentElement.clientWidth) - MENU_MARGIN;
  // (Beside the board, never over it. Under a match's two boards his menu opens over them, as it does on a phone.)
  const two = screen.classList.contains("tb-screen");
  if (board && !two && u.left >= board.right - 1) left = Math.max(left, board.right + 4);
  const foot = (him?.top ?? u.top) - 4;
  // (Measured without its pop-in, which squashes it for 120 ms.)
  m.style.animation = "none";
  // (Twice as big only where he stands beside the board (a computer, a tablet held across). Under the board (a phone, a tablet upright)
  // his menu opens over the board, and twice as big would cover half of it: the old size there. The director's call, Dec 8.)
  // (A two-board match on a computer: he stands under the boards, his menu the size a fight of one board has it in the same window, where
  // a window under 1100 px has less room beside its board.)
  const big = matchMedia("(min-width: 900px) and (min-height: 600px)").matches && (two || !(board && u.bottom > board.bottom + u.height / 2));
  for (const k of big ? MENU_SCALES.filter((k) => !two || innerWidth >= 1100 || k <= 1.25) : ([1] as const)) {
    m.style.setProperty("--gkm", String(k));
    m.style.transform = "none";
    const r = m.getBoundingClientRect();
    const x = r.right > right ? right - r.right : r.left < left ? left - r.left : 0;
    const y = Math.max(0, r.bottom - foot);
    if ((r.width <= right - left + 0.5 && r.top - y >= MENU_MARGIN) || k === 1) {
      // (Its corner on a whole pixel of the screen, so its pixel letters aren't drawn between two (Dec 13), and the names' shadow one of
      // their pixels (8 to a letter), in whole pixels of the screen.)
      const dpr = devicePixelRatio || 1;
      const snap = (v: number) => Math.round(v * dpr) / dpr;
      const tx = snap(r.left + x) - r.left;
      const ty = snap(r.top - y) - r.top;
      m.style.transform = tx || ty ? `translate(${tx}px, ${ty}px)` : "";
      m.style.setProperty("--gks", `${Math.max(1, Math.round(k * dpr)) / dpr}px`);
      m.classList.add("gk-fit");
      break;
    }
  }
  m.style.animation = "";
}

/** The three waiting dots, for a status line. */
export function Dots() {
  return (
    <span class="waiting-dots" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}
