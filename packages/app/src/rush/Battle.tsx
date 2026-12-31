import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "preact/hooks";
import { FILES, TICK_MS, type CardId, type PieceId, type RushEvent, type UnitKind } from "@chessroyale/chess/rush";
import { haptic } from "../haptics.ts";
import { unlockAudio } from "../sound.ts";
import { testSwitchesAllowed } from "../test-switches.ts";
import { Winder, outside } from "./controls.ts";
import { Painter } from "./draw.ts";
import { inHand, type Met } from "./feel.ts";
import { ART, HERO_LANDS, drawFigure } from "./figures/index.ts";
import { BAR_MAX, HAND, PIECES, TIME_STEPS, TO_WIN, cardDef, freezes, heroesIn, mayWind, unitDef } from "./rules.ts";
import { playRush } from "./sounds.ts";
import { CardFace, cardSaid } from "./CardFace.tsx";
import type { Skill } from "./kept.ts";
import { Runner } from "./runner.ts";
import { heroesNext, paced, ready } from "./ready.ts";
import { trickSounds } from "./tricks.ts";
import { PIECE_DOES, PIECE_NAME, PIECE_TILE, WORDS } from "./words.ts";
import "./rush.css";

/** Half steps lower for the big ones as they fall. */
const DEEP: Partial<Record<UnitKind, number>> = { rook: -7, queen: -5, king: -4, broker: -2, passer: 3, tiny: 5 };
/** A piece's points ring this many times, each higher than the last. */
const rings = (points: number): number => (points >= 9 ? 4 : points >= 5 ? 3 : points >= 3 ? 2 : 1);

/** What's heard of a step: theirs quieter than yours. `sentAlready`: yours was heard as you let it go. */
function sound(events: readonly RushEvent[], met: readonly Met[], battle: Runner["battle"], sentAlready: boolean): void {
  // (Two pieces meet: the heavier, the louder and the lower.)
  for (const m of met) playRush("shove", { level: 0.3 + 0.6 * m.weight, notch: 4 - 10 * m.weight });
  for (const e of events) {
    const level = "side" in e && e.side === 1 ? 0.45 : 1;
    if (e.e === "sent") {
      if (e.kind.startsWith("hero:")) setTimeout(() => playRush("hero", { level }), HERO_LANDS);
      else if (e.side === 1 || !sentAlready) playRush("send", { level });
    } else if (e.e === "crossed") {
      if (e.side === 1) playRush("lost", { notch: -Math.min(6, e.points - 1) });
      else {
        playRush("cross");
        for (let i = 0; i < rings(e.points); i++) setTimeout(() => playRush("points", { notch: i * 3 }), 60 + i * 85);
      }
    } else if (e.e === "gone") playRush("gone", { level: e.why === "faded" ? 0.35 : 0.85, notch: DEEP[e.kind] ?? (e.kind.startsWith("hero:") ? -9 : 0) });
    else if (e.e === "zapped") playRush("zap");
    else if (e.e === "acted") for (const s of trickSounds(e)) playRush(s, { level: 0.5 * level });
    else if (e.e === "bumped") met.length || playRush("shove", { level: battle.tick % 10 ? 0.5 : 0.2, notch: -3 });
    else if (e.e === "hopped") {
      playRush("hop", { level: 0.7 });
      // (And its weight as it comes down.)
      const air = battle.units.find((u) => u.id === e.unit)?.on.find((o) => o.effect === "hopping")?.left;
      if (air) setTimeout(() => playRush("shove", { level: 0.4, notch: -5 }), air * TICK_MS);
    } else if (e.e === "turned") playRush("turn", { level: 0.8 });
    else if (e.e === "stomped") playRush("stomp", { level: 0.8 });
    else if (e.e === "burst") playRush("burst");
    else if (e.e === "stopped") playRush("stopped", { level: 0.5 });
    else if (e.e === "card") playRush(freezes(e.card) ? "frost" : "card", { level });
    else if (e.e === "drew") e.side === 0 && playRush("draw");
    else if (e.e === "level") playRush("level");
    else if (e.e === "refused") e.side === 0 && playRush("refused");
    else if (e.e === "over") playRush(e.winner === 0 ? "win" : "lose");
  }
}

