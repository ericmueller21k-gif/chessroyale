import { TUTORIAL, bossDef, type TutorialPartId } from "@chessroyale/core";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { useAccount } from "../screens/Profile.tsx";
import { BackStep } from "../back-steps.ts";
import { BossPortrait } from "../components/BossPortrait.tsx";
import { t, type Key } from "../i18n/index.ts";
import { showChest } from "./ChestButton.tsx";
import { ChestPicture } from "./ChestPicture.tsx";
import { hideHomeLink, openTutorial, showTutorials, useHomeLinkHidden } from "./open.ts";
import { placeIn } from "./place.ts";
import { finishedTutorials } from "./progress.ts";
import { useHoldTutorials } from "./take-in.ts";
import { chestOpened, chestWaits } from "../welcome-chest/unseen.ts";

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
 * The tutorials' list, opened from your card on home and from the bottom of Settings: the five parts, each played or not and there to play (again),
 * how many are done, and the Welcome Chest, greyed until all five are. It wears the Daily Quests pop-up's look (`qo-`, styles.css).
 */
export function Checklist() {
  useHoldTutorials();
  useAccount();
  const first = useRef<HTMLButtonElement>(null);
  const close = () => showTutorials(false);
  useLayoutEffect(() => {
    first.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), close());
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, []);
  const hidden = useHomeLinkHidden();
  const done = finishedTutorials();
  const all = TUTORIAL.parts.length;
  const next = TUTORIAL.parts.find((p) => !done.includes(p));
  const ready = chestWaits();
  const opened = chestOpened();
  /** The one tapped while a match is on: its own line says why nothing opened, and the list stays. */
  const [refused, setRefused] = useState<TutorialPartId | "chest" | null>(null);
  const play = (part: TutorialPartId | "chest") => (openTutorial(part) ? close() : setRefused(part));
  const about = (part: TutorialPartId | "chest", line: Key) => (
    <span class="tl-about" role={refused === part ? "status" : undefined}>
      {/* (Both lines are always there, one unseen, so the row is as tall either way and the name stays where it is.) */}
      <span class={refused === part ? "tl-unseen" : undefined}>{t(line)}</span>
      <span class={refused === part ? undefined : "tl-unseen"}>{t("tutorials.inMatch")}</span>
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
        <ol class="qo-rows">
          {TUTORIAL.parts.map((part) => {
            const played = done.includes(part);
            const label = t(placeIn(part) ? "tutorials.continue" : played ? "tutorials.again" : "tutorials.play");
            return (
              <li key={part} class={`tl-row${played ? " done" : ""}`} data-part={part}>
                <span class="qo-pic">
                  <Picture part={part} />
                  {played && <Check />}
                </span>
                <span class="tl-text">
                  <strong class="tl-name">{t(`tutorials.${part}`)}</strong>
                  {about(part, `tutorials.${part}About`)}
                </span>
                <button type="button" ref={part === (next ?? TUTORIAL.parts[0]) ? first : undefined} class={`tl-play${part === next ? " next" : ""}`} aria-label={`${label}: ${t(`tutorials.${part}`)}`} onClick={() => play(part)}>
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
            disabled={!ready && !opened}
            // (Opened: the same button plays its walk through your locker again.)
            onClick={() => (ready ? (close(), showChest(true)) : play("chest"))}
          >
            {t(!opened ? "tutorials.open" : placeIn("chest") ? "tutorials.continue" : "tutorials.again")}
          </button>
        </div>
        <label class="tl-hide">
          <input type="checkbox" checked={hidden} onChange={(e) => hideHomeLink(e.currentTarget.checked)} />
          {t("tutorials.hide")}
        </label>
      </div>
    </div>
  );
}
