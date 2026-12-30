import { bossCrateDef, crateDef, itemDef, type LockerCopy, type TutorialPartId } from "@chessroyale/core";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { openTutorialCrate, type TutorialCrateGot } from "../../account.ts";
import { BonusStage, OpenLayer } from "../../crate-open/CrateOpenStage.tsx";
import { t } from "../../i18n/index.ts";
import { masksDrawn } from "../../crate-open/masks.ts";
import { BonusCard, CrateOpening, stripRides, warmBossCrates } from "../../screens/Crates.tsx";
import { warmCrateSounds } from "../../sound.ts";
import { testParams } from "../../test-switches.ts";
import { firstCrate, setCrateUnseen } from "../crates.ts";
import "./free-crate.css";

/** The longest it waits for the server before it says the crate waits on the list (ms). */
const WAIT_MS = 10_000;
/** The server's own no: there's no crate, so nothing waits. (Not a lost answer, a busy server or a limit.) */
const refused = (e: unknown): boolean => [400, 404, 409].includes((e as { status?: number } | null)?.status ?? 0);

/** Drawn ahead while the part's last step plays (Dec 27): whichever crate it is, its picture, the light's masks and the sounds. */
export function warmFreeCrate(): void {
  warmBossCrates();
  void masksDrawn();
  warmCrateSounds();
}

/**
 * A finished part's free crate, opening by itself (Eric, Dec 27; docs/decisions/2026-12-27-tutorial-crates.md): which crate it is comes up as a
 * bonus crate's does, once all of it can be drawn (`BonusStage`), then that crate's own opening plays. `onDone`: its item has been seen, or there was none; with an item, the walk through
 * the locker comes next, with it. It's yours as the server answers: left before its item shows, it waits on the tutorials' list. `back`: what the
 * back gesture does here once the item has shown, the same as the card's button; before that it answers false. `scene`: a made-up one.
 */
export function FreeCrate({ part, onDone, back, scene }: { part: TutorialPartId; onDone: (walk: LockerCopy | null) => void; back?: { current: () => boolean }; scene?: TutorialCrateGot }) {
  const [got, setGot] = useState<TutorialCrateGot | null>(null);
  const [error, setError] = useState(false);
  const [up, setUp] = useState(false);
  const [opening, setOpening] = useState(false);
  const [walk] = useState(() => !!scene || firstCrate(part));
  const seen = useRef(false);
  useEffect(() => {
    let live = true;
    warmCrateSounds();
    if (!scene) setCrateUnseen(part, true);
    const late = () => new Promise<never>((_, no) => setTimeout(() => no(new Error("late")), WAIT_MS));
    (scene ? Promise.resolve(scene) : Promise.race([openTutorialCrate(part, testParams().get("tutorialcrate")), late()]))
      .then((r) => {
        if (!live) return;
        // (Opened before, on another device, and deleted since: nothing to show.)
        if (!r) return setCrateUnseen(part, false), onDone(null);
        setGot(r);
      })
      .catch((e: unknown) => {
        if (refused(e)) setCrateUnseen(part, false);
        if (!live) return;
        if (refused(e)) onDone(null);
        else setError(true);
      });
    return () => void (live = false);
  }, []);
  // (A crate newer than this page has no art here: the Beta Crate's is shown, and its item says to reload.)
  const crate = got && (crateDef(got.crate) ?? bossCrateDef(got.crate) ?? crateDef("beta-001")!);
  // (Its strip's drawings on their way while its card is up.)
  useEffect(() => void (crate && itemDef(got!.item.def) && stripRides(crate, got!)), [got]);
  const shown = () => {
    if (seen.current) return;
    seen.current = true;
    if (!scene) setCrateUnseen(part, false);
  };
  const close = () => {
    const it = got && itemDef(got.item.def) ? got.item : null;
    if (it) shown();
    onDone(it && walk ? ({ ...it, noTrade: true } as LockerCopy) : null);
  };
  useLayoutEffect(() => {
    if (back) back.current = () => seen.current && (close(), true);
    return () => void (back && (back.current = () => false));
  });
  return (
    // (The frame the opening's layer reads its place from: the whole window, nothing beside it. It has no box of its own.)
    <div class="fd-root framed free-crate" style={{ "--fd-menu": "0px", "--fd-rail": "0px" }}>
      {opening ? (
        <CrateOpening crate={crate!} force={{}} opener={() => Promise.resolve(got!)} free only={walk ? t("crates.toLocker") : undefined} onSeen={shown} onClose={close} />
      ) : (
        <OpenLayer label={t("tutorials.freeCrate")}>
          <div class="cox-head over">
            <h2 class="ff-title">{t("tutorials.freeCrate")}</h2>
            <p class={`cox-status${error ? " error" : up ? "" : " soon"}`} aria-live="polite">
              {error ? t("tutorials.crateLater") : up ? "" : t("crates.opening")}
            </p>
          </div>
          <div class="cox-room">
            <div class="cox-stages">
              {crate && (
                <BonusStage clear onUp={() => setUp(true)} onGone={() => setOpening(true)}>
                  <BonusCard crate={crate} says={t("tutorials.freeCrateBanner")} />
                </BonusStage>
              )}
              {error && (
                <button type="button" class="ff-button cox-done" onClick={() => onDone(null)}>
                  {t("crates.okGo")}
                </button>
              )}
            </div>
          </div>
        </OpenLayer>
      )}
    </div>
  );
}
