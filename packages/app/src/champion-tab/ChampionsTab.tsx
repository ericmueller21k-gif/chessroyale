/**
 * The shop's Champions tab (Eric, Dec 21: "they're kind of like on display"; docs/decisions/2026-12-21-champion-tab.md): one random
 * champion to buy across the top with its odds, and every champion standing over his name. Now and then one of them does a move. A tap
 * on one opens his preview: he stands large, with a button for each thing he does and one to swap his two colors.
 *
 * A chunk of its own, with the champions' drawings (Shop.tsx loads it as the tab opens). It shows once every picture the display uses is
 * drawn, so nothing pops in after. Its figures and their one loop: figures.ts; what each move is: moves.ts.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { SHOP, type ChampionColors } from "@chessroyale/core";
import { BackStep } from "../back-steps.ts";
import { CHAMPION_VOICES, type ChampionId } from "../characters/champion-voices.ts";
import { CHAMPIONS } from "../characters/champions.ts";
import { GOD_KING } from "../characters/god-king.ts";
import { Coin } from "../components/Coin.tsx";
import { capsuleShown } from "../account.ts";
import { lazyGroup } from "../lazy.tsx";
import { useAccount } from "../screens/Profile.tsx";
import { PageLoading } from "../components/PageLoading.tsx";
import { ShopPop } from "../screens/Shop.tsx";
import { play, warmChampion } from "../sound.ts";
import { Figure, inSlices, Loop, Pictures } from "./figures.ts";
import { framesOf, MOVES, type MoveId } from "./moves.ts";
import { championOdds, colorOdds, ON_SHOW } from "./odds.ts";
import { WelcomeCapsule, type CapsuleGave } from "./WelcomeCapsule.tsx";
import "./champions-tab.css";

/** A champion's opening (champion-open/), its own chunk: asked for as a window that can open one shows. */
const opening = lazyGroup(() => import("../champion-open/ChampionOpen.tsx"));
const ChampionOpen = opening.screen("ChampionOpen", null);

/** The moves the display picks from (the rest are the preview's). */
const SHOWN_MOVES: readonly MoveId[] = ["strike", "play"];
/** How long the display stands still between two moves (ms), at least and at most. */
const REST_MS = [2200, 4800] as const;
/** The frame every champion is drawn on, and how far his widest move reaches from his feet to the left, in its pixels. */
const { w: W, h: H, foot: FOOT } = GOD_KING;
const REACH = 60;

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The largest size not over `want` that shows each of his pixels as a whole number of the screen's. */
const crisp = (want: number) => Math.max(1, Math.floor(want * devicePixelRatio + 0.01)) / devicePixelRatio;
/** The same, but the next size up where that would lose over a quarter (a plain computer screen, where the sizes are 1, 2, 3). */
const crispNear = (want: number) => (crisp(want) < want * 0.75 ? crisp(want + 1 / devicePixelRatio) : crisp(want));

export function ChampionsTab() {
  const pictures = useMemo(() => new Pictures(), []);
  const [ready, setReady] = useState<readonly ChampionId[] | null>(null);
  useEffect(() => {
    // (One whose drawing fails is left out of the display: a champion never breaks a page.)
    const failed = new Set<ChampionId>();
    const guard = (id: ChampionId, job: () => void) => () => {
      try {
        if (!failed.has(id)) job();
      } catch {
        failed.add(id);
      }
    };
    const jobs = ON_SHOW.flatMap((id) => {
      const { ch } = CHAMPIONS[id];
      let frames: ReturnType<typeof framesOf> = [];
      guard(id, () => (frames = framesOf(ch, SHOWN_MOVES)))();
      return frames.map((f) => guard(id, () => pictures.of(ch, f, "primary")));
    });
    return inSlices(jobs, 10, () => setReady(ON_SHOW.filter((id) => !failed.has(id))));
  }, []);
  return ready ? <Display ids={ready} pictures={pictures} /> : <PageLoading line="Loading champions" />;
}

