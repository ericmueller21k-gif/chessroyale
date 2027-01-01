import { Fit } from "./Fit.tsx";
import { t } from "../i18n/index.ts";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { AnywherePicture, HandbookPicture } from "./WalkPictures.tsx";
import { Dim, boxOf, holeOf, type SpotBox } from "./SpotLight.tsx";
import {
  anywhereWords,
  handbookWords,
  TUTORIAL_SEEN_KEY,
  shouldSaveSeen,
  shouldShowTutorial,
  slideSpotIds,
  tourRequested,
  tutorialSlides,
  type TutorialSlide,
} from "../tutorial.ts";

/**
 * The first-time walkthrough over the home screen. A slide's spots (every visible `data-tour` element for it: a computer has
 * some twice, in its side menu and on the home screen) are cut out of one dim layer: each cut-out is the element's exact box and
 * radius (a mask over the dim, so no page colour shows round it and the dim never covers a spot). A soft gold glow starts at each
 * element's edge and pulses; each element is lifted slightly (scaled from its centre). The highlights glide to the next slide's
 * spots; the bubble is docked at the bottom of the screen while the spots' centre is in the top half, and at the top once it is
 * past halfway, fading when it moves. The Handbook and Play anywhere are cards in the middle of the screen, each with its picture. Tap anywhere to go on,
 * except on the last slide: there only the OK button finishes it, with "Don't show me this again" under it, ticked from the start
 * (OK saves the flag; unticked, it closes for now). Skip (on the other slides) saves it too, and Escape follows the box (Dec 3, the
 * first-hour review: OK and Skip close it for good; Settings' "Show the walkthrough again" brings it back). `?tour=1` opens it from
 * the first slide whatever the flag says. Storage is read and written in try/catch.
 */

/** Settings' "Show the walkthrough again": a one-shot session flag (for when Home mounts) and an event (when it's mounted). */
export const WALKTHROUGH_REPLAY_KEY = "hunchess.tutorial.replay";
export const WALKTHROUGH_REPLAY_EVENT = "hunchess:walkthrough";

const DOCK_MOVE_MS = 180;
const GLIDE_MS = 250;

/** Where the box is: at the screen's foot or head, clear of what's lit, or a card in the middle. */
type Dock = "top" | "bottom" | "middle";

function readSeen(): string | null {
  try {
    return localStorage.getItem(TUTORIAL_SEEN_KEY);
  } catch {
    return null;
  }
}

/** Kept on the device: it doesn't open by itself again. */
function saveSeen(): void {
  try {
    localStorage.setItem(TUTORIAL_SEEN_KEY, "1");
  } catch {
    /* no storage: the walkthrough just shows again next time */
  }
}

/** Clears the "don't show again" flag and asks for the walkthrough to start over. */
export function replayWalkthrough(): void {
  try {
    localStorage.removeItem(TUTORIAL_SEEN_KEY);
  } catch {
    /* no storage */
  }
  try {
    sessionStorage.setItem(WALKTHROUGH_REPLAY_KEY, "1");
  } catch {
    /* no storage */
  }
  dispatchEvent(new Event(WALKTHROUGH_REPLAY_EVENT));
}

function replayAsked(): boolean {
  try {
    return sessionStorage.getItem(WALKTHROUGH_REPLAY_KEY) === "1";
  } catch {
    return false;
  }
}

/** Whether it was asked for: Settings' "Show the walkthrough again", or `?tour=1`. */
const walkthroughAsked = (): boolean => replayAsked() || tourRequested(location.search);

/** Whether the walkthrough opens as home mounts (home reads it on its first draw, so no pop-up opens by itself before it). */
export const walkthroughDue = (): boolean => walkthroughAsked() || shouldShowTutorial(readSeen());

function takeReplay(): boolean {
  try {
    const on = sessionStorage.getItem(WALKTHROUGH_REPLAY_KEY) === "1";
    sessionStorage.removeItem(WALKTHROUGH_REPLAY_KEY);
    return on;
  } catch {
    return false;
  }
}

