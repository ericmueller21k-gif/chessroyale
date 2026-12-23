import { RANKED_1V1, RANK_PROTECTION_LINE, rankSteps, type RankStep, type RankView } from "@chessroyale/core";
import type { ComponentChildren } from "preact";
import { ranked1v1Rank } from "../ranked.ts";
import { createPortal } from "preact/compat";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { RankEmblem } from "./RankEmblem.tsx";
import { Sheet } from "./Sheet.tsx";

const PLACING = "Placement ";

/**
 * A 1 v 1 rank as a small pill in its tier's color: "Gold II – 45", "Transcendent – 120", "Placement 2/5". The points are their own span, so
 * a narrow strip can drop them and give the name the room (Dec 17, styles.css `.dv-rank-pts`), and so is the word "Placement" (Dec 22); the text is the same everywhere.
 */
export function DuelRankPill({ rank, class: cls = "" }: { rank: RankView; class?: string }) {
  const cut = rank.label.lastIndexOf(" – ");
  return (
    <span class={`dv-rank ${cls}`} style={{ "--rank": rank.color }}>
      {rank.placement && rank.label.startsWith(PLACING) ? (
        <>
          <span class="dv-rank-word">{PLACING}</span>
          {rank.label.slice(PLACING.length)}
        </>
      ) : cut < 0 ? (
        rank.label
      ) : (
        <>
          {rank.label.slice(0, cut)}
          <span class="dv-rank-pts">{rank.label.slice(cut)}</span>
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
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" class="dv-rank-btn" data-tut={tut} aria-label={`${who}: ${rank.label}. All ranks`} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span class="dv-strip-emblem">
          <RankEmblem rank={rank} />
        </span>
        <DuelRankPill rank={rank} />
      </button>
      {/* (On the body: a strip's column may be contained, and a fixed sheet inside it would be cut to it.) */}
      {open && createPortal(<RanksSheet rank={rank} who={who} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

/** One rank's row: its emblem, its name and rough Elo, the player's name if it's theirs, and the RP it starts at. */
function RankRow({ r, on, tag }: { r: RankStep; on: boolean; tag: (on: boolean) => ComponentChildren }) {
  return (
    <li class={`rk-row${on ? " on" : ""}`} style={{ "--rank": r.color }} aria-current={on ? "true" : undefined}>
      <RankEmblem id={r.emblem} />
      <span class="rk-title">
        <span class="rk-name">{r.title}</span>
        <span class="rk-elo">{elo(r.elo.from, r.elo.to)}</span>
      </span>
      {tag(on)}
      <span class="rk-from">
        {r.top ? `Top ${r.top} · ` : ""}
        {r.from} RP
      </span>
    </li>
  );
}

const elo = (from: number, to: number | null) => `≈ ${to === null ? `${from}+` : `${from}–${to}`} Elo`;

/**
 * Every rank, the highest first, each with its emblem and the RP it starts at; `rank`'s own marked (placements: the last row).
 *
 * Folded by tier (Eric, Dec 13: "too messy to have to scroll ... I like the idea of tapping and then being able to unfold each one"): the
 * top two tiers (no divisions) are rows of their own; every other tier is one row with its emblem, name, rough Elo and the RP it starts at,
 * and a tap unfolds its divisions I to V (each as before), a tap again folds it, as the crates' odds do. The marked rank's tier, and your
 * own, start unfolded. The box keeps one height (styles.css `.rk-sheet`): only the list inside it scrolls.
 */
export function RanksSheet({ rank, who, onClose }: { rank: RankView; who: string; onClose: () => void }) {
  const list = useRef<HTMLOListElement>(null);
  const mine = ranked1v1Rank();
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
    .map((t) => ({ t, divs: steps.filter((r) => r.top === null && r.emblem.startsWith(`${t.name.toLowerCase()}-d`)) }))
    .reverse();
  const toggle = (tier: string) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(tier)) next.add(tier);
      return next;
    });
  return (
    <Sheet id="rk-title" title="Ranks" onClose={onClose} class="rk-sheet">
      <p class="rk-line">
        Each division is {RANKED_1V1.pointsPerDivision} RP. The top two are the top {RANKED_1V1.topTiers.map((t) => t.top).sort((a, b) => b - a).join(" and top ")} players from {RANKED_1V1.topFloor} RP.
        Each rank's Elo is a rough approximation.
      </p>
      {/* (Rank Protection, Eric's line: core support.ts. Above the list, which alone scrolls.) */}
      <p class="rk-line rk-protect" data-tut="ranks-protect">
        <b>Rank Protection.</b> {RANK_PROTECTION_LINE}
      </p>
      <ol class="rk-list" ref={list} data-tut="ranks-list">
        {tops.map((r) => (
          <RankRow key={r.emblem} r={r} on={!placing && rank.emblem === r.emblem} tag={tag} />
        ))}
        {tiers.map(({ t, divs }) => {
          const unfolded = open.has(t.name);
          const first = divs[divs.length - 1]!;
          const best = divs[0]!;
          const here = !placing && rank.tier === t.name;
          return (
            <li key={t.name} class={`rk-tier${unfolded ? " open" : ""}`} style={{ "--rank": t.color }}>
              <button type="button" class={`rk-fold${here ? " here" : ""}`} aria-expanded={unfolded} onClick={() => toggle(t.name)} data-testid="rk-fold">
                <RankEmblem id={best.emblem} />
                <span class="rk-title">
                  <span class="rk-name">{t.name}</span>
                  <span class="rk-elo">{elo(first.elo.from, best.elo.to)}</span>
                </span>
                {here && !unfolded && <span class="rk-who">{who}</span>}
                <span class="rk-from">{first.from} RP</span>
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
            <span class="rk-name">Placement</span>
          </span>
          {tag(placing)}
          <span class="rk-from">First {RANKED_1V1.placements.games} games</span>
        </li>
      </ol>
    </Sheet>
  );
}