function Display({ ids, pictures }: { ids: readonly ChampionId[]; pictures: Pictures }) {
  const [open, setOpen] = useState<ChampionId | "odds" | null>(null);
  const { profile } = useAccount();
  /** The champion the capsule just gave, while his opening plays: the card is gone under it, so nothing moves in sight. */
  const [gave, setGave] = useState<CapsuleGave | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const loop = useRef<Loop | null>(null);
  useLayoutEffect(() => {
    const el = root.current!;
    const still = reducedMotion();
    const cells = [...el.querySelectorAll<HTMLElement>(".ct-champion")];
    const figures = cells.map((cell, i) => new Figure(cell.querySelector("canvas")!, pictures, ids[i]!, CHAMPIONS[ids[i]!].ch, i * 700, false, still));
    // (His size: whole screen pixels, as large as his cell takes, and never so large that a move of his crosses the page's left edge.)
    const size = () => {
      const cell = cells[0]?.getBoundingClientRect();
      if (cell) el.style.setProperty("--ct-s", String(crispNear(Math.min(Math.max(cell.width / 88, 1.6), (cell.left + cell.width / 2) / REACH, 3))));
    };
    size();
    const sized = new ResizeObserver(size);
    sized.observe(el);
    let next = performance.now() + REST_MS[0];
    let lastOne = -1;
    const l = new Loop((now) => {
      if (still) return Infinity;
      if (now >= next) {
        const free = figures.flatMap((f, i) => (f.shown && i !== lastOne ? [i] : []));
        const i = free[Math.floor(Math.random() * free.length)] ?? figures.findIndex((f) => f.shown);
        const { ms } = i >= 0 ? figures[(lastOne = i)]!.play(SHOWN_MOVES[Math.floor(Math.random() * SHOWN_MOVES.length)]!, now) : { ms: 0 };
        next = now + ms + REST_MS[0] + Math.random() * (REST_MS[1] - REST_MS[0]);
      }
      return figures.some((f) => f.shown) ? next - now : Infinity;
    });
    for (const f of figures) l.figures.add(f);
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) figures[cells.indexOf(e.target as HTMLElement)]!.shown = e.isIntersecting;
      if (!stopped.current) l.wake();
    });
    for (const c of cells) seen.observe(c);
    loop.current = l;
    l.wake();
    return () => {
      l.stop();
      seen.disconnect();
      sized.disconnect();
    };
  }, []);
  // (A window open over the display: it holds its pose until the window closes.)
  const stopped = useRef(false);
  useLayoutEffect(() => {
    stopped.current = !!open || !!gave;
    if (stopped.current) loop.current?.stop();
    else loop.current?.wake();
  }, [open, gave]);
  const show = (what: ChampionId | "odds") => (play("menuSelect"), setOpen(what));
  const close = () => setOpen(null);
  return (
    <div class="champions-tab" ref={root}>
      {profile?.locker?.welcome?.capsule && !gave && <WelcomeCapsule xp={profile.xp ?? 0} preload={opening.preload} onGave={setGave} />}
      <section class="ct-buy" aria-label="One random champion">
        <h2>One random champion</h2>
        <p>in a random color</p>
        <button type="button" class="shop-price" disabled aria-label={`${SHOP.champions.price} coins. Buying opens soon`}>
          <Coin />
          <b>{SHOP.champions.price}</b>
        </button>
        <span class="ct-soon">Buying opens soon</span>
        <button type="button" class="ct-odds-open" onClick={() => show("odds")}>
          Show odds
        </button>
      </section>
      <div class="ct-row">
        {ids.map((id) => (
          <button type="button" key={id} class="ct-champion" data-id={id} aria-label={`Preview the ${CHAMPION_VOICES[id].title}`} onClick={() => show(id)}>
            <span class="ct-figure">
              <canvas width={W} height={H} aria-hidden="true" />
            </span>
            <strong>{CHAMPION_VOICES[id].title}</strong>
          </button>
        ))}
      </div>
      {gave && <ChampionOpen {...gave} noTrade onDone={() => (void capsuleShown(), setGave(null))} />}
      {open === "odds" ? <OddsPop onClose={close} /> : open && <Preview id={open} pictures={pictures} onClose={close} />}
    </div>
  );
}

