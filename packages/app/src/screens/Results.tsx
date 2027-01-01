import { ChallengeResultCard } from "../components/MatchChallenges.tsx";
import { applyMove } from "@chessroyale/chess";
import { MiniBoard } from "../components/MiniBoard.tsx";
import { bossAlone, bossEndAlone, bossTogether, elimination, isCrowdFifty, lossRows, myTeam, oneSeat, scoreDp, type GameView } from "../game.ts";
import { modeRankChange, yourModeRank } from "../ranked.ts";
import { useState } from "preact/hooks";
import { useTapReady } from "../hooks.ts";
import { BoardReview, Breakdown } from "../components/Breakdown.tsx";
import { nth } from "./StageBreak.tsx";
import { asEnglish, dec, enRows, t, type Key } from "../i18n/index.ts";
import { Fit, FitWords } from "../components/Fit.tsx";
import { rich } from "../i18n/rich.ts";
import { bossIn } from "../boss-words.ts";
import { fromServer } from "../i18n/server-line.ts";
import { LastStandCard } from "../components/LastStand.tsx";
import { PlayerName } from "../components/PlayerName.tsx";
import { ChatSection, chatOf, useMedia } from "../components/QuickChat.tsx";
import { GUEST_LINES, crowdFinalists, openRating, rankedMinHumans } from "@chessroyale/core";
import { limitedGuest } from "../account.ts";
import { goSignUp } from "../signup-prompt.ts";
import { FdButton } from "../components/FrontDoor.tsx";
import { ResultDuo } from "../components/ResultDuo.tsx";
import { FlagIcon, GAME_MENU, MatchMenu } from "../components/MatchMenu.tsx";
import { exitFor } from "../match-exit.ts";
import { TokenBox } from "../components/TokenBox.tsx";
import { useGameRank, useGameXp } from "../components/XpResult.tsx";
import { EndHeadline, EndDuo, EndRewards, type EndTone } from "../components/EndScreen.tsx";
import { partsOf } from "../boss-side.ts";
import { NO_RESULT_LINE } from "./Recluse2.tsx";
import { CrowdPodium } from "../components/Podium.tsx";
import { phase2Headline } from "../recluse-phase2.ts";
import { useTutorialOpen } from "../tutorial/open.ts";
import { TowerResult, TowerTickets, useTowerEnd } from "./TowerResult.tsx";
import { Glyph } from "../components/Glyph.tsx";

/** An online match where one device's word stood alone (LobbyRecord.unvouched: nobody could check a host's scores or the boss's move). */
const UNVOUCHED_LINE: Key = "results.unvouched";
/** An online match where no device could score a round or a job (LobbyRecord.unvouched by nobody scoring: every pick the same). */
const UNSCORED_LINE: Key = "results.unscored";
/**
 * A public match where a job this player's device judged went unchecked by our engine server (LobbyRecord.unaudited: its day's checks
 * spent, or it was down): theirs alone pays as a solo game.
 */
const UNAUDITED_LINE: Key = "results.unaudited";
/** A 50 v 50 you played in a party of friends (CROWD_PARTY.ranked off): why yours didn't count, in place of the unranked line. */
const PARTIED_LINE: Key = "results.partied";

