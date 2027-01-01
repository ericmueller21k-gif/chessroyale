import type { ComponentChildren } from "preact";
import { PageLoading } from "../components/PageLoading.tsx";
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { SQUADS, SQUADS_LOBBY } from "@chessroyale/core";
import { squadsVotes, type NetSquadsLobby, type SquadsPlacement } from "@chessroyale/chess/squads";
import { BackButton, DressedPawn } from "../components/FrontDoor.tsx";
import { MuteButton } from "../components/MuteButton.tsx";
import { Bracket, Member, SquadTag, StandingsPanel, StandingsStrip, useNow } from "../components/SquadsParts.tsx";
import { account } from "../account.ts";
import { pawnLook } from "../looks.ts";
import type { SquadsClient } from "../squads.ts";
import { asEnglish, inEnglish, t, told, type Key } from "../i18n/index.ts";
import { rich } from "../i18n/rich.ts";
import { placementText, roundName, squadColour, squadName, standingsOrder, waitingOrder } from "../squads-view.ts";
import { reconnecting, type VoteView } from "../game.ts";
import { VoteScreen, type VoteHost, type VotePlayer } from "./Vote.tsx";
import { useQueueExit } from "./Queue.tsx";
import { SquadsMatchScreen } from "./SquadsMatch.tsx";
import { TokenBreakdown } from "../components/SquadsBlocks.tsx";
import { MercenaryShop } from "../components/MercenaryShop.tsx";
import { useMedia } from "../components/QuickChat.tsx";
import { SQ_SIDE } from "../components/SquadsParts.tsx";
import { COMPUTER_LAYOUT, CROWD_FRAME, FlagIcon, GAME_MENU, MatchMenu, type MatchExit } from "../components/MatchMenu.tsx";
import { BoardFoot } from "../board-foot.ts";
import { ReplayButton } from "../components/MoveReplay.tsx";
import { useGameRank, useGameXp } from "../components/XpResult.tsx";
import { markXpFilled } from "../xp.ts";
import { modeRankChange, modeRankLine, squadsOthersReal, yourModeRank } from "../ranked.ts";
import { EndHeadline, EndRewards } from "../components/EndScreen.tsx";
import { XP_NONE_LINES } from "@chessroyale/core";

/**
 * Squads' screens (docs/areas/squads.md, "The screens"), by the lobby's phase: the waiting room (the queue's seats, 32 of
 * them in 8 squads), the pre-game votes (the vote board Crowd uses), then the bracket: your match (SquadsMatch.tsx), or
 * watching (knocked out, or through and waiting), and the results. Every squad's standing and team clock are always on
 * screen: a side panel on a computer, a strip on a phone.
 */

export { squadsExit, squadsWaiting, type SquadsActions } from "./squads-exit.ts";
import { squadsExit, type SquadsActions } from "./squads-exit.ts";

/**
 * You resigned: what went on your record, and where to go next (the lobby goes on without you). Every end screen's rules (Eric, Nov 25;
 * end-screen.css): the headline, its line, the flag, the buttons stacked (the next game on top), one gap between them, a block centered
 * in the page.
 */
function SquadsResigned({ client, actions }: { client: SquadsClient; actions: SquadsActions }) {
  const r = client.resigned;
  const sq = client.mySquad;
  const test = !!client.lobby?.test;
  const bot = sq ? ` ${t("squads.botSeat", { squad: squadName(sq.id) })}` : "";
  // (Nothing moves when the server's answer comes, about a second in (the playtest's item 15, Dec 17: the buttons moved 13 to 16 px): the
  // record's line holds its room from the first frame, the longest it can be, under "Leaving the lobby…", and "It counts as a loss." is
  // there hidden until it applies.)
  const record = (x: { placement: SquadsPlacement; players: number }) => (test ? "Test lobby: nothing goes on your record." : t("squads.onRecord", { place: placementText(x.placement), n: x.players }));
  return (
    <div class="screen results sq-results sq-resigned es-screen">
      <EndHeadline title={t("squads.youResigned")} en={inEnglish("squads.youResigned")} line="" tone="loss" />
      <p class="muted left-line sq-resigned-line">
        <span class={r ? undefined : "sq-hold"}>
          {record(r ?? { placement: 5, players: SQUADS.squadCount })}
          {bot}
        </span>
        {!r && (
          <span>
            {t("squads.leavingLobby")}
            {bot}
          </span>
        )}
      </p>
      <div class="trophy resigned" aria-hidden="true">
        <FlagIcon size={56} />
      </div>
      {!test && <p class={`team-result bad${r ? "" : " sq-hold"}`}>{t("squads.countsLoss")}</p>}
      {/* (Stacked, Play again's place on top: `.es-screen .actions` lays them out bottom-up.) */}
      <div class="actions">
        <button type="button" class="btn btn-secondary" onClick={actions.onHome}>
          {t("squads.home")}
        </button>
        <button type="button" class="btn btn-primary" disabled={actions.asking} onClick={actions.onAgain}>
          {t(actions.party ? "squads.backToParty" : "squads.queueAgain")}
        </button>
      </div>
    </div>
  );
}

