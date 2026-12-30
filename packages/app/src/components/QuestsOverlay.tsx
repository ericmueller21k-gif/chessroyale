import { questGoal, questName } from "../quest-words.ts";
import { Fit } from "./Fit.tsx";
import { num, t } from "../i18n/index.ts";
import { useCallback, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BossPortrait } from "./BossPortrait.tsx";
import { QUESTS, type QuestIcon, type QuestView, type StreakView } from "@chessroyale/core";
import { questSound, warmQuestSounds } from "../sound.ts";
import { ForgeCrateArt, KeyArt, WinterCrateArt } from "./Items.tsx";
import { SwordArt } from "../scoresheets/sword-art.tsx";
import { questCountdowns, useQuests, useQuestsDot } from "../quests.ts";
import { StreakNote, StreakTrack, yourStreak } from "./StreakTrack.tsx";
import { refreshProfile } from "../account.ts";
import { useAccount } from "../screens/Profile.tsx";
import { useQuiet } from "../scoresheets/focus.ts";

/**
 * The daily quests overlay (design: notes/briefs/design-xp-quests.md, section 5; Eric's reference of Nov 9): a framed card over
 * home, the HunChess app icon in a crest, "Daily Quests", when the dailies renew, your day streak (Dec 4: StreakTrack.tsx, the week as
 * bubbles on a line and today's reward; a tap opens how it works), then one row per quest (its picture, name, goal,
 * progress bar and count, its reward drawn with the shop's art) and "Got it". Two daily rows and the weekly one under its own
 * label and countdown. Each daily has a small reroll button (each its own free one a day: greyed once used, or on a finished quest). The ×,
 * "Got it", Escape or a tap outside close it.
 *
 * Progress shown (Eric, Nov 10: "it does like a little like animation to like move it towards ... the goal"; QUESTS.show): given
 * `from` (each quest a game moved, with its old count), the moved rows start at their old counts and slide to their new ones one
 * after another, the count ticking up with the bar (questSound "tick"). One that finishes gets its finish: the bar fills and glows,
 * the row pops, the check pops in, "Done!", its reward bursts, and questSound "done". Only the row whose turn it is redraws, a frame
 * at a time (its fill's transform and its count's text, as the XP box's: nothing else moves). Reduced motion: the new counts at once.
 *
 * It draws what it's given and calls back (Nov 9, phase 3: home gives it the server's quests, quests.ts; the server deals, counts,
 * rerolls and pays them, server/quests.ts). Eric approved its look (the mockup of Nov 9).
 */

/** A quest's row (core's quests.ts: the server answers these). */
export type { QuestIcon, QuestView };

export interface QuestsOverlayProps {
  /** The dailies (two, or three with one carried over; in order), then the weekly. */
  quests: readonly QuestView[];
  /** Until the next daily quests ("12h"). */
  dailyResetIn: string;
  /** Until the weekly resets ("4d"). */
  weeklyResetIn: string;
  /** PAUSE_REWARDS is on: the head says quests are paused, in place of the countdown. */
  paused?: boolean;
  /** Each quest a game moved, with the count it had (home, after a game): those slide to their counts, one after another. */
  from?: Readonly<Record<string, number>> | null;
  onReroll: (id: string) => void;
  onClose: () => void;
  /** Your day streak, drawn as a track under the title (StreakTrack.tsx). Undefined until it's read: the same panel, greyed. */
  streak: StreakView | undefined;
}

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The slide's ease: quick, then settling on the new count. */
const ease = (t: number) => 1 - (1 - t) ** 3;

const count = (n: number) => num(n);

/** A clock, drawn as the top bar's icons are. (Exported, Dec 18: the Holiday Dungeon's card in town shows its days left beside it.) */
export const ClockIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

/** Reroll: two arrows round. */
const RerollIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8" />
    <path d="M4 3v5h5" />
    <path d="M4 13a8 8 0 0 0 14.3 4.9L20 16" />
    <path d="M20 21v-5h-5" />
  </svg>
);

/** A scroll with a check: the Quests entry on home. */
export const QuestsIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M7 3h11a2 2 0 0 1 2 2v1h-4" />
    <path d="M16 6v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1h10" />
    <path d="M7 3a2 2 0 0 0-2 2v13" />
    <path d="M8.5 11.5l2 2 3.5-4" />
  </svg>
);

/**
 * The quests icon in a phone's top bar (Nov 9; an outline since Nov 10, like the gear): a clipboard with its check, in the text
 * color with no fill (the body's line stops at the clip, so nothing crosses it). QuestsIcon above stays the panels' icon.
 */