/** For the page before it (battle-place.tsx), with this code. */
export { heroesIn };
export { rest, warm } from "./ready.ts";

export interface RushBattleProps {
  /** Your deck and the computer's, asked for again at each new battle. */
  decks: () => [CardId[], CardId[]];
  skill: Skill;
  onBack: () => void;
  /** It's over, and its end card is up. */
  onEnd?: () => void;
  /** A scene's (scenes.ts): the battle made ready and stood still, with no countdown. */
  still?: (run: Runner) => void;
}

type Phase = "loading" | "count" | "on" | "paused" | "end";
/** The hints a first battle gives, each once, in this order; which were seen is kept on the device. */
type Hint = "wind" | "aim" | "card";
const HINTS_KEY = "hunchess.rush.hints";
const COUNT_MS = 650;
/** A card held this long is being read, so letting go doesn't play it. */
const READ_MS = 350;
/** The clock is red for the last 30 seconds, and ticks for the last 10. */
const LATE_STEPS = 30_000 / TICK_MS;
const LAST_STEPS = 10_000 / TICK_MS;

const seenHints = (): string => {
  try {
    return localStorage.getItem(HINTS_KEY) ?? "";
  } catch {
    return "wind aim card";
  }
};
const sawHint = (h: Hint): void => {
  try {
    if (!seenHints().includes(h)) localStorage.setItem(HINTS_KEY, `${seenHints()} ${h}`);
  } catch {
    // (No storage: they show again next time.)
  }
};

/** Shakes a box to say no, again each time. */
function shake(el: Element | null | undefined): void {
  el?.classList.remove("no");
  void (el as HTMLElement | null | undefined)?.offsetWidth;
  el?.classList.add("no");
}

/** A piece's figure, as big as its box. */
function Fig({ piece, ready }: { piece: PieceId; ready: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c || !ready) return;
    const draw = () => {
      const px = Math.round(Math.min(c.offsetWidth, c.offsetHeight) * Math.min(3, devicePixelRatio || 1));
      if (!px) return;
      c.width = c.height = px;
      // (Its face to us. No piece reaches more than 48 of the drawing's pixels over its feet or 8 under them, so 60 hold any of them whole with a little room.)
      const scale = px / 60;
      drawFigure(c.getContext("2d")!, { kind: piece, side: 0, state: "walk", t: 0, px: ART * scale, x: px / 2, y: 50 * scale, up: false, wind: 0 });
    };
    draw();
    const sized = new ResizeObserver(draw);
    sized.observe(c);
    return () => sized.disconnect();
  }, [piece, ready]);
  return <canvas ref={ref} class="rb-fig" aria-hidden="true" />;
}

