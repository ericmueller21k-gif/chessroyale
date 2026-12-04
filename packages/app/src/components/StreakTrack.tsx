import { useLayoutEffect, useRef } from "preact/hooks";
import { STREAK, XP, dayStreak, readStreak, streakPrize, streakToday, xpDayStart, type StreakView } from "@chessroyale/core";
import { BossCrateArt, KeyArt, WinterCrateArt } from "./Items.tsx";
import { Flame } from "./StreakFire.tsx";
import { testParams } from "../test-switches.ts";
import { play } from "../sound.ts";

/**
 * The day streak in the Quests pop-up (Eric, Dec 3: "repurposing the quest pop-up and adding the daily streak there… a little line, and
 * then the line goes into a little circle bubble that gets filled for day 1, a little line again, day 2, … and it sort of moves as it
 * fills, showing what you're earning … keep it small"; approved Dec 4; docs/decisions/2026-12-04-streak-in-quests.md; the rules: core's
 * streak.ts, the server's rewards.ts). A panel under the pop-up's title: the flame and the days in a row, the streak's week (STREAK.week
 * days) as bubbles joined by a line, each named by its day ("Day 1" to "Day 7", the next week's "Day 8" on), filled for days played,
 * today's ringed, the day-3 key and the day-7 boss crate drawn in their bubbles (Eric, Dec 4: the key as big as its bubble holds, the
 * boss crate's bubble always gold so the crate shows on it), and one line under them: today's reward before it's paid ("Play a game today: +200 XP" and its crate, key or boss crate),
 * tomorrow's once it is, or "You missed yesterday, and your streak was saved." The line's gold grows to the last day played as the
 * pop-up opens. The panel has one size whatever it shows. A tap on it opens a short note on how the streak works (`onAbout`).
 * A screen reader hears each bubble's state and prize ("Day 3, played, crate key"; today's is `aria-current`) and the line's prizes by name.
 *
 * `streak`: the account's (/api/me's, yourStreak below); undefined until it's read (the same panel, greyed: "Day streak", no day filled, no line under it).
 */
