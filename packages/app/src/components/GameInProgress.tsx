import { t } from "../i18n/index.ts";
import { SOLO_ABANDON, bossDef } from "@chessroyale/core";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { OnTop } from "../back-steps.ts";
import { KEPT_NOT_LOADED, account, forfeitKeptSolo } from "../account.ts";
import { useAccount } from "../screens/Profile.tsx";
import { forfeitAsk, keptMoves, keptNote, keptReal, onForfeitAsk, resumeKeptSolo, type KeptSolo } from "../solo-kept.ts";
import { BossPortrait } from "./BossPortrait.tsx";
import { Confirm } from "./MatchMenu.tsx";

/** The boss's name as the card says it (the kit's; "the boss" for one this version doesn't know). */
const bossName = (id: string): string => bossDef(id)?.name ?? t("notices.theBoss");

/** What a Forfeit does now, by your moves (SOLO_ABANDON.minMoves): a loss past the mark, nothing under it. */
export const forfeitNote = (k: KeptSolo): string =>
  keptReal(k) ? t("notices.forfeitLoss") : t("notices.forfeitFree", { n: SOLO_ABANDON.minMoves });

/** The kept game whose card shows. */
const cardFor = ({ soloKept: k, profile }: ReturnType<typeof account>): KeptSolo | null => (k && profile && k.user === profile.user.id ? k : null);
/** The card or the question is up: it's on top of everything, so nothing else is asked and a back gesture is its own (App.tsx). */
export const keptAskUp = (): boolean => !!forfeitAsk() || !!cardFor(account());

/**
 * "You have a game in progress" (Eric, Nov 22, step 2): a solo boss battle this device kept (solo-kept.ts), on the app's load and as
 * Boss Battle opens (account.ts `soloKept`): the boss, your move number, Resume and Forfeit, side by side (nothing behind another tap,
 * docs/rules/eric.md). Over every screen, the confirm's card on its blurred layer; it waits for one of the two (no tap away). With it,
 * the question another solo game's start asks first while one is kept: "Forfeit your game in progress?" (Cancel, Forfeit).
 */
export function GameInProgress() {
  const k = cardFor(useAccount());
  const [, tick] = useState(0);
  useEffect(() => onForfeitAsk(() => tick((n) => n + 1)), []);
  const ask = forfeitAsk();
  const up = !!ask || !!k;
  // (Escape is the question's Cancel; the card waits for one of its two. Nothing under either hears it: LESSONS.md, Nov 11.)
  useLayoutEffect(() => {
    if (!up) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      forfeitAsk()?.answer(false);
    };
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, [up]);
  if (ask) {
    const k = ask.kept;
    return (
      <div class="mm-scrim gp-scrim" onClick={() => ask.answer(false)}>
        <Confirm
          heading={t("notices.forfeitAsk")}
          note={t("notices.forfeitAbout", { boss: bossName(k.boss), n: keptMoves(k), note: forfeitNote(k) })}
          go={t("notices.forfeit")}
          onCancel={() => ask.answer(false)}
          // (Ended meanwhile (its result sent): the start goes on too. A tab still playing it stops at its next keep.)
          onGo={() =>
            void forfeitKeptSolo(k).then((why) => {
              if (why === KEPT_NOT_LOADED) keptNote(t(why));
              ask.answer(why !== KEPT_NOT_LOADED);
            })
          }
        />
      </div>
    );
  }
  return k ? <KeptCard kept={k} /> : null;
}

function KeptCard({ kept: k }: { kept: KeptSolo }) {
  const resume = useRef<HTMLButtonElement>(null);
  // (Focus on Resume: Enter or a stray tap never forfeits.)
  useEffect(() => resume.current?.focus(), []);
  const def = bossDef(k.boss);
  const name = bossName(k.boss);
  return (
    <div class="mm-scrim gp-scrim">
      {/* (It waits for one of its two: the back gesture does nothing.) */}
      <OnTop close={() => {}} />
      <div class="mm-confirm gp-card" role="alertdialog" aria-modal="true" aria-labelledby="gp-title" aria-describedby="gp-note" data-testid="game-in-progress">
        <p class="gp-title" id="gp-title">
          {t("notices.gameInProgress")}
        </p>
        <div class="gp-boss">
          {def && <BossPortrait boss={{ name: def.name, icon: def.icon }} class="gp-face" label="" />}
          <span class="gp-line">
            {t("notices.bossMove", { boss: name, n: keptMoves(k) })}
          </span>
        </div>
        <p class="gp-note" id="gp-note">
          {forfeitNote(k)}
        </p>
        <div class="mm-confirm-actions">
          <button type="button" class="mm-btn" onClick={() => void forfeitKeptSolo(k).then((why) => why && keptNote(t(why)))}>
            {t("notices.forfeit")}
          </button>
          <button type="button" class="mm-btn gp-resume" ref={resume} onClick={() => resumeKeptSolo(k)}>
            {t("notices.resume")}
          </button>
        </div>
      </div>
    </div>
  );
}