export function ResultsScreen({ match, placement, winner, onAgain, asking, onHome, homeTo, homeText = t(homeTo === "dungeon" ? "results.backToDungeon" : homeTo === "town" ? "results.backToTown" : "results.home"), pair, practice = false }: { match: GameView; placement: number; winner: string; /** None: no Play again, its leaving button alone (a dungeon fight, Eric, Dec 19). */ onAgain?: () => void; /** Play again was tapped, the next game being asked for: its button greyed. */ asking?: boolean; onHome: () => void; /** Where its leaving button goes, if not home: "Back to town" after a boss challenged in the town. */ homeTo?: "dungeon" | "town"; /** That button's words, a screen's own. */ homeText?: string; /** A two-board match: its own line in place of the boss's, and both bosses (TwoBoards.tsx). */ pair?: { line: string; names: readonly string[] }; /** The tutorial's made-up match (sceneGame): its whole page for a guest too, its rank's row whatever your account has. */ practice?: boolean }) {
  const played = match.moves.filter((m) => m.move !== null);
  const [review, setReview] = useState(false);
  // (A tutorial's made-up match: it drops no token.)
  const tutorial = !!useTutorialOpen();
  // XP (Nov 9): an online game's by its lobby code, as its room writes it; a solo game's with its result (App.tsx).
  const xpAsk = match.serverPaced ? { code: (match as { code?: string }).code ?? null } : { solo: true };
  const xp = useGameXp(match, xpAsk);
  // (A 50 v 50's rank, asked with its XP: R2, Dec 5.)
  const rank = useGameRank(match, xpAsk);
  // (The 50 v 50's rank row on the end page (Eric, Dec 13: mockup B on every end page): decided as the page first draws, so the plate keeps
  // its size: an online 50 v 50 that counts for the rank (its own rule, which the lobby says: any number of people, Dec 30), signed in.)
  const fifty = isCrowdFifty(match) && !!match.serverPaced;
  const fiftyCounts = fifty && !!match.modeRanked && !match.unvouched && !match.unaudited && !match.partied;
  const [rankRow] = useState(() => practice || (fiftyCounts && !!yourModeRank("crowd")));
  // A computer has the side bar (its Settings); a boss battle's gear is left out there (Eric, round 2).
  const sidebar = useMedia(GAME_MENU);
  // Out at a cut (Crowd): the breakdown measures you against the line you missed.
  const elim = elimination.current;
  // (Best and worst from the judged moves only, the ones the stage table averages: one story on the page, Dec 17.)
  const judgedMoves = played.filter((m) => m.loss !== null);
  const best = [...judgedMoves].sort((a, b) => b.roundScore - a.roundScore)[0];
  const worst = [...judgedMoves].sort((a, b) => a.roundScore - b.roundScore)[0];
  const standings = match.standings();
  const team = myTeam(match);
  const gameWinner = match.phase.kind === "results" ? match.phase.gameWinner : undefined;
  const bossResult = match.phase.kind === "results" ? match.phase.bossResult : undefined;
  // (The bullet clock ran out: the Hidden Boss won on time.)
  const onTime = match.phase.kind === "results" && !!match.phase.timeout;
  // (Chub & Chirp's Carrot Patch: they pulled their fifth carrot.)
  const byCarrots = match.phase.kind === "results" && !!match.phase.carrots;
  // (Hollow in Boss alone: the last of your ten bulbs went out.)
  const byBlackout = match.phase.kind === "results" && !!match.phase.blackout;
  // (The Hidden Boss's phase 2: how many of the four boards were won; or no result, his move never came from the engine server.)
  const simul = match.phase.kind === "results" ? match.phase.simul : undefined;
  // (`board`: you played one of its boards, nothing counts for or against you; `watched`: a Crowd final's others, your place stands.)
  const noResult = match.phase.kind === "results" ? match.phase.noResult : undefined;
  // Boss battle: those still standing at the end share the result (a raid's whole crowd fought; the Crowd's, its
  // finalists: crowdFinalists, the top 4).
  const survived = !!match.boss && !match.boss.kills.some((k) => match.isYou(k.id)) && (match.boss.raid || placement <= crowdFinalists("boss"));
  const me = standings.find((s) => s.isYou);
  const scariest = standings
    .filter((s) => s.rating !== null)
    .sort((a, b) => b.rating! - a.rating!)
    .slice(0, 3);
  // A boss battle is won or lost against the boss: your place is only your rank in the crowd. (Alone, you're always
  // "1st of 1", which used to read "You won the match!" right above "The Iron Bishop won.")
  const alone = bossEndAlone(match);
  // You left before the end: you resigned (a loss), or you were already out (your place stood; no winner yet).
  const left = match.phase.kind === "results" ? match.phase.left : undefined;
  // (Crowd 50 v 50's removal for being away counts as resigning: CrowdMisses.)
  const afk = left?.how === "afk";
  const resigned = left?.how === "resigned" || afk;
  // (Cut, then "Skip to your result": Play again comes up right where that button was, so a second tap on it presses nothing. Dec 31.)
  const tapReady = useTapReady();
  const held = left?.how === "out" && !tapReady;
  // (The Hidden Boss's phase 2 where everyone played a board, his room's fight: the headline is the boards' verdict, your place
  // under it. QA #12, Nov 14: "4th of 4" over "You beat the Hidden Boss on all 4 boards!".)
  const p2Head = match.phase.kind === "results" && !left ? phase2Headline(match.phase, match.totalPlayers) : null;
  // (And its review: the board you played, not phase 1's moves. None if you watched it, or left your board.)
  const simulBoard = match.phase.kind === "results" ? match.phase.simulBoard : undefined;
  // (The 50 v 50 rework's podium, once the game is over and you were still with it: not after you left.)
  const podium = match.phase.kind === "results" && !match.phase.left ? match.phase.podium : undefined;
  const topName = (() => {
    const w = standings.find((s) => s.placement === 1);
    return w ? <PlayerName name={winner} uid={w.uid} bot={w.isBot} /> : winner;
  })();
  // (A Battle Tower floor: its line in the headline, its button under the rewards.)
  const tower = useTowerEnd(match);
  // (The rewards' sequence has run: a won floor's tickets fly then, after the XP bar has filled, never with it (Eric, Dec 7).)
  const [rewarded, setRewarded] = useState(false);
  const boss = bossResult && match.boss ? match.boss : null;
  // (Cut before the end of a 50 v 50: the result leads with where you went out, "Out at move 14" and "82nd of 100"; "Defeat" is for a
  // team that lost with you still in. Dec 3, the first-hour review. Gone before the game was over, no podium, too: Dec 23.)
  const outAt = (podium ? me?.outAtMove : left?.outAt) ?? null;
  // The end screen's headline (Eric, Nov 20): "Victory!" / "Defeat" and the match's line under it.
  const tone: EndTone = tower
    ? tower.tone
    : outAt !== null
      ? "draw"
      : resigned
      ? "loss"
      : bossResult
        ? bossResult === "crowd" ? "win" : bossResult === "boss" ? "loss" : "draw"
        : team
          ? gameWinner === team ? "win" : gameWinner ? "loss" : "draw"
          : placement === 1 ? "win" : "draw";
  // (A tower floor resigned is a floor lost: "Defeat", its line says so; Eric, Nov 20. A party's plays on without you: "You resigned".)
  const titled = () => tower?.title
    ? t("tower.climbOver")
    : outAt !== null
    ? t("results.outAtMove", { n: outAt })
    : afk
    ? t("results.removedAway")
    : resigned && !(tower && bossResult)
      ? t("results.youResigned")
      : bossResult || (team && !left)
        ? t(tone === "win" ? "results.victory" : tone === "loss" ? "results.defeat" : "results.draw")
        : t("results.placeOf", { place: nth(placement), of: match.totalPlayers });
  const title = titled();
  const name = boss ? bossIn(boss.name, true) : "";
  const lined = () => tower
    ? tower.line
    : pair
    ? pair.line
    : boss
      ? noResult
        ? t("results.noResult")
        : simul
          ? t("results.boardsWon", { n: simul.won, of: simul.of })
          : bossResult === "crowd"
            ? t("results.bossDefeated", { boss: name })
            : bossResult === "boss"
              ? t("results.bossWins", { boss: name })
              : t("results.bossDraw", { boss: bossIn(boss.name) })
      : bossResult
        ? ""
        : left && outAt === null
        ? ""
        : team
          ? t("results.placeOf", { place: nth(placement), of: match.totalPlayers })
          : placement === 1
            ? t("results.youWon")
            : "";
  /** The line under the headline as plain words (its row in English: `enRows`). */
  const subWords = () => {
    const of = match.totalPlayers;
    const inCrowd = p2Head || bossResult;
    if (placement === 1) return inCrowd ? t("results.bestInCrowd", { of }) : t("results.youWon");
    return inCrowd ? t("results.placeInCrowd", { name: winner, place: nth(placement), of }) : t("results.nameWon", { name: winner });
  };
  const leftWords = () =>
    !left
      ? ""
      : resigned
        ? [afk && t("results.missedMoves", { n: left.misses ?? 0 }), t("results.outInPlace", { place: nth(placement), of: match.totalPlayers }), afk && match.serverPaced && t(left.bot ? "results.botPlays" : "results.goesOn")].filter(Boolean).join(" ")
        : "";
  // (A boss battle's line under the bosses: only what the headline doesn't say (Eric, Nov 20: no "You beat X"): his win's way (on
  // time, the carrots, the bulbs), the Hidden Boss's boards, no result.)
  const bossWords = !boss || pair
    ? null
    : noResult
      ? `${NO_RESULT_LINE} ${t(noResult === "board" ? "results.nothingCounts" : "results.placeStands")}`
      : simul
        ? simul.won === simul.of
          ? t("results.beatOnAll", { boss: bossIn(boss.name), of: simul.of })
          : t("results.wonSome", { boss: bossIn(boss.name, true), n: simul.won, of: simul.of })
        : bossResult === "boss" && (onTime || byCarrots || byBlackout)
          ? t(onTime ? "results.bossWonTime" : byCarrots ? "results.bossWonCarrots" : "results.bossWonBulbs", { boss: bossIn(boss.name, true) })
          : null;
  // (The middle of the rewards: a tower floor's bosses 1-2-1 and your pawn; another boss battle's boss and your pawn (ResultDuo); the
  // 50 v 50's podium; Classic's trophy.)
  const middle = (hopAt: number) =>
    boss ? (
      match.tower || match.towerParty ? (
        <EndDuo names={partsOf(boss).map((b) => b.name)} result={tone} hopAt={hopAt} side={boss.crowdSide} />
      ) : pair ? (
        <EndDuo names={pair.names} result={tone} hopAt={hopAt} side={boss.crowdSide} />
      ) : (
        // (Your champion's finisher: a fight of your own, not a raid's or a lesson's.)
        <ResultDuo match={match} result={bossResult!} hopAt={hopAt} finisher={bossAlone(match) && !practice && !tutorial} />
      )
    ) : podium ? (
      <CrowdPodium match={match} titles={podium} gameWinner={gameWinner} onAgain={onAgain} asking={asking} />
    ) : (
      <div class={`trophy${resigned ? " resigned" : ""}`} aria-hidden="true">
        {resigned ? <FlagIcon size={56} /> : <Glyph id={placement === 1 ? "trophy" : placement <= 4 ? "medal" : "pawn"} />}
      </div>
    );
  // (A boss battle's review beside the result on a computer, when there's a move of yours to show; without one the result's column is
  // the page's, centered: never a half-empty page, Nov 25.)
  const hasReview = !!bossResult && (!!simulBoard || played.some((m) => m.bestMove));
  // (The 50 v 50's stage table: its rows, or one line when nothing was judged, never an empty table.)
  // (After a resign the server's word never comes: the table is read from your own judged moves then, lossRows.)
  const rows = bossResult ? [] : lossRows(match);
  const rowsEn = asEnglish(() => (bossResult ? [] : lossRows(match)));
  // (Either moves were judged or they weren't: no best move, no "move by move" under "No moves judged this game.", Dec 17.)
  const judged = rows.length > 0;
  // A guest where sign-in is set up (Eric, Dec 14: "the end game screen should just be completely wiped and just be like nothing here,
  // sign in to view"): none of the result, standings, rewards or review, one line and the ways in where they were, and the screen's own
  // buttons where they always are. Signing up or in leaves the match first.
  if (limitedGuest() && !practice)
    return (
      <div class="screen results mm-screen es-no-review es-screen results-wiped">
        <div class="results-top">
          <div class="mm-corner">
            <MatchMenu exit={exitFor(match)} />
          </div>
          <div class="results-guest">
            <p class="results-guest-line">{fromServer(GUEST_LINES.results)}</p>
            <FdButton
              primary
              onClick={() => {
                onHome();
                goSignUp(true);
              }}
            >
              {t("results.signUp")}
            </FdButton>
            <FdButton
              onClick={() => {
                onHome();
                goSignUp(false);
              }}
            >
              {t("results.signIn")}
            </FdButton>
          </div>
          <div class="actions">
            <button type="button" class={`btn ${onAgain ? "btn-secondary" : "btn-primary"}`} style={{ whiteSpace: "nowrap" }} onClick={onHome}>
              {homeText}
            </button>
            {onAgain && (
              <button type="button" class="btn btn-primary" style={{ whiteSpace: "nowrap" }} disabled={asking} onClick={onAgain}>
                {t("results.playAgain")}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  const actions = (
    <div class="actions">
      {/* (Its words on one line: "Back to town" after a boss challenged in the town.) */}
      <button type="button" class={`btn ${onAgain ? "btn-secondary" : "btn-primary"}`} style={{ whiteSpace: "nowrap" }} aria-disabled={held} onClick={() => held || onHome()}>
        {homeText}
      </button>
      {/* (A boss battle's two buttons on one line, as Home's: the review's narrower column wrapped "Play again".) */}
      {/* (The 50 v 50's podium has its own, gold, above the table of everyone: Dec 3. Home stays here.) */}
      {!podium && onAgain && (
        <button type="button" class="btn btn-primary" style={bossResult ? { whiteSpace: "nowrap" } : undefined} disabled={asking} aria-disabled={held} onClick={() => held || onAgain()}>
          {t("results.playAgain")}
        </button>
      )}
    </div>
  );
  const overChat = !!bossResult && !!chatOf(match);
  // Whether it counted, in words: a 50 v 50 by its rank's rule (the row above it shows what it moved), a raid and Classic by the older
  // rating's (RANKING in settings.ts).
  const counted = (
    <>
      {/* (A boss battle's solo note: it says nothing of ranking, Eric, Nov 8; a lobby's line stays, but for a lobby of one seat, Santa's, and a tower party's floor: no floor counts for it, Dec 24; nor two or more real people against a boss (bossTogether), nor the Hidden Boss's fight from his room, Dec 30.) */}
      {/* (One device's word stood alone somewhere in it: why it pays as a solo game, in place of the unranked line.) */}
      {(match.unvouched || match.unaudited) && noResult !== "board" && <p class="results-unranked">{t(match.unvouched ? (match.unscored ? UNSCORED_LINE : UNVOUCHED_LINE) : UNAUDITED_LINE)}</p>}
      {(fifty ? !fiftyCounts : match.ranked === false) && !match.unvouched && !match.unaudited && noResult !== "board" && (match.serverPaced || !bossResult) && !tower && !bossTogether(match) && !match.hiddenRoom && !oneSeat(match) && (
        <p class="results-unranked">
          {match.partied
            ? t(PARTIED_LINE)
            : fifty
              ? t("results.unrankedRank")
              : match.serverPaced
              ? t("results.unrankedFew", { n: rankedMinHumans(match.settings.lobbySize) })
              : t("results.unrankedSolo")}
        </p>
      )}
    </>
  );
  // (A Battle Tower floor: its own button, Back to the tower, with the climb's summary once it's over.)
  const bossActions = tower ? <TowerResult end={tower} onBack={onHome} /> : actions;
  return (
    <div class={`screen results mm-screen${bossResult ? ` boss-results${hasReview ? "" : " es-no-review"}` : ""}${overChat ? " es-over-chat" : ""} es-screen`}>
      {/* (The top part: a box of its own only on a computer, where a boss battle's review sits beside it.) */}
      <div class="results-top">
        {!(bossResult && sidebar) && (
          <div class="mm-corner">
            <MatchMenu exit={exitFor(match)} />
          </div>
        )}
        <EndHeadline title={title} en={asEnglish(titled)} line={lined()} lineEn={tower ? tower.lineEn : asEnglish(lined)} tone={tone} />
        {left ? (
          // (Your place when you left; the match went on without you, or, solo, stopped there. A party's tower floor has no places.)
          !alone && resigned && !tower && (
            <p class="muted left-line" data-en-rows={enRows(leftWords)}>
              <span>{leftWords()}</span>
            </p>
          )
        ) : (
          !alone &&
          !podium && (
            <p class="muted es-sub" data-en-rows={enRows(subWords)}>
              <span>
                {p2Head || bossResult ? (
                  placement === 1 ? (
                    t("results.bestInCrowd", { of: match.totalPlayers })
                  ) : (
                    <>{rich("results.placeInCrowd", { name: topName }, { place: nth(placement), of: match.totalPlayers })}</>
                  )
                ) : placement === 1 ? (
                  t("results.youWon")
                ) : (
                  <>{rich("results.nameWon", { name: topName })}</>
                )}
              </span>
            </p>
          )
        )}
        {/* The rewards (Eric, Nov 20): XP EARNED counting up and lobbing into its bar, the screen's middle, the bar, the quests. */}
        <EndRewards xp={xp} game={xpAsk.code} rp={rankRow ? { change: modeRankChange(rank), now: rank?.rank ?? yourModeRank("crowd")?.rank ?? null, limited: rank?.limited } : undefined} middle={middle} onDone={() => setRewarded(true)} xpOver={tower?.stack ? <TowerTickets end={tower} go={rewarded} /> : undefined} />
        {/* (Right under the rewards, as on Squads' end page, above the chat, the tables and the boards: they were up to 1,240 px down on a
            640 px phone, Dec 21. A boss battle's are at its column's foot: it has none of those, but for an online raid's chat, below.) */}
        {!bossResult && bossActions}
        {bossWords && <p class={`team-result ${noResult ? "" : bossResult === "crowd" ? "good" : bossResult === "boss" ? "bad" : ""}`}>{bossWords}</p>}
        {/* What he saved you from: the blunder, the boss's reply, the best move, your chances (tap to open). */}
        {bossResult && match.boss?.lastStand?.fen && <LastStandCard stand={match.boss.lastStand} side={match.boss.crowdSide} />}
        {/* (Match challenges, Dec 18: each one done or not, and the pieces they earned.) */}
        {bossResult && match.challenges?.result && <ChallengeResultCard list={match.challenges.list} result={match.challenges.result} />}
        {/* Removed for being away: a loss on your record (resigning, the confirm has just said so; a boss battle says nothing of the record: its
            counts just move, Eric, Nov 7). */}
        {afk && !bossResult && <p class="team-result bad">{t("results.countsLoss")}</p>}
        {/* (Out at a cut, the headline is where you went out, so this says how the game ended: with you still in, the headline does.) */}
        {team && !bossResult && !left && !practice && outAt !== null && (
          <p class={`team-result ${gameWinner === team ? "good" : gameWinner ? "bad" : ""}`}>
            {gameWinner === team
              ? t(team === "w" ? "results.whiteWonGame" : "results.blackWonGame")
              : gameWinner
                ? t(team === "w" ? "results.whiteLostGame" : "results.blackLostGame")
                : t("results.gameDrawn")}
          </p>
        )}
        {(!overChat || sidebar) && counted}
        {/* (An online raid's buttons, above its chat: under it they were past a computer window's bottom, Dec 22. A tower party's too, Dec 24.) */}
        {overChat && bossActions}
        {/* (On a phone that line stands under them, so both are on the screen with every reward: end-screen.css, `.es-over-chat`.) */}
        {overChat && !sidebar && counted}
        {/* Online: quick chat, for the GGs. */}
        <ChatSection match={match} />
        {/* (Boss alone: you'd be the whole list. A boss battle's has no ratings: they count every move, so yours would differ from the
            review's Est. rating.) */}
        {scariest.length > 0 && !alone && (
          <div class="scariest">
            <h2 class="small muted"><Fit k="results.dangerous" /></h2>
            <ol>
              {scariest.map((s) => (
                <li key={s.id} class={s.isYou ? "you" : ""}>
                  <PlayerName name={s.name} uid={s.uid} you={s.isYou} bot={s.isBot} />
                  {!match.boss && <strong>{s.rating}</strong>}
                </li>
              ))}
            </ol>
          </div>
        )}
        {/* (A boss battle has the review below instead: no stage table, no best and worst boards.) */}
        {!bossResult && (
          <>
            {rows.length > 0 ? (
              <>
                <table class="stage-table">
                  <thead>
                    <tr>
                      <th><span class="fit-own"><Fit k="results.stage" hold /></span></th>
                      <th><span class="fit-own"><Fit k="results.averageLoss" hold /></span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={r.label}>
                        <td><span class="fit-own"><FitWords words={r.label} en={rowsEn[i]!.label} hold /></span></td>
                        <td><span class="fit-own"><Fit k="results.pts" vars={{ n: dec(r.avg) }} hold /></span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p class="muted small">{t("results.lowerBetter")}</p>
              </>
            ) : (
              <p class="muted small" data-testid="no-judged">{t("results.noJudged")}</p>
            )}
            {/* (Only with a move to show: an empty box still took a gap, Nov 25, round 2c.) */}
            {judged && best && <div class="best-worst">
              {best && (
                <div>
                  <h2>{t("results.bestMove")}</h2>
                  <MiniBoard fen={applyMove(best.fen, best.move!)} lastMove={best.move} orientation={best.fen.split(" ")[1] === "w" ? "white" : "black"} />
                  <p>
                    {best.san}: {best.roundScore >= 0 ? "+" : ""}
                    {dec(best.roundScore)}
                  </p>
                </div>
              )}
              {worst && worst !== best && (
                <div>
                  <h2>{t("results.worstMove")}</h2>
                  <MiniBoard fen={applyMove(worst.fen, worst.move!)} lastMove={worst.move} orientation={worst.fen.split(" ")[1] === "w" ? "white" : "black"} />
                  <p>
                    {worst.san}: {dec(worst.roundScore)}
                  </p>
                </div>
              )}
            </div>}
            {judged && played.some((m) => m.bestMove) && (
              <button type="button" class="btn btn-secondary btn-wide" onClick={() => setReview(true)}>
                {t(elim ? "results.whyOut" : "results.moveByMove")}
              </button>
            )}
            {review && <Breakdown moves={match.moves} you={elim?.you} line={elim?.line} placement={elim ? placement : null} lastCut={elim?.lastCut} onClose={() => setReview(false)} dp={scoreDp(match.settings)} />}
          </>
        )}
        {bossResult && !overChat && bossActions}
      </div>
      {/* A boss battle's review: every move, on the page (the first costly move's board open), no tap needed (Eric's brief). */}
      {hasReview && (
        <div class="results-review">
          {simulBoard ? <BoardReview board={simulBoard} /> : <Breakdown inline moves={match.moves} dp={scoreDp(match.settings)} solo={!match.serverPaced} estRating={openRating(match.moves, me?.rating ?? null)} board={match.boss?.board} />}
        </div>
      )}
      {/* A boss battle that dropped you a token: its box, over the screen (Eric, Nov 2). */}
      {match.settings.raid && !tutorial && <TokenBox match={match} />}
    </div>
  );
}