const clockText = (steps: number): string => {
  const s = Math.max(0, Math.ceil((steps * TICK_MS) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** The cards by their places: a card played leaves its place empty, and the next one drawn takes the first empty one. */
function placed(slots: (CardId | null)[], hand: readonly CardId[]): (CardId | null)[] {
  const left = [...hand];
  const next = slots.map((c) => {
    const i = c === null ? -1 : left.indexOf(c);
    return i < 0 ? null : left.splice(i, 1)[0]!;
  });
  for (const c of left) {
    const i = next.indexOf(null);
    if (i >= 0) next[i] = c;
  }
  return next;
}

/** The battle, as /rush opens it (battle-place.tsx): your deck against the computer's own. */
export function RushBattle(props: RushBattleProps) {
  const [game, setGame] = useState(0);
  // (A new battle is a new screen: nothing of the last one is left.)
  return <OneBattle key={game} {...props} again={() => setGame(game + 1)} />;
}

function OneBattle({ decks, skill, onBack, onEnd, still, again }: RushBattleProps & { again: () => void }) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [phase, setPhase] = useState<Phase>("loading");
  const [count, setCount] = useState(3);
  const [picked, setPicked] = useState<PieceId>("pawn");
  const [note, setNote] = useState<{ text: string; side?: 0 | 1; right?: boolean; n: number } | null>(null);
  const [hint, setHint] = useState<Hint | null>(null);
  /** "Go!" or the level just reached, shown large over the board for a moment. */
  const [risen, setRisen] = useState<string | null>(null);
  /** The place of the card you hold: over the board it's aimed, and played where you let go. */
  const [lifted, setLifted] = useState<number | null>(null);
  const [read, setRead] = useState<CardId | null>(null);
  const [pressed, setPressed] = useState<PieceId | null>(null);
  const mouse = useMemo(() => matchMedia("(hover: hover) and (pointer: fine)").matches, []);

  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const spent = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const now = useRef({ phase, picked, hint });
  now.current = { phase, picked, hint };
  const slots = useRef<(CardId | null)[]>(Array(HAND).fill(null));

  const live = useMemo(() => {
    const heard: { on: (e: RushEvent[], met: Met[]) => void } = { on: () => {} };
    const seed = Math.floor(Math.random() * 2 ** 31);
    const run = new Runner(seed, decks(), skill, (e, met) => heard.on(e, met));
    const winder = new Winder((c) => run.say(c));
    return { run, winder, heard, aim: run.battle.sides[0].aim, painter: null as Painter | null };
  }, []);
  const { run, winder } = live;
  const you = run.battle.sides[0];
  const them = run.battle.sides[1];
  slots.current = placed(slots.current, you.hand);

  const aimAt = (file: number) => {
    const to = Math.max(0, Math.min(FILES - 1, file));
    if (to === live.aim) return;
    live.aim = to;
    run.say({ side: 0, do: "aim", file: to });
    if (now.current.hint === "aim") done("aim");
  };
  const done = (h: Hint) => {
    sawHint(h);
    setHint(null);
  };
  const press = (piece: PieceId, by: number | string, x: number, y: number, atOnce: boolean) => {
    if (now.current.phase !== "on") return;
    unlockAudio();
    if (!winder.down(piece, by, performance.now(), x, y, atOnce)) return;
    setPicked(piece);
    setPressed(piece);
  };
  const lift = (by: number | string) => {
    const held = inHand(run.battle, winder, performance.now());
    if (!winder.up(by, performance.now())) return;
    unlockAudio();
    if (held) playRush("send");
    setPressed(null);
    haptic("move");
    if (now.current.hint === "wind") done("wind");
  };
  const letGo = (by?: number | string) => {
    winder.drop(by);
    if (!winder.press) setPressed(null);
  };
  const play = (i: number) => {
    const c = slots.current[i];
    if (!c || now.current.phase !== "on") return;
    run.say({ side: 0, do: "card", card: c });
    // (It can't be paid for yet, or not at this level: the card itself says so, with the bar.)
    if (you.bar < cardDef(c).cost || cardDef(c).tier > run.battle.level) shake(hand.current?.children[i]);
    if (now.current.hint === "card") done("card");
  };
  const pick = (by: number) => {
    if (winder.press) return;
    const next = PIECES[(PIECES.indexOf(now.current.picked) + by + PIECES.length) % PIECES.length]!;
    setPicked(next);
    // (Kept in sight in the tray, near its middle.)
    const t = tray.current;
    const el = t?.querySelector<HTMLElement>(`[data-piece="${next}"]`);
    if (t && el) t.scrollTo({ left: el.offsetLeft - (t.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
  };

  // The battle's own loop, from the figures being here until the screen goes.
  useLayoutEffect(() => {
    let raf = 0;
    let gone = false;
    const painter = new Painter(canvas.current!);
    painter.use(run, winder);
    const fit = () => board.current && painter.fit(board.current.getBoundingClientRect());
    // (A canvas given a new size is empty, and this comes after the frame's drawing: it's drawn again at once, or a resize blinks.)
    const sized = new ResizeObserver(() => {
      fit();
      painter.draw(run, winder, live.aim, performance.now(), 0);
    });
    let last = 0;
    let shown = "";
    let notches = 0;
    let second = 0;
    const paid: number[] = [];
    let n = 0;
    live.painter = painter;
    live.heard.on = (events, met) => {
      const mine = events.some((e) => e.e === "sent" && e.side === 0 && e.kind === winder.sent?.piece);
      painter.hear(events, run, performance.now(), met);
      sound(events, met, run.battle, mine);
      for (const e of events) {
        if (e.e === "card") setNote({ text: cardDef(e.card).name, side: e.side, right: e.file < FILES / 2, n: ++n });
        else if (e.e === "drew" || e.e === "sent") (e.e === "drew" || e.kind.startsWith("hero:")) && nextHeroes();
        else if (e.e === "level") setRisen(WORDS.level(e.level));
        else if (e.e === "refused" && e.side === 0) shake(fill.current?.parentElement);
        else if (e.e === "crossed" && e.side === 0) haptic("move");
        else if (e.e === "over") setTimeout(() => !gone && setPhase("end"), 900);
      }
    };
    // (The heroes on the board are made first, then those in either hand, then as the decks will deal them.)
    const onBoard = () => run.battle.units.flatMap((u) => (u.kind.startsWith("hero:") ? [u.kind.slice("hero:".length)] : []));
    const nextHeroes = () => heroesNext([...onBoard(), ...heroesIn(...run.battle.sides.map((s) => s.hand), ...run.battle.sides.map((s) => s.deck))]);
    if (!still) nextHeroes();
    const frame = (at: number) => {
      raf = requestAnimationFrame(frame);
      const ms = last ? Math.min(250, at - last) : 16;
      last = at;
      const on = now.current.phase === "on";
      if (on) {
        const p = winder.press;
        winder.frame(performance.now(), !!p && !run.said && mayWind(run.battle, p.piece));
        run.advance(ms);
      }
      const s = run.battle.sides[0];
      // (The first notch clicks as you press, before the rules have heard of it.)
      const held0 = winder.press ? (inHand(run.battle, winder, performance.now())?.notches ?? 0) : 0;
      if (held0 && held0 !== notches) {
        haptic("select");
        playRush("wind", { notch: held0 });
      }
      notches = held0;
      const bar = (run.barWas[0] + (s.bar - run.barWas[0]) * run.part) / BAR_MAX;
      const held = s.winding ? (s.winding.notches * unitDef(run.battle, 0, s.winding.piece).notchCost) / BAR_MAX : 0;
      if (fill.current) fill.current.style.transform = `scaleX(${bar})`;
      if (spent.current) spent.current.style.transform = `scaleX(${Math.min(1, bar + held)})`;
      // (A canvas given a new size is empty: it's drawn in this same frame.)
      if (on && painter.slowed(ms)) fit();
      painter.draw(run, winder, live.aim, performance.now(), ms);
      // What the page itself shows is drawn again only when it changed.
      const b = run.battle;
      const can = PIECES.map((p) => (s.bar >= unitDef(b, 0, p).notchCost ? 1 : 0)).join("");
      const cards = s.hand.map((c) => `${c}${s.bar >= cardDef(c).cost ? 1 : 0}`).join();
      // (How much of its price each card has: the line along its foot.)
      slots.current.forEach((c, i) => {
        const has = c && s.bar < cardDef(c).cost ? Math.floor((s.bar * 60) / cardDef(c).cost) / 60 : 1;
        if (has === paid[i]) return;
        paid[i] = has;
        const line = hand.current?.children[i]?.querySelector<HTMLElement>(".rb-paid");
        if (line) line.style.transform = `scaleX(${has})`;
        else delete paid[i];
      });
      const secs = Math.ceil((TIME_STEPS - b.tick) / (1000 / TICK_MS));
      if (on && secs !== second && secs > 0 && TIME_STEPS - b.tick <= LAST_STEPS) playRush("wind", { notch: secs > 3 ? 0 : 5, level: 0.7 });
      second = secs;
      const key = `${s.points} ${b.sides[1].points} ${b.level} ${Math.ceil(((TIME_STEPS - b.tick) * TICK_MS) / 1000)} ${can} ${cards}`;
      if (key !== shown) ((shown = key), redraw(0));
    };
    // The bar and both arrows as they start, from the first frame: nothing moves when it's loaded.
    fit();
    frame(performance.now());
    cancelAnimationFrame(raf);
    // (A scene stands still: it draws the few it shows.)
    void Promise.all([still ? null : ready(heroesIn(...run.decks)), document.fonts?.ready]).then(() => {
      if (gone) return;
      if (!still) paced("count");
      fit();
      sized.observe(field.current!);
      still?.(run);
      live.aim = run.battle.sides[0].aim;
      if (still) run.part = 1;
      setPhase(still ? (run.battle.over ? "end" : "paused") : "count");
      raf = requestAnimationFrame(frame);
    });
    if (testSwitchesAllowed()) (window as { __rush?: unknown }).__rush = { run, painter, live };
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      sized.disconnect();
      delete (window as { __rush?: unknown }).__rush;
    };
  }, []);

  useEffect(() => {
    if (phase === "on" && !still) paced("play");
    if (phase === "end") onEnd?.();
  }, [phase]);

  // 3, 2, 1, then it's on (at the start and after a pause).
  useEffect(() => {
    if (phase !== "count") return;
    let left = 3;
    setCount(3);
    playRush("wind", { notch: 0 });
    const t = setInterval(() => {
      left--;
      if (left > 0) {
        setCount(left);
        playRush("wind", { notch: (3 - left) * 3 });
        return;
      }
      clearInterval(t);
      if (!document.hidden) {
        setRisen(WORDS.go);
        playRush("send");
      }
      // (Hidden as it ends, it waits for you: the page comes back to a pause, never to a battle under way.)
      setPhase(document.hidden ? "paused" : "on");
    }, COUNT_MS);
    return () => clearInterval(t);
  }, [phase]);

  // The next hint not seen yet, once the battle is on and the last one was followed.
  useEffect(() => {
    if (phase !== "on" || hint || still) return;
    const next = (["wind", "aim", "card"] as const).find((h) => !seenHints().includes(h));
    if (!next) return;
    const t = setTimeout(() => setHint(next), next === "wind" ? 300 : 2500);
    return () => clearTimeout(t);
  }, [phase, hint]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 1500);
    return () => clearTimeout(t);
  }, [note]);

  useEffect(() => {
    if (!risen) return;
    const t = setTimeout(() => setRisen(null), risen === WORDS.go ? 450 : 1300);
    return () => clearTimeout(t);
  }, [risen]);

  // Pointers and keys, heard by the window: a finger or a mouse that leaves the piece is still followed.
  useLayoutEffect(() => {
    const boxOf = (piece: PieceId) => tray.current?.querySelector(`[data-piece="${piece}"]`)?.getBoundingClientRect();
    const move = (e: PointerEvent) => {
      const p = winder.press;
      if (!p || p.by !== e.pointerId) return;
      // (A mouse winding on the board may go anywhere on the field; a finger or a mouse on a piece stays by it.)
      const box = onField.current ? field.current?.getBoundingClientRect() : boxOf(p.piece);
      winder.move(e.pointerId, e.clientX, e.clientY, box ? outside(box, e.clientX, e.clientY) : 0);
      if (!winder.press) setPressed(null);
    };
    const up = (e: PointerEvent) => lift(e.pointerId);
    const cancel = (e: PointerEvent) => letGo(e.pointerId);
    const away = () => {
      letGo();
      if (now.current.phase === "on" && document.hidden) setPhase("paused");
    };
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as Element | null)?.closest?.("input, textarea, [contenteditable]")) return;
      if (now.current.phase !== "on") return;
      const k = e.key.toLowerCase();
      if (k === "arrowleft") aimAt(live.aim - 1);
      else if (k === "arrowright") aimAt(live.aim + 1);
      else if (k === "a") pick(-1);
      else if (k === "d") pick(1);
      else if (k === " " || k === "w" || k === "arrowup") !e.repeat && press(now.current.picked, k, 0, 0, true);
      else if (k === "s" || k === "arrowdown") typeof winder.press?.by === "string" && letGo();
      else if (k === "escape" && winder.press) letGo();
      else if (/^[1-5]$/.test(k)) !e.repeat && play(Number(k) - 1);
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    const keyUp = (e: KeyboardEvent) => {
      // (Only the key that holds the piece lets it go.)
      lift(e.key.toLowerCase());
    };
    // (Once it's winding, the browser may not take the finger for a swipe of the tray.)
    const hold = (e: TouchEvent) => winder.press?.winding && e.cancelable && e.preventDefault();
    const t = tray.current!;
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", cancel);
    addEventListener("blur", away);
    document.addEventListener("visibilitychange", away);
    addEventListener("keydown", down, true);
    addEventListener("keyup", keyUp, true);
    t.addEventListener("touchmove", hold, { passive: false });
    return () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", cancel);
      removeEventListener("blur", away);
      document.removeEventListener("visibilitychange", away);
      removeEventListener("keydown", down, true);
      removeEventListener("keyup", keyUp, true);
      t.removeEventListener("touchmove", hold);
    };
  }, []);

  /** The file under a point, over the board or either strip. */
  const fileAt = (x: number) => {
    const r = board.current!.getBoundingClientRect();
    return Math.floor(((x - r.left) / r.width) * FILES);
  };
  const onField = useRef(false);
  const aiming = useRef<number | null>(null);
  const wheel = useRef({ sum: 0, at: 0 });
  const scroll = (e: WheelEvent) => {
    e.preventDefault();
    const w = wheel.current;
    if (e.timeStamp - w.at > 200) w.sum = 0;
    w.at = e.timeStamp;
    w.sum += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(w.sum) < 40) return;
    pick(Math.sign(w.sum));
    w.sum = 0;
  };
  useEffect(() => {
    const els = [field.current!, tray.current!];
    for (const el of els) el.addEventListener("wheel", scroll, { passive: false });
    return () => els.forEach((el) => el.removeEventListener("wheel", scroll));
  }, []);

  /**
   * A card under a finger or a button: let go on it plays it on your arrow's file, held it's read, and taken over the board it's aimed there
   * and played where it's let go. Let go anywhere else, it stays in your hand. Its squares are lit from the press on.
   */
  const reading = useRef<{ by: number; i: number; timer: ReturnType<typeof setTimeout>; long: boolean; aiming: boolean } | null>(null);
  const endRead = () => {
    if (reading.current) clearTimeout(reading.current.timer);
    reading.current = null;
    if (live.painter) live.painter.card = null;
    setLifted(null);
    setRead(null);
  };
  const aimCard = (e: PointerEvent) => {
    const r = reading.current;
    if (!r || r.by !== e.pointerId || now.current.phase !== "on") return;
    const over = outside(field.current!.getBoundingClientRect(), e.clientX, e.clientY) === 0;
    if (over && !r.aiming) (clearTimeout(r.timer), setRead(null), setLifted(r.i));
    if (!over && r.aiming) setLifted(null);
    // (Once it has been over the board, letting go of it in your hand takes it back.)
    if (over) r.long = true;
    r.aiming = over;
    if (over) aimAt(fileAt(e.clientX));
    lightCard(over || !r.long ? r.i : null);
  };
  /** The squares a card in your hand would reach. */
  const lightCard = (i: number | null) => {
    const id = i === null ? null : slots.current[i];
    if (live.painter) live.painter.card = id ? { def: cardDef(id), ok: you.bar >= cardDef(id).cost && cardDef(id).tier <= run.battle.level } : null;
  };

  const b = run.battle;
  const left = TIME_STEPS - b.tick;
  // (A card played by its number leaves from under the mouse, which never says it left.)
  const shown = read && you.hand.includes(read) ? cardDef(read) : null;
  return (
    <div class="rb" data-phase={phase} onContextMenu={(e) => e.preventDefault()}>
      <div class="rb-page">
      <header class="rb-top">
        <button type="button" class="rb-back" onClick={onBack} aria-label={WORDS.back}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <Score name={WORDS.you} points={you.points} side="you" />
        <div class={`rb-clock${left <= LATE_STEPS && !b.over ? " late" : ""}`}>
          <b key={left <= LAST_STEPS ? clockText(left) : ""}>{clockText(left)}</b>
          <span>{left > 0 || b.over ? WORDS.level(b.level) : WORDS.timeUp}</span>
        </div>
        <Score name={WORDS.them} points={them.points} side="them" />
      </header>

      <aside class="rb-about">
        {/* (A card under the mouse shows here too, whole, in the same box.) */}
        {shown ? (
          <CardFace card={shown} shape="tall" />
        ) : (
          <>
            <Fig piece={picked} ready={phase !== "loading"} />
            <b>{PIECE_NAME[picked]}</b>
            <i>{WORDS.points(unitDef(b, 0, picked).points)}</i>
            <p>{PIECE_DOES[picked]}</p>
          </>
        )}
      </aside>

      <div
        class="rb-field"
        ref={field}
        aria-label={WORDS.aim}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse") {
            if (e.button !== 0) return;
            onField.current = true;
            aimAt(fileAt(e.clientX));
            press(picked, e.pointerId, e.clientX, e.clientY, true);
          } else {
            aiming.current = e.pointerId;
            aimAt(fileAt(e.clientX));
          }
        }}
        onPointerMove={(e) => {
          if (e.pointerType === "mouse" ? !winder.press || onField.current : aiming.current === e.pointerId) aimAt(fileAt(e.clientX));
        }}
      >
        <div class="rb-strip" />
        <div class="rb-board" ref={board} />
        <div class="rb-lane" />
        {phase === "loading" && (
          <div class="rb-over">
            <div class="rb-count wait">{WORDS.loading}</div>
          </div>
        )}
        <canvas class="rb-canvas" ref={canvas} aria-hidden="true" />
        {note && phase === "on" && (
          <div key={note.n} class={`rb-note${note.side === 0 ? " you" : note.side === 1 ? " them" : ""}${note.right ? " right" : ""}`}>
            {note.text}
          </div>
        )}
        {hint && phase === "on" && !pressed && <div class={`rb-hint ${hint}`}>{hint === "wind" ? WORDS.hintWind : hint === "aim" ? (mouse ? WORDS.hintAimMouse : WORDS.hintAim) : WORDS.hintCard}</div>}
        {risen && phase === "on" && (
          <div class="rb-over level">
            <div key={risen} class={`rb-count ${risen === WORDS.go ? "go" : "level"}`}>{risen}</div>
          </div>
        )}
        {phase === "count" && (
          <div class="rb-over">
            <div key={count} class="rb-count">
              {count}
            </div>
          </div>
        )}
        {phase === "paused" && !still && (
          <div class="rb-over dim" onPointerDown={(e) => e.stopPropagation()}>
            <div class="rb-card">
              <h2>{WORDS.paused}</h2>
              <button type="button" class="rb-btn gold" onClick={() => setPhase("count")}>
                {WORDS.resume}
              </button>
              <button type="button" class="rb-btn" onClick={onBack}>
                {WORDS.back}
              </button>
            </div>
          </div>
        )}
        {phase === "end" && b.over && (
          <div class="rb-over dim" onPointerDown={(e) => e.stopPropagation()}>
            <div class={`rb-card ${b.over.winner === 0 ? "won" : ""}`}>
              <h2>{(b.over.winner === 0 ? WORDS.win : b.over.winner === 1 ? WORDS.lose : WORDS.draw)(you.points, them.points)}</h2>
              <button type="button" class="rb-btn gold" onClick={again}>
                {WORDS.again}
              </button>
              <button type="button" class="rb-btn" onClick={onBack}>
                {WORDS.back}
              </button>
            </div>
          </div>
        )}
        {shown && (
          <div class="rb-read">
            <CardFace card={shown} shape="row" />
          </div>
        )}
      </div>

      <div class="rb-bar" aria-label={WORDS.bar}>
        <div class="rb-bar-spent" ref={spent} />
        <div class="rb-bar-fill" ref={fill} />
        <div class="rb-bar-marks" />
      </div>

      <div class="rb-hand" ref={hand} aria-label={WORDS.hand}>
        {slots.current.map((id, i) => {
          if (!id) return <div key={i} class="rb-slot" />;
          const c = cardDef(id);
          const shut = c.tier > b.level;
          return (
            <button
              key={i}
              type="button"
              aria-label={cardSaid(c)}
              class={`rb-slot full${shut || you.bar < c.cost ? " dimmed" : ""}${lifted === i ? " lifted" : ""}`}
              onPointerDown={(e) => {
                if (e.button !== 0 || reading.current) return;
                const r = { by: e.pointerId, i, long: false, aiming: false, timer: setTimeout(() => ((r.long = true), setRead(id), lightCard(null)), READ_MS) };
                reading.current = r;
                e.currentTarget.setPointerCapture?.(e.pointerId);
                if (now.current.phase === "on") lightCard(i);
              }}
              onPointerMove={aimCard}
              onPointerUp={(e) => {
                const r = reading.current;
                if (!r || r.by !== e.pointerId) return;
                const inside = outside(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY) === 0;
                endRead();
                if (r.aiming || (!r.long && inside)) play(i);
              }}
              onPointerCancel={endRead}
              onPointerEnter={(e) => e.pointerType === "mouse" && setRead(id)}
              onPointerLeave={(e) => e.pointerType === "mouse" && !reading.current && endRead()}
            >
              <CardFace card={c} shape="mini" />
              {!shut && <i class="rb-paid" />}
              {shut && <span class="rb-shut">{WORDS.needsLevel(c.tier)}</span>}
            </button>
          );
        })}
      </div>

      <div class="rb-tray" ref={tray} aria-label={WORDS.tray}>
        {PIECES.map((p) => {
          const d = unitDef(b, 0, p);
          return (
            <div
              key={p}
              role="button"
              data-piece={p}
              class={`rb-piece${pressed === p ? " down" : ""}${mouse && picked === p ? " picked" : ""}${you.bar < d.notchCost && pressed !== p ? " dimmed" : ""}`}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                onField.current = false;
                // (A tray that shows all twelve has no swipe to wait for.)
                const t = tray.current!;
                press(p, e.pointerId, e.clientX, e.clientY, e.pointerType === "mouse" || t.scrollWidth <= t.clientWidth + 1);
              }}
            >
              <Fig piece={p} ready={phase !== "loading"} />
              <span class="rb-name">
                {PIECE_TILE[p] ?? PIECE_NAME[p]}
                <b class="rb-worth">{d.points}</b>
              </span>
            </div>
          );
        })}
      </div>
      </div>
    </div>
  );
}

function Score({ name, points, side }: { name: string; points: number; side: "you" | "them" }) {
  return (
    <div class={`rb-score ${side}`}>
      <span>{name}</span>
      <b key={points}>{points}</b>
      <i>
        <u style={{ transform: `scaleX(${Math.min(1, points / TO_WIN)})` }} />
      </i>
    </div>
  );
}
