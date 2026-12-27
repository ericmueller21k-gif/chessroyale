import { TUTORIAL, bossDef, type TutorialPartId } from "@chessroyale/core";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { useAccount } from "../screens/Profile.tsx";
import { BackStep } from "../back-steps.ts";
import { BossPortrait } from "../components/BossPortrait.tsx";
import { BetaCrateArt } from "../components/Items.tsx";
import { lazyGroup } from "../lazy.tsx";
import { t, type Key } from "../i18n/index.ts";
import { showChest } from "./ChestButton.tsx";
import { ChestPicture } from "./ChestPicture.tsx";
import { anyCrateWaits, crateComing, crateItems, crateWaits } from "./crates.ts";
import { CrateOddsPop } from "./crate/Odds.tsx";
import { hideHomeLink, matchOn, openTutorial, showTutorials, useHomeLinkHidden } from "./open.ts";
import { placeIn } from "./place.ts";
import { finishedTutorials } from "./progress.ts";
import { useHoldTutorials } from "./take-in.ts";
import { walkWith } from "../welcome-chest/got.ts";
import { chestOpened, chestWaits } from "../welcome-chest/unseen.ts";

const crates = lazyGroup(() => import("./crate/FreeCrate.tsx"), ["crates", "locker", "scoresheets"]);
const FreeCrate = crates.screen("FreeCrate", null);

const Check = () => (
  <span class="qo-check" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  </span>
);

/** Each part's picture, in the quests' dark tile. */
function Picture({ part }: { part: TutorialPartId }) {
  if (part === "boss") return <BossPortrait boss={{ name: bossDef("gingerbread")!.name, icon: "" }} class="qo-boss" label="" />;
  const pawns = part === "squads" ? 3 : 1;
  const piece = { crowd: "pawn", duel: "knight", squads: "pawn", tower: "rook" }[part];
  return (
    <span class={`hb-pieces qo-pieces ${pawns > 1 ? "qo-squad" : "qo-board"}`} aria-hidden="true">
      {Array.from({ length: pawns }, (_, i) => (
        <piece key={i} class={`white ${piece}`} />
      ))}
    </span>
  );
}

/**
 * The tutorials' list, opened from your card on home and from the bottom of Settings: the five parts, each played or not and there to play (again)
 * or with its free crate still to open, how many are done, and the Welcome Chest, greyed until all five are. It wears the Daily Quests pop-up's look (`qo-`, styles.css).
 */