function reducedMotion(): boolean {
  try {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** The elements a slide lights up: every one on screen with its `data-tour` id (a computer has some twice). */
function spotElements(slide: TutorialSlide): HTMLElement[] {
  for (const id of slideSpotIds(slide)) {
    const els = [...document.querySelectorAll<HTMLElement>(`[data-tour="${id}"]`)].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    if (els.length) return els;
  }
  return [];
}

/** How much a lit spot grows: a little more for the small top-bar icons. */
function litScale(el: HTMLElement): number {
  return el.classList.contains("fd-icon-btn") || el.closest(".fd-top") ? 1.12 : 1.05;
}

/**
 * `onOpenChange`: told whenever it opens or closes (home holds its pop-ups while it's open). `held`: one of home's pop-ups is already up
 * (one you tapped open); it stays open but unseen, and shows once that closes, so it's never over one (Dec 9).
 */
export function Walkthrough({ onOpenChange, held = false }: { onOpenChange?: (open: boolean) => void; held?: boolean }) {
  const [due, setDue] = useState<boolean>(() => {
    const on = walkthroughDue();
    takeReplay();
    return on;
  });
  const open = due && !held;
  const [step, setStep] = useState(0);
  const [dontShow, setDontShow] = useState(true);
  const [spots, setSpots] = useState<SpotBox[]>([]);
  const [gliding, setGliding] = useState(false);
  const [dock, setDock] = useState<Dock>("bottom");
  const [moving, setMoving] = useState(false);
  const targets = useRef<HTMLElement[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const slides = tutorialSlides();
  const slide = slides[step];
  const isLast = step === slides.length - 1;
  const reduce = reducedMotion();

  useLayoutEffect(() => onOpenChange?.(due), [due]);

  useEffect(() => {
    const again = () => {
      takeReplay();
      setStep(0);
      setDue(true);
    };
    addEventListener(WALKTHROUGH_REPLAY_EVENT, again);
    return () => removeEventListener(WALKTHROUGH_REPLAY_EVENT, again);
  }, []);

  // Light up the slide's spots: the old ones' lift comes off (it fades back, its transition stays), the new ones lift, and the
  // cut-outs glide to them. Measured with the new lift already in place (its centre doesn't move, so the box is the same).
  useLayoutEffect(() => {
    if (!open || !slide) return;
    const els = spotElements(slide);
    for (const prev of targets.current) if (!els.includes(prev)) prev.classList.remove("wt-lit");
    targets.current = els;
    for (const el of els) {
      el.classList.add("wt-track");
      if (reduce) el.classList.remove("wt-lit");
      else {
        el.style.setProperty("--wt-scale", String(litScale(el)));
        el.classList.add("wt-lit");
      }
    }
    setSpots(els.map((el) => boxOf(el, !reduce, root.current!, litScale(el))));
    if (reduce) return;
    setGliding(true);
    const t = setTimeout(() => setGliding(false), GLIDE_MS + 50);
    return () => clearTimeout(t);
  }, [open, step]);

  // Follow the targets on resize and scroll (the cut-outs follow at once; only a slide change glides).
  useEffect(() => {
    if (!open) return;
    const follow = () => root.current && setSpots(targets.current.map((el) => boxOf(el, el.classList.contains("wt-lit"), root.current!, litScale(el))));
    addEventListener("resize", follow);
    addEventListener("scroll", follow, true);
    return () => {
      removeEventListener("resize", follow);
      removeEventListener("scroll", follow, true);
    };
  }, [open, step]);

  // Take the lift off when the walkthrough closes or the screen goes.
  useEffect(() => {
    if (open) return;
    for (const el of targets.current) el.classList.remove("wt-lit");
    targets.current = [];
  }, [open]);
  useEffect(() => () => { for (const el of targets.current) el.classList.remove("wt-lit"); }, []);

  // The bubble docks at the bottom while the spots' centre is in the top half, else at the top. It fades out, jumps and fades in
  // only when it has to move.
  const top = spots.length ? Math.min(...spots.map((s) => s.top)) : 0;
  const bottom = spots.length ? Math.max(...spots.map((s) => s.top + s.height)) : 0;
  const wantDock: Dock = slide && slide.kind !== "spot" ? "middle" : spots.length && (top + bottom) / 2 >= (root.current?.offsetHeight ?? innerHeight) / 2 ? "top" : "bottom";
  useEffect(() => {
    if (wantDock === dock) {
      setMoving(false);
      return;
    }
    setMoving(true);
    const t = setTimeout(() => {
      setDock(wantDock);
      setMoving(false);
    }, reduce ? 0 : DOCK_MOVE_MS);
    return () => clearTimeout(t);
  }, [wantDock, dock]);

  /** Closes it. It's saved as seen when the box is ticked, as it starts (the last slide's OK, Escape), and by Skip. */
  const close = (dontShowAgain: boolean) => {
    if (shouldSaveSeen(dontShowAgain)) saveSeen();
    setDue(false);
  };
  // Tapping goes on, but never past the last slide: there only its OK (or Escape) closes it.
  const next = () => {
    if (!isLast) setStep(step + 1);
  };

  // (A layout effect, as every pop-up's: an effect waits for a paint, and an Escape pressed as it opened was lost. LESSONS.md, Nov 11.)
  useLayoutEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(dontShow);
      if (!isLast && (e.key === "Enter" || e.key === " " || e.key === "ArrowRight")) next();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  if (!open || !slide) return null;

  const { title, body } =
    slide.kind === "spot" ? slide.spot
    : slide.kind === "handbook" ? handbookWords(spotElements(slide)[0]?.dataset.tour === "handbook" ? "menu" : "settings")
    : anywhereWords();
  const card = slide.kind !== "spot";
  const holes = spots.map(holeOf);
  const spotClass = (s: SpotBox) => ["wt-spot", s.scale !== 1 ? "wt-spot-lit" : "", gliding ? "wt-glide" : ""].join(" ").trim();

  return (
    <div ref={root} class="wt-root" role="dialog" aria-modal="true" aria-label={t("tutorials.tour.label")} onClick={isLast ? undefined : next}>
      {/* The dim, with a hole for each lit element (a mask: the holes never dim, whatever overlaps them). */}
      <Dim id="wt-holes" holes={holes} glide={gliding} />
      {spots.map((s, i) => (
        // (Keyed by step under reduced motion, so each slide's spots fade in rather than gliding.)
        <div
          key={reduce ? `${step}-${i}` : `spot-${i}`}
          class={spotClass(s)}
          aria-hidden="true"
          style={{
            top: `${s.top}px`,
            left: `${s.left}px`,
            width: `${s.width}px`,
            height: `${s.height}px`,
            borderRadius: `${s.radius}px`,
            transform: s.scale !== 1 ? `scale(${s.scale})` : undefined,
          }}
        />
      ))}
      <div class={`wt-dock wt-dock-${dock}${moving ? " wt-moving" : ""}`}>
        {!isLast && !card && <p class="wt-tap">{t("tutorials.tour.tap")}</p>}
        {/* (A tap on the box goes on like a tap anywhere else, except on its own controls.) */}
        <div class={`wt-bubble${isLast ? "" : " wt-goes"}${card ? " wt-card" : ""}`} onClick={(e) => (e.target as Element).closest("button, a, label, input") && e.stopPropagation()}>
          <div class="wt-text" key={step}>
            {card && (slide.kind === "handbook" ? <HandbookPicture /> : <AnywherePicture />)}
            <div class="wt-row">
              <div class="wt-lead">
                <h2 class="wt-title">{title}</h2>
                <p class="wt-count">{t("tutorials.tour.of", { n: step + 1, max: slides.length })}</p>
              </div>
              <p class="wt-body">{body}</p>
              {!isLast && (
                <button type="button" class="wt-skip" onClick={(e) => { e.stopPropagation(); close(true); }}><Fit k="tutorials.tour.skip" /></button>
              )}
            </div>
          </div>
          {/* (A card covers the page's middle, where the line would lie over home's words: it's in the card.) */}
          {!isLast && card && <p class="wt-tap">{t("tutorials.tour.tap")}</p>}
          {isLast && (
            <div class="wt-finish">
              <label class="wt-check" onClick={(e) => e.stopPropagation()}>
                <input type="checkbox" checked={dontShow} onChange={(e) => setDontShow((e.target as HTMLInputElement).checked)} />
                {t("tutorials.tour.dontShow")}
              </label>
              <button type="button" class="wt-ok" onClick={(e) => { e.stopPropagation(); close(dontShow); }}>{t("common.ok")}</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
