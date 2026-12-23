import { TUTORIAL, type TutorialPartId } from "@chessroyale/core";
import type { ComponentChildren } from "preact";
import { createPortal } from "preact/compat";
import { useEffect, useErrorBoundary, useLayoutEffect, useMemo, useReducer, useRef, useState } from "preact/hooks";
import { account } from "../account.ts";
import { BackHeld } from "../back-steps.ts";
import { Dim, holeOf, type SpotBox } from "../components/SpotLight.tsx";
import { holdOpening } from "../crate-open/cover.ts";
import { deviceNow, wearClock } from "../device-time.ts";
import { LoadFailed } from "../lazy.tsx";
import { captureError } from "../problems.ts";
import { BarsOnClock, TutorialClock } from "./clock.ts";
import { EndCard } from "./EndCard.tsx";
import { boxesOf, placeFor, sameBoxes, type Area } from "./light.ts";
import { leaveAll } from "./leave.ts";
import { warmMumble } from "./mumble-sound.ts";
import { Narrator, lineMs } from "./Narrator.tsx";
import { closeTutorial, openTutorial, type Opened } from "./open.ts";
import { Opening, type OpeningLook } from "./Opening.tsx";
import { PARTS } from "./parts.ts";
import { tutorialFinished, tutorialStarted } from "./progress.ts";
import { Runner, litNames } from "./runner.ts";
import { SkipAsk } from "./SkipAsk.tsx";
import type { Step, TutorialContext, TutorialPart } from "./types.ts";
import { lineText, loadWords, tt } from "./words.ts";
import "./tutorial.css";

/**
 * A tutorial on the screen (docs/areas/tutorial.md): the part's own View (the game's real screens over a scripted match), and over it the
 * kit's one layer, which takes every tap: the dim with its light, the glow, the narrator's box and the skip. The part's View is inert, so a
 * tap only ever does what the step says. The app under it stays as it was, hidden (`tut-on`), and the town under it draws no frames.
 */
// (Each part's demo is its own type; the kit only carries it.)
type AnyPart = TutorialPart<unknown>;

export function TutorialStage({ part, at }: Opened) {
  const [ready, setReady] = useState<AnyPart | null>(null);
  const [failed, setFailed] = useState(false);
  const [broken] = useErrorBoundary((e) => {
    captureError("render", e);
    closeOn(e);
  });
  const load = async () => {
    try {
      const [p] = await Promise.all([PARTS[part](), document.fonts?.ready]);
      await loadWords(p.words ?? [part]);
      await p.load?.();
      return p as AnyPart;
    } catch {
      return null;
    }
  };
  useEffect(() => {
    let live = true;
    void load().then((p) => live && (p ? setReady(p) : setFailed(true)));
    return () => void (live = false);
  }, []);
  useLayoutEffect(() => {
    document.documentElement.classList.add("tut-on");
    const release = holdOpening();
    return () => {
      document.documentElement.classList.remove("tut-on");
      release();
    };
  }, []);
  if (broken) return null;
  // (One hold on the back gesture for as long as it's open: until the part runs, Back leaves.)
  const back = useRef(closeTutorial);
  return (
    <>
      <BackHeld onBack={() => back.current()} />
      {ready ? <Running part={ready} at={at} back={back} /> : <Loading failed={failed && <LoadFailed load={async () => { const p = await load(); if (p) setReady(p); return p; }} onLoad={() => setFailed(false)} />} />}
    </>
  );
}

/** Until the part's code is here: the dark, or that it didn't load. Escape and Back leave it, and so does its own button once it failed. */
function Loading({ failed }: { failed: ComponentChildren }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), closeTutorial());
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, []);
  return (
    <div class="tut-root tut-loading">
      {failed}
      {failed && (
        <button type="button" class="tut-btn tut-leave" onClick={closeTutorial}>
          Go back
        </button>
      )}
    </div>
  );
}

/** Something in a part broke: the tutorial closes, and the app under it is as it was. (Still the page's error too, so the tests see it.) */
function closeOn(error: unknown): void {
  closeTutorial();
  queueMicrotask(() => {
    throw error;
  });
}

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The scene's box and light wait this long before they go, so a step that says its next line at once keeps them on the screen. */
const LINGER_MS = 90;
/** The longest the fifth part's end card waits for the server to say the Welcome Chest is there (ms). */
const CARD_WAIT_MS = 2500;
/** The beam: a moment of black, the light, then a breath before he speaks (ms); and the dark opening from your pawn. The first part's, and the others' shorter one. */
const BEAM = { blackMs: 700, litMs: 1300, upMs: 1200 };
const SHORT_BEAM = { blackMs: 250, litMs: 750, upMs: 800 };

