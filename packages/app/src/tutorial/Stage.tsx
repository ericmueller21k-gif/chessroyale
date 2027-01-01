import { t } from "../i18n/index.ts";
import { TUTORIAL, type TutorialPartId } from "@chessroyale/core";
import type { ComponentChildren } from "preact";
import { createPortal } from "preact/compat";
import { useEffect, useErrorBoundary, useLayoutEffect, useMemo, useReducer, useRef, useState } from "preact/hooks";
import { account } from "../account.ts";
import { BackHeld } from "../back-steps.ts";
import { Dim, holeOf, type SpotBox } from "../components/SpotLight.tsx";
import { holdOpening } from "../crate-open/cover.ts";
import { deviceNow, wearClock } from "../device-time.ts";
import { LoadFailed, lazyGroup } from "../lazy.tsx";
import { dipMusic, undipMusic } from "../music.ts";
import { captureError } from "../problems.ts";
import { BarsOnClock, TutorialClock } from "./clock.ts";
import { chestPage } from "./ChestButton.tsx";
import { crateComing, crateToEarn, crateWaits } from "./crates.ts";
import { walkWith } from "../welcome-chest/got.ts";
import { Edge } from "./Edge.tsx";
import { EndCard } from "./EndCard.tsx";
import { aboutOf, boardsIn, boxesOf, atRest, bringUp, coming, covers, farFrom, inside, named, onKey, openBoards, opensWith, placeFor, placeUnder, placesFor, sameBoxes, standBy, thingsIn, wayOf, whole, type Area } from "./light.ts";
import { leaveAll } from "./leave.ts";
import { warmMumble } from "./mumble-sound.ts";
import { Narrator, lineMs } from "./Narrator.tsx";
import { closeTutorial, openTutorial, type Opened, type TutorialId } from "./open.ts";
import { Opening, openingPawn, pawnSquare, type OpeningLook, type OpeningPawn } from "./Opening.tsx";
import { PARTS } from "./parts.ts";
import { keepPlace, placeIn, setVoiceOff, tellButtons, toldButtons, voiceOff } from "./place.ts";
import { finishedTutorials, tutorialFinished, tutorialStarted } from "./progress.ts";
import { Runner, litNames } from "./runner.ts";
import { SkipAsk } from "./SkipAsk.tsx";
import { TopButtons } from "./TopButtons.tsx";
import { testParams } from "../test-switches.ts";
import type { Step, TutorialContext, TutorialPart } from "./types.ts";
import { lineText, loadWords, tt } from "./words.ts";
import "./tutorial.css";

/**
 * A tutorial on the screen (docs/areas/tutorial.md): the part's own View (the game's real screens over a scripted match), and over it the
 * kit's one layer, which takes every tap: the dim with its light, the glow, the narrator's box and the skip. The part's View is inert, so a
 * tap only ever does what the step says. The app under it stays as it was, hidden (`tut-on`), and the town under it draws no frames.
 */
const crates = lazyGroup(() => import("./crate/FreeCrate.tsx"), ["crates", "locker", "scoresheets"]);
const FreeCrate = crates.screen("FreeCrate", null);
const isPart = (p: TutorialId): p is TutorialPartId => (TUTORIAL.parts as readonly string[]).includes(p);
// (Each part's demo is its own type; the kit only carries it.)
type AnyPart = TutorialPart<unknown>;
/** A part with everything it shows first loaded, your own pawn too. */
type Ready = { part: AnyPart; you: OpeningPawn };
export const codeOf = async (id: TutorialId): Promise<AnyPart> => {
  const [p] = await Promise.all([PARTS[id](), document.fonts?.ready]);
  await loadWords(p.words ?? [id]);
  return p;
};
/** The locker's walk, asked for while a crate's item is up: it's drawn on the tap, with no black before it. */
let walkCode: Promise<AnyPart> | null = null;