export const QuestsBarIcon = () => (
  <svg viewBox="0 0 24 24" width="29" height="29" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M8 4H6.5A2.5 2.5 0 0 0 4 6.5v13A2.5 2.5 0 0 0 6.5 22h11a2.5 2.5 0 0 0 2.5-2.5v-13A2.5 2.5 0 0 0 17.5 4H16" />
    <rect x="8" y="2" width="8" height="4" rx="1.2" />
    <path d="M8.5 13.2l2.3 2.3 4.2-4.4" />
  </svg>
);

/**
 * The Quests button's green dot (Eric, Dec 17: "a little green indicator light ... you made progress on the quest", phone and computer):
 * a quest moved since you last opened the overlay. Home's dot (`.fd-dot`) on the button's top-right corner, over it, so nothing moves.
 */
export function QuestsDot() {
  const dot = useQuestsDot();
  const quiet = useQuiet();
  return dot && !quiet ? <span class="fd-dot quests-dot" data-testid="quests-dot" aria-hidden="true" /> : null;
}

/** The quest's picture, in its tile (the Item Forger's, Dec 17: the Forge's dull sword, upright). */
export function QuestPicture({ icon }: { icon: QuestIcon }) {
  if (icon.kind === "boss") return <BossPortrait boss={{ name: icon.boss, icon: "" }} class="qo-boss" label="" />;
  if (icon.kind === "forge") return <SwordArt look="dull" cls="qo-forge" />;
  if (icon.kind === "squad")
    return (
      <span class="hb-pieces qo-pieces qo-squad" aria-hidden="true">
        <piece class="white pawn" />
        <piece class="white pawn" />
        <piece class="white pawn" />
      </span>
    );
  return (
    <span class="hb-pieces qo-pieces qo-board" aria-hidden="true">
      <piece class={`white ${icon.piece}`} />
    </span>
  );
}

/** A reward: the XP in gold, then the crate and the key as the shop draws them (the Item Forger's: the Forge's sword and the Forge Crate). */
function Reward({ reward }: { reward: QuestView["reward"] }) {
  const parts = [t("quests.xp", { n: count(reward.xp) })];
  if (reward.crates) parts.push(t("quests.crates", { n: reward.crates }));
  if (reward.keys) parts.push(t("quests.keys", { n: reward.keys }));
  if (reward.forges) parts.push(reward.forges === 1 ? t("quests.aForge") : t("quests.forges", { n: reward.forges }));
  if (reward.forgeCrates) parts.push(reward.forgeCrates === 1 ? t("quests.aForgeCrate") : t("quests.forgeCrates", { n: reward.forgeCrates }));
  return (
    <div class="qo-reward" aria-label={t("quests.rewardSay", { things: parts.join(", ") })}>
      <span class="qo-reward-tag" aria-hidden="true">
        <Fit k="quests.reward" />
      </span>
      <span class="qo-xp" aria-hidden="true">
        {t("quests.xpPlus", { n: count(reward.xp) })}
      </span>
      {(reward.crates || reward.keys || reward.forges || reward.forgeCrates) && (
        <span class="qo-things" aria-hidden="true">
          {!!reward.crates && (
            <span class="qo-thing">
              <WinterCrateArt />
              <small>{reward.crates === 1 ? <Fit k="quests.crate" /> : <Fit k="quests.crateMany" vars={{ n: reward.crates }} />}</small>
            </span>
          )}
          {!!reward.keys && (
            <span class="qo-thing">
              <KeyArt />
              <small>{reward.keys === 1 ? <Fit k="quests.key" /> : <Fit k="quests.keyMany" vars={{ n: reward.keys }} />}</small>
            </span>
          )}
          {!!reward.forges && (
            <span class="qo-thing qo-thing-sword">
              <SwordArt look="dull" />
              <small>{reward.forges === 1 ? <Fit k="quests.forge" /> : <Fit k="quests.forgeMany" vars={{ n: reward.forges }} />}</small>
            </span>
          )}
          {!!reward.forgeCrates && (
            <span class="qo-thing">
              <ForgeCrateArt />
              {/* ("Crate" as every quest crate, the review of #1444: its art says FORGE, and "Forge Crate" wrapped the row at 360 px.) */}
              <small>{reward.forgeCrates === 1 ? <Fit k="quests.crate" /> : <Fit k="quests.crateMany" vars={{ n: reward.forgeCrates }} />}</small>
            </span>
          )}
        </span>
      )}
    </div>
  );
}

/**
 * A quest's row. `from` (a moved quest, until its turn is over): the count it starts at; `go`: its turn, sliding to its count, then
 * `onShown` after its finish (or a short gap).
 */
