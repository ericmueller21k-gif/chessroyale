import { t as say } from "../i18n/index.ts";
import { rich } from "../i18n/rich.ts";
import { dockSay } from "../dock-lines.ts";
import { bossIn, capital, countWord } from "../boss-words.ts";
import { MatchChallenges } from "../components/MatchChallenges.tsx";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { hapticOnce } from "../haptics.ts";
import { KING_ATTACK, MOO_BEATS, SNACK, SNOWMAN_BEATS, bossIntroTimeline, openingSceneMs, bossRules, fenAtPly, inCheck, legalMoves, pieceAt, shotSaves, withPiece } from "@chessroyale/chess";
import { BLIZZARD, BURN, BossBarExtra, bossUi, CANDLE, battleDecor, casterOf, FUNHOUSE, FireBurn, HOLLOW_CASTER, THAW, angleView, dockLine, noMoveLine, ItemBoard, PowerBoard, PowerMoment, RageMeter, funhouseView, joltOf, mateMomentsOf, momentAt, momentsOf, shownBoardOf, evalFenOf, thawOver, turnMomentsOf, useMomentSpeech } from "../components/BossPowers.tsx";
import { CHANDY_FIRE_AT, DashHangOn, DodgeLayer, LightsDock, LightsOutLayer, RushLayer, SHOWDOWN_KING_AT, SnackTime, ZEBRA_BEATS, dodgeDock, dodgeFen, fireLine, hangOnAt, kingBlocked, lightsStatus, noteMooMoments, rushBoard, rushDock, snackPawnShown, zebraGold } from "../components/BossPowers.tsx";
import { BossMoment } from "../components/BossEffect.tsx";
import { pickLine } from "../characters/boss-beats.ts";
import { rememberBoss } from "../boss-history.ts";
import { bannerOn, dueQueenBanner, resetBattleBanners } from "../battle-banners.ts";
import { bossKit } from "../characters/kits.ts";
import { notePowers } from "../champion-reacts.ts";
import { bossMoveCues, kingSay, resetKingSpeech } from "../godKing.ts";
import { FightBanner } from "../components/FightBanner.tsx";
import { GodKingPortrait, kingSquare } from "../components/GodKing.tsx";
import { KingAttack, mateAttack } from "../components/KingAttack.tsx";
import { Board } from "../components/Board.tsx";
import { seatKey } from "../board/yours.ts";
import { useFrameNow } from "../components/Countdown.tsx";
import { EvalBar } from "../components/EvalBar.tsx";
import { UnderBoard, useMedia } from "../components/QuickChat.tsx";
import { BossPanel, besideBoard, useBossLayout } from "../components/MovePanel.tsx";
import { bossFramed, type BossView, type DodgeRun, type GameView, type LightsView, type RushView, type StackView } from "../game.ts";
import { StackLayer, stackDock } from "../components/BoingoStack.tsx";
import { seenKey, useStillKey } from "../hooks.ts";
import { Hud } from "./Hud.tsx";
import { SideFigures } from "./TowerBar.tsx";
import { usePane } from "../pane.ts";
import { moverOf, onSide, partOf, partsOf, sideOf } from "../boss-side.ts";
import { BossDock, Dots, matchClockRun } from "../components/BossDock.tsx";
import { takenAt } from "../captures.ts";
import { TakenLine } from "../components/Captured.tsx";
import { Extra, Long, Say, Short, struckWords } from "../components/DockWords.tsx";
import { SnowmanTimeUp, timeUpFen } from "../dungeon/holiday/SnowmanTimeUp.tsx";
import { santaIntroDecor } from "../dungeon/holiday/SantaHats.tsx";
import { SantaMissing, boardBeforeLanding, missingInAir } from "../dungeon/holiday/SantaMissing.tsx";
import { diceDockLine } from "../components/DiceBlock.tsx";
import { BossCharacter, BossFace, BossTag, SIDES, hasCharacter, resetBeats } from "../components/BossCharacter.tsx";
import { COMPUTER_LAYOUT } from "../components/MatchMenu.tsx";
import { WipPreview, wipPower } from "../components/WipPreview.tsx";
import { ordinal } from "./StageBreak.tsx";
import { CRITICAL, VoiceBubble, bossVoice } from "../speech.tsx";
import { BrainLoading } from "../components/BrainLoading.tsx";
import { bossBannerMs, crowdFinalists } from "@chessroyale/core";
import { testParams } from "../test-switches.ts";
import { TowerItemIcon } from "../components/TowerItemIcon.tsx";
import { Glyph } from "../components/Glyph.tsx";
import { Timed } from "../components/Timed.tsx";

/** The Crowd's boss final as it starts: how many face the boss (crowdFinalists: the top 4), as a word. */
export const finalistsLine = (n = crowdFinalists("boss")) => say("boss.vsN", { count: capital(countWord(n)), n });

/** For the raid's opening roulette: famous lines flicking past before the real one lands. */
const ROULETTE = [
  "Queen's Gambit Declined",
  "Sicilian Defense",
  "Ruy Lopez",
  "Italian Game",
  "French Defense",
  "Caro-Kann Defense",
  "King's Indian Defense",
  "London System",
  "Scandinavian Defense",
  "English Opening",
  "Slav Defense",
  "Nimzo-Indian Defense",
];

function OpeningRoulette({ name }: { name: string }) {
  const [start] = useState(Date.now());
  const now = useFrameNow();
  const t = now - start;
  const spinning = t < 1800;
  // Slows down as it goes, like a wheel.
  const i = Math.floor(Math.sqrt(t) / 3);
  return <span class={`opening-roulette${spinning ? " spinning" : " landed"}`}>{spinning ? ROULETTE[i % ROULETTE.length] : name}</span>;
}


/** When each burn after a crowd move started on this device (a screen drawn again carries on, it doesn't restart). */
const burnStarts = new Map<string, number>();
function burnStart(key: string): number {
  if (!key) return 0;
  let t = burnStarts.get(key);
  if (t === undefined) {
    t = Date.now();
    burnStarts.set(key, t);
    if (burnStarts.size > 50) burnStarts.delete(burnStarts.keys().next().value!);
  }
  return t;
}

/** The dock's "Ginger plays e5": the boss who moved (on a Battle Tower floor of several, the one who did: TowerBar.tsx moverOf), with his portrait. */
function PlaysLine({ boss, san }: { boss: BossView; san: string }) {
  return (
    <>
      <BossTag boss={boss} /> plays <strong>{san}</strong>
    </>
  );
}