/** The squads before they form: eight of them, every seat empty (the waiting room's box keeps their size from the start). */
const EMPTY_SQUADS: { id: number; seats: (string | null)[] }[] = Array.from({ length: SQUADS.squadCount }, (_, id) => ({ id, seats: Array<string | null>(SQUADS.squadSize).fill(null) }));

export function SquadsQueue({ client, onCancel, onAway }: { client: SquadsClient; onCancel: () => void; onAway?: () => void }) {
  const now = useNow(250);
  const lobby = client.lobby;
  const size = lobby?.seats ?? SQUADS.squadCount * SQUADS.squadSize;
  const people = lobby?.players.filter((p) => !p.isBot) ?? [];
  const filled = !!lobby?.filledAt;
  const left = lobby?.fillAt ? Math.max(0, Math.ceil((lobby.fillAt - now) / 1000)) : null;
  const test = lobby?.test;
  const me = client.myId;
  const myParty = client.me?.partyId ?? null;
  const line = filled
    ? t("squads.formed")
    : test
      ? `Test lobby · starts at ${roundName(test.start)} · bots fill in ${left ?? "…"} s`
      : t("squads.findingPlayers", { s: left ?? "…" });
  const myLook = account().profile?.locker?.look;
  // (Exit with "Keep me in the queue": Queue.tsx's, the same as 50 v 50's.)
  const exit = useQueueExit(onCancel, onAway, filled);
  // Before the fill: people in the order they joined (you first, then your party). After: the eight squads of four.
  const squads = lobby?.squads.length ? lobby.squads : null;
  const pawn = (id: string | null) => {
    if (!id) return <span class="fd-seat empty" />;
    const p = lobby!.players.find((x) => x.id === id)!;
    const you = id === me;
    const dress = you ? { look: myLook } : pawnLook({ id, name: p.name, isYou: false, isBot: p.isBot, look: client.looks.get(id) });
    return (
      <span key={id} class={`fd-seat pop${you ? " you" : ""}${p.isBot ? " bot" : ""}${!p.isBot && p.partyId === myParty && !you && myParty ? " friend" : ""}`} data-tut={you && squads ? "sq-seat" : undefined} title={you ? t("squads.you") : p.name}>
        <DressedPawn size="seat" look={dress.look} />
      </span>
    );
  };
  return (
    <div class="fd-page fd-queue sq-queue">
      <header class="fd-page-head">
        <BackButton onClick={exit.go} label={exit.label} />
        <h1 class="fd-queue-mode">{t("squads.queueTitle")}</h1>
        <span class="fd-queue-mute">
          <MuteButton />
        </span>
      </header>
      <div class="fd-queue-info">
        <div class="fd-queue-count" aria-live="polite">
          {/* (Its room is the total's digits, as the 50 v 50's: "/ 32" jumped right as the tenth player came in. Dec 22.) */}
          <span class="fd-count-n" style={{ minWidth: `${String(size).length}ch` }}>
            {filled ? size : people.length}
          </span>{" "}
          <span class="fd-count-of">/ {size}</span>
        </div>
        <div class={`fd-queue-line${client.reconnecting ? " link-down" : ""}`}>{client.reconnecting ? reconnecting() : line}</div>
        {(lobby?.players.filter((p) => !p.isBot && p.partyId === myParty).length ?? 0) > 1 && <div class="fd-queue-rank">{t("squads.partyTogether")}</div>}
      </div>
      <div class="fd-bar" aria-hidden="true">
        <i style={{ width: `${(100 * (filled ? size : people.length)) / size}%` }} />
      </div>
      <div class="fd-queue-panel">
        {/* (The seats and the squads share one box, each drawn in it all along and the other hidden, so the box is the larger of the two and
            nothing moves when the squads form: Eric's rule, nothing shifts. Before they form, the squads are eight empty ones.) */}
        <div class={`sq-room${squads ? " formed" : ""}`}>
          <div class="sq-squads-grid" data-tut="sq-squads" aria-hidden={squads ? undefined : "true"}>
            {(squads ?? EMPTY_SQUADS).map((sq) => (
              <div key={sq.id} class={`sq-squad-box${sq.seats.includes(me ?? "") ? " you" : ""}`} data-tut={sq.seats.includes(me ?? "") ? "sq-mine" : undefined} style={{ "--sq": squadColour(sq.id) }}>
                <SquadTag id={sq.id} you={sq.seats.includes(me ?? "")} />
                <div class="sq-squad-seats">{sq.seats.map((id, i) => (id ? pawn(id) : <span key={`e${i}`} class="fd-seat empty" />))}</div>
              </div>
            ))}
          </div>
          <div class="fd-seats sq-seats" role="img" aria-hidden={squads ? "true" : undefined} aria-label={t("squads.seatsFilled", { n: people.length, of: size })}>
            {Array.from({ length: size }, (_, i) => {
              const ordered = waitingOrder(people, me, myParty);
              const p = squads ? undefined : ordered[i];
              return p ? pawn(p.id) : <span key={`e${i}`} class="fd-seat empty" />;
            })}
          </div>
        </div>
        <div class="fd-queue-you">
          <DressedPawn size="card" look={myLook} own />
          <div>
            <div class="fd-you-title">{squads ? t("squads.youreInSquad", { squad: squadName(client.mySquad?.id) }) : t("squads.youreIn")}</div>
            <div class="fd-you-sub">{t("squads.bracketAbout")}</div>
          </div>
        </div>
      </div>
      {exit.row ?? (
        <button type="button" class="fd-btn fd-cancel" onClick={onCancel}>
          {t("squads.cancel")}
        </button>
      )}
    </div>
  );
}

