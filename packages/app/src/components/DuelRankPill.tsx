import { divisionShown, noRankShown, rankShown, rankTail, tierShown } from "../rank-words.ts";
import { asEnglish, t } from "../i18n/index.ts";
import { FitWords } from "./Fit.tsx";
import { RANKED_1V1, modeRankSettings, rankSteps, type RankMode, type RankStep, type RankView } from "@chessroyale/core";
import type { ComponentChildren } from "preact";
import { modeRankName, ranked1v1Rank } from "../ranked.ts";
import { useHoldTutorials } from "../tutorial/take-in.ts";
import { createPortal } from "preact/compat";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { RankEmblem } from "./RankEmblem.tsx";
import { emblemInk } from "../emblems/emblem-ink.ts";
import { Sheet } from "./Sheet.tsx";

/**
 * A 1 v 1 rank as a small pill in its tier's color: "Gold II – 45", "Transcendent – 120", "Placement 2/5". The points are their own span, so
 * a narrow strip can drop them and give the name the room (Dec 17, styles.css `.dv-rank-pts`), and so is the word "Placement" (Dec 22); the text is the same everywhere.
 */
export function DuelRankPill({ rank, class: cls = "" }: { rank: RankView; class?: string }) {
  const none = noRankShown(rank);
  // (A bot or a town game has no tier to name.)
  const division = none === null && <FitWords words={divisionShown(rank)} en={asEnglish(() => divisionShown(rank))} hold />;
  return (
    <span class={`dv-rank ${cls}`} style={{ "--rank": rank.color }}>
      {none !== null ? (
        <FitWords words={none} en={asEnglish(() => noRankShown(rank)!)} hold />
      ) : rank.placement ? (
        <>
          <span class="dv-rank-word">{division} </span>
          {rankTail(rank).trim()}
        </>
      ) : (
        <>
          {division}
          <span class="dv-rank-pts">{rankTail(rank)}</span>
        </>
      )}
    </span>
  );
}

/**
 * A player's rank in a 1 v 1 game's strip (Eric, Nov 25: "the emblem next to everyone... click on someone's rank and then it shows the
 * list of rankings"): their emblem (its box always there, empty in placements, as on the stage) and the pill, one button
 * that opens the Ranks pop-up with their rank marked. Ranked games only: a town or bot game keeps its pill alone (Duel.tsx DuelStrip).
 */
export function DuelRankButton({ rank, who, tut }: { rank: RankView; who: string; /** Its `data-tut` name (the tutorial's light). */ tut?: string }) {
  // (At half size, so its drawing, not its box, is what sits by the board.)
  const [top, bottom] = emblemInk(rank.emblem);
  return (
    <RankTap rank={rank} who={who} tut={tut} class="dv-rank-btn">
      <span class="dv-strip-emblem" style={{ marginTop: `${-top / 2}px`, marginBottom: `${(bottom - 48) / 2}px` }}>
        <RankEmblem rank={rank} />
      </span>
      <DuelRankPill rank={rank} />
    </RankTap>
  );
}

/**
 * Any rank as a button that opens the Ranks pop-up with it marked: a 1 v 1 game's strip, and your own rank on home and on your two profile
 * pages (Eric, Dec 30: "if you click on your actual rank, it pulls up the pop-up of the different ranks"). `mode`: 50 v 50's or Squads' rank.
 */