/**
 * The boss at a glance: who it is, its level, its bars, when it strikes next. Shown above the board all through the battle.
 * Its name, then its level ("LVL 50"), then its ultimate's rage meter, then its passive's bar when it has one, in a column
 * at the left, left aligned with the name; the status ("Strikes in 3 moves", "58 moves left", the result) at the top right;
 * under it free room, a slot for the boss's own prop (BossUi.barProp). The boss's threat (1 to 5) is in the bar's label, no
 * longer drawn (Eric, Oct 23: "remove the skull shit"; the select screen and the menus keep their skulls).
 */
export function BossBar({ boss, match, move }: { boss: BossView; match?: GameView; move?: string }) {
  // A boss with a character stands at the bar's left on a phone (on a computer, by the board: see BossSide), with
  // its portrait in the bar instead.
  const char = !!match && hasCharacter(match);
  // (The Hidden Boss's phase 2 has no meters: his bullet clock is phase 1's.)
  const meters = match?.bossNote == null;
  const until = match?.phase.kind === "boss" && !match.phase.lights && !match.phase.thinking && !match.phase.intro ? match.phase.until : 0;
  // (Test link ?barslot=1: the prop's room outlined, so a screenshot shows it.)
  const slot = testParams().get("barslot") === "1";
  // (A prop drawn at his feet beside the board on a computer, BossUi.sideProp: the bar's room left empty, keeping its size.)
  const computer = useMedia(COMPUTER_LAYOUT);
  const pane = usePane();
  const atFeet = useMedia(SIDES) && char && !!bossUi(boss)?.sideProp;
  return (
    // (A phone's name column starts this far right of its usual place, for a figure that reaches past it: kits.ts barName.)
    // (`mc-room`: a battle with match challenges keeps their tab's room at the bar's bottom right, so his prop sits left of it.)
    // (A long name's column may be wider on a phone, where the bar has room: kits.ts barNameRoom.)
    <div data-tut="boss-bar" class={`boss-bar${char ? " has-char" : ""}${slot ? " barslot" : ""}${match?.challenges ? " mc-room" : ""}`} style={{ "--bc-name": `${bossKit(boss.name)?.barName ?? 0}px`, ...(bossKit(boss.name)?.barNameRoom ? { "--bc-name-room": `${bossKit(boss.name)!.barNameRoom}px` } : {}) }} role="status" aria-label={say("boss.threat", { boss: boss.name, n: boss.threat })}>
      {char && !computer && <BossCharacter match={match!} place="bar" />}
      <span class={`boss-icon${char ? " boss-icon-face" : ""}`} aria-hidden="true">
        <BossFace boss={boss} live />
      </span>
      <span class="boss-main">
        <span class="boss-name">
          <BarName name={boss.name} />
          <BossLevel boss={boss} />
          {meters && (
            <>
              <span class="boss-ult">
                <RageMeter boss={boss} floor={!!(match?.tower || match?.towerParty)} />
                <BossBarExtra boss={boss} until={until} part="ult" />
              </span>
              <span class="boss-passive">
                <BossBarExtra boss={boss} until={until} />
              </span>
            </>
          )}
        </span>
        {/* (The move number, a computer's: left of the status, where the title line said it, Nov 1.) */}
        {move && <span class="boss-move">{move}</span>}
        <BossNext boss={boss} match={match} />
        <span class="boss-prop">{meters && !atFeet && <BossBarExtra boss={boss} until={until} part="prop" crowdMoved={match?.phase.kind === "scoring"} />}</span>
        {/* (His words, a phone's: inside the bar, from the name column's left edge to its right padding, under the status, so never
            over it: one row when short, else two balanced rows. A computer's are by his figure beside the board.) */}
        {char && <VoiceBubble voice={bossVoice} class="bc-bubble bc-bar-bubble" balanced={!pane} mine={pane ? (k) => k.startsWith(`${boss.id}:`) : undefined} />}
      </span>
    </div>
  );
}

/**
 * The boss's name in his bar, on one line, whole: a name longer than its column's room (the Abominable Snowman's on a phone, Boingo's beside
 * "Strikes after this move") gets a smaller font, half a pixel at a time, only until it fits, never under 11 px. Measured before the paint, as
 * it shows and whenever its row or the status beside it changes size (Dec 22: it was cut when the status grew). Its line stays as tall, so
 * nothing under it moves; a name that fits is never touched. Still cut at 11 px (Boingo's on a small phone's shared floor, Dec 23), or at 12
 * in the lone bar, its row is marked `name-long`: the status then takes two rows (tower.css, styles.css), and the name is fitted to the room
 * that leaves.
 */
export function BarName({ name }: { name: string }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;
    const row = el.closest(".boss-main") ?? el.parentElement!;
    // (In fractions of a pixel: scrollWidth rounds, and a name 0.2 px too wide already ends in "…".)
    const text = document.createRange();
    text.selectNodeContents(el);
    const cut = () => text.getBoundingClientRect().width > el.getBoundingClientRect().width + 0.05;
    const fit = () => {
      // (Under 360 px, no real phone's size, the lone bar keeps one row and goes to 11 px.)
      const card = !!row.closest(".tw-bcard");
      const alone = !card && window.innerWidth >= 360;
      const least = alone ? 12 : 11;
      for (const long of card || alone ? [false, true] : [false]) {
        row.classList.toggle("name-long", long);
        el.style.fontSize = el.style.lineHeight = "";
        const { fontSize, lineHeight } = getComputedStyle(el);
        // (Alone, beside two rows: small at once, so the status has the most room.)
        if (long && alone) Object.assign(el.style, { fontSize: `${least}px`, lineHeight });
        for (let size = parseFloat(fontSize); cut() && size > least; ) {
          size = Math.max(least, size - 0.5);
          el.style.fontSize = `${size}px`;
          el.style.lineHeight = lineHeight;
        }
        if (!cut()) return;
      }
    };
    fit();
    const seen = new ResizeObserver(fit);
    for (const e of [row, row.querySelector(".boss-next")]) if (e) seen.observe(e);
    return () => seen.disconnect();
  }, [name]);
  return <strong ref={ref}>{name}</strong>;
}