/** The pre-game votes on Crowd's vote board: everyone's pawn on your side of an empty board, three zones, three cards. */
/** What comes after the last vote. */
const AFTER_VOTES: Key = "squads.bracketDrawn";

function SquadsVote({ client, vote, onLeave, exit }: { client: SquadsClient; vote: NonNullable<SquadsClient["vote"]>; onLeave: () => void; exit: MatchExit | null }) {
  const lobby = client.lobby!;
  // The votes this lobby holds (a test lobby whose mode is set has no Mode vote), each found by its id, never by its
  // place: so a vote always shows its own options, in their one fixed order.
  // (Mercenary is on offer in a test lobby only, as on the server; players see its card as "Coming soon".)
  const all = squadsVotes(undefined, !!lobby.test);
  const defs = vote.count < all.length ? all.filter((d) => d.id !== "mode") : all;
  const def = all.find((d) => d.id === vote.id) ?? defs[vote.index]!;
  const host: VoteHost = useMemo(
    () => ({
      // (Every pawn on one side: there are no teams here, only squads.)
      standings: (): VotePlayer[] => lobby.players.map((p) => ({ id: p.id, name: p.name, isYou: p.id === client.myId, isBot: p.isBot, team: "w", look: client.looks.get(p.id) })),
      isYou: (id) => id === client.myId,
      castVote: (option) => client.castVote(option),
      settings: { voteYouScale: 1.12 },
      reconnecting: client.reconnecting,
    }),
    [lobby, client.myId, client.reconnecting],
  );
  // (A computer's frame, Nov 26: the column under the cards is the lobby's votes, to the board's foot.)
  const framed = useMedia(CROWD_FRAME);
  const view: VoteView = { ...vote, votes: vote.votes.map((v) => ({ playerId: v.playerId, option: v.option, at: v.at, side: "w" as const, ...(v.joined ? { joined: true as const } : {}) })) };
  return (
    <VoteScreen
      match={host}
      vote={view}
      def={def}
      evalBar={false}
      chime={false}
      next={(i) => (i < defs.length ? told("squads", defs[i]!.title) : t(AFTER_VOTES))}
      extra={
        client.test ? (
          // (An icon, as the match's Next round (Dec 17): its words wrapped onto two lines and touched the replay button on a phone.)
          <button type="button" class="sq-next" onClick={() => client.nextRound()} aria-label="Skip votes" title="Skip votes (test)">
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M2.5 3.2v9.6l6-4.8zM8.5 3.2v9.6l6-4.8z" fill="currentColor" />
            </svg>
          </button>
        ) : undefined
      }
      frame
      below={
        <>
          <StandingsStrip client={client} onLeave={onLeave} exit={exit} />
          {framed && <VoteSteps titles={defs.map((d) => told("squads", d.title))} at={vote.index} end={t(AFTER_VOTES)} />}
        </>
      }
      menu={
        <>
          {/* Move replay's button by the gear, as in a match (Eric, Nov 5; its tips: the match's coach marks). */}
          <ReplayButton />
          <MatchMenu exit={exit} />
        </>
      }
    />
  );
}

