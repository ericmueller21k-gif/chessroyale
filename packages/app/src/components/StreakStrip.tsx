import { STREAK, dayStreak, streakPrize, streakToday, xpDayStart, type Streak } from "@chessroyale/core";
import { BossCrateArt, KeyArt, WinterCrateArt } from "./Items.tsx";
import { Flame } from "./StreakFire.tsx";
import { testParams } from "../test-switches.ts";

/**
 * Home's day streak (a MOCKUP, Dec 3: notes/briefs/streak-mockup.md; Eric approves before it's built). At the top of your card: the
 * flame and the days in a row, today's reward before it's paid, and a strip of 7 days (STREAK.week), each greyed until played. The
 * block has one size whatever it shows (no streak, a guest, still loading), so nothing on home moves when it fills.
 *
 * `streak`: the account's (from /api/me once built: the server counts the XP days with a `daily:` ledger op); null for a guest (greyed,
 * "Sign in to keep a streak"); undefined while loading (greyed, no words).
 */
export function StreakStrip({ streak }: { streak: Streak | null | undefined }) {
  const s = streak ?? dayStreak([], Date.now());
  const off = !streak;
  const first = (s.week - 1) * STREAK.week;
  const reward = streakToday(s);
  const next = s.today ? streakToday({ ...s, today: false }) : reward;
  return (
    <div class={`fd-streak${off ? " off" : ""}`}>
      <div class="fd-streak-head">
        <span class="fd-streak-count streak-fire">
          <Flame width={14} height={19} />
          {/* (A short card shows the number alone: `.fd-streak-days-long` is the words.) */}
          <span class="fd-streak-days">
            {streak === undefined ? (
              "\u00a0"
            ) : streak === null ? (
              <span class="fd-streak-days-long">Sign in to keep a streak</span>
            ) : s.days ? (
              <>
                {s.days}
                <span class="fd-streak-days-long">-day streak</span>
              </>
            ) : (
              <span class="fd-streak-days-long">Start a streak today</span>
            )}
          </span>
        </span>
        {streak && (
          <span class="fd-streak-today" aria-label={`${s.today ? "Tomorrow" : "Today"}: ${words(next)}`}>
            <span>{s.today ? "Tomorrow" : "Today"}</span>
            <strong>+{next.xp} XP</strong>
            <span class="fd-streak-art">
              <WinterCrateArt />
            </span>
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
          </span>
        )}
      </div>
      <ol class="fd-streak-days-row" aria-label={`Week ${s.week} of your streak: ${s.played} of ${STREAK.week} days played`}>
        {Array.from({ length: STREAK.week }, (_, i) => {
          const n = first + i + 1;
          const done = !off && i < s.played;
          const today = !off && i + 1 === s.todayCell;
          const p = streakPrize(n);
          return (
            <li key={i} class={`fd-streak-day${done ? " done" : ""}${today ? " today" : ""}${p.keys || p.bossPicks ? " prize" : ""}`}>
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
    </div>
  );
}

const words = (r: { xp: number; crates: number; keys: number; bossPicks: number }) =>
  [`${r.xp} XP`, r.crates ? "a crate" : "", r.keys ? "a crate key" : "", r.bossPicks ? "a boss crate of your choice" : ""].filter(Boolean).join(", ");

/**
 * The mockup's streak, from the test switch `?streak=` (the build reads it from /api/me): `4` is 4 days with today still to play, `3t`
 * 3 days with today played, `guest` a guest's greyed strip, `0` none yet. Undefined (the card as it is today) without it.
 */
export function mockStreak(): Streak | null | undefined {
  const v = testParams().get("streak");
  if (v === null) return undefined;
  if (v === "guest") return null;
  const m = /^(\d+)(t?)$/.exec(v);
  if (!m) return undefined;
  const n = Number(m[1]);
  const now = Date.now();
  const today = xpDayStart(now);
  const from = m[2] ? 0 : 1;
  return dayStreak(Array.from({ length: n }, (_, i) => today - (i + from) * 86_400_000), now);
}