/** The lone bar's status at its top right ("Strikes in 3 moves", "58 moves left", the result); a Battle Tower floor's card has it too (TowerBar). */
export function BossNext({ boss, match }: { boss: BossView; match?: GameView }) {
  return (
    <span class="boss-next" data-tut={`moves-left moves-left-${boss.id}`}>
      {match?.bossNote != null
        ? match.bossNote
        : boss.result
        ? boss.result === "crowd"
          ? say("boss.defeated")
          : boss.result === "boss"
            ? say("boss.bossWon")
            : say("boss.aDraw")
        : boss.strikeIn !== null
          ? boss.strikeIn <= 1
            ? say("boss.strikesNow")
            : say("boss.strikesIn", { n: boss.strikeIn })
          : // (A boss that never strikes, the Hidden Boss: the moves left, since the title says which move it is.)
            movesLeft(boss)}
    </span>
  );
}

/**
 * His level under his name: "LVL 50", Eric's RPG number (the battle's own, from his rating: NetBoss.level). It follows the
 * strength he plays his next move at: up (the Full Moon, the showdown's reply) it's gold with a small arrow, down (the King's
 * strike) it's red with a quick slash, for as long as that lasts; screen readers hear "Level 99". "LVL ???" (Level unknown)
 * for the Hidden Boss; nothing from a server that sends none. His child form's level (Nov 13) climbs a step at a time from his
 * first and stays up: each step pops as it comes.
 */
export function BossLevel({ boss }: { boss: BossView }) {
  const lv = boss.level;
  if (lv === undefined) return null;
  const base = boss.levelBase ?? lv;
  const dir = lv === null || base === null || lv === base ? "" : lv > base ? "up" : "down";
  // (The match's screens are drawn anew at every phase, and the bar with them: a badge drawn again carries on its pop from
  // when the lift began, so the pop plays once, not at every phase (Nov 12).)
  // (The Hidden Boss's child climbs a step at a time, staying up: each new level pops once too, as a new lift.)
  const mark = dir === "up" ? `up:${lv}` : dir;
  const since = levelSince(`${boss.name}:${boss.startMove}`, mark);
  return (
    // (Its own element for each direction, and each new level up: a lift or a slash plays as it begins, then stays as a color.)
    <Timed key={mark} class={`boss-level${dir ? ` lv-${dir}` : ""}${dir === "up" && boss.powers?.fullMoon ? " lv-aura" : ""}`} data-level={lv === null ? "unknown" : String(lv)} at={dir ? since : null}>
      <span class="lv-text" aria-hidden="true">
        {say("boss.lvl", { n: lv ?? "???" })}
      </span>
      {dir && <i class="lv-mark" aria-hidden="true" />}
      <span class="lv-sr">{lv === null ? say("boss.levelUnknown") : say("boss.levelN", { n: lv })}</span>
    </Timed>
  );
}

/** When the level's current direction began on this device (for each battle on screen): a lift or a slash that goes on keeps its start. */
const levelDirs = new Map<string, { dir: string; at: number }>();
function levelSince(battle: string, dir: string): number {
  let d = levelDirs.get(battle);
  if (d?.dir !== dir) {
    // (The battles on screen: one, or a two-board match's two.)
    if (!d && levelDirs.size > 1) levelDirs.delete(levelDirs.keys().next().value!);
    levelDirs.set(battle, (d = { dir, at: Date.now() }));
  }
  return d.at;
}

/** The crowd's moves left before the battle is judged, this one included: "12 moves left". */
const movesLeft = (boss: BossView) => {
  const n = Math.max(0, boss.maxMoves - boss.crowdMoves);
  return say("boss.movesLeft", { n });
};

/** Hollow's line as he claims the dark side (the same for everyone). */
const claimLine = (boss: BossView) => {
  const kit = bossKit(boss.name);
  return (kit && pickLine(kit, "claim", `${boss.id}:claim:${boss.startMove}`)) ?? "The dark side is mine.";
};

/**
 * Hollow claims the dark side in the intro (the crowd would have been Black): he steps up to the board's corner, points
 * at himself and the dark rises round him like a cloak (his `claimDark`), with his line.
 */
function ClaimDark({ boss, since, now }: { boss: BossView; since: number; now: number }) {
  const kit = bossKit(boss.name);
  // His line, into his voice (his text box, for its time: speech.tsx).
  const lineAt = since + 500;
  const due = now >= lineAt;
  useLayoutEffect(() => {
    if (due) bossVoice.say(claimLine(boss), `${boss.id}:${boss.startMove}:claim`, CRITICAL);
  }, [due]);
  if (!kit?.ch.anims.claimDark) return null;
  return (
    <div class="power-moment pm-claim">
      <span class="pm-caster pm-hollow" style={{ aspectRatio: `${kit.ch.w} / ${kit.ch.h}`, left: `${HOLLOW_CASTER.left}%`, top: `${HOLLOW_CASTER.top}%`, width: `${HOLLOW_CASTER.width}%` }}>
        <BossMoment boss={boss.name} anim="claimDark" since={since} then="idle" />
      </span>
    </div>
  );
}

/**
 * Boss battle, between the crowd's moves: the boss thinking, then its move; or
 * the boss striking down the crowd's worst recent mover, with a flash and the
 * victim's name crossed out.
 */