function OddsPop({ onClose }: { onClose: () => void }) {
  const list = (title: string, rows: ReturnType<typeof championOdds>) => (
    <section>
      <h3>{title}</h3>
      <dl>
        {rows.map((r) => (
          <div key={r.name}>
            <dt>{r.name}</dt>
            <dd>{r.odds}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
  return (
    <ShopPop label="Champion odds" class="ct-odds" onClose={onClose}>
      <BackStep onClose={onClose} />
      <h2 class="ff-title shop-pop-title">Champion odds</h2>
      <div class="ct-odds-lists">
        {list("Champions", championOdds())}
        {list("Colors", colorOdds())}
      </div>
      <p>If you already have that champion in that color, it rolls again until you get one you don't have.</p>
      <div class="locker-dialog-actions">
        <button type="button" class="ff-button small" autoFocus onClick={onClose}>
          OK
        </button>
      </div>
    </ShopPop>
  );
}

function Preview({ id, pictures, onClose }: { id: ChampionId; pictures: Pictures; onClose: () => void }) {
  const { ch } = CHAMPIONS[id];
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const him = useRef<{ figure: Figure; loop: Loop } | null>(null);
  const [playing, setPlaying] = useState<MoveId | null>(null);
  const [look, setLook] = useState<ChampionColors>("primary");
  useLayoutEffect(() => {
    const el = stage.current!;
    const size = () => el.style.setProperty("--ct-s", String(crisp(Math.min(el.clientWidth / (2 * REACH), el.clientHeight / (H + 8)))));
    size();
    const sized = new ResizeObserver(size);
    sized.observe(el);
    const figure = new Figure(canvas.current!, pictures, id, ch, 0, true, reducedMotion(), () => setPlaying(null));
    const loop = new Loop();
    loop.figures.add(figure);
    him.current = { figure, loop };
    loop.wake();
    warmChampion(id);
    // (The rest of his pictures, in both colors, made a little each frame while he stands: a tap finds its own ready, or makes them.)
    const all = framesOf(ch, MOVES.map((m) => m.id));
    const cancel = inSlices((["primary", "secondary"] as const).flatMap((l) => all.map((f) => () => void pictures.of(ch, f, l))), 4);
    return () => {
      cancel();
      loop.stop();
      sized.disconnect();
    };
  }, []);
  const tap = (move: MoveId) => {
    setPlaying(move);
    him.current!.figure.play(move, performance.now());
    him.current!.loop.wake();
  };
  const swap = () => {
    play("menuSelect");
    const next = look === "primary" ? "secondary" : "primary";
    setLook(next);
    him.current!.figure.look = next;
    him.current!.loop.wake();
  };
  const { title } = CHAMPION_VOICES[id];
  return (
    <ShopPop label={title} class="ct-preview" onClose={onClose}>
      <BackStep onClose={onClose} />
      <h2 class="ff-title shop-pop-title">{title}</h2>
      <div class="ct-stage" ref={stage}>
        <canvas ref={canvas} width={W} height={H} data-look={look} role="img" aria-label={title} />
      </div>
      <div class="ct-moves" role="group" aria-label="Moves">
        {MOVES.map((m) => (
          <button type="button" key={m.id} class={`ff-button small${playing === m.id ? " on" : ""}`} aria-pressed={playing === m.id} onClick={() => tap(m.id)}>
            {m.name}
          </button>
        ))}
      </div>
      <div class="ct-foot">
        <button type="button" class="ff-button small" onClick={swap}>
          Swap colors
        </button>
        <button type="button" class="ff-button small" autoFocus onClick={onClose}>
          Close
        </button>
      </div>
    </ShopPop>
  );
}