export function StreakTrack({ streak, onAbout }: { streak: StreakView | undefined; onAbout: () => void }) {
  const s = streak ?? dayStreak([], Date.now());
  const off = !streak;
  const first = (s.week - 1) * STREAK.week;
  const next = streakToday(s.today ? { ...s, today: false } : s);
  // (The line's gold reaches the last day played, today's once today is played: a share of the gaps between the bubbles.)
  const reach = off ? 0 : Math.max(0, Math.min(STREAK.week - 1, s.played - 1)) / (STREAK.week - 1);
  return (
    <section class={`qo-streak${off ? " off" : ""}`} aria-label="Your day streak">
      <div class="qo-streak-top">
        <span class="qo-streak-count streak-fire">
          <Flame width={13} height={17} />
          {off ? "Day streak" : s.days ? `${s.days}-day streak` : "Start a streak today"}
        </span>
        {/* (The button is the ⓘ; its tap area is the whole panel: styles.css.) */}
        <button
          type="button"
          class="qo-streak-info"
          aria-label="How your day streak works"
          onClick={() => {
            play("menuSelect");
            onAbout();
          }}
        >
          <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
            <circle cx="10" cy="10" r="8.5" />
            <path d="M10 9v5M10 6.2v.1" />
          </svg>
        </button>
        <span class="qo-streak-week">Week {s.week}</span>
      </div>
      <ol class="qo-track" style={{ "--qo-reach": String(reach) }} aria-label={`Week ${s.week} of your streak: ${off ? 0 : s.played} of ${STREAK.week} days played`}>
        {Array.from({ length: STREAK.week }, (_, i) => {
          const n = first + i + 1;
          const done = !off && i < s.played;
          const today = !off && i + 1 === s.todayCell;
          const p = streakPrize(n);
          // (What a screen reader hears after the day's name, since the check and the drawings are pictures: "Day 3, played, crate key".)
          const say = `${done ? ", played" : ""}${p.bossPicks ? ", boss crate" : p.keys ? ", crate key" : ""}`;
          return (
            <li key={i} class={`qo-step${done ? " done" : ""}${today ? " today" : ""}${p.bossPicks ? " prize pick" : p.keys ? " prize key" : ""}`} aria-current={today ? "date" : undefined}>
              <span class="qo-bub">
                {p.bossPicks ? (
                  <BossCrateArt />
                ) : p.keys ? (
                  <KeyArt />
                ) : done ? (
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M4 8.4l2.6 2.6 5.4-5.6" />
                  </svg>
                ) : null}
                {done && (p.keys || p.bossPicks) ? <span class="qo-bub-check" aria-hidden="true" /> : null}
              </span>
              {/* (Always the day's number (Eric, Dec 4: "It doesn't need to say today"): today is its ring.) */}
              <span class="qo-step-day">Day {n}</span>
              {say && <span class="qo-say">{say}</span>}
            </li>
          );
        })}
      </ol>
      <div class="qo-streak-line">
        {off ? (
          " "
        ) : s.savedYesterday && !s.today ? (
          <span class="qo-streak-saved">You missed yesterday, and your streak was saved.</span>
        ) : (
          <>
            <span>{s.today ? "Tomorrow:" : "Play a game today:"}</span>
            <strong>+{next.xp} XP</strong>
            {/* (Each drawing is named for a screen reader, the last with "and": "+200 XP, a crate, and a crate key".) */}
            {next.crates > 0 && (
              <span class="qo-streak-art" role="img" aria-label={next.keys > 0 || next.bossPicks > 0 ? "a crate" : "and a crate"}>
                <WinterCrateArt />
              </span>
            )}
            {next.keys > 0 && (
              <span class="qo-streak-art key" role="img" aria-label={next.bossPicks > 0 ? "a crate key" : "and a crate key"}>
                <KeyArt />
              </span>
            )}
            {next.bossPicks > 0 && (
              <span class="qo-streak-art" role="img" aria-label="and a boss crate">
                <BossCrateArt />
              </span>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/**
 * Home's flame and day count on the Quests entry (a phone's top-bar button, a computer's side-menu row): the streak's own place is the
 * Quests pop-up, and this shows it from home. Always there, so nothing moves: greyed, with no number, until you have a streak.
 */
export function StreakBadge({ streak }: { streak: StreakView | undefined }) {
  const days = streak?.days ?? 0;
  // (The flame is the badge's own picture (styles.css), drawn once: nothing animates in the top bar, and its icons stay outlines.)
  return (
    <span class={`fd-streak-badge${days ? "" : " off"}`} aria-hidden="true">
      {days > 0 && days}
    </span>
  );
}

/**
 * How the streak works (a tap on the panel): in the locker's dialog, as the reward card, over the Quests pop-up. OK or a tap outside
 * closes it, and so does Escape (the pop-up hears Escape first and closes this while it's open: QuestsOverlay).
 */
export function StreakNote({ onClose }: { onClose: () => void }) {
  const ok = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => ok.current?.focus(), []);
  // (When the day turns, in this device's own time: the XP day starts at XP.dayStartUtcHour UTC.)
  const turns = new Date(xpDayStart(Date.now()) + 86_400_000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const p3 = streakPrize(3);
  const p7 = streakPrize(7);
  return (
    <div class="locker-dialog-back streak-note-back" onClick={onClose}>
      <div class="ff-window locker-dialog streak-note-card" role="dialog" aria-modal="true" aria-label="Your day streak" onClick={(e) => e.stopPropagation()}>
        <h2 class="ff-title">Your day streak</h2>
        <p>
          Play a game with at least {XP.dailyMinMoves} moves of your own each day to keep your streak going. A game against bots or a boss on your own must also
          last a little while.
        </p>
        <p>
          Every day pays +{XP.dailyBonus} XP and a crate.{p3.keys ? " Day 3 of each week of your streak adds a crate key" : ""}
          {p7.bossPicks ? ", and day 7 adds a boss crate you choose." : "."}
          {p3.keys || p7.bossPicks ? " A game that earns no coins, like one against bots, keeps your streak going, but its key or boss crate comes with a later game that earns coins." : ""}
        </p>
        <p>You can miss one day a week and keep your streak, but missing two days in a row starts it again.</p>
        <p>A new day starts at {turns} your time.</p>
        <div class="locker-dialog-actions">
          <button type="button" class="ff-button small" ref={ok} onClick={onClose}>
            ▶ OK
          </button>
        </div>
      </div>
    </div>
  );
}

/** Your day streak from your profile (/api/me's `streak`): undefined until it's read, and for a guest, who has none. */
export function yourStreak(raw: unknown): StreakView | undefined {
  const mock = mockStreak();
  if (mock !== undefined) return mock ?? undefined;
  return readStreak(raw) ?? undefined;
}

/**
 * The test switch `?streak=` (stills and tests): `4` is 4 days with today still to play, `3t` 3 days with today played, `2s` 2 days
 * with yesterday missed and saved, `0` none yet, `none` a streak not read (greyed). Undefined without it.
 */
function mockStreak(): StreakView | null | undefined {
  const v = testParams().get("streak");
  if (v === null) return undefined;
  if (v === "none") return null;
  const m = /^(\d+)([ts]?)$/.exec(v);
  if (!m) return undefined;
  const n = Number(m[1]);
  const now = Date.now();
  const today = xpDayStart(now);
  const from = m[2] === "t" ? 0 : m[2] === "s" ? 2 : 1;
  const s = dayStreak(
    Array.from({ length: n }, (_, i) => today - (i + from) * 86_400_000),
    now,
  );
  return { ...s, best: Math.max(s.days, 12) };
}