export function BossScreen({ match, boss, until, thinking: thinkingNow, intro, loading, afterLoading, lights, rush, dodge, stack, fall, timeUp }: { match: GameView; boss: BossView; until: number; thinking?: boolean; intro?: boolean; loading?: boolean; afterLoading?: boolean; lights?: LightsView; rush?: RushView; dodge?: DodgeRun; stack?: StackView; fall?: boolean; timeUp?: boolean }) {
  const now = useFrameNow();
  const layout = useBossLayout();
  const pane = usePane();
  // (Hollow's Lights out comes before his move, Dash's Scramble Rush after it: as far as the rest of the screen goes, nothing new
  // has moved and no moment plays.)
  // (Chandy's Dodge too, as your turn begins: nothing new has moved.)
  // (Boingo's tower too, as your turn begins, until its verdict: then its own moment plays.)
  const stacking = !!stack && stack.doneAt === undefined;
  const thinking = thinkingNow || !!lights || !!rush || !!dodge || stacking;
  const [mountedAt] = useState(Date.now());
  const victim = boss.justKilled ?? null;
  // The intro: the boss's card over the starting position, the game so far replayed quickly from the start,
  // then "START!".
  const history = boss.board.history;
  // (Hollow claims the dark side after the card, when the crowd would have been Black; Big Boy eats his snack then.)
  // (A floor of several: each his own, from his own part, whoever moves first: Big Boy's snack played only when he was dealt first, the
  // pawn gone without it otherwise. Eric, Dec 10: every boss's powers as in his own fight.)
  const claimer = partOf(boss, "hollow");
  const snacker = partOf(boss, "bigboy");
  const claimed = !!intro && !!claimer.powers?.claimed;
  const snack = intro && snacker.powers?.snack ? snacker.powers.snack : null;
  // (Santa's missing piece: he pulls a knight or a bishop from his bag and throws it onto the board then, dungeon/holiday/SantaMissing.tsx.)
  const missing = intro && boss.missing ? boss.missing : null;
  const sceneMs = openingSceneMs(missing ? { missing } : null);
  const tl = useMemo(() => bossIntroTimeline(history.length, claimed, !!snack, sceneMs), [history.length, claimed, !!snack, sceneMs]);
  // (Solo, the loading step before the intro, while the boss's brain loads: the intro's first frame, held, under its
  // own card. The intro then starts afresh: App mounts it anew.)
  const t = loading ? 0 : now - mountedAt;
  const plies = intro ? Math.max(0, Math.min(history.length, Math.floor((t - tl.replayAt) / Math.max(1, tl.step)))) : history.length;
  const bases = boss.board.bases;
  const snackAt = mountedAt + tl.claimAt;
  const pawnBack = !!snack && snackPawnShown(snackAt, now);
  // (Santa's piece is in the air until it lands: the board shows its square empty until then, the held first frame too.)
  const inAir = !!missing && missingInAir(t - tl.claimAt);
  const introFen = useMemo(() => {
    const f = intro ? fenAtPly(history, plies, bases) : boss.board.fen;
    if (inAir) return boardBeforeLanding(f, missing!, boss.crowdSide === "w" ? "b" : "w");
    // (Big Boy's snack: the pawn is on the board until he grabs it.)
    return pawnBack ? withPiece(f, snack!, { color: boss.crowdSide, type: "p" }) : f;
  }, [intro, plies, boss.board.fen, pawnBack, inAir]);
  const introLast = intro ? (plies > 0 ? history[plies - 1]! : null) : boss.board.lastMove;
  // (Santa's two hats are on their pawns through his whole intro, each following its pawn through the replay: they were first drawn
  // as play began, and popped onto bare pawns. dungeon/holiday/SantaHats.tsx. Built again only when a hatted pawn moves.)
  const hatter = intro ? partOf(boss, "santa") : null;
  const introHats = useMemo(() => santaIntroDecor(hatter, history, plies), [!!hatter, plies, hatter?.powers?.santa?.naughty, hatter?.powers?.santa?.nice]);
  const showCard = intro && !loading && t < tl.replayAt;
  // The Hidden Boss: the God King's own opening line for this fight (Eric's "I sense a tremendous power within this
  // foe.") as "START!" comes, while nothing else is being said, so it's always heard; it's his intro, so the first move
  // doesn't say another.
  const foeIntro = !!intro && kingBlocked(boss) && t >= tl.bannerAt;
  useEffect(() => {
    if (foeIntro) kingSay("foeIntro", "intro");
  }, [foeIntro]);
  // A new boss battle: the God King starts afresh (he'll introduce himself on your first move). This device remembers
  // the boss, so the next random one is another.
  useState(() => intro && !loading && (resetKingSpeech(), bossVoice.reset(), resetBeats(), resetBattleBanners()));
  useState(() => intro && !loading && !match.scripted && rememberBoss(boss.id, `${boss.id}:${history.join("")}`));
  // The boss's mate: its attack on the crowd's king (its kit has one), from KING_ATTACK.mateAt into the screen's last
  // KING_ATTACK.mateHoldMs; the result waits for it (bossTurnShowMs). No power's moment comes with a mate, but Chub &
  // Chirp's fifth carrot's (mateMoments): the pull and his win play first, ending as that last stretch begins.
  // (A floor of several: the boss whose move mated, from his own part of the view, and every boss's own drawing from his: own(id).)
  const own = (id: string) => partOf(boss, id);
  const mover = moverOf(boss);
  const mating = !intro && !thinking && !victim && mateAttack(mover);
  const mateKing = mating ? kingSquare(boss.board.fen, boss.crowdSide) : null;
  const attackAt = until - KING_ATTACK.mateHoldMs + KING_ATTACK.mateAt;
  // Boss powers: the moments that come as the turn passes to the crowd (after the boss's move), or the funhouse's own.
  // (Beaten, the Hidden Boss's fall: the board holds while he collapses; no moment of the last turn plays again.)
  // (While he thinks, only each boss's own moments at the start of his turn (BossUi.turnMoments: Alfil's pieces coming down early, Moo's
  // Full Moon, Birdie's train and fall...): turnMomentsOf.)
  const moments = useMemo(() => {
    // (Lost on time, his scene (the Abominable Snowman's blizzard): nothing of the last turn plays again under it.)
    if (intro || victim || fall || timeUp) return [];
    if (mating) return mateMomentsOf(boss, until);
    // (A floor of several: each boss's own, from his own part of the view, named his for its banner and words: audit 2, finding 1.)
    if (thinking) return lights || rush || dodge || stacking ? [] : turnMomentsOf(boss);
    return momentsOf(boss, until);
  }, [boss.board.fen, boss.powers?.events.length, until, thinking, intro, victim, mating, fall, timeUp]);
  // (Moo's daze: he's drawn powered up until its `calm`, noted from the moment's start.)
  noteMooMoments(own("moo"), moments);
  const moment = momentAt(moments, now);
  // What the champion answers on your turn (champion-reacts.ts). (Before the dock's cues of the same paint: his turn's start.)
  useLayoutEffect(() => {
    if (!intro && !loading) notePowers(match, boss, moments);
  }, [moments]);
  // Each moment's line, into the boss's voice: its text box keeps it up for its time, into the crowd's turn.
  useMomentSpeech(boss, moments, now);
  const funhouse = moments.find((m) => m.kind === "funhouse") ?? null;
  // (Big Boy's Big Bounce and Chub & Chirp's hop and Pawn Bounce, before his move: as far as the rest of the screen goes, his
  // last move isn't news.)
  // (The Stranger's Gravity Well, Dec 10, his Cyclone, Dec 13, and his Soul Blade, Dec 14: the same. Boingo's tower's verdict too, Dec 14:
  // the piece it takes isn't a blunder of his, nor a move of his for the God King to call.)
  // (Santa's Ultimate Sleigh Ride, Dec 18: the same, before his move.)
  const bounce = moments.find((m) => m.kind === "bounce" || m.kind === "hop" || m.kind === "pawnBounce" || m.kind === "gravity" || m.kind === "cyclone" || m.kind === "soulblade" || m.kind === "stackResult" || m.kind === "sleigh") ?? null;
  // Boingo's funhouse and its later steps: the board as it was until its spin, the spin, then the new angle. In the
  // funhouse's own screen, the crowd's move he plays for it lands at its beat (FUNHOUSE.moveAt).
  const fun = funhouseView(moments, now, own("clown").powers, bossKit(own("clown").name));
  const funMove = funhouse ? (own("clown").powers?.funhouse ?? null) : null;
  const funPlayed = !!funhouse && now >= funhouse.at + FUNHOUSE.moveAt;
  // The God King's word on the boss's move.
  const kingCues = useMemo(() => {
    const m = boss.lastMove;
    if (intro || thinking || victim || !m || funhouse || bounce) return [];
    // (A check is said as your move begins: turnCues.)
    return bossMoveCues(boss.board.fen, m);
  }, [boss.board.fen, thinking, intro, victim]);
  // A boss blunder: the engine's numbers before and after its move (the eval bar's, already worked out or cheap).
  useEffect(() => {
    if (intro || thinking || victim || funhouse || bounce || !boss.lastMove || history.length !== boss.board.ply) return;
    let live = true;
    const before = fenAtPly(history, history.length - 1, bases);
    void Promise.all([match.evaluate(before), match.evaluate(boss.board.fen)]).then(([w0, w1]) => {
      if (!live || w0 === null || w1 === null) return;
      const swing = boss.crowdSide === "w" ? w1 - w0 : w0 - w1;
      if (swing >= 0.15) kingSay("bossBlunder", `blunder-${boss.board.fen}`);
    });
    return () => {
      live = false;
    };
  }, [boss.board.fen, thinking]);
  // The queen banners, events of their captures (battle-banners.ts; Eric, Nov 5): read from the capture record of the
  // board's newest move, never the board. QUEEN DOWN! (his face) as his move that took your queen lands; QUEEN SLAIN!
  // (the God King's) in his thinking straight after yours took his. Each once for its ply: a later screen of the turn
  // (the Slam's, a bounce's, the funhouse's, his second thinking) never brings it back.
  const queenDue = intro || loading || victim ? null : dueQueenBanner(boss, thinkingNow ? "thinking" : thinking ? null : "move", `${boss.id}:${boss.startMove}`);
  const queenBanner = queenDue && bannerOn(queenDue.key, now, bossBannerMs()) ? queenDue : null;
  // (QUEEN SLAIN!'s buzz, once for its banner, as it comes: haptics.ts.)
  useLayoutEffect(() => {
    if (queenBanner?.kind === "slain") hapticOnce(`slain:${queenBanner.key}`, "queenSlain");
  }, [queenBanner?.key]);
  const left = until ? Math.max(0, Math.ceil((until - now) / 1000)) : null;
  // A boss raid alone plays like any chess site: the boss's move lands and it's your turn (no ring, no countdown).
  const alone = match.standings().length === 1;
  const youStruck = victim !== null && match.isYou(victim);
  useEffect(() => {
    match.seen.set(seenKey(boss.board), boss.board.ply);
  }, [boss.board.ply]);
  const name = (id: string) => (match.isYou(id) ? say("boss.you") : match.nameOf(id));
  // The God King's word after the blizzard (one piece free: the queen, the king, or another), as it thaws (more of
  // ours free; then the ice gone), and after the funhouse.
  const blizzard = moments.find((m) => m.kind === "blizzard");
  const blizzardLine = !!blizzard && now >= blizzard.at + BLIZZARD.lineAt;
  const thaw = moments.find((m) => m.kind === "thaw");
  const thawSaid = !!thaw && now >= thaw.at + THAW.lineAt;
  const funLine = !!funhouse && now >= funhouse.at + FUNHOUSE.exitAt;
  useEffect(() => {
    if (!blizzardLine) return;
    const free = new Set((boss.powers?.allowed ?? []).map((m) => pieceAt(boss.board.fen, m.slice(0, 2))?.type));
    kingSay(free.has("q") ? "blizzard" : free.has("k") && free.size === 1 ? "blizzardKing" : "blizzardOne", `blizzard-${blizzard!.key}`);
  }, [blizzardLine]);
  useEffect(() => {
    if (thawSaid) kingSay(thawOver(own("gingerbread")) ? "thawed" : "thaw", `thaw-${thaw!.key}`);
  }, [thawSaid]);
  useEffect(() => {
    if (funLine) kingSay("funhouse", `funhouse-${funhouse!.key}`);
  }, [funLine]);
  // Don Dough's dough: the God King's word as a lump lands ("Squash it before it rises!").
  const dough = moments.find((m) => m.kind === "doughDrop");
  const doughLine = !!dough && now >= dough.at + ZEBRA_BEATS.drop.landAt;
  useEffect(() => {
    if (doughLine) kingSay("dough", `dough-${dough!.key}`);
  }, [doughLine]);
  // Chandy's Lock-on Shot: the God King's warning as it's aimed, as he fires the aim (Nov 24); quiet when no move of yours can put a piece
  // in front of its target ("the God King quiet about threats he can't heed": Wrangler's duel).
  const shotAim = moments.find((m) => m.kind === "queenAim");
  const shotAimLine = !!shotAim && now >= shotAim.at + CHANDY_FIRE_AT;
  useEffect(() => {
    if (!shotAimLine || !shotAim!.square) return;
    const fen = boss.board.fen;
    if (!shotSaves(fen, shotAim!.square, boss.crowdSide, boss.powers?.allowed ?? legalMoves(fen)).length) return;
    kingSay(shotAim!.shape === "r" ? "shotRook" : "shotQueen", `shot-${shotAim!.key}`);
  }, [shotAimLine]);
  // Wrangler's showdown: the God King's word as "DRAW!" comes.
  const showdown = moments.find((m) => m.kind === "showdown");
  const showdownLine = !!showdown && now >= showdown.at + SHOWDOWN_KING_AT;
  useEffect(() => {
    if (showdownLine) kingSay("showdown", `showdown-${showdown!.key}`);
  }, [showdownLine]);
  // Moo & Moon's Full Moon: the God King's word as its cinematic ends (Nov 20), so players know he plays his best now.
  const fullMoon = moments.find((m) => m.kind === "fullMoon");
  const fullMoonLine = !!fullMoon && now >= fullMoon.at + MOO_BEATS.fullMoon.total;
  useEffect(() => {
    if (fullMoonLine) kingSay("fullMoon", `fullMoon-${fullMoon!.key}`);
  }, [fullMoonLine]);
  // The board: the crowd's view (in Boingo's funhouse turned upside down, then a quarter turn either way, then back:
  // each step turns it as its moment reaches its spin).
  const view = intro ? angleView(0, boss.crowdSide) : angleView(fun.angle, boss.crowdSide);
  const orientation = view.orientation;
  // Grex's fire after the crowd's move (while the boss thinks): a piece left on a tile ablaze burns, shown on the
  // board until its flare; a tile under the king fizzles. The God King's warning the first time a piece steps onto one.
  const burnt = thinking && !intro && !victim ? (own("grex").powers?.burnt ?? []).filter((b) => b.turn === boss.crowdMoves) : [];
  const burnAt = burnStart(burnt.length ? `${boss.id}:${boss.crowdMoves}:${boss.board.ply}` : "");
  const burning = burnt.filter((b) => b.piece);
  const stepped = own("grex").powers?.stepped ?? null;
  useEffect(() => {
    if (thinking && stepped !== null && stepped === boss.crowdMoves) kingSay("fireTile", `fire-tile-${boss.id}-${stepped}`);
  }, [thinking, stepped]);
  const fenPlain = funMove?.move && !funPlayed ? fenAtPly(history, history.length - 1, bases) : introFen;
  const fenBurnt = burning.length && now < burnAt + BURN.goneAt ? burning.reduce((f, b) => withPiece(f, b.square, { color: boss.crowdSide, type: b.piece! }), fenPlain) : fenPlain;
  // The board a moment shows meanwhile, instead of the game's position (Big Boy's pieces in the air, Birdie's train, Folio's Revision...):
  // each boss's own BossUi.shownBoard, asked in the screens' order, the first answer shown (shownBoardOf). Chandy's queen lock and the
  // Stranger's finisher go under every answer: `fenShown`. Its eval bar, last move, stillness and words go with it.
  const shown = shownBoardOf(boss, moments, now, fenBurnt, orientation);
  const fenShown = shown.fen;
  const top = shown.top;
  const lastShown = funMove?.move ? (funPlayed ? funMove.move : null) : introLast;
  // (Dash's "Hang on" while he thinks: when it started, for the dock's clock, which shows his gag's time; and the board takes no new
  // pre-move meanwhile, only shows those waiting.)
  const gagAt = thinking && !intro && !victim ? hangOnAt(moments, now) : undefined;
  // (Dash's Scramble Rush: his sweep, your placements, then the position as it was: the game's never changed.)
  // (Lost on time, his scene: it began `timeUpMs` before `until`, and your pieces go as they shatter: SnowmanTimeUp.tsx.)
  const timeUpAt = timeUp ? until - SNOWMAN_BEATS.timeUp.total : 0;
  const boardFen = timeUp ? timeUpFen(fenShown, boss.crowdSide, now - timeUpAt) : dodge ? dodgeFen(boss, fenShown, dodge, now) : rush ? rushBoard(boss, rush, now) : (top?.fen ?? fenShown);
  const rushLines = rush ? rushDock(boss, rush, now) : dodge ? dodgeDock(boss, dodge, now) : stack ? stackDock(own("clown"), stack, now) : null;
  const evalFen = evalFenOf(shown, fenBurnt);
  // (The board jolts: Big Boy's landings and crash, Sawyer's board saw, Alfil's Slam; BossUi.jolt.)
  const jolt = joltOf(boss, moments, moment, now);
  // (Burnt, charred by the Roman candle, or the king fireproof: one line, fireLine.)
  const burnLine = burnt.length && now < burnAt + BURN.ms ? fireLine(burnt, boss.board.fen) : null;
  // Grex slams the Roman candle down on the board: it jolts.
  const slam = moment?.kind === "candle" && now >= moment.at + CANDLE.slamAt && now < moment.at + CANDLE.slamAt + CANDLE.slamMs;
  // The screen draws every frame for its effects; the parts that don't move with them (the header, the boss by the
  // board, the chat) only as the match changes and five times a second, as on your move's screen (useStillKey).
  const still = useStillKey(match, now);
  // (A floor of several: whose moment plays now, so his own figure, and only his, steps out of his part or his place beside the board
  // while the moment draws him elsewhere, as a lone boss's does: TowerBar.tsx, tower.css `.tw-casting`. Eric, Nov 21.)
  // (A moment drawn outside the moments' list is its own boss's: Hollow's Lights out, Big Boy's snack; else the boss to move's.)
  const side = sideOf(boss);
  const caster = !side ? null : moment ? casterOf(boss, moment).id : lights ? claimer.id : snack ? snacker.id : (side.bosses[side.toMove]?.id ?? null);
  const hud = useMemo(() => <Hud match={match} caster={caster} />, [match, still, caster]);
  const bossSide = useMemo(() => <SideFigures match={match} caster={caster} />, [match, still, caster]);
  // (Smudgy's reveal under the paint: the newest move isn't named yet, in the dock or the move list.)
  const hush = !!top?.hush;
  const under = useMemo(() => besideBoard(match, layout, <UnderBoard match={match} />, hush), [match, still, layout.strip, layout.computer, hush]);
  // The dock's words change with the match and with these, read from the clock (a new word read from the clock goes in
  // this list): it's drawn again when one of them changes, not every frame (Lights out's prompt, every frame).
  const snacking = !!snack && t >= tl.claimAt + SNACK.grabAt && t < tl.bannerAt;
  // (With the moment's own clock: a line that's only true from one of its beats on, Santa's ride. A string, so the dock below is drawn
  // again only when it changes.)
  const momentLine = moment ? dockLine(moment, now - moment.at) : null;
  // (The Dice Block (Dec 6): "Rolling the Dice Block…" while its roll is weighed and tumbles, then what came of it: DiceBlock.tsx.)
  const diceLine = diceDockLine(boss, moment);
  // (A turn of his with no move to show: Alfil's fusion was his move.)
  const noMove = !intro && !thinking && !victim && !boss.lastMove ? noMoveLine(mover) : null;
  // (Lights out, before its first round, as the night falls: the dock as on every other screen, your clock held, what
  // it means for you; its rounds take the whole box, with the crowd's meter: LightsDock.)
  const lightsStart = !!lights && lightsStatus(lights, match.settings.lateGraceMs, now).key === "start";
  // (The pieces taken in the position shown: the entrance's replay as far as it is, his newest move once it's on the board.)
  const taken = takenAt(match, boss.board, intro ? plies : history.length - ((funMove?.move && !funPlayed) || hush ? 1 : 0));
  const dock = useMemo(
    () => (
      <BossDock
        match={match}
        taken={taken}
        side={boss.crowdSide}
        cues={kingCues}
        wide={!!lights && !lightsStart}
        panel={layout.strip ? <BossPanel match={match} hushLast={hush} /> : undefined}
        gagAt={gagAt}
        // (The battle's one clock (the Abominable Snowman's) runs on through his turn too; any other clock holds where your move left it.)
        clock={matchClockRun(boss)}
        status={
          lights && !lightsStart ? (
            // (Lights out: the round's prompt, whole, for the whole round, and the crowd's meter.)
            <LightsDock lights={lights} graceMs={match.settings.lateGraceMs} now={now} />
          ) : (
          <>
            <span class="dock-line">
              {/* (Nothing his bubble or a banner says at the same moment: Hollow's claim and Big Boy's snack line are
                  his bubble's; the dock says what the snack means for you. A power's moment: its banner names it, so
                  the dock keeps the turn's own line, unless the moment has words of its own for you, dockLine.) */}
              {rushLines ? (
                // (Boingo's tower: its line alone, short enough for a 360 px phone beside the clock; his name would cut it.)
                stack ? (
                  <strong><Say>{rushLines.line}</Say></strong>
                ) : (
                  <>
                    <BossTag boss={boss} /><Long>:</Long> <strong><Say>{rushLines.line}</Say></strong>
                  </>
                )
              ) : lightsStart ? (
                <strong><Say>{dockSay("boss.lightsStart")}</Say></strong>
              ) : snacking ? (
                <>
                  <BossTag boss={boss} /><Long>:</Long> <strong>{say("boss.pawnDown")}</strong>
                </>
              ) : intro ? (
                <strong>{boss.raid ? say(alone ? "boss.youVs" : "boss.allVs") : finalistsLine()}</strong>
              ) : timeUp ? (
                // (Lost on time: his blizzard freezes and shatters your pieces before the result.)
                <strong>{say("boss.timesUp")}</strong>
              ) : fall ? (
                // (Beaten, the Hidden Boss collapses and mumbles before the result.)
                <>
                  <Glyph id="trophy" /> <strong>{say("boss.youBeatHim")}</strong>
                </>
              ) : funMove?.move ? (
                // (Short enough for a phone's dock with the move in it: his icon says who.)
                <>
                  {/* (Only his picture here, as the line always had: the name would push "Not scored." out of a phone's dock.) */}
                  <BossFace boss={own("clown")} class="boss-tag-face" label={own("clown").name} live />{" "}
                  {funPlayed
                    ? rich("boss.playsYourMove", { your: <strong>{say("boss.yourWord")}</strong>, word: <Long>{say("boss.moveWord")}</Long>, move: <strong>{funMove.san}</strong> })
                    : rich("boss.playsYour", { your: <strong>{say("boss.yourWord")}</strong> })}
                </>
              ) : diceLine ? (
                <>
                  <TowerItemIcon id="dice-block" class="gk-item-icon" />
                  <strong data-dice-dock=""><Say>{diceLine}</Say></strong>
                </>
              ) : momentLine ? (
                <>
                  <BossTag boss={casterOf(boss, moment)} /><Long>:</Long> <strong><Say>{momentLine}</Say></strong>
                </>
              ) : victim ? (
                <strong class="bad">
                  <Glyph id="skull" /> {say("boss.struckDown", { name: name(victim) })}
                </strong>
              ) : burnLine ? (
                <>
                  <Glyph id="fire" /> <strong><Say>{burnLine}</Say></strong>
                </>
              ) : thinking ? (
                <>
                  {/* (A floor of several: the boss to move, by name.) */}
                  <Dots /> <strong>{sideOf(boss) ? boss.name : say("boss.theBoss")}</strong><Extra> {say("boss.isThinking")}</Extra>…
                </>
              ) : boss.lastMove ? (
                <>
                  {/* (His reveal isn't named until the paint drips: "Boss plays …", smudgyFen's `hush`.) */}
                  <PlaysLine boss={mover} san={hush ? "…" : boss.lastMove.san} />
                </>
              ) : noMove ? (
                <>
                  <BossTag boss={mover} /><Long>:</Long> <strong><Say>{noMove}</Say></strong>
                </>
              ) : null}
            </span>
            <span class="dock-line muted">
              {rushLines
                ? <Say>{rushLines.sub}</Say>
                : lightsStart
                ? say("boss.clocksStopped")
                : intro
                ? // (A boss that never strikes, the Hidden Boss, and Boss Battle alone or in a party: nothing about strikes.)
                  bossRules(boss)?.noStrikes || match.settings.bossNoStrikes
                  ? ""
                  : say("boss.struckEvery", { n: match.settings.bossKillEvery })
                : funMove?.move
                  ? say("boss.notScored")
                  : victim
                  ? youStruck
                    ? struckWords(match.placement, ordinal)
                    : say("boss.worstMoves")
                  : boss.lastMove?.staggered && !thinking
                    ? rich("boss.staggered", { more: <Long>{say("boss.weakerMove")}</Long> })
                    : left !== null && left > 0 && !alone
                      ? say("boss.yourMoveIn", { n: left })
                      : boss.kills.length
                        ? <><Long>{say("boss.struckDown", { name: boss.kills.map((k) => name(k.id)).join(", ") })}</Long><Short>{say("boss.nStruck", { n: boss.kills.length })}</Short></>
                        : ""}
            </span>
          </>
          )
        }
      />
    ),
    [match, still, kingCues, lights, lights ? now : 0, rushLines?.line, rushLines?.sub, !!stack, snacking, funPlayed, momentLine, diceLine, burnLine, left, noMove, hush, layout.strip, gagAt, taken],
  );
  return (
    <div class={`screen ${pane ? "tb-one" : "game"} boss-screen${!pane && bossFramed(match) ? " bf-frame" : ""}${victim ? " striking" : ""}`}>
      {hud}
      {/* (No line above the board: the dock says what's happening, and "You beat him!", "The boss is thinking…", "Struck down"
          and "Boss plays" say what the old line did, Eric, Oct 24.) */}
      <div class={`board-area${slam ? " pw-slam" : ""}${jolt === "crash" ? " pw-crash" : jolt === "bump" ? " pw-bump" : ""}`}>
        <div class={`board-row${fun.spin === "half" ? " pw-flipping" : fun.spin ? ` pw-turning-${fun.spin}` : ""}`}>
          {bossSide}
          <EvalBar fen={evalFen} orientation={orientation === "white" ? "w" : "b"} evaluate={(f) => match.evaluate(f)} read />
          <Board fen={boardFen} orientation={orientation} turn={view.turn} lastMove={shown.under?.lastMove ?? (top && top.lastMove !== undefined ? top.lastMove : lastShown)} animate={!rush && !shown.under?.still && !top?.still} elephants={intro ? undefined : onSide(boss, (b) => b.powers?.elephants)} gold={intro ? undefined : zebraGold(own("zebra"), moments, now)} decor={top?.decor ?? (intro ? introHats : battleDecor(boss, { moments, now, burnt, since: burnAt }))} premove={{ key: seatKey(match, boss.board.id, boss.crowdSide), side: boss.crowdSide, watch: !!lights || !!rush || !!stack || !!loading || gagAt !== undefined, hold: gagAt !== undefined }}>
            {/* (A floor of several: every boss's marks, each from his own part of the view with his own moments: audit 2, finding 1.) */}
            {!intro && partsOf(boss).map((b) => <PowerBoard key={b.id} boss={b} orientation={orientation} moments={sideOf(boss) ? moments.filter((m) => !m.boss || m.boss === b.id) : moments} now={now} fen={boardFen} />)}
            {!intro && <ItemBoard boss={boss} orientation={orientation} moments={moments} now={now} />}
            {rush && <RushLayer boss={boss} view={rush} now={now} orientation={orientation} onPlace={(from, to) => match.rushPlace(from, to)} />}
            {dodge && <DodgeLayer boss={boss} run={dodge} now={now} onPick={(sq) => match.dodgeVote(sq)} />}
            {stack && <StackLayer view={stack} now={now} onTap={(at) => match.stackTap(at)} />}
            {lights && <LightsOutLayer boss={claimer} lights={lights} now={now} orientation={orientation} graceMs={match.settings.lateGraceMs} onTap={(sq) => match.lightsTap(sq)} />}
            {wipPower() && <WipPreview fen={fenShown} orientation={orientation} crowd={boss.crowdSide} />}
            <PowerMoment boss={boss} moment={moment} now={now} orientation={orientation} side={boss.crowdSide} />
            {timeUp && <SnowmanTimeUp fen={fenShown} side={boss.crowdSide} at={timeUpAt} now={now} orientation={orientation} />}
            {/* (Dash's "Hang on" on the board's middle, his whole routine there: a portal on the page's top layer.) */}
            {gagAt !== undefined && <DashHangOn key={gagAt} at={gagAt} />}
            {mateKing && <KingAttack boss={mover} square={mateKing} orientation={orientation} startAt={attackAt} now={now} seed={`mate:${boss.board.fen}`} king={boss.crowdSide} />}
            <FireBurn burnt={burnt} since={burnAt} now={now} orientation={orientation} />
            {claimed && t >= tl.claimAt && t < tl.bannerAt && <ClaimDark boss={claimer} since={mountedAt + tl.claimAt} now={now} />}
            {snack && t >= tl.claimAt && t < tl.bannerAt && <SnackTime boss={snacker} since={snackAt} now={now} orientation={orientation} />}
            {missing && t >= tl.claimAt && t < tl.bannerAt && <SantaMissing boss={boss} since={mountedAt + tl.claimAt} now={now} orientation={orientation} />}
            {pane && <TakenLine taken={taken} you={boss.crowdSide} />}
            {intro && t >= tl.bannerAt && <FightBanner text={say("boss.start")} sound="bannerStart" ms={tl.total - tl.bannerAt} />}
            {/* (The queen banners are silent: Eric, Oct 11, the gasp sounded wrong; it was deleted on Dec 3.) */}
            {queenBanner?.kind === "slain" && <FightBanner key={queenBanner.key} tone="hero" face={<GodKingPortrait side={boss.crowdSide} />} text={say("boss.queenSlain")} sub={say("boss.youTakeQueen", { boss: bossIn(boss.name) })} ms={bossBannerMs()} />}
            {queenBanner?.kind === "down" && <FightBanner key={queenBanner.key} tone="boss" face={<BossFace boss={mover} />} text={say("boss.queenDown")} sub={say("boss.takesYourQueen", { boss: bossIn(mover.name, true) })} ms={bossBannerMs()} />}
            {/* (Match challenges, Dec 18: the intro over the board once the battle can be played, then the tab above its corner.) */}
            {match.challenges && !pane && <MatchChallenges tracker={match.challenges} ready={!intro && !loading} />}
            {loading && <BrainLoading match={match} boss={boss} />}
            {showCard && (
              // (After the loading step, whose card it takes over from: no entrance, so the board doesn't blink between.)
              <div class={`boss-intro${afterLoading ? " no-entrance" : ""}${t > tl.replayAt - 350 ? " leaving" : ""}`} role="alert">
                <span class="boss-intro-icon" aria-hidden="true">
                  <BossFace boss={boss} />
                </span>
                <span class="boss-strike-text">{say("boss.bossAppears")}</span>
                <strong class="boss-intro-name">{boss.name}</strong>
                {boss.raid && boss.openingName && <OpeningRoulette name={boss.openingName} />}
              </div>
            )}
            {victim && (
              <div class="boss-strike" role="alert">
                <span class="boss-strike-skull" aria-hidden="true">
                  <Glyph id="skull" />
                </span>
                <span class="boss-strike-text">
                  {rich("boss.bossStruck", { boss: <BossTag boss={boss} /> })}
                </span>
                <strong class="boss-strike-name">{name(victim)}</strong>
              </div>
            )}
          </Board>
        </div>
      </div>
      {dock}
      {under}
    </div>
  );
}