export function Checklist() {
  useHoldTutorials();
  useAccount();
  const first = useRef<HTMLButtonElement>(null);
  const close = () => showTutorials(false);
  useLayoutEffect(() => {
    first.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => e.key === "Escape" && !over.current && (e.stopImmediatePropagation(), close());
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, []);
  const hidden = useHomeLinkHidden();
  const done = finishedTutorials();
  const all = TUTORIAL.parts.length;
  const next = TUTORIAL.parts.find((p) => !done.includes(p));
  const ready = chestWaits();
  const opened = chestOpened();
  /** The one tapped that didn't open, a match on or its crate's code not here: its own line says why, and the list stays. */
  const [refused, setRefused] = useState<{ row: TutorialPartId | "chest"; why: "tutorials.inMatch" | "tutorials.crateFailed" } | null>(null);
  const inMatch = (row: TutorialPartId | "chest") => setRefused({ row, why: "tutorials.inMatch" });
  // (A part's free crate, opening over the list; the odds window over it.)
  const [opening, setOpening] = useState<TutorialPartId | null>(null);
  const [odds, setOdds] = useState(false);
  const over = useRef(false);
  over.current = !!opening || odds;
  // (Its code is asked for as the list opens; a tap before it's here greys the buttons until it is, or says it couldn't open.)
  const [loading, setLoading] = useState(false);
  useEffect(() => void (anyCrateWaits() && crates.preload()), []);
  const openCrate = async (part: TutorialPartId) => {
    if (matchOn()) return inMatch(part);
    setRefused(null);
    setLoading(true);
    const here = await crates.preload();
    setLoading(false);
    if (here) setOpening(part);
    else setRefused({ row: part, why: "tutorials.crateFailed" });
  };
  const crateBack = useRef(() => false);
  const play = (part: TutorialPartId | "chest") => (openTutorial(part) ? close() : inMatch(part));
  const about = (part: TutorialPartId | "chest", line: Key) => (
    <span class="tl-about" role={refused?.row === part ? "status" : undefined}>
      {/* (Both lines are always there, one unseen, so the row is as tall either way and the name stays where it is.) */}
      <span class={refused?.row === part ? "tl-unseen" : undefined}>{t(line)}</span>
      <span class={refused?.row === part ? undefined : "tl-unseen"}>{t(refused?.row === part ? refused.why : "tutorials.inMatch")}</span>
    </span>
  );
  return (
    <div class="qo-back tl-back" onClick={(e) => e.target === e.currentTarget && close()}>
      <BackStep onClose={close} />
      <div class="qo-card tl-card" role="dialog" aria-modal="true" aria-labelledby="tl-title" data-testid="tutorials">
        <button type="button" class="qo-x" aria-label={t("tutorials.close")} onClick={close}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <header class="qo-head">
          <h2 id="tl-title" class="qo-title">
            {t("tutorials.title")}
          </h2>
          <span class="qo-when">{t("tutorials.count", { n: done.length, all })}</span>
        </header>
        {TUTORIAL.crates && (
          <div class="tl-crates">
            <span class="tl-crates-art">
              <BetaCrateArt />
            </span>
            <span class="tl-text">{t("tutorials.crates")}</span>
            <button type="button" class="tl-play" data-testid="tutorials-odds" onClick={() => setOdds(true)}>
              {t("tutorials.showOdds")}
            </button>
          </div>
        )}
        <ol class="qo-rows">
          {TUTORIAL.parts.map((part) => {
            const played = done.includes(part);
            const crate = crateWaits(part);
            const label = t(crate ? "tutorials.openCrate" : placeIn(part) ? "tutorials.continue" : played ? "tutorials.again" : "tutorials.play");
            return (
              <li key={part} class={`tl-row${played ? " done" : ""}`} data-part={part}>
                <span class="qo-pic">
                  <Picture part={part} />
                  {played && <Check />}
                </span>
                <span class="tl-text">
                  <strong class="tl-name">{t(`tutorials.${part}`)}</strong>
                  {about(part, crate ? "tutorials.crateWaits" : played && crateComing(part) ? "tutorials.crateComing" : `tutorials.${part}About`)}
                </span>
                <button type="button" ref={part === (next ?? TUTORIAL.parts[0]) ? first : undefined} class={`tl-play${part === next || crate ? " next" : ""}`} aria-label={`${label}: ${t(`tutorials.${part}`)}`} disabled={crate && loading} onClick={() => (crate ? void openCrate(part) : play(part))}>
                  {label}
                </button>
              </li>
            );
          })}
        </ol>
        <div class={`tl-chest${ready ? " ready" : ""}`}>
          <ChestPicture />
          <span class="tl-text">
            <strong class="tl-name">{t("tutorials.chest")}</strong>
            {about("chest", ready ? "tutorials.chestReady" : opened ? "tutorials.chestOpened" : "tutorials.chestAbout")}
          </span>
          <button
            type="button"
            class={`tl-play${ready ? " next" : ""}`}
            data-testid="tutorials-chest"
            disabled={!ready && (!opened || TUTORIAL.crates)}
            // (Opened, with the parts' free crates off: the same button plays its walk through your locker again.)
            onClick={() => (ready ? (close(), showChest(true)) : play("chest"))}
          >
            {t(!opened || TUTORIAL.crates ? "tutorials.open" : placeIn("chest") ? "tutorials.continue" : "tutorials.again")}
          </button>
        </div>
        <div class="tl-foot">
          {/* (The walk through the locker, by itself after the first crate: greyed while you have no item from one.) */}
          {TUTORIAL.crates && (
            <button type="button" class="tl-walk" data-testid="tutorials-walk" disabled={!crateItems().length} onClick={() => play("chest")}>
              {t(refused?.row === "chest" ? "tutorials.inMatch" : "tutorials.walk")}
            </button>
          )}
          <label class="tl-hide">
            <input type="checkbox" checked={hidden} onChange={(e) => hideHomeLink(e.currentTarget.checked)} />
            {t("tutorials.hide")}
          </label>
        </div>
      </div>
      {odds && <CrateOddsPop onClose={() => setOdds(false)} />}
      {opening && <BackStep onClose={() => crateBack.current() || setOpening(null)} />}
      {opening && <FreeCrate key={opening} part={opening} back={crateBack} onDone={(walk) => (setOpening(null), walk && !walkWith([walk]) && inMatch("chest"))} />}
    </div>
  );
}
