import { Fit } from "./Fit.tsx";
import { t as say, told } from "../i18n/index.ts";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { MATCH_CHALLENGES, type Challenge, type ChallengeProgress, type ChallengeResult, type ChallengeReward } from "@chessroyale/core";
import type { ChallengeTracker } from "../match-challenges.ts";
import { Glyph } from "./Glyph.tsx";
import "./match-challenges.css";

const PIECE_CLASS: Record<ChallengeReward["piece"], string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen" };
const PIECE_NAME: Record<ChallengeReward["piece"], [string, string]> = { p: ["pawn", "pawns"], n: ["knight", "knights"], b: ["bishop", "bishops"], r: ["rook", "rooks"], q: ["queen", "queens"] };

/** A reward as the player sees it: the piece's own picture and how many ("+2"). */
export function ChallengeRewardChip({ reward }: { reward: ChallengeReward }) {
  const name = PIECE_NAME[reward.piece][reward.count === 1 ? 0 : 1];
  return (
    <span class="mc-reward" role="img" aria-label={`${reward.count} ${name}`}>
      <span class="hb-pieces mc-piece" aria-hidden="true">
        <piece class={`white ${PIECE_CLASS[reward.piece]}`} />
      </span>
      <span class="mc-reward-n">+{reward.count}</span>
    </span>
  );
}

/**
 * A match's three challenges on the board's screen (Eric, Dec 18; docs/areas/match-challenges.md). At the battle's first playable frame
 * (`ready`) the three come over the board one at a time, each sliding in, holding and flying into the board's top-right corner, where
 * the challenges' tab sits above the board. A tap on the tab opens the list (and closes it). When a challenge is done the list opens by
 * itself with its check, and closes by itself. Every moment is timed from when it began (the tracker keeps it), so the screen drawn
 * again mid-way carries on where it was.
 */