function QuestRow({ q, onReroll, from, go = false, onShown }: { q: QuestView; onReroll: (id: string) => void; from?: number; go?: boolean; onShown?: () => void }) {
  const [finished, setFinished] = useState(false);
  const fill = useRef<HTMLSpanElement>(null);
  const counted = useRef<HTMLSpanElement>(null);
  // (The slide, from its first frame: a layout effect, so its sound plays as it starts (LESSONS.md). Each frame sets only the fill's
  // transform and the count's text, as the XP box's; the row draws again once, as it ends.)
  useLayoutEffect(() => {
    if (!go || from === undefined) return;
    const S = QUESTS.show;
    const to = Math.min(q.progress, q.target);
    const text = counted.current?.firstChild;
    let raf = 0;
    let wait = 0;
    let last = Math.round(from);
    let tickAt = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / S.slideMs);
      const v = from + (to - from) * ease(t);
      if (fill.current) fill.current.style.transform = `scaleX(${Math.min(1, v / q.target)})`;
      // (The count goes up as the bar passes halfway to it: it ticks with the bar, not at the slide's end.)
      const n = Math.round(v);
      if (n !== last && now - tickAt >= S.tickGapMs) {
        last = n;
        tickAt = now;
        if (text instanceof Text && n < q.target) text.data = `${count(n)}/${count(q.target)}`;
        questSound("tick");
      }
      if (t < 1) {
        raf = requestAnimationFrame(frame);
        return;
      }
      const finishes = to >= q.target;
      if (finishes) {
        setFinished(true);
        questSound("done");
      }
      wait = window.setTimeout(() => onShown?.(), finishes ? S.finishMs : S.gapMs);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(wait);
    };
  }, [go]);
  // (What the row draws: its old count while it waits its turn and slides (each frame then sets the fill and the count), its own
  // once its turn is over, or as it finishes.)
  const at = from === undefined || finished ? q.progress : from;
  const done = at >= q.target;
  const share = Math.min(1, at / q.target);
  const canReroll = q.period === "daily" && q.canReroll && q.progress < q.target;
  return (
    <li class={`qo-row${q.period === "weekly" ? " weekly" : ""}${done ? " done" : ""}${finished ? " qo-finish" : ""}${from !== undefined ? " qo-moving" : ""}`} data-quest={q.id}>
      <span class="qo-pic">
        <QuestPicture icon={q.icon} />
        {done && (
          <span class="qo-check" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
        )}
      </span>
      <div class="qo-text">
        <div class="qo-name-line">
          <strong class="qo-name">{questName(q)}</strong>
          {/* (Dailies only; always there, greyed when it can't be used: this daily's reroll spent today, or the quest done. Nothing hidden.
              The Item Forger's, Dec 17: always greyed, since it can't be swapped.) */}
          {q.period !== "weekly" && (
            <button
              type="button"
              class="qo-reroll"
              disabled={!canReroll}
              aria-label={q.period === "once" ? t("quests.rerollNever") : q.progress >= q.target ? t("quests.rerollDone") : canReroll ? t("quests.reroll", { name: questName(q) }) : t("quests.rerollUsed")}
              title={t(q.period === "once" ? "quests.swapNever" : q.progress >= q.target ? "quests.doneShort" : canReroll ? "quests.swap" : "quests.swapUsed")}
              onClick={() => canReroll && onReroll(q.id)}
            >
              <RerollIcon />
            </button>
          )}
        </div>
        <span class="qo-goal">{questGoal(q)}</span>
        <div class="qo-progress">
          <span class="qo-bar" role="progressbar" aria-label={t("quests.progress", { name: questName(q) })} aria-valuemin={0} aria-valuemax={q.target} aria-valuenow={Math.min(at, q.target)}>
            <span class="qo-fill" ref={fill} style={{ transform: `scaleX(${share})` }} />
          </span>
          <span class="qo-count" ref={counted}>
            {done ? t("quests.done") : `${count(at)}/${count(q.target)}`}
          </span>
        </div>
      </div>
      <Reward reward={q.reward} />
    </li>
  );
}