/**
 * The lobby's votes, in order (a computer's frame, Nov 26: the vote's column under its cards, to the board's foot, Eric's column rule): the
 * ones done ticked, this one lit, then what comes after them.
 */
function VoteSteps({ titles, at, end }: { titles: string[]; at: number; end: string }) {
  return (
    <section class="sq-votes" aria-label={t("squads.theVotes")}>
      <ol class="sq-votes-list">
        {titles.map((title, i) => (
          <li key={title} class={i < at ? "done" : i === at ? "on" : ""}>
            <i aria-hidden="true">{i < at ? "✓" : i + 1}</i>
            {title}
          </li>
        ))}
        <li class="end">
          <i aria-hidden="true">→</i>
          {end}
        </li>
      </ol>
    </section>
  );
}

/** Why a placement that pays crates had none (the outside review of Nov 10): the day's paying lobbies used (SQUADS_LOBBY.rewardsPerDay). */
const NO_REWARD: Record<"daily", Key> = { daily: "squads.noCratesToday" };
export const noReward = (why: "daily"): string => t(NO_REWARD[why], { n: SQUADS_LOBBY.rewardsPerDay });

/**
 * Your placement's reward words: its crates, or why there were none (`underHalf`: its crates and its coins alike). Its coins are the coin strip's, under the XP box (Nov 25: coins
 * show in one place; PR 2's "+65 coins" here is gone).
 */
export function squadsRewardLine(p: { crates: number; why?: "daily"; underHalf?: true }, test: boolean): string {
  if (test) return "Test lobby: no rewards.";
  if (p.underHalf) return t("squads.noCratesHalf");
  return p.why ? noReward(p.why) : p.crates ? t("squads.gotCrates", { n: p.crates }) : "";
}

/**
 * Your squad is out: where it placed, your reward, and what next: watch the rest of the bracket, or queue again.
 */
function OutCard({ client, actions, onSpectate }: { client: SquadsClient; actions: SquadsActions; onSpectate: () => void }) {
  const p = client.placed!;
  const reward = squadsRewardLine(p, !!client.lobby?.test);
  return (
    <div class="fd-sheet-scrim sq-out-scrim">
    <div class="fd-sheet sq-out" role="dialog" aria-modal="true" aria-label={t("squads.knockedOut")}>
      <div class="sq-card-title">{t("squads.knockedOut")} · <span class="fd-nowrap">{placementText(p.placement)}</span></div>
      {/* (Your place is the title's, said once. Known from the first frame, so nothing under it moves.) */}
      {reward && <p class="muted small">{reward}</p>}
      <SquadsRank client={client} />
      <SquadsXp client={client} />
      <div class="sq-card-actions">
        <button type="button" class="fd-btn" onClick={onSpectate}>
          {t("squads.watchBracket")}
        </button>
        <button type="button" class="fd-btn primary" disabled={actions.asking} onClick={actions.onAgain}>
          {t(actions.party ? "squads.backToParty" : "squads.queueAgain")}
        </button>
      </div>
    </div>
    </div>
  );
}