export function RankTap({ rank, who = t("common.you"), mode, shown = rankShown(rank), tut, class: cls, children }: { rank: RankView; who?: string; mode?: RankMode | null; /** The rank's words as they stand on screen ("Unranked"). */ shown?: string; tut?: string; class: string; children?: ComponentChildren }) {
  const [open, setOpen] = useState(false);
  useHoldTutorials(open);
  return (
    <>
      <button type="button" class={cls} data-tut={tut} aria-label={t("common.ranksAll", { who, rank: shown })} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {children}
      </button>
      {/* (On the body: a strip's column may be contained, and a fixed sheet inside it would be cut to it.) */}
      {open && createPortal(<RanksSheet rank={rank} who={who} mode={mode} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

/** One rank's row: its emblem, its name and rough Elo, the player's name if it's theirs, and the RP it starts at. */
function RankRow({ r, on, tag }: { r: RankStep; on: boolean; tag: (on: boolean) => ComponentChildren }) {
  const [tier, division] = r.emblem.split("-d");
  const rp = t("common.rankFrom", { n: r.from });
  return (
    <li class={`rk-row${on ? " on" : ""}`} style={{ "--rank": r.color }} aria-current={on ? "true" : undefined}>
      <RankEmblem id={r.emblem} />
      <span class="rk-title">
        <span class="rk-name">{divisionShown({ tier: tier!, division: division ? Number(division) : null })}</span>
        <span class="rk-elo">{elo(r.elo.from, r.elo.to)}</span>
      </span>
      {tag(on)}
      <span class="rk-from">{r.top ? t("common.rankTop", { n: r.top, rp }) : rp}</span>
    </li>
  );
}

const elo = (from: number, to: number | null) => t("common.rankElo", { range: to === null ? `${from}+` : `${from}–${to}` });

/**
 * Every rank, the highest first, each with its emblem and the RP it starts at; `rank`'s own marked (placements: the last row).
 *
 * Folded by tier (Eric, Dec 13: "too messy to have to scroll ... I like the idea of tapping and then being able to unfold each one"): the
 * top two tiers (no divisions) are rows of their own; every other tier is one row with its emblem, name, rough Elo and the RP it starts at,
 * and a tap unfolds its divisions I to V (each as before), a tap again folds it, as the crates' odds do. The marked rank's tier, and your
 * own, start unfolded. The box keeps one height (styles.css `.rk-sheet`): only the list inside it scrolls.
 *
 * `mode`: 50 v 50's or Squads' ranks, the same ladder with that mode's own placements, its name in the title.
 */
export function RanksSheet({ rank, who, mode, onClose }: { rank: RankView; who: string; mode?: RankMode | null; onClose: () => void }) {
  const list = useRef<HTMLOListElement>(null);
  const mine = mode ? null : ranked1v1Rank();
  const placements = (mode ? modeRankSettings(mode) : RANKED_1V1).placements.games;
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set([rank.tier, mine?.tier ?? ""].filter(Boolean)));
  useLayoutEffect(() => {
    // (The list alone scrolls, the marked row to its middle: scrollIntoView would scroll the sheet too, its title and ✕ out of view.)
    const ol = list.current;
    const row = ol?.querySelector<HTMLElement>("[aria-current]");
    if (ol && row) ol.scrollTop = row.offsetTop - (ol.clientHeight - row.offsetHeight) / 2;
  }, []);
  const placing = rank.placement !== null;
  const tag = (on: boolean) => on && <span class="rk-who">{who}</span>;
  const steps = rankSteps().reverse();
  const tops = steps.filter((r) => r.top !== null);
  // (The tiers with divisions, highest first; each one's divisions I to V, as the list had them.)
  const tiers = RANKED_1V1.tiers
    .map((tier) => ({ tier, divs: steps.filter((r) => r.top === null && r.emblem.startsWith(`${tier.name.toLowerCase()}-d`)) }))
    .reverse();
  const [wide, narrow] = RANKED_1V1.topTiers.map((x) => x.top).sort((a, b) => b - a);
  const toggle = (tier: string) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(tier)) next.add(tier);
      return next;
    });
  return (
    <Sheet id="rk-title" title={mode ? `${t("common.ranks")} · ${modeRankName(mode)}` : t("common.ranks")} onClose={onClose} class="rk-sheet">
      <p class="rk-line">
        {t("common.ranksAbout", { n: RANKED_1V1.pointsPerDivision, a: wide!, b: narrow!, from: RANKED_1V1.topFloor })}
      </p>
      {/* (Rank Protection, Eric's line: the Handbook's too, core support.ts RANK_PROTECTION_TEXT. Above the list, which alone scrolls.) */}
      <p class="rk-line rk-protect" data-tut="ranks-protect">
        <b>{t("common.rankProtection")}</b> {t("common.rankProtectionAbout")}
      </p>
      <ol class="rk-list" ref={list} data-tut="ranks-list">
        {tops.map((r) => (
          <RankRow key={r.emblem} r={r} on={!placing && rank.emblem === r.emblem} tag={tag} />
        ))}
        {tiers.map(({ tier, divs }) => {
          const unfolded = open.has(tier.name);
          const first = divs[divs.length - 1]!;
          const best = divs[0]!;
          const here = !placing && rank.tier === tier.name;
          return (
            <li key={tier.name} class={`rk-tier${unfolded ? " open" : ""}`} style={{ "--rank": tier.color }}>
              <button type="button" class={`rk-fold${here ? " here" : ""}`} aria-expanded={unfolded} onClick={() => toggle(tier.name)} data-testid="rk-fold">
                <RankEmblem id={best.emblem} />
                <span class="rk-title">
                  <span class="rk-name">{tierShown(tier.name)}</span>
                  <span class="rk-elo">{elo(first.elo.from, best.elo.to)}</span>
                </span>
                {here && !unfolded && <span class="rk-who">{who}</span>}
                <span class="rk-from">{t("common.rankFrom", { n: first.from })}</span>
                <span class="tier-chev" aria-hidden="true">
                  ›
                </span>
              </button>
              {/* (Its divisions stay in the page folded, only not drawn, so the list's rows are the same ones.) */}
              <ol class="rk-divs" hidden={!unfolded}>
                {divs.map((r) => (
                  <RankRow key={r.emblem} r={r} on={!placing && rank.emblem === r.emblem} tag={tag} />
                ))}
              </ol>
            </li>
          );
        })}
        <li class={`rk-row rk-placing${placing ? " on" : ""}`} aria-current={placing ? "true" : undefined}>
          <RankEmblem id={null} />
          <span class="rk-title">
            <span class="rk-name">{tierShown("Placement")}</span>
          </span>
          {tag(placing)}
          <span class="rk-from">{t("common.rankFirstGames", { n: placements })}</span>
        </li>
      </ol>
    </Sheet>
  );
}
