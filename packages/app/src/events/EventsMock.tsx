/**
 * MOCKUP ONLY (the weekly tournament's Phase 1: docs/ideas/weekly-tournament.md). The Events card's chip on home, the Events pop-up and
 * the event's page (sign-up, who's in, live standings and games, the end and its prizes), drawn from made-up data behind `?events=`:
 *
 *   ?events=popup     home with the Events pop-up open
 *   ?events=reg       the event's page before it starts, not signed up
 *   ?events=in        the same, signed up
 *   ?events=checkin   the last 15 minutes: Check in
 *   ?events=live      round 4 of 7: your game, the standings
 *   ?events=games     round 4 of 7: the round's games (between your games)
 *   ?events=end       the final standings and the prizes
 *   ?evbtn=soon|in|hour|checkin|live|none   the home card's chip alone
 *
 * Nothing is stored or sent. Phase 2 (after Eric's OK) replaces the data with the server's and keeps what Eric approves of the look.
 */
import { useEffect, useMemo, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { BackButton, DressedPawn } from "../components/FrontDoor.tsx";
import { RankEmblem } from "../components/RankEmblem.tsx";
import {
  MOCK_PRIZES,
  YOU,
  mockPlayers,
  mockSwiss,
  scoreText,
  type MockPlayer,
  type MockStanding,
} from "./mock-data.ts";
import "./events.css";

export type EventsMockState =
  | "popup"
  | "reg"
  | "in"
  | "checkin"
  | "live"
  | "games"
  | "end"
  | "showcase";
export type ChipState = "soon" | "in" | "hour" | "checkin" | "live" | "none";

/** The mock's state from the address, or null (no mock: home as it is). */
export function eventsMock(): EventsMockState | null {
  const v = new URLSearchParams(location.search).get("events");
  return v &&
    [
      "popup",
      "reg",
      "in",
      "checkin",
      "live",
      "games",
      "end",
      "showcase",
    ].includes(v)
    ? (v as EventsMockState)
    : null;
}

/** The home card's chip state: `?evbtn=`, else what the page's state implies, else "soon". */
export function chipMock(): ChipState {
  const v = new URLSearchParams(location.search).get("evbtn");
  if (v && ["soon", "in", "hour", "checkin", "live", "none"].includes(v))
    return v as ChipState;
  const s = eventsMock();
  return s === "live" || s === "games" || s === "showcase"
    ? "live"
    : s === "checkin"
      ? "checkin"
      : s === "in"
        ? "in"
        : "soon";
}

/**
 * The proposed slot: Saturdays at 2:00 PM New York time (19:00 UTC in winter), shown in the viewer's own zone. The mock's clock is
 * set back from it by each state's lead (2d 14:05:33, 42:15, 11:40) and ticks from there, so every still shows the real slot.
 */
const START = Date.UTC(2026, 11, 5, 19, 0, 0);
const T0 = Date.now();
const LEAD = {
  hour: (42 * 60 + 15) * 1000,
  checkin: (11 * 60 + 40) * 1000,
  soon: ((2 * 24 + 14) * 3600 + 5 * 60 + 33) * 1000,
};
const startFor = (_s: ChipState | EventsMockState) => START;
const leadOf = (): number => {
  const c = chipMock();
  return c === "hour" ? LEAD.hour : c === "checkin" ? LEAD.checkin : LEAD.soon;
};

/** The mock's now: the slot less the state's lead, ticking. */
function useNow(): number {
  const at = () => START - leadOf() + (Date.now() - T0);
  const [now, setNow] = useState(at);
  useEffect(() => {
    const t = setInterval(() => setNow(at()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

const pad = (n: number) => String(n).padStart(2, "0");
/** The card's short countdown: "2d 14h", "14h 05m", "42:15". */
export function shortLeft(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${pad(m)}m`;
  return `${m}:${pad(s % 60)}`;
}
/** The pop-up's and the page's full countdown: "2d 14:05:33", "42:15". */
export function longLeft(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const hms =
    h || d ? `${pad(h)}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
  return d ? `${d}d ${hms}` : hms;
}
/** The start in the player's own time zone: "Sat, Dec 5 · 1:00 PM CST". */
export function localStart(at: number): string {
  const day = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(at);
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(at);
  return `${day} · ${time}`;
}

/** The Events icon: a medal on its ribbon (the Ladder's is the trophy). */
export function MedalIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M7.5 2.5l3.2 7M16.5 2.5l-3.2 7M9.5 2.5h5" />
      <circle cx="12" cy="15.5" r="6" />
      <path
        d="M12 12.4l.95 1.95 2.15.3-1.55 1.5.37 2.13L12 17.27l-1.92 1.01.37-2.13-1.55-1.5 2.15-.3z"
        fill="currentColor"
        stroke-width="1"
      />
    </svg>
  );
}

/**
 * The Events card's chip, where the other two cards have their picture (same height): the countdown to the next event, a ✓ when
 * you're signed up, "Check in" in its last 15 minutes, "LIVE" while it runs. Its box never changes size (a fixed min-width).
 */
export function EventsChip({ state = chipMock() }: { state?: ChipState }) {
  const now = useNow();
  const left = startFor(state) - now;
  if (state === "live")
    return (
      <span class="ev-chip live" aria-hidden="true">
        <span class="ev-dot" /> LIVE
      </span>
    );
  if (state === "checkin")
    return (
      <span class="ev-chip go" aria-hidden="true">
        Check in
      </span>
    );
  if (state === "none")
    return (
      <span class="ev-chip" aria-hidden="true">
        <MedalIcon size={20} />
      </span>
    );
  return (
    <span class={`ev-chip${state === "in" ? " in" : ""}`} aria-hidden="true">
      {state === "in" ? <CheckMark /> : <MedalIcon size={15} />}
      {shortLeft(left)}
    </span>
  );
}

const CheckMark = () => (
  <svg
    viewBox="0 0 24 24"
    width="14"
    height="14"
    fill="none"
    stroke="currentColor"
    stroke-width="3.2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

const Coin = () => <span class="ev-coin" aria-hidden="true" />;

/** The secret winner's crate as the prize lists show it: a dark crate with a gold "?". */
export function SecretCrate({ size = 40 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 40 40"
      width={size}
      height={size}
      aria-hidden="true"
      class="ev-secret"
    >
      <rect
        x="4"
        y="11"
        width="32"
        height="25"
        rx="3"
        fill="#1b1608"
        stroke="#f2c14e"
        stroke-width="2.5"
      />
      <rect
        x="2.5"
        y="7"
        width="35"
        height="8"
        rx="2.5"
        fill="#2a2210"
        stroke="#f2c14e"
        stroke-width="2.5"
      />
      <rect x="17" y="7" width="6" height="29" fill="#f2c14e" opacity="0.85" />
      <text
        x="20"
        y="30"
        text-anchor="middle"
        font-family="Archivo Black, Archivo, sans-serif"
        font-size="15"
        fill="#1b1608"
      >
        ?
      </text>
    </svg>
  );
}

/** The prize table: 8 places, 1st with the secret crate. `compact`: two rows of four (the pop-up and a phone). */
function Prizes({
  paid,
  standings,
}: {
  paid?: "checking" | "paid";
  standings?: MockStanding[];
}) {
  return (
    <ol class="ev-prizes">
      {MOCK_PRIZES.map((c, i) => (
        <li key={i} class={`ev-prize p${i + 1}`}>
          <span class="ev-prize-place">{ordinal(i + 1)}</span>
          {i === 0 && !standings && <SecretCrate size={30} />}
          {standings && (
            <span class="ev-prize-who">{standings[i]!.p.name}</span>
          )}
          <span class="ev-prize-coins">
            <Coin />
            {c.toLocaleString("en-US")}
          </span>
          {i === 0 && standings && <SecretCrate size={22} />}
          {paid && (
            <span class={`ev-paid ${paid}`}>
              {paid === "paid" ? "Paid" : "Checking"}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

const ordinal = (n: number) =>
  `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;

// ---------------------------------------------------------------- The pop-up

/** The Events pop-up (over home; the Quests card's frame): what's live, what's next and its countdown, sign up, and past winners. */
export function EventsPopup({
  onClose,
  onOpen,
  state,
}: {
  onClose: () => void;
  onOpen: (s: EventsMockState) => void;
  state: ChipState;
}) {
  const now = useNow();
  const start = startFor(state);
  const live = state === "live";
  const signed = state === "in" || state === "checkin";
  return (
    <div
      class="qo-back"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        class="qo-card ev-pop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ev-title"
      >
        <span class="qo-crest ev-crest" aria-hidden="true">
          <MedalIcon size={34} />
        </span>
        <button type="button" class="qo-x" aria-label="Close" onClick={onClose}>
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <header class="qo-head">
          <h2 id="ev-title" class="qo-title">
            Events
          </h2>
          <span class="qo-when">Every Saturday · free to enter</span>
        </header>
        <div class="qo-label">
          <span>{live ? "Live now" : "Next up"}</span>
        </div>
        <section class={`ev-next${live ? " live" : ""}`}>
          <div class="ev-next-top">
            <span class="ev-next-name">Weekly Cup</span>
            {live ? (
              <span class="ev-chip live small">
                <span class="ev-dot" /> LIVE
              </span>
            ) : (
              signed && (
                <span class="ev-you-in">
                  <CheckMark /> You're in
                </span>
              )
            )}
          </div>
          <span class="ev-next-when">
            {live ? "Round 4 of 7 · 48 players" : localStart(start)}
          </span>
          <div
            class="ev-count"
            aria-label={
              live ? "Round 4 of 7" : `Starts in ${longLeft(start - now)}`
            }
          >
            {live ? (
              <>
                <small>Round</small>
                <strong>4 of 7</strong>
              </>
            ) : (
              <>
                <small>Starts in</small>
                <strong>{longLeft(start - now)}</strong>
              </>
            )}
          </div>
          <p class="ev-facts">
            7 rounds of Blitz 3+2. Each round pairs you with someone on your
            score.
          </p>
          <div class="ev-top-prize">
            <SecretCrate size={34} />
            <span>
              1st wins <strong>24,000 coins</strong> and a secret crate. The top
              8 win coins.
            </span>
          </div>
          <div class="ev-actions">
            {live ? (
              <>
                <button
                  type="button"
                  class="fd-btn primary"
                  onClick={() => onOpen("games")}
                >
                  Watch games
                </button>
                <button
                  type="button"
                  class="fd-btn"
                  onClick={() => onOpen("live")}
                >
                  Standings
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  class={`fd-btn${signed ? "" : " primary"}`}
                  onClick={() => onOpen(signed ? "in" : "reg")}
                >
                  {signed ? "Unregister" : "Register"}
                </button>
                <button
                  type="button"
                  class="fd-btn"
                  onClick={() => onOpen(signed ? "in" : "reg")}
                >
                  Who's in · 48
                </button>
              </>
            )}
          </div>
        </section>
        <div class="qo-label">
          <span>Coming up</span>
        </div>
        <section class="ev-later" aria-disabled="true">
          <span class="ev-later-name">Weekly Cup</span>
          <span class="ev-later-when">{localStart(start + 7 * 86400_000)}</span>
          <span class="ev-later-line">
            Sign-up opens when this week's ends.
          </span>
        </section>
        <button type="button" class="ev-past" onClick={() => onOpen("end")}>
          Past winners ›
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- The event's page

function Head({ p }: { p: MockPlayer }) {
  return (
    <span class="ld-face">
      <DressedPawn size="seat" look={p.look} />
    </span>
  );
}

function PlayerRow({
  p,
  place,
  you,
  right,
}: {
  p: MockPlayer;
  place?: number;
  you?: boolean;
  right?: ComponentChildren;
}) {
  return (
    <div
      class={`ld-row ev-row${place && place <= 3 ? ` top t${place}` : ""}${you ? " you" : ""}`}
    >
      {place !== undefined &&
        (place <= 3 ? (
          <span class={`ld-place ld-medal m${place}`}>{place}</span>
        ) : (
          <span class="ld-place">{place}</span>
        ))}
      <Head p={p} />
      <span class="ld-who">
        <strong class="ld-name">
          <span class="ld-name-text">{p.name}</span>
          {you && <span class="ld-tag">You</span>}
        </strong>
        <span class="ld-rank" style={{ "--tier": p.rank.color }}>
          {p.rank.label}
        </span>
      </span>
      <RankEmblem rank={p.rank} class="ld-emblem" />
      {right}
    </div>
  );
}

/** One result in a player's row: W (green), L (red), D (grey), a bye (+), the colors as a dot. */
function ResultChips({ s }: { s: MockStanding }) {
  return (
    <span class="ev-chips" aria-hidden="true">
      {s.results.map((r, i) => (
        <span
          key={i}
          class={`ev-res ${r.vs < 0 ? "bye" : r.score === 1 ? "w" : r.score === 0 ? "l" : "d"}`}
        >
          {r.vs < 0 ? "+" : r.score === 1 ? "W" : r.score === 0 ? "L" : "D"}
        </span>
      ))}
    </span>
  );
}

const RULES = [
  "Seven rounds of Blitz, 3 minutes each with 2 seconds added every move. Each round pairs you with someone on the same score, and never the same person twice.",
  "A win is 1 point and a draw is ½. Players on the same points are split by how strong their opponents' scores were.",
  "Check in during the 15 minutes before it starts, or you won't be paired in round 1. You can still join until round 3 begins.",
  "If you don't move in your first 30 seconds or don't show up, you lose that game and sit out until you tap I'm back.",
  "Your games earn XP and coins as usual. They don't change your rank.",
  "The top 8 win coins, and 1st also wins a secret crate. Prizes are paid once the top games are checked for fair play, usually within a day.",
  "Entry is free, and each person plays on one account.",
];

/** The event's page (/events/weekly): before, during and after. */
export function EventPage({
  state,
  onBack,
}: {
  state: EventsMockState;
  onBack: () => void;
}) {
  const now = useNow();
  const players = useMemo(mockPlayers, []);
  const live = state === "live" || state === "games";
  const ended = state === "end";
  const swiss = useMemo(
    () => mockSwiss(players, ended ? 7 : live ? 3 : 0, live),
    [players, ended, live],
  );
  const signed = state === "in" || state === "checkin" || live || ended;
  const start = startFor(state === "checkin" ? "checkin" : "soon");
  const [tab, setTab] = useState<"standings" | "games">(
    state === "games" ? "games" : "standings",
  );
  const youRow = swiss.standings.findIndex((s) => s.i === YOU);
  const mine = swiss.pairings.find((g) => g.white === YOU || g.black === YOU);

  const hero = ended ? (
    <section class="ev-hero ev-end">
      <div class="ev-podium" aria-label="The top three">
        {[1, 0, 2].map((k) => {
          const s = swiss.standings[k]!;
          return (
            <div key={k} class={`ev-pod p${k + 1}`}>
              <DressedPawn size="card" look={s.p.look} />
              <span class="ev-pod-step">{k + 1}</span>
              <span class="ev-pod-name">{s.p.name}</span>
              <span class="ev-pod-score">{scoreText(s.points)} / 7</span>
            </div>
          );
        })}
      </div>
      <p class="ev-you-line">
        You finished <strong>{ordinal(youRow + 1)}</strong> with{" "}
        {scoreText(swiss.standings[youRow]!.points)} of 7.
      </p>
      <p class="ev-note">
        Prizes are paid once the top games are checked for fair play, usually
        within a day.
      </p>
    </section>
  ) : live ? (
    <section class="ev-hero ev-live">
      <div class="ev-round">
        <span class="ev-chip live small">
          <span class="ev-dot" /> LIVE
        </span>
        <strong>Round 4 of 7</strong>
        <span class="ev-round-sub">
          {state === "games" ? "17 of 24 games still on" : "Your game is ready"}
        </span>
      </div>
      {state === "live" ? (
        <div class="ev-yours">
          <span class="ev-yours-line">
            Board {mine?.board} · You play{" "}
            <strong>{mine?.white === YOU ? "White" : "Black"}</strong> against{" "}
            <strong>
              {
                players[mine?.white === YOU ? mine.black : (mine?.white ?? 0)]!
                  .name
              }
            </strong>
          </span>
          <button type="button" class="fd-btn primary ev-big">
            Play your game
          </button>
          <span class="ev-yours-sub">
            If you don't move in your first 30 seconds, you lose this game.
          </span>
        </div>
      ) : (
        <div class="ev-yours">
          <span class="ev-yours-line">
            You won round 4. Round 5 starts when the last game ends, about{" "}
            <strong>3 min</strong>.
          </span>
          <button type="button" class="fd-btn ev-big" disabled>
            Waiting for round 5
          </button>
          <button type="button" class="ev-withdraw">
            Withdraw from the event
          </button>
        </div>
      )}
    </section>
  ) : (
    <section class="ev-hero">
      <span class="ev-next-when">{localStart(start)}</span>
      <div
        class="ev-count big"
        aria-label={`Starts in ${longLeft(start - now)}`}
      >
        <small>Starts in</small>
        <strong>{longLeft(start - now)}</strong>
      </div>
      {state === "checkin" ? (
        <>
          <button type="button" class="fd-btn primary ev-big ev-pulse">
            Check in
          </button>
          <span class="ev-yours-sub">
            You're registered. Check in now so you're paired in round 1.
          </span>
        </>
      ) : signed ? (
        <>
          <button type="button" class="fd-btn ev-big ev-signed">
            <CheckMark /> You're in · Unregister
          </button>
          <span class="ev-yours-sub">
            We'll remind you here an hour before it starts.
          </span>
        </>
      ) : (
        <>
          <button type="button" class="fd-btn primary ev-big">
            Register
          </button>
          <span class="ev-yours-sub">
            Free. You can unregister any time before it starts.
          </span>
        </>
      )}
    </section>
  );

  const whosIn = (
    <section class="ev-sec ev-whos">
      <h2 class="ev-h">Who's in · 48</h2>
      <div class="ev-list">
        {players.map((p, i) => (
          <PlayerRow key={p.id} p={p} you={signed && i === YOU} />
        ))}
      </div>
    </section>
  );
  const standingRow = (s: MockStanding, k: number) => (
    <PlayerRow
      key={s.p.id}
      p={s.p}
      place={k + 1}
      you={s.i === YOU}
      right={
        <span class="ev-score">
          <strong>{scoreText(s.points)}</strong>
          <ResultChips s={s} />
        </span>
      }
    />
  );
  // (Your own row pinned at the list's foot, as the ladder's: your place wherever it is.)
  const standings = (
    <>
      <div class="ev-list">{swiss.standings.map(standingRow)}</div>
      <div class="ev-pin">{standingRow(swiss.standings[youRow]!, youRow)}</div>
    </>
  );
  const games = (
    <div class="ev-list ev-games">
      {swiss.pairings.map((g) => {
        const w = players[g.white]!;
        const b = players[g.black]!;
        const pts = (i: number) =>
          scoreText(swiss.standings.find((s) => s.i === i)!.points);
        const mine = g.white === YOU || g.black === YOU;
        return (
          <div key={g.board} class={`ev-game${mine ? " you" : ""}`}>
            <span class="ev-board">{g.board}</span>
            <span class="ev-side w">
              <span class="ev-piece w" /> {w.name} <em>{pts(g.white)}</em>
            </span>
            <span class="ev-side b">
              <span class="ev-piece b" /> {b.name} <em>{pts(g.black)}</em>
            </span>
            {g.result ? (
              <span class="ev-result">{g.result}</span>
            ) : (
              <button type="button" class="ev-watch">
                Watch
              </button>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div class={`fd-page ld ev-page ev-${state}`}>
      <header class="fd-page-head ld-head">
        <BackButton onClick={onBack} />
        <h1>Weekly Cup</h1>
        <span class="fd-head-spacer" />
      </header>
      <div class="ev-body">
        <div class="ev-main">
          {hero}
          {!live && !ended && (
            <section class="ev-sec">
              <h2 class="ev-h">Prizes</h2>
              <Prizes />
            </section>
          )}
          {ended && (
            <section class="ev-sec">
              <h2 class="ev-h">Prizes</h2>
              <Prizes paid="checking" standings={swiss.standings} />
            </section>
          )}
          {live && (
            <section class="ev-sec ev-wide-only">
              <h2 class="ev-h">Round 4 games · 24 boards</h2>
              {games}
            </section>
          )}
          {!live && !ended && (
            <section class="ev-sec ev-rules">
              <h2 class="ev-h">How it works</h2>
              <ul>
                {RULES.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <div class="ev-side-col">
          {live ? (
            <section class="ev-sec ev-tabbed">
              <div class="ld-tabs ev-tabs ev-narrow-only" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "standings"}
                  class={tab === "standings" ? "on" : "off2"}
                  onClick={() => setTab("standings")}
                >
                  Standings
                  <span>After round 3</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "games"}
                  class={tab === "games" ? "on" : "off2"}
                  onClick={() => setTab("games")}
                >
                  Games
                  <span>Round 4 · 24 boards</span>
                </button>
              </div>
              <h2 class="ev-h ev-wide-only">Standings after round 3</h2>
              <div class="ev-narrow-only ev-tabbody">
                {tab === "standings" ? standings : games}
              </div>
              <div class="ev-wide-only ev-tabbody">{standings}</div>
            </section>
          ) : ended ? (
            <section class="ev-sec ev-whos">
              <h2 class="ev-h">Final standings</h2>
              {standings}
            </section>
          ) : (
            whosIn
          )}
        </div>
      </div>
    </div>
  );
}