function Running({ part, at, back }: { part: AnyPart; at: string | null; /** What the back gesture does now. */ back: { current: () => void } }) {
  const beam = part.id === TUTORIAL.parts[0] ? BEAM : SHORT_BEAM;
  const [, redraw] = useReducer((n: number, _: void) => n + 1, 0);
  const stage = useRef<HTMLDivElement>(null);
  const over = useRef<HTMLDivElement>(null);
  const pawnEl = useRef<HTMLDivElement>(null);
  const darkEl = useRef<HTMLDivElement>(null);
  const look = useRef<OpeningLook>("dark");
  const pawnUp = useRef(true);
  const [skipped, setSkipped] = useState(false);
  const [asking, setAsking] = useState(false);

  const run = useMemo(() => {
    const reduced = reducedMotion();
    let gone = false;
    const leaving: (() => void)[] = [];
    const clock = new TutorialClock(() => gone || redraw());
    const wait = (ms: number) => (runner.fast ? Promise.resolve() : new Promise<void>((r) => setTimeout(() => gone || r(), ms)));
    const ctx: TutorialContext = {
      you: { name: account().profile?.user.name ?? tt("tutorial.kit.you") },
      reduced,
      clock,
      wait,
      redraw: () => gone || redraw(),
      onLeave: (fn) => void (gone ? fn() : leaving.push(fn)),
      pawn: {
        off() {
          pawnUp.current = false;
          redraw();
        },
        async flyTo(target, ms = 800) {
          const el = pawnEl.current;
          const to = over.current ? boxesOf(target, over.current)[0] : undefined;
          if (el && to && !runner.fast) {
            const w = el.offsetWidth;
            const x = to.left + to.width / 2 - (el.offsetLeft + w / 2);
            const y = to.top + to.height / 2 - (el.offsetTop + el.offsetHeight / 2);
            el.animate([{ transform: "none" }, { transform: `translate(${x}px, ${y}px) scale(${to.width / w})` }], { duration: reduced ? 0 : ms, easing: "cubic-bezier(0.45, 0, 0.2, 1)", fill: "forwards" });
            await wait(reduced ? 0 : ms);
          }
          ctx.pawn.off();
        },
      },
    };
    const show = (l: OpeningLook) => {
      look.current = l;
      redraw();
    };
    // The opening is the part's first two steps, the kit's own: one runner, one way to tap through everything.
    const opening: Step<unknown>[] = [
      {
        id: "opening",
        before: async () => {
          await wait(beam.blackMs);
          show("beam");
          await wait(beam.litMs);
        },
        say: part.opening,
        vars: () => ({ name: ctx.you.name }),
      },
      {
        id: "lights",
        before: async () => {
          show("up");
          await wait(reduced ? 300 : beam.upMs);
          if (!part.keepPawn) pawnUp.current = false;
          show("gone");
        },
      },
    ];
    const runner: Runner<unknown> = new Runner<unknown>({ ...part, steps: [...opening, ...part.steps] }, part.open(ctx), {
      changed: () => redraw(),
      now: deviceNow,
      failed: closeOn,
      typeMs: lineMs,
      dark: async (on) => {
        darkEl.current?.classList.toggle("on", on);
        await wait(TUTORIAL.skipAheadMs);
      },
    });
    const leave = () => {
      gone = true;
      runner.leave();
      leaveAll(leaving);
    };
    return { ctx, runner, leave, bars: new BarsOnClock(clock) };
  }, []);
  const { ctx, runner } = run;

  useEffect(() => {
    warmMumble();
    if (!at) tutorialStarted(part.id);
    void runner.start(at);
    return run.leave;
  }, []);
  // (A pop-up the script opens is drawn on the page's body, outside the inert stage: it's made inert too, so nothing in it takes the focus.)
  useLayoutEffect(() => {
    const quiet = () => {
      for (const el of document.body.children) if (el instanceof HTMLElement && el.id !== "app" && el !== over.current) el.inert = true;
    };
    quiet();
    const seen = new MutationObserver(quiet);
    seen.observe(document.body, { childList: true });
    return () => {
      seen.disconnect();
      for (const el of document.body.children) if (el instanceof HTMLElement) el.inert = false;
    };
  }, []);

  const state = runner.state;
  const done = state.kind === "done" || skipped;
  const step = runner.step;
  // Until the end card (or any other way out: this effect's own end) the time on every screen is the match's. As the card comes, played or
  // skipped, the part is left: its scenes, sounds and match stop under it.
  useLayoutEffect(() => {
    if (!done) return wearClock(() => ctx.clock.screen());
    run.leave();
  }, [done]);
  // (Played to its last step from its first: neither a skip nor a test's jump into the middle counts. The card waits a moment for the fifth's
  // answer, so the Welcome Chest's button is on it from the start or not at all.)
  const [card, setCard] = useState(false);
  useEffect(() => {
    if (!done) return;
    if (part.plainEnd) return closeTutorial();
    let live = true;
    void (skipped || at ? Promise.resolve() : Promise.race([tutorialFinished(part.id), new Promise((r) => setTimeout(r, CARD_WAIT_MS))])).then(() => live && setCard(true));
    return () => void (live = false);
  }, [done]);
  // What's on the layer: the line up, or the last one for a moment after it (LINGER_MS).
  const shown = useRef<{ step: Step<unknown>; line: Extract<typeof state, { kind: "line" }> } | null>(null);
  if (state.kind === "line" && step) shown.current = { step, line: state };
  const [scene, setScene] = useState(true);
  useLayoutEffect(() => {
    if (state.kind === "line") return setScene(false);
    const t = setTimeout(() => setScene(true), LINGER_MS);
    return () => clearTimeout(t);
  }, [state]);
  const cur = scene && state.kind !== "line" ? null : shown.current;
  const glows = !done && state.kind === "line" && state.last && !!step?.only;

  const { lit, target, place, gliding, of } = useLight(over, cur?.step ?? null, done, () => stage.current && run.bars.sync(stage.current));

  const ask = () => {
    if (done) return;
    // (The line he was on is shown whole: he doesn't talk on behind the question.)
    if (state.kind === "line" && !runner.typed()) runner.tap(false);
    setAsking(true);
  };
  // (The back gesture asks too. On the end card it closes, as "Finish later".)
  back.current = () => {
    if (done) closeTutorial();
    else if (asking) setAsking(false);
    else ask();
  };
  const glow = useRef<HTMLButtonElement>(null);
  const tap = (onGlow: boolean) => {
    if (runner.tap(onGlow) || !glow.current || ctx.reduced) return;
    glow.current.animate([{ transform: "scale(1)" }, { transform: "scale(1.14)" }, { transform: "scale(1)" }], { duration: 260, easing: "ease-out" });
  };
  const inGlow = (e: PointerEvent | MouseEvent) => {
    const r = glows ? glow.current?.getBoundingClientRect() : undefined;
    return !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  };
  // A drag that ends on the glow counts as its tap (a finger's drag makes no click).
  const down = useRef<{ x: number; y: number; onGlow: boolean } | null>(null);
  const dragged = useRef(false);
  // A piece dragged to its square: let go there, the drop is the next step's tap, as soon as that step's glow is up.
  const dropped = useRef<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const d = dropped.current;
    const root = over.current?.getBoundingClientRect();
    if (!d || !root || !glows || !target || of !== step) return;
    dropped.current = null;
    const [x, y] = [d.x - root.left - target.left, d.y - root.top - target.top];
    if (x >= 0 && y >= 0 && x <= target.width && y <= target.height) tap(true);
  });

  // (Every key is the tutorial's: the app under it hears none.)
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => {
      const onButton = e.target instanceof HTMLElement && !!e.target.closest(".tut-over button") && e.target !== glow.current;
      e.stopImmediatePropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        if (asking) setAsking(false);
        else ask();
      } else if (!asking && !done && !onButton && (e.key === "Enter" || e.key === " " || e.key === "ArrowRight")) {
        e.preventDefault();
        if (!e.repeat) tap(glows);
      }
    };
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  });

  const View = part.View;
  const line = cur?.line ?? null;
  const text = line?.line ? lineText(line.line) : "";
  const boxStyle = place && { left: `${place.left}px`, top: `${place.top}px`, width: `${place.right - place.left}px`, height: `${place.bottom - place.top}px` };
  return (
    <div class="tut-root" data-tutorial={part.id} data-step={step?.id ?? ""} data-state={state.kind}>
      <div class="tut-stage" ref={stage} inert>
        <View demo={runner.demo} />
      </div>
      {createPortal(
        <div
          ref={over}
          class="tut-over"
          role="dialog"
          aria-modal="true"
          aria-label={tt(`tutorial.kit.${part.id}`)}
          onPointerDown={(e) => {
            down.current = { x: e.clientX, y: e.clientY, onGlow: inGlow(e) };
            dragged.current = false;
            dropped.current = null;
          }}
          onPointerUp={(e) => {
            const d = down.current;
            down.current = null;
            if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12 || asking || done || !(d.onGlow || inGlow(e))) return;
            dragged.current = true;
            if (!inGlow(e)) dropped.current = { x: e.clientX, y: e.clientY };
            tap(true);
          }}
          onClick={(e) => {
            if (dragged.current) return void (dragged.current = false);
            if (!asking && !done) tap(inGlow(e));
          }}
        >
          <Opening upMs={beam.upMs} look={look.current} name={ctx.you.name} pawn={pawnUp.current} pawnRef={pawnEl} />
          {!done && lit.length > 0 && <Dim id="tut-holes" class="tut-dim" holes={lit.map(holeOf)} glide={gliding} />}
          {/* (Under the glow: a glowing Back button beside it is the one tapped.) */}
          {!done && (
            <button type="button" class="tut-skip" data-testid="tut-skip" onClick={(e) => { e.stopPropagation(); ask(); }}>
              <span>{tt("tutorial.kit.skip")}</span>
            </button>
          )}
          {glows && target && (
            <button
              ref={glow}
              type="button"
              class={`tut-glow${gliding ? " glide" : ""}`}
              data-testid="tut-glow"
              aria-label={tt("tutorial.kit.tapGlow")}
              style={{ left: `${target.left}px`, top: `${target.top}px`, width: `${target.width}px`, height: `${target.height}px`, borderRadius: `${Math.max(target.radius, 4)}px` }}
            />
          )}
          <div class={`tut-box${line?.line && !done ? " on" : ""}`} data-testid="tut-box" style={boxStyle ?? undefined}>
            <Narrator text={text} at={line?.at ?? 0} whole={!!line?.whole} hint={tt(line?.last && cur?.step.only ? "tutorial.kit.tapGlow" : "tutorial.kit.tap")} hidden={!line?.line || done} />
          </div>
          <div ref={darkEl} class="tut-dark" aria-hidden="true" />
          {asking && !done && <SkipAsk onKeep={() => setAsking(false)} onSkip={() => { setAsking(false); setSkipped(true); }} />}
          {card && <EndCard part={part.id} skipped={skipped} onNext={(p: TutorialPartId) => openTutorial(p)} onClose={closeTutorial} />}
        </div>,
        document.body,
      )}
    </div>
  );
}