export function TutorialStage({ part, at, after }: Opened) {
  const [ready, setReady] = useState<Ready | null>(null);
  const [failed, setFailed] = useState(false);
  const [broken] = useErrorBoundary((e) => {
    captureError("render", e);
    closeOn(e, part);
  });
  const load = async () => {
    try {
      const ahead = part === "chest" ? walkCode : null;
      walkCode = null;
      const p = await (ahead ?? codeOf(part));
      const [you] = await Promise.all([openingPawn(p.asInTown), p.load?.()]);
      return { part: p, you };
    } catch {
      return null;
    }
  };
  // (Before the first frame, for a part that's here already: `walkCode`.)
  useLayoutEffect(() => {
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
  // (One hold on the back gesture for as long as it's open: until the part runs, Back leaves.)
  const back = useRef(closeTutorial);
  if (broken) return null;
  return (
    <>
      <BackHeld onBack={() => back.current()} />
      {ready ? <Running part={ready.part} you={ready.you} at={at} after={after} back={back} /> : <Loading failed={failed && <LoadFailed load={async () => { const p = await load(); if (p) setReady(p); return p; }} onLoad={() => setFailed(false)} />} />}
    </>
  );
}

/** Until the part's code is here: the dark, or that it didn't load. Escape and Back leave it, and so does its own button once it failed. */
function Loading({ failed }: { failed: ComponentChildren }) {
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), closeTutorial());
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, []);
  return (
    <div class="tut-root tut-loading">
      {failed}
      {failed && (
        <button type="button" class="tut-btn tut-leave" onClick={closeTutorial}>
          {t("tutorials.goBack")}
        </button>
      )}
    </div>
  );
}

/**
 * Something in a part broke: the tutorial closes, and the app under it is as it was. (Still the page's error too, so the tests see it.) Its place
 * goes: a step that breaks must not be where the part opens every time.
 */
function closeOn(error: unknown, part: TutorialId): void {
  keepPlace(part, null);
  closeTutorial();
  queueMicrotask(() => {
    throw error;
  });
}

/** The kit's own steps in the first part: how long it takes, with a free crate at its end, then the buttons at the top. */
const SHORT = "short";
const BUTTONS = "buttons";
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** What his place goes by is at rest once it has stood still this long (ms). */
const REST_MS = 100;
/** The scene's box and light wait this long before they go, so a step that says its next line at once keeps them on the screen. */
const LINGER_MS = 90;
/** The longest the fifth part's end card waits for the server to say the Welcome Chest is there (ms). */
const CARD_WAIT_MS = 2500;
/** The glow's line, drawn outside its box (tutorial.css: 3 px), and a px of dark past it. */
const GLOW_LINE = 4;
/** How dark all but what's lit goes, and how much of that dark a board is spared (its pieces can still be read). */
const DARK = 0.72;
const BOARD_SPARED = 0.3;
/** The beam: a moment of black, the light, then a breath before he speaks (ms); and the dark opening from your pawn. The first part's, and the others' shorter one. */
const BEAM = { blackMs: 700, litMs: 1300, upMs: 1200 };
const SHORT_BEAM = { blackMs: 250, litMs: 750, upMs: 800 };