/**
 * Your XP from this lobby (Nov 9), once your squad's place is decided: the same box as every result screen, asked for by the lobby's
 * code (its room writes it with your result). A test lobby records nothing: "No XP: test game."
 */
function SquadsXp({ client, middle }: { client: SquadsClient; middle?: () => ComponentChildren }) {
  const test = !!client.lobby?.test;
  const ask = { code: test ? null : client.code };
  const xp = useGameXp(client.placed ?? client, ask);
  if (xp && client.backAtEnd) markXpFilled(xp);
  // (Your Squads rank's row (Eric, Dec 13: mockup B on every end page), decided as the card first draws so the plate keeps its size: a real
  // lobby, signed in. A rank still waiting on the other squads shows still, and stays still when it comes after the bars have run: it never
  // counts late. SquadsRank's line says what changed.)
  const rank = useGameRank(client.placed ?? client, ask);
  const [row] = useState(() => !test && !!yourModeRank("squads"));
  const waited = useRef(client.backAtEnd);
  if (rank?.waiting) waited.current = true;
  const rp = row ? { change: waited.current ? null : modeRankChange(rank), now: rank?.rank ?? yourModeRank("squads")?.rank ?? null } : undefined;
  // (The end screen's rewards (Nov 20): the same grant on the knocked-out card and then the results plays once: the second shows its end.)
  // (Here "removed" is only ever a bot in your seat as your squad's place was decided: server squads-lobby.ts, `replacedByBot`.)
  return <EndRewards xp={xp} game={ask.code} rp={rp} none={test ? XP_NONE_LINES.test : undefined} left={t("results.xpBotSeat")} middle={middle} />;
}

/**
 * Your Squads rank from this lobby (R2, Dec 5), one line under your squad's place on the knocked-out card and the results: "Gold II – 45
 * (+18)", "Placement 2/3", "No rank change: only bot squads"; while the other squads are still being placed, "Rank updates when every
 * squad is placed". The line is there from the first frame ("Updating your rank…"), so nothing moves.
 */
function SquadsRank({ client }: { client: SquadsClient }) {
  const test = !!client.lobby?.test;
  const rank = useGameRank(client.placed ?? client, { code: test ? null : client.code });
  const mine = client.mySquad?.id ?? client.placed?.squadId;
  const lobby = client.lobby;
  const othersReal = squadsOthersReal(lobby, mine);
  const tier = rank && !rank.waiting && rank.counted && !rank.rank.placement ? rank.rank.color : undefined;
  return (
    <p class={`sq-rank-line${rank === undefined || rank?.waiting ? " wait" : ""}`} data-testid="sq-rank" style={tier ? { "--tier": tier } : undefined}>
      {modeRankLine(rank, othersReal)}
    </p>
  );
}

/** Your squad's finished Pairs match's same-move tokens, every use and the judge's verdict (the post-match breakdown). */
function MyTokens({ client }: { client: SquadsClient }) {
  const sq = client.mySquad;
  const m = sq ? [...client.matches.values()].find((x) => x.format === "pairs" && x.state === "over" && x.sides.some((s) => s.squadId === sq.id)) : undefined;
  if (!m || !m.tokenLog.length) return null;
  return <TokenBreakdown log={m.tokenLog} sides={m.sides} mine={m.sides.findIndex((s) => s.squadId === sq!.id)} />;
}

/**
 * How far the board's middle is from the window's, on the arena as `--sq-off`: the shop and the knocked-out card stand on the board's middle
 * (styles.css). Beside the side menu and the columns that's not the window's; under 900 px wide it's 0. Measured after every render, and as the
 * window or the board changes size.
 */
function useBoardOff() {
  const seen = useRef<{ ro: ResizeObserver; board: Element | null } | null>(null);
  useLayoutEffect(() => {
    const arena = document.querySelector<HTMLElement>(".sq-arena");
    if (!arena) return;
    const board = () => arena.querySelector(".board-area .board-row > .board-wrap");
    const measure = () => {
      // (Narrower, the board is in the middle: no box read there, so a phone never lays out early for it.)
      const b = innerWidth < 900 ? undefined : board()?.getBoundingClientRect();
      const off = b ? Math.round(b.left + b.width / 2 - document.documentElement.clientWidth / 2) : 0;
      const v = `${off}px`;
      if (arena.style.getPropertyValue("--sq-off") !== v) arena.style.setProperty("--sq-off", v);
    };
    seen.current ??= { ro: new ResizeObserver(measure), board: null };
    const now = board();
    if (now !== seen.current.board) {
      seen.current.ro.disconnect();
      seen.current.ro.observe(arena);
      if (now) seen.current.ro.observe(now);
      seen.current.board = now;
    }
    measure();
  });
  useLayoutEffect(() => () => seen.current?.ro.disconnect(), []);
}