/**
 * What a step lights, followed on every frame it's up (a pawn walks, a board resizes), the glow's box, and where the narrator's box
 * stands: its one place for this screen's size, or its other one while the first would cover what's lit.
 */
function useLight(over: { current: HTMLDivElement | null }, step: Step<unknown> | null, done: boolean, onFrame: () => void) {
  const [s, set] = useState<{ lit: SpotBox[]; target: SpotBox | null; place: Area | null; gliding: boolean; /** The step they're for. */ of: Step<unknown> | null }>({ lit: [], target: null, place: null, gliding: false, of: null });
  const last = useRef(s);
  const lastStep = useRef<Step<unknown> | null>(null);
  const glideUntil = useRef(0);
  const at = useRef(0);
  const frame = useRef(onFrame);
  frame.current = onFrame;
  const measure = () => {
    const root = over.current;
    if (!root) return;
    const fresh = step !== lastStep.current;
    lastStep.current = step;
    if (fresh) {
      at.current = 0;
      glideUntil.current = last.current.lit.length && !reducedMotion() ? performance.now() + TUTORIAL.glideMs + 50 : 0;
    }
    const lit = step ? litNames(step as Step<never>).flatMap((n) => boxesOf(n, root)) : [];
    const target = step?.only ? (boxesOf(step.only, root)[0] ?? null) : null;
    const places = placesIn(root);
    const all = target ? [...lit, target] : lit;
    const free = [places[at.current]!, ...places];
    const pick = placeFor(free, all);
    if (pick > 0) at.current = pick - 1;
    const place = places[at.current]!;
    const gliding = performance.now() < glideUntil.current;
    const was = last.current;
    const samePlace = was.place && (["left", "top", "right", "bottom"] as const).every((k) => was.place![k] === place[k]);
    if (samePlace && step === was.of && gliding === was.gliding && sameBoxes(lit, was.lit) && sameBoxes(target ? [target] : [], was.target ? [was.target] : [])) return;
    last.current = { lit, target, place, gliding, of: step };
    set(last.current);
  };
  useLayoutEffect(measure);
  useEffect(() => {
    if (done) return;
    let raf = requestAnimationFrame(function tick() {
      frame.current();
      measure();
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [step, done]);
  return s;
}

/** The skip's strip at the top (tutorial.css). */
const STRIP_H = 28;

/** The narrator's places, his own first: on a phone the foot of the screen, else its top; on a computer the lower right corner, else the lower left. */
function placesIn(root: HTMLElement): Area[] {
  const css = getComputedStyle(root);
  const [W, H] = [root.clientWidth, root.clientHeight];
  const safe = { top: parseFloat(css.paddingTop) || 0, bottom: parseFloat(css.paddingBottom) || 0 };
  const box = (left: number, top: number, w: number, h: number): Area => ({ left, top, right: left + w, bottom: top + h });
  if (W >= 900) {
    const [w, h] = [340, 168];
    return [box(W - w - 16, H - h - 16, w, h), box(16, H - h - 16, w, h)];
  }
  const w = Math.min(520, W - 24);
  const h = 122;
  const left = Math.round((W - w) / 2);
  return [box(left, H - h - 12 - safe.bottom, w, h), box(left, STRIP_H + 8 + safe.top, w, h)];
}