export function QuestsOverlay({ quests, dailyResetIn, weeklyResetIn, paused, from, onReroll, onClose, streak }: QuestsOverlayProps) {
  const ok = useRef<HTMLButtonElement>(null);
  // (How the streak works, open over the card: Escape closes it first, and "Got it" has the focus again after.)
  const [note, setNote] = useState(false);
  const noteUp = useRef(false);
  noteUp.current = note;
  const closeNote = useCallback(() => {
    setNote(false);
    ok.current?.focus({ preventScroll: true });
  }, []);
  // (The moved quests in the overlay's order, decided once as it opens; reduced motion: none, the new counts at once.)
  const [moved] = useState(() => (from && !reduced() ? quests.filter((q) => from[q.id] !== undefined).map((q) => q.id) : []));
  // (Whose turn it is: -1 until `show.startMs` after it opens, then each moved quest's in order; past the end, all shown.)
  const [turn, setTurn] = useState(-1);
  useLayoutEffect(() => {
    if (from && reduced() && quests.some((q) => from[q.id] !== undefined && q.progress >= q.target)) questSound("done");
    if (!moved.length) return;
    warmQuestSounds();
    const t = setTimeout(() => setTurn(0), QUESTS.show.startMs);
    return () => clearTimeout(t);
  }, []);
  const rowProps = (q: QuestView) => {
    const i = moved.indexOf(q.id);
    if (i < 0 || i < turn) return {};
    return { from: from![q.id], go: i === turn, onShown: () => setTurn(i + 1) };
  };
  // (The streak is the profile's, read when the page loaded or a game was counted: read again as the pop-up opens, so a day that has
  // turned since (08:00 UTC) shows as today to play. Once per opening; an answer that fails leaves what's drawn.)
  useLayoutEffect(() => void refreshProfile().catch(() => undefined), []);
  // (A layout effect, as the other notices': Escape closes it from its first frame, and "Got it" has the focus.)
  useLayoutEffect(() => {
    ok.current?.focus({ preventScroll: true });
    // (Its Escape is its own, heard first: nothing under it (a page layer, a screen, the town) acts on it too.)
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), noteUp.current ? closeNote() : onClose());
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  // (The Item Forger first among the dailies, Dec 17: the server answers it first.)
  const dailies = quests.filter((q) => q.period !== "weekly");
  const weekly = quests.filter((q) => q.period === "weekly");
  return (
    <div class="qo-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="qo-card qo-quests" role="dialog" aria-modal="true" aria-labelledby="qo-title">
        <span class="qo-crest" aria-hidden="true">
          <img class="qo-crest-img" src="/icons/icon.svg" alt="" />
        </span>
        <button type="button" class="qo-x" aria-label={t("common.close")} onClick={onClose}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <header class="qo-head">
          <h2 id="qo-title" class="qo-title">
            <Fit k="quests.title" />
          </h2>
          <span class="qo-when">
            <ClockIcon />
            {paused ? t("quests.paused") : t("quests.newIn", { time: dailyResetIn })}
          </span>
        </header>
        <StreakTrack streak={streak} onAbout={() => setNote(true)} />
        <ul class="qo-rows">
          {dailies.map((q) => (
            <QuestRow key={q.id} q={q} onReroll={onReroll} {...rowProps(q)} />
          ))}
        </ul>
        <div class="qo-label">
          <span>{t("quests.weekly")}</span>
          <span class="qo-label-when">
            <ClockIcon />
            <Fit k="quests.resetsIn" vars={{ time: weeklyResetIn }} />
          </span>
        </div>
        <ul class="qo-rows">
          {weekly.map((q) => (
            <QuestRow key={q.id} q={q} onReroll={onReroll} {...rowProps(q)} />
          ))}
        </ul>
        <button type="button" class="fd-btn primary qo-ok" ref={ok} onClick={onClose}>
          <Fit k="common.gotIt" />
        </button>
      </div>
      {note && <StreakNote onClose={closeNote} />}
    </div>
  );
}

/**
 * Daily Quests over Chess Town on a computer (App.tsx's town layer, Nov 22: Eric, "you should be able to just click ... daily quests ...
 * without exiting out of Chesttown"): the same card as home's, read the same way (useQuests), shown as soon as the answer is in.
 */
export function QuestsLayer({ onClose }: { onClose: () => void }) {
  const q = useQuests(true, false, true);
  // (Read as it changes: the card reads the profile again as it opens.)
  const { profile } = useAccount();
  // (Closed here too, the 12 hours before it opens by itself start: Nov 24.)
  const close = useCallback(() => {
    q.close();
    onClose();
  }, [q.close, onClose]);
  if (!q.answer) return null;
  const left = questCountdowns(q.answer, q.receivedAt);
  return <QuestsOverlay quests={q.answer.quests} dailyResetIn={left.daily} weeklyResetIn={left.weekly} paused={!!q.answer.paused} from={q.from} onReroll={q.reroll} onClose={close} streak={yourStreak(profile?.streak)} />;
}