export function MatchChallenges({ tracker, ready }: { tracker: ChallengeTracker; ready: boolean }) {
  const [, redraw] = useState(0);
  // (A card's delay is counted from when this copy first drew the cards, never from each redraw (a changed delay moves a running animation
  // on), nor from its mount: a copy drawn before the battle could be played (the two-board match's, from the start) starts them later.)
  const cardsAt = useRef<number | null>(null);
  // (The intro's start: the first frame the battle can be played on, once, kept on the tracker.)
  useLayoutEffect(() => {
    if (ready && tracker.introAt === null) {
      tracker.introAt = Date.now();
      redraw((n) => n + 1);
    }
  }, [ready]);
  const now = Date.now();
  const { introCardMs, doneOpenMs } = MATCH_CHALLENGES;
  const introAt = tracker.introAt;
  const introEnd = introAt === null ? null : introAt + tracker.list.length * introCardMs;
  const inIntro = introEnd !== null && now < introEnd;
  if (inIntro && cardsAt.current === null) cardsAt.current = now;
  // (A challenge done during the intro opens the list once the intro is over.)
  const shownFrom = (at: number) => Math.max(at, introEnd ?? at);
  const fresh = [...tracker.doneAt].filter(([, at]) => introEnd !== null && now >= shownFrom(at) && now < shownFrom(at) + doneOpenMs).map(([id]) => id);
  const auto = !inIntro && fresh.length > 0;
  const opened = tracker.opened;
  const open = opened || auto;
  // (The next moment the screen changes on its own: the intro's end, a check's list closing.)
  useEffect(() => {
    const next = [introEnd, ...[...tracker.doneAt.values()].map((at) => shownFrom(at) + doneOpenMs), ...[...tracker.doneAt.values()].map(shownFrom)].filter((t): t is number => t !== null && t > now);
    if (!next.length) return;
    const id = setTimeout(() => redraw((n) => n + 1), Math.min(...next) - now + 16);
    return () => clearTimeout(id);
  });
  const done = tracker.progress.filter((p) => p.done).length;
  const label = say("boss.challengesDone", { n: done, of: tracker.list.length });
  return (
    <>
      {inIntro && introAt !== null && (
        <div class="mc-intro" role="status" aria-label={say("boss.theseChallenges")}>
          {tracker.list.map((c, i) => (
            <div key={c.id} class={`mc-card${c.mandatory ? " must" : ""}`} style={{ animationDuration: `${introCardMs}ms`, animationDelay: `${introAt + i * introCardMs - (cardsAt.current ?? now)}ms` }}>
              <ChallengeText c={c} />
            </div>
          ))}
        </div>
      )}
      <div class={`mc-box${open ? " open" : ""}${auto && !opened ? " auto" : ""}`} data-intro={inIntro || undefined}>
        <button type="button" class="mc-tab" aria-expanded={open} aria-label={label} onClick={() => ((tracker.opened = !open), redraw((n) => n + 1))}>
          <Glyph id="target" />
          <span class="mc-count">
            {done}/{tracker.list.length}
          </span>
        </button>
        {open && (
          <ul class="mc-list" aria-label={say("boss.challenges")}>
            {tracker.list.map((c, i) => (
              <ChallengeRow key={c.id} c={c} p={tracker.progress[i]!} fresh={fresh.includes(c.id)} since={shownFrom(tracker.doneAt.get(c.id) ?? now)} />
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function ChallengeText({ c }: { c: Challenge }) {
  return (
    <>
      <span class="mc-tag"><Fit k={c.mandatory ? "boss.required" : "boss.bonus"} /></span>
      <strong class="mc-words">{told("boss", c.words)}</strong>
      <ChallengeRewardChip reward={c.reward} />
    </>
  );
}

function ChallengeRow({ c, p, fresh, final = false, since }: { c: Challenge; p: ChallengeProgress; fresh: boolean; /** The result screen's: no count. */ final?: boolean; /** When its check began (a copy drawn again carries on from there: a negative delay from when it was first drawn). */ since?: number }) {
  const born = useRef(Date.now()).current;
  const state = p.done ? "done" : p.failed ? "failed" : "open";
  return (
    <li class={`mc-row ${state}${fresh ? " fresh" : ""}${c.mandatory ? " must" : ""}`} data-id={c.id}>
      <span class="mc-mark" style={fresh && since !== undefined ? { animationDelay: `${since - born}ms` } : undefined} role="img" aria-label={say(p.done ? "boss.chDone" : p.failed ? "boss.chMissed" : "boss.chOpen")} />
      <span class="mc-row-text">
        <span class="mc-tag"><Fit k={c.mandatory ? "boss.required" : "boss.bonus"} /></span>
        <span class="mc-words">{told("boss", c.words)}</span>
      </span>
      <span class="mc-side">
        {c.counted && !p.done && !final && (
          <span class="mc-progress">
            {p.count}/{p.goal}
          </span>
        )}
        <ChallengeRewardChip reward={c.reward} />
      </span>
    </li>
  );
}

/** The result screen's card (the end screen's width, as every box there): each challenge done or not, and what they earned. */
export function ChallengeResultCard({ list, result }: { list: readonly Challenge[]; result: ChallengeResult }) {
  return (
    <div class="mc-result" role="group" aria-label={say("boss.challenges")}>
      <div class="mc-result-title">{say("boss.challenges")}</div>
      <ul class="mc-list">
        {list.map((c) => {
          const done = !!result.challenges.find((r) => r.id === c.id)?.done;
          return <ChallengeRow key={c.id} c={c} p={{ id: c.id, count: 0, goal: c.goal, done, failed: !done }} fresh={false} final />;
        })}
      </ul>
      <div class="mc-earned">
        {result.rewards.length ? (
          <>
            <span>{say("boss.youEarned")}</span>
            {result.rewards.map((r) => (
              <ChallengeRewardChip key={r.piece} reward={r} />
            ))}
          </>
        ) : (
          <span class="muted">{say(result.cleared ? "boss.noPieces" : list.some((c) => c.mandatory) ? "boss.winRequired" : "boss.winToEarn")}</span>
        )}
      </div>
    </div>
  );
}
