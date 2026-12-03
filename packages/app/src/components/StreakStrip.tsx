import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { STREAK, XP, dayStreak, readStreak, streakPrize, streakToday, xpDayStart, type StreakView } from "@chessroyale/core";
import { BossCrateArt, KeyArt, WinterCrateArt } from "./Items.tsx";
import { Flame } from "./StreakFire.tsx";
import { testParams } from "../test-switches.ts";
import { play } from "../sound.ts";

/**
 * Home's day streak (Dec 3; Eric picked the prizes; docs/decisions/2026-12-03-day-streak.md; core's streak.ts, the server's
 * rewards.ts). At the top of your card: the flame and the days in a row, a strip of 7 days (STREAK.week), each greyed until played, and
 * a line under it: today's reward before it's paid ("Play a game today: +200 XP" and its crate, key or boss crate), tomorrow's once it
 * is, or "You missed yesterday, and your streak was saved." The block has one size whatever it shows (no streak, a guest, loading), so
 * nothing on home moves when it fills. A tap opens a short note on how it works; a guest's opens the sign-up prompt.
 *
 * `streak`: the account's (/api/me's, read with readStreak); null for a guest where sign-in is set up (greyed, "Sign in to keep a
 * streak"); undefined while loading (greyed, no words).
 */
export function StreakStrip({ streak, onSignIn }: { streak: StreakView | null | undefined; onSignIn: () => void }) {
  const [about, setAbout] = useState(false);
  const s = streak ?? dayStreak([], Date.now());
  const off = !streak;
  const first = (s.week - 1) * STREAK.week;
  const next = streakToday(s.today ? { ...s, today: false } : s);
  const open = () => {
    if (streak === null) return onSignIn();
    if (!streak) return;
    play("menuSelect");
    setAbout(true);
  };
  return (
    <>
      <div
        class={`fd-streak${off ? " off" : ""}`}
        role="button"
        tabIndex={0}
        aria-label={streak === null ? "Sign in to keep a day streak" : streak ? `${s.days}-day streak. How it works` : "Day streak"}
        onClick={open}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open())}
      >
        <div class="fd-streak-head">
          <span class="fd-streak-count streak-fire">
            <Flame width={14} height={19} />
            {/* (A short card shows the number alone: `.fd-streak-long` is the words.) */}
            <span class="fd-streak-days">
              {streak === undefined ? (
                " "
              ) : streak === null ? (
                <span class="fd-streak-long">Sign in to keep a streak</span>
              ) : s.days ? (
                <>
                  {s.days}
                  <span class="fd-streak-long">-day streak</span>
                </>
              ) : (
                <span class="fd-streak-long">Start a streak today</span>
              )}
            </span>
          </span>
          <svg class="fd-streak-info" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
            <circle cx="10" cy="10" r="8.5" />
            <path d="M10 9v5M10 6.2v.1" />
          </svg>
        </div>
        <ol class="fd-streak-row" aria-label={`Week ${s.week} of your streak: ${off ? 0 : s.played} of ${STREAK.week} days played`}>
          {Array.from({ length: STREAK.week }, (_, i) => {
            const n = first + i + 1;
            const done = !off && i < s.played;
            const today = !off && i + 1 === s.todayCell;
            const p = streakPrize(n);
            return (
              <li key={i} class={`fd-streak-day${done ? " done" : ""}${today ? " today" : ""}`}>
                <span class="fd-streak-label">{today && !done ? "Today" : `Day ${n}`}</span>
                <span class={`fd-streak-pic${p.keys && !p.bossPicks ? " key" : ""}`}>{p.bossPicks ? <BossCrateArt /> : p.keys ? <KeyArt /> : <WinterCrateArt />}</span>
                {done && (
                  <svg class="fd-streak-check" viewBox="0 0 16 16" aria-hidden="true">
                    <circle cx="8" cy="8" r="7.5" />
                    <path d="M4.6 8.3l2.2 2.2 4.6-4.8" />
                  </svg>
                )}
              </li>
            );
          })}
        </ol>
        <div class="fd-streak-line">
          {!streak ? (
            " "
          ) : s.savedYesterday && !s.today ? (
            <span class="fd-streak-saved">You missed yesterday, and your streak was saved.</span>
          ) : (
            <>
              <span>{s.today ? "Tomorrow:" : "Play a game today:"}</span>
              <strong>+{next.xp} XP</strong>
              {next.crates > 0 && (
                <span class="fd-streak-art">
                  <WinterCrateArt />
                </span>
              )}
              {next.keys > 0 && (
                <span class="fd-streak-art key">
                  <KeyArt />
                </span>
              )}
              {next.bossPicks > 0 && (
                <span class="fd-streak-art">
                  <BossCrateArt />
                </span>
              )}
            </>
          )}
        </div>
      </div>
      {about && <StreakNote onClose={() => setAbout(false)} />}
    </>
  );
}

/** How the streak works (a tap on it): in the locker's dialog, as the reward card. OK, Escape or a tap outside close it. */
function StreakNote({ onClose }: { onClose: () => void }) {
  const ok = useRef<HTMLButtonElement>(null);
  // (A layout effect: an Escape pressed as it opens isn't lost. LESSONS.md.)
  useLayoutEffect(() => {
    ok.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  // (When the day turns, in this device's own time: the XP day starts at XP.dayStartUtcHour UTC.)
  const turns = new Date(xpDayStart(Date.now()) + 86_400_000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const p3 = streakPrize(3);
  const p7 = streakPrize(7);
  return (
    <div class="locker-dialog-back" onClick={onClose}>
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

/** Home's streak from your profile: null for a guest who must sign in to earn it, undefined until it's read. */
export function homeStreak(raw: unknown, loaded: boolean, guest: boolean): StreakView | null | undefined {
  const mock = mockStreak();
  if (mock !== undefined) return mock;
  if (guest) return null;
  return loaded ? (readStreak(raw) ?? undefined) : undefined;
}

/**
 * The test switch `?streak=` (stills and tests): `4` is 4 days with today still to play, `3t` 3 days with today played, `2s` 2 days
 * with yesterday missed and saved, `guest` a guest's greyed strip, `0` none yet. Undefined without it.
 */
function mockStreak(): StreakView | null | undefined {
  const v = testParams().get("streak");
  if (v === null) return undefined;
  if (v === "guest") return null;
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