/** The bracket phase: your match, or watching (with the bracket in the panel). */
function SquadsBracketPhase({ client, actions }: { client: SquadsClient; actions: SquadsActions }) {
  const [spectating, setSpectating] = useState(false);
  useBoardOff();
  const computer = useMedia(COMPUTER_LAYOUT);
  const lobby = client.lobby!;
  const mine = client.mySquad;
  // (Once your last match's last move has been shown.)
  const placed = client.placed && client.placed.placement !== 1 && !client.landing((m) => client.sideIn(m) !== null) ? client.placed : null;
  const current = mine ? [...client.matches.values()].find((m) => m.state !== "over" && m.sides.some((s) => s.squadId === mine.id)) : undefined;
  const live = !!current;
  // Between matches (none on, or the next one's intro): the last match's token breakdown.
  const between = !current || (current.state === "break" && current.format !== "pairs");
  const through = !!mine && !live && !placed && lobby.bracket.some((b) => b.squads.includes(mine.id) && b.state !== "over");
  const panel = (
    <>
      {placed && spectating && (
        <div class="sq-card sq-after">
          <div class="sq-card-title">{rich("squads.spectatingPlaced", { place: <span class="fd-nowrap">{placementText(placed.placement)}</span> }, { squad: squadName(placed.squadId) })}</div>
          <div class="sq-card-actions">
            <button type="button" class="fd-btn primary" disabled={actions.asking} onClick={actions.onAgain}>
              {t(actions.party ? "squads.backToParty" : "squads.queueAgain")}
            </button>
            <button type="button" class="fd-btn" onClick={actions.onHome}>
              {t("squads.home")}
            </button>
          </div>
        </div>
      )}
      {through && (
        <div class="sq-card sq-after">
          <div class="sq-card-title">{t("squads.throughMatch", { squad: squadName(mine!.id) })}</div>
          <p class="muted small">{t("squads.nextStarts")}</p>
        </div>
      )}
      {(between || placed) && <MyTokens client={client} />}
      {(!live || placed) && <Bracket lobby={lobby} mine={mine?.id ?? null} follow={computer ? undefined : placed && spectating ? "out" : through ? "through" : "between"} />}
    </>
  );
  return (
    <>
      <SquadsMatchScreen client={client} panel={panel} onNextRound={() => client.nextRound()} onLeave={actions.onHome} exit={squadsExit(client, actions)} />
      {/* (Beside the match view, never in its panel: that is made again for each board it shows, and the card with it, its XP already counted.
          Dec 21, the play-through's finding 6.) */}
      {placed && !spectating && <OutCard client={client} actions={actions} onSpectate={() => setSpectating(true)} />}
      {/* Mercenary: your squad's shop, while it waits for its next match. */}
      <MercenaryShop client={client} />
    </>
  );
}