function Running({ part, you, at, after, back }: { part: AnyPart; you: OpeningPawn; at: string | null; after?: TutorialPartId; /** What the back gesture does now. */ back: { current: () => void } }) {
  const beam = part.id === TUTORIAL.parts[0] ? BEAM : SHORT_BEAM;
  const [, redraw] = useReducer((n: number, _: void) => n + 1, 0);
  const stage = useRef<HTMLDivElement>(null);
  const over = useRef<HTMLDivElement>(null);
  const pawnEl = useRef<HTMLDivElement>(null);
  const darkEl = useRef<HTMLDivElement>(null);
  const look = useRef<OpeningLook>(part.straight ? "gone" : "dark");
  const pawnUp = useRef(!part.straight);
  const [skipped, setSkipped] = useState(false);
  const [asking, setAsking] = useState(false);
  const [quiet, setQuiet] = useState(voiceOff);
  // Where this account left off, if it did: the part goes on from there. (A step that's gone since: from the start. `&at=`, a test switch, goes first.)
  const kept = useMemo(() => {
    const was = at ? null : placeIn(part.id);
    return part.steps.some((s) => s.id === was) ? was : null;
  }, []);

  /** On a return: the step's own scene is still being set, in the dark, so its waits are short. */
  const setting = useRef(!!kept);

  const run = useMemo(() => {
    const reduced = reducedMotion();
    let gone = false;
    const leaving: (() => void)[] = [];
    const clock = new TutorialClock(() => gone || redraw());
    // (`&quick`, a test switch: the scenes' waits are short, every line and light is as ever.)
    const most = testParams().has("quick") ? 40 : Infinity;
    // (Skipping ahead it's no time at all, but the page still gets its turn: a part may wait in a loop for its match to come round.)
    const wait = (ms: number) => new Promise<void>((r) => setTimeout(() => gone || r(), runner.fast ? 0 : Math.min(ms, setting.current ? 40 : most)));
    const ctx: TutorialContext = {
      you: { name: account().profile?.user.name ?? tt("tutorial.kit.you") },
      reduced,
      clock,
      wait,
      ahead: () => runner.fast,
      unseen: () => setting.current,
      redraw: () => gone || redraw(),
      onLeave: (fn) => void (gone ? fn() : leaving.push(fn)),
      pawn: {
        off() {
          pawnUp.current = false;
          redraw();
        },
        async flyTo(target, ms = 800) {
          const el = pawnEl.current;
          const there = named(target)[0];
          if (el && there && !runner.fast) {
            // (Pawn onto pawn, whatever each picture holds round it.)
            const [a, b] = [pawnSquare(el), pawnSquare(there)];
            const s = b.width / a.width;
            el.style.transformOrigin = `${a.x - el.getBoundingClientRect().left}px ${a.y - el.getBoundingClientRect().top}px`;
            el.animate([{ transform: "none" }, { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(${s})` }], { duration: reduced ? 0 : ms, easing: "cubic-bezier(0.45, 0, 0.2, 1)", fill: "forwards" });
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
    // (Eric, Dec 26: what the buttons at the top do, said "once in one tutorial only": as the first part begins, the first time this account plays it here.)
    const first = part.id === TUTORIAL.parts[0] && !at && !kept && !toldButtons() && !finishedTutorials().includes(part.id);
    if ((first && crateToEarn(part.id)) || at === SHORT) opening.push({ id: SHORT, say: "tutorial.kit.short", vars: () => ({ minutes: TUTORIAL.firstMinutes }) });
    if (first || at === BUTTONS) opening.push({ id: BUTTONS, say: "tutorial.kit.buttons", light: "tut-buttons" });
    const runner: Runner<unknown> = new Runner<unknown>({ ...part, steps: [...(part.straight ? [] : opening), ...part.steps] }, part.open(ctx), {
      changed: () => redraw(),
      now: deviceNow,
      failed: (e) => closeOn(e, part.id),
      typeMs: lineMs,
      dark: async (on) => {
        if (!on) setting.current = false;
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
    // (Neither a test's jump into its middle nor a return is a start.)
    if (!at && !kept) tutorialStarted(part.id);
    void runner.start(at ?? kept, !!kept);
    dipMusic(TUTORIAL.musicDip);
    return () => {
      run.leave();
      undipMusic();
    };
  }, []);
  // (A pop-up the script opens is drawn on the page's body, outside the inert stage: it's made inert too, so nothing in it takes the focus.)
  useLayoutEffect(() => {
    const quiet = () => {
      for (const el of document.body.children) if (el instanceof HTMLElement && el.id !== "app" && el !== over.current && !el.matches(".cox-layer")) el.inert = true;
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
  // His place is kept as each step's line comes up, so a closed tab, a reload or the back gesture loses nothing either; played or skipped, it goes.
  useEffect(() => {
    if (at) return;
    if (done) return keepPlace(part.id, null);
    if (state.kind !== "line" || !step) return;
    if (step.id === BUTTONS) tellButtons();
    // (In the opening there's nothing to come back to yet.)
    if (!["opening", "lights", SHORT].includes(step.id)) keepPlace(part.id, step.id === BUTTONS ? part.steps[0]!.id : step.id);
  }, [step, state.kind, done]);
  // Until the end card (or any other way out: this effect's own end) the time on every screen is the match's. As the card comes, played or
  // skipped, the part is left: its scenes, sounds and match stop under it.
  useLayoutEffect(() => {
    if (!done) return wearClock(() => ctx.clock.screen());
    run.leave();
  }, [done]);
  // (Played to its last step, in one sitting or more: neither a skip nor a test's jump into the middle counts. What comes next waits a moment for
  // the server to have the finish: then the part's free crate opens by itself, once, before the card (Dec 27), and the fifth's card has the Welcome
  // Chest's button from the start or not at all. No answer in time: the card, and the crate waits on the list.)
  const [end, setEnd] = useState<"crate" | "card" | null>(null);
  useEffect(() => {
    if (!done) return;
    if (part.plainEnd) return after ? setEnd("card") : closeTutorial();
    let live = true;
    const late = () => new Promise<null>((r) => setTimeout(r, CARD_WAIT_MS, null));
    void (async () => {
      if (!skipped && !at) await Promise.race([tutorialFinished(part.id), late()]);
      // (Its code didn't load: the card too.)
      const crate = !skipped && !at && isPart(part.id) && crateWaits(part.id) && !!(await Promise.race([crates.preload(), late()]));
      if (live) setEnd(crate ? "crate" : "card");
    })();
    return () => void (live = false);
  }, [done]);
  // (The crate's code on its way as the last step comes up, and what it draws: crate/FreeCrate.tsx `warmFreeCrate`.)
  useEffect(() => {
    if (runner.index === runner.part.steps.length - 1 && TUTORIAL.crates && !at) void crates.preload().then((m) => isPart(part.id) && (crateComing(part.id) || crateWaits(part.id)) && m?.warmFreeCrate());
    // (And the Welcome Chest's, as the last of the five comes to its end: its card's button starts it at once.)
    if (runner.index === runner.part.steps.length - 1 && isPart(part.id) && TUTORIAL.parts.every((p) => p === part.id || finishedTutorials().includes(p))) void chestPage.preload().then((m) => m?.warmChest());
  }, [runner.index]);
  useEffect(() => {
    if (end !== "crate") return;
    walkCode = codeOf("chest");
    // (It didn't load: asked for again as the walk opens.)
    walkCode.catch(() => (walkCode = null));
  }, [end]);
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

  const { lit, target, place, gliding, of, half } = useLight(over, cur?.step ?? null, done, state.kind === "line", () => stage.current && run.bars.sync(stage.current));

  const ask = () => {
    if (done) return;
    // (The line he was on is shown whole: he doesn't talk on behind the question.)
    if (state.kind === "line" && !runner.typed()) runner.tap(false);
    setAsking(true);
  };
  // (The back gesture asks too. On the end card it closes, as "Finish later". Once the free crate's item has shown, it does what the item's button does.)
  const crateBack = useRef(() => false);
  back.current = () => {
    if (done) crateBack.current() || closeTutorial();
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
    return !!r && e.clientX >= r.left - GLOW_LINE && e.clientX <= r.right + GLOW_LINE && e.clientY >= r.top - GLOW_LINE && e.clientY <= r.bottom + GLOW_LINE;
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
      // (The free crate's own buttons.)
      if (end === "crate") return;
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
  // (His words stay in the box while it fades, so it's never seen empty.)
  const said = useRef(cur);
  if (line?.line) said.current = cur;
  const says = said.current;
  const text = says?.line.line ? lineText(says.line.line) : "";
  // (A place chosen just as he was tapped on is never drawn: he goes from where he is.)
  const stands = useRef(place);
  if (state.kind === "line" || !stands.current) stands.current = place;
  const box = stands.current;
  const boxStyle = box && { left: `${box.left}px`, top: `${box.top}px`, width: `${box.right - box.left}px`, height: `${box.bottom - box.top}px` };
  return (
    <div class="tut-root" data-tutorial={part.id} data-step={step?.id ?? ""} data-state={state.kind}>
      <div class="tut-stage" ref={stage} inert>
        <View demo={runner.demo} />
      </div>
      {createPortal(
        <div
          ref={over}
          class={`tut-over${part.straight ? " straight" : ""}`}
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
          <Opening upMs={beam.upMs} look={look.current} name={ctx.you.name} you={you} pawn={pawnUp.current} pawnRef={pawnEl} />
          {/* (No light yet: as dark as round one.) */}
          {part.straight && !done && !lit.length && <div class="tut-unlit" style={{ background: `rgba(8, 10, 14, ${DARK})` }} />}
          {!done && lit.length > 0 && <Dim id="tut-holes" class="tut-dim" holes={lit.map(holeOf)} half={half} spare={BOARD_SPARED} dark={DARK} glide={gliding} />}
          {!done && lit.length > 0 && <Edge lit={lit} tapped={cur?.step.only && cur.line.last ? target : null} glide={gliding} W={over.current!.clientWidth} H={over.current!.clientHeight} />}
          {/* (Under the glow: a glowing Back button beside it is the one tapped.) */}
          {!done && (
            <TopButtons quiet={quiet} onExit={closeTutorial} onSkip={ask} onVoice={() => (setVoiceOff(!quiet), setQuiet(!quiet))} />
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
            <Narrator text={text} at={says?.line.at ?? 0} whole={!!says?.line.whole || !line?.line} hint={tt(says?.line.last && says.step.only ? "tutorial.kit.tapGlow" : "tutorial.kit.tap")} hidden={!line?.line || done} quiet={quiet} />
          </div>
          <div ref={darkEl} class={`tut-dark${kept ? " on" : ""}`} aria-hidden="true" />
          {asking && !done && <SkipAsk crate={crateToEarn(part.id)} onKeep={() => setAsking(false)} onSkip={() => { setAsking(false); setSkipped(true); }} />}
          {/* (Dark until what comes next is up: the page never shows in full light in between.) */}
          {done && !end && <div class="tut-scrim" />}
          {end === "card" && <EndCard part={after ?? part.id} skipped={skipped && !after} onNext={(p: TutorialPartId) => openTutorial(p)} onClose={closeTutorial} />}
          {end === "crate" && isPart(part.id) && <FreeCrate part={part.id} back={crateBack} onDone={(walk) => (walk && isPart(part.id) && walkWith([walk], part.id)) || setEnd("card")} />}
        </div>,
        document.body,
      )}
    </div>
  );
}

/**
 * What a step lights, followed on every frame it's up (a pawn walks, a board resizes), the glow's box, the boards that dim less, and where the
 * narrator's box stands (light.ts): one place for the whole step, unless what's lit comes under it or the screen changes size.
 */
function useLight(over: { current: HTMLDivElement | null }, step: Step<unknown> | null, done: boolean, saying: boolean, onFrame: () => void) {
  const [s, set] = useState<{ lit: SpotBox[]; target: SpotBox | null; place: Area | null; gliding: boolean; half: SpotBox[]; /** The step they're for. */ of: Step<unknown> | null }>({ lit: [], target: null, place: null, gliding: false, half: [], of: null });
  const last = useRef(s);
  const lastStep = useRef<Step<unknown> | null>(null);
  const glideUntil = useRef(0);
  const screen = useRef("");
  const brought = useRef<{ names: string[]; until: number }>({ names: [], until: 0 });
  /** What his place goes by: as last measured and since when, as it was when his place was chosen, until when it follows a new size, and whether he has moved in this step. */
  const laid = useRef<{ now: SpotBox[]; since: number; then: SpotBox[]; until: number; spent: boolean }>({ now: [], since: 0, then: [], until: 0, spent: false });
  const frame = useRef(onFrame);
  frame.current = onFrame;
  const says = useRef(saying);
  says.current = saying;
  /** What was on its way in as the step began, and until when the light and his box stand by where it comes to rest. */
  const opens = useRef<{ now: Animation[]; until: number }>({ now: [], until: 0 });
  const measure = () => {
    const fresh = step !== lastStep.current;
    lastStep.current = step;
    const o = opens.current;
    if (fresh) opens.current = { now: step ? coming() : [], until: performance.now() + TUTORIAL.glideMs + 50 };
    else if (performance.now() < o.until && o.now.some((a) => a.playState === "running")) return;
    atRest(fresh ? opens.current.now : [], () => read(fresh));
    // (What he's told to tap is there with its light: his champion's menu is unseen for the first third of its way in.)
    if (fresh && step?.only) for (const a of opens.current.now) if (opensWith([a], [step.only])) a.finish();
  };
  const read = (fresh: boolean) => {
    const root = over.current;
    if (!root) return;
    const [W, H] = [root.clientWidth, root.clientHeight];
    const wide = W >= 900;
    const moved = screen.current !== (screen.current = `${W} ${H}`);
    const names = step ? litNames(step as Step<never>) : [];
    // (The light glides to the next thing, and goes straight to one that's just opening, in the same frame as his box.)
    if (fresh) glideUntil.current = last.current.lit.length && !reducedMotion() && !opensWith(opens.current.now, names) ? performance.now() + TUTORIAL.glideMs + 50 : 0;
    // (A phone turned: what the part had scrolled to comes back on the screen, once the page is drawn at its new size. What it never scrolled to
    // stays where the game puts it, so a thing the game draws off the screen is still found by the test, e2e/tutorial-box.ts.)
    const b = brought.current;
    if (fresh) Object.assign(b, { names: [], until: 0 });
    if (moved && b.names.length) b.until = performance.now() + 3000;
    // (Tapped on: the next step may be scrolling to its own already.)
    if (!says.current) b.until = 0;
    // (Under the strip at the top counts as off it.)
    const strip = document.querySelector(".tut-stage")!.getBoundingClientRect().top - root.getBoundingClientRect().top;
    if (performance.now() < b.until) for (const n of b.names) if (boxesOf(n, root).some((x) => !whole(x, W, H) || x.top < strip - 1)) bringUp(n);
    const boxes = names.map((n) => boxesOf(n, root));
    if (performance.now() >= b.until && document.querySelector(".tut-stage")!.scrollTop > 0) b.names = names.filter((_, k) => boxes[k]!.length > 0 && boxes[k]!.every((x) => whole(x, W, H)));
    const lit = boxes.flat().map((x) => inside(x, W, H));
    const glow = step?.only ? boxesOf(step.only, root)[0] : undefined;
    const target = glow ? inside(glow, W, H, GLOW_LINE) : null;
    const all = target ? [...lit, target] : lit;
    const clear = (step?.clear ?? []).flatMap((n) => boxesOf(n, root));
    const from = last.current.target;
    const way = wide && fresh && glideUntil.current && from && target ? wayOf(from, target) : [];
    // (The opening is black: nothing under it counts.)
    const black = step?.id === "opening";
    const boards = black ? [] : boardsIn(root);
    const half = lit.length ? openBoards(boards, root) : [];
    // His place is chosen as he starts to talk, and held: a box on its way out fades where it stood. What it goes by can still move (a camera
    // glides, a board gets its new size a frame or more after the screen does): once that's at rest he moves after it, once in a step.
    const about = wide ? aboutOf(W, H, lit, target, boards) : null;
    const by = [...all, ...clear, ...boards];
    const l = laid.current;
    if (!sameBoxes(by, l.now)) l.since = performance.now();
    l.now = by;
    if (moved) l.until = performance.now() + 3000;
    if (fresh || moved) l.spent = false;
    let place = last.current.place;
    const talks = !!step && says.current;
    let again = !!place && performance.now() - l.since >= REST_MS && !sameBoxes(by, l.then) && (performance.now() < l.until || (!l.spent && (covers(place, [...all, ...clear]) || farFrom(place, about))));
    // (A new size's last buttons can come after the boards and the lit things have come to rest: looked for under him every 100 ms while it
    // settles. The turned tablet's arrows, Dec 26.)
    if (place && wide && talks && !black && !again && performance.now() < l.until && performance.now() - l.since >= REST_MS) {
      l.since = performance.now();
      again = onKey(place, thingsIn(root));
    }
    if (!place || (talks && (fresh || moved || again))) {
      l.then = by;
      // (While a new size is still settling he may follow it as often as it takes.)
      if (again && !fresh && !moved && performance.now() >= l.until) l.spent = true;
      const css = getComputedStyle(root);
      const safe = { top: parseFloat(css.paddingTop) || 0, bottom: parseFloat(css.paddingBottom) || 0 };
      const keep = [...clear, ...way].map((x) => ({ left: x.left, top: x.top, right: x.left + x.width, bottom: x.top + x.height, cost: 1000, px: 0 }));
      const under = wide && step?.under ? boxesOf(step.under, root)[0] : undefined;
      place = (under && placeUnder(W, H, under, [...all, ...clear])) || (wide ? standBy(W, H, { lit: all, about, boards, things: black ? [] : [...thingsIn(root), ...keep], was: fresh && !moved ? place : null }) : placeFor(placesFor(W, H, all, safe), all, clear));
    }
    const gliding = performance.now() < glideUntil.current;
    const was = last.current;
    const samePlace = was.place && (["left", "top", "right", "bottom"] as const).every((k) => was.place![k] === place![k]);
    if (samePlace && step === was.of && gliding === was.gliding && sameBoxes(lit, was.lit) && sameBoxes(target ? [target] : [], was.target ? [was.target] : []) && sameBoxes(half, was.half)) return;
    last.current = { lit, target, place, gliding, half, of: step };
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