/** The results: every squad's placement (yours ringed), your reward, and what next. */
function SquadsResults({ client, actions }: { client: SquadsClient; actions: SquadsActions }) {
  const lobby = client.lobby!;
  const mine = client.mySquad?.id ?? null;
  const placed = client.placed;
  const order = standingsOrder(lobby);
  const won = placed?.placement === 1;
  const reward = placed ? squadsRewardLine(placed, !!lobby.test) : "";
  // (The side menu has Settings: the gear shows where there is none, as on a boss battle's end page. Dec 22.)
  const sidebar = useMedia(GAME_MENU);
  const lined = () => (placed ? (won ? t("squads.championsWon") : squadName(placed.squadId)) : t("squads.bracketDecided"));
  const titled = () => (placed ? (won ? t("squads.victory") : t("squads.placeOf", { place: placementText(placed.placement), of: 8 })) : t("squads.decided"));
  return (
    <div class="screen results mm-screen sq-results es-screen">
      {!sidebar && (
        <div class="mm-corner">
          <MatchMenu exit={null} />
        </div>
      )}
      {/* (The end screen's headline, Nov 20: "Victory!" for the champions; your squad's place otherwise.) */}
      <EndHeadline
        title={titled()}
        en={asEnglish(titled)}
        line={lined()}
        lineEn={asEnglish(lined)}
        tone={won ? "win" : placed ? "loss" : "draw"}
      />
      {/* (Your place is the headline's, said once: Dec 21.) */}
      {placed && (won || reward) && (
        <p class="muted">
          {won ? `${t("squads.wonFinal", { squad: squadName(placed.squadId) })} ` : ""}
          {reward}
        </p>
      )}
      {placed && <SquadsRank client={client} />}
      {/* (The rewards' middle: your squad, its tag and its members.) */}
      {placed && (
        <SquadsXp
          client={client}
          middle={() => {
            const sq = lobby.squads.find((x) => x.id === placed.squadId);
            return (
              <div class="es-squad" style={{ "--sq": squadColour(placed.squadId) }}>
                <SquadTag id={placed.squadId} you={placed.squadId === mine} />
                <span class="sq-row-members">{sq?.seats.map((pid) => <Member key={pid} client={client} id={pid} />)}</span>
              </div>
            );
          }}
        />
      )}
      {/* (Stacked, Play again on top, as on every end screen: `.es-screen .actions` lays them out bottom-up. Right under your rewards,
          above the table of every squad, the bracket and the tokens (Dec 17, the playtest's item 8: last, they were 290 to 800 px below
          the screen), as the 50 v 50's Play again sits above its table of everyone.) */}
      <div class="actions">
        <button type="button" class="btn btn-secondary" onClick={actions.onHome}>
          {t("squads.home")}
        </button>
        <button type="button" class="btn btn-primary" disabled={actions.asking} onClick={actions.onAgain}>
          {t(actions.party ? "squads.backToParty" : "squads.playAgain")}
        </button>
      </div>
      <ol class="sq-places">
        {order.map((id) => {
          const sq = lobby.squads.find((s) => s.id === id)!;
          return (
            <li key={id} class={id === mine ? "you" : ""} style={{ "--sq": squadColour(id) }}>
              <span class="sq-place">{sq.placement ? placementText(sq.placement) : "–"}</span>
              <span class="sq-place-main">
                <SquadTag id={id} you={id === mine} />
                <span class="sq-row-members">
                  {sq.seats.map((pid) => (
                    <Member key={pid} client={client} id={pid} />
                  ))}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      <MyTokens client={client} />
      <Bracket lobby={lobby} mine={mine} />
    </div>
  );
}

/** The phases after the waiting room, framed: the standings beside them on a computer. */
export function SquadsScreen({ client, actions }: { client: SquadsClient; actions: SquadsActions }) {
  const side = useMedia(SQ_SIDE);
  const framed = useMedia(CROWD_FRAME);
  const lobby = client.lobby;
  if (!lobby)
    return (
      <div class="screen">
        <PageLoading />
      </div>
    );
  // You resigned (or are resigning): your record and what next, whatever the lobby does meanwhile.
  if (client.resigning || client.resigned) return <SquadsResigned client={client} actions={actions} />;
  const exit = squadsExit(client, actions);
  const body =
    lobby.phase === "vote" && client.vote ? (
      <SquadsVote client={client} vote={client.vote} onLeave={actions.onHome} exit={exit} />
    ) : lobby.phase === "results" && !client.landing((m) => m.round === 2) ? (
      <SquadsResults client={client} actions={actions} />
    ) : lobby.phase === "bracket" || lobby.phase === "results" ? (
      <SquadsBracketPhase client={client} actions={actions} />
    ) : (
      <div class="screen center">
        <p class="muted">{t("squads.formedWait")}</p>
      </div>
    );
  return (
    <div class="arena sq-arena">
      {/* (Only where it shows: its clocks are drawn ten times a second.) */}
      {side && (
        <aside class="tower-side sq-side">
          <StandingsPanel client={client} onLeave={actions.onHome} exit={exit} />
        </aside>
      )}
      {body}
      {/* (A computer: the standings and the column end on the board's bottom line. board-foot.ts.) */}
      {framed && <BoardFoot />}
    </div>
  );
}

