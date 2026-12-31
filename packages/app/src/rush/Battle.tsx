import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "preact/hooks";
import { FILES, TICK_MS, type CardId, type ChampionDef, type ChampionId, type PieceId, type RushEvent, type Side, type Unit } from "@chessroyale/chess/rush";
import { haptic } from "../haptics.ts";
import { unlockAudio } from "../sound.ts";
import { testSwitchesAllowed } from "../test-switches.ts";
import { Painter } from "./draw.ts";
import { outside, type Met } from "./feel.ts";
import { Fig } from "./Fig.tsx";
import { extraPoints, BAR_MAX, CARDS, CHAMP_BAR, HAND, TIME_STEPS, TO_WIN, ONE_NUMBER, TRAY, cardDef, championDef, heroesIn, unitDef, units, whyNot } from "./rules.ts";
import { champion, clockwork, coiled, heard, heroCries, rushSong, tapped } from "./hear.ts";
import { championSoundSteps, playRush } from "./sounds.ts";
import { CardFace, cardSaid } from "./CardFace.tsx";
import { ChampFace } from "./champs/ChampFace.tsx";
import { ChampRow } from "./champs/ChampRow.tsx";
import { UltBanner } from "./champs/UltBanner.tsx";
import type { Skill } from "./kept.ts";
import { Runner, type Champions } from "./runner.ts";
import { heroesNext, paced, ready } from "./ready.ts";
import { PIECE_DOES, PIECE_NAME, PIECE_TILE, WORDS } from "./words.ts";
import "./rush.css";

/** For the page before it (battle-place.tsx), with this code. */
export { heroesIn };
export { rest, warm } from "./ready.ts";

export interface RushBattleProps {
  /** Your deck and the computer's, asked for again at each new battle. */
  decks: () => [CardId[], CardId[]];
  /** Both sides' ten champions, asked for again too. Left out: a battle of pieces alone. */
  champs?: () => Champions;
  skill: Skill;
  onBack: () => void;
  /** It's over, and its end card is up. */
  onEnd?: () => void;
  /** A scene's (scenes.ts): the battle made ready and stood still, with no countdown. */
  still?: (run: Runner) => void;
}

type Phase = "loading" | "count" | "on" | "paused" | "end";
/** The hints a first battle gives, each once, in this order (the hand's once a piece of yours has stopped); which were seen is kept on the device. */
type Hint = "tap" | "cross" | "aim" | "hand" | "card";
const HINTS_KEY = "hunchess.rush.hints";
const COUNT_MS = 650;
/** These two go by themselves after this long. */
const HINT_MS: Partial<Record<Hint, number>> = { cross: 6000, hand: 9000 };
/** The keys, by where they are on the keyboard: a piece each, as the tray has them, and a card each. */
const PIECE_KEYS = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal"];
const CARD_KEYS = ["KeyQ", "KeyW", "KeyE", "KeyR", "KeyT"];
const KEY_NAMES = "1234567890-=";
/** A card held this long is being read, so letting go doesn't play it. */
const READ_MS = 350;
/** The clock is red for the last 30 seconds, and ticks for the last 10. */
const LATE_STEPS = 30_000 / TICK_MS;
const LAST_STEPS = 10_000 / TICK_MS;

const seenHints = (): string => {
  try {
    return localStorage.getItem(HINTS_KEY) ?? "";
  } catch {
    return "tap aim hand card";
  }
};
const sawHint = (h: Hint): void => {
  try {
    if (!seenHints().includes(h)) localStorage.setItem(HINTS_KEY, `${seenHints()} ${h}`);
  } catch {
    // (No storage: they show again next time.)
  }
};

/** A box's own short move: "no" shakes it, "hit" is a tap taken, "lit" says it can be paid for now. (Not by a class, which the page writes over as the box changes.) */
const MOVES: Record<"no" | "hit" | "lit", [Keyframe[], number]> = {
  no: [[{ transform: "none" }, { transform: "translateX(-5px)" }, { transform: "none" }, { transform: "translateX(5px)" }, { transform: "none" }], 260],
  hit: [[{ transform: "scale(0.9)", filter: "brightness(1.5)" }, { transform: "scale(1.03)", filter: "none", offset: 0.6 }, { transform: "none" }], 160],
  lit: [[{ filter: "brightness(1.9)" }, { filter: "none" }], 260],
};
const nudge = (el: Element | null | undefined, move: keyof typeof MOVES): void => void el?.animate(...MOVES[move]);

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

/** Nobody can see the battle: its page is hidden, or a phone held sideways has index.html's "Turn your phone upright" over it (its own style says when). */
const unseen = (): boolean => {
  const cover = document.getElementById("rotate-lock");
  return document.hidden || (!!cover && getComputedStyle(cover).display !== "none");
};

function OneBattle({ decks, champs, skill, onBack, onEnd, still, again }: RushBattleProps & { again: () => void }) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [phase, setPhase] = useState<Phase>("loading");
  const [count, setCount] = useState(3);
  const [picked, setPicked] = useState<PieceId>("pawn");
  /** A piece of yours has stopped, in this battle. */
  const [stopped, setStopped] = useState(false);
  const [note, setNote] = useState<{ text: string; side?: 0 | 1; right?: boolean; n: number } | null>(null);
  const [hint, setHint] = useState<Hint | null>(null);
  /** "Go!" or the level just reached, shown large over the board for a moment. */
  const [risen, setRisen] = useState<string | null>(null);
  /** The place of the card you hold: over the board it's aimed, and played where you let go. */
  const [lifted, setLifted] = useState<number | null>(null);
  const [read, setRead] = useState<CardId | null>(null);
  /** The champion whose card you hold, or have the mouse on. */
  const [champRead, setChampRead] = useState<ChampionDef | null>(null);
  const [ult, setUlt] = useState<{ id: ChampionId; side: Side; n: number } | null>(null);
  const mouse = useMemo(() => matchMedia("(hover: hover) and (pointer: fine)").matches, []);

  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  /** Behind the bar: what just went, and what a tap too early was short of. */
  const spent = useRef<HTMLDivElement>(null);
  const short = useRef<HTMLDivElement>(null);
  const went = useRef<HTMLElement>(null);
  const amount = useRef<HTMLElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const champFill = useRef<HTMLDivElement>(null);
  const now = useRef({ phase, picked, hint });
  now.current = { phase, picked, hint };
  const slots = useRef<(CardId | null)[]>(Array(HAND).fill(null));

  const live = useMemo(() => {
    const told: { on: (e: RushEvent[], met: Met[], coils: Unit[]) => void } = { on: () => {} };
    const seed = Math.floor(Math.random() * 2 ** 31);
    const run = new Runner(seed, decks(), skill, (e, met, coils) => told.on(e, met, coils), false, champs?.());
    return { run, told, aim: run.battle.sides[0].aim, painter: null as Painter | null };
  }, []);
  const { run } = live;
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
  const moves = (el: HTMLElement | null, frames: Keyframe[], duration: number) => el?.animate(frames, { duration, easing: "ease-out" });
  /** Asks the rules for a piece or a card of yours, and shows on the bar what it took, or what it's short of. */
  const pay = (c: Parameters<Runner["ask"]>[0], cost: number, box: Element | null | undefined): boolean => {
    const had = run.bar;
    const no = run.ask(c, performance.now());
    if (no === "over" || no === "new") return false;
    if (no) {
      nudge(box, "no");
      playRush("refused");
      if (no === "full") live.painter?.refuse(performance.now());
      if (no === "champBar") nudge(champFill.current?.parentElement, "no");
      const need = short.current;
      if (no === "bar" && need) {
        need.style.left = `${(had / BAR_MAX) * 100}%`;
        need.style.width = `${(Math.max(0, cost - had) / BAR_MAX) * 100}%`;
        moves(need, [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], 700);
      }
      return false;
    }
    const left = Math.max(0, had - cost) / BAR_MAX;
    // (What went stays a moment behind the bar, then runs down to it, and its amount rises over it.)
    moves(spent.current, [{ transform: `scaleX(${had / BAR_MAX})` }, { transform: `scaleX(${had / BAR_MAX})`, offset: 0.3 }, { transform: `scaleX(${left})` }], 420);
    if (went.current) {
      went.current.textContent = `−${units(cost)}`;
      went.current.style.left = `${Math.max(6, Math.min(94, (left + cost / BAR_MAX / 2) * 100))}%`;
      moves(went.current, [{ opacity: 1, transform: "translate(-50%, 0)" }, { opacity: 1, transform: "translate(-50%, -80%)", offset: 0.6 }, { opacity: 0, transform: "translate(-50%, -100%)" }], 650);
    }
    return true;
  };
  const tile = (piece: PieceId) => tray.current?.querySelector(`[data-piece="${piece}"]`);
  /** A tap sends a piece, on your arrow's file. */
  const send = (piece: PieceId) => {
    if (now.current.phase !== "on") return;
    unlockAudio();
    setPicked(piece);
    if (!pay({ side: 0, do: "send", piece }, unitDef(run.battle, 0, piece).cost, tile(piece))) return;
    nudge(tile(piece), "hit");
    tapped(piece);
    haptic("move");
    const h = now.current.hint;
    if (h === "tap" || (h === "hand" && piece === "hand")) done(h);
  };
  const play = (i: number) => {
    const c = slots.current[i];
    if (!c || now.current.phase !== "on") return;
    unlockAudio();
    if (pay({ side: 0, do: "card", card: c }, cardDef(c).cost, hand.current?.children[i]) && now.current.hint === "card") done("card");
  };
  const playChamp = (slot: number) => {
    const champ = you.champs.cards[slot];
    if (!champ || now.current.phase !== "on") return;
    unlockAudio();
    if (!pay({ side: 0, do: "champ", slot, champ }, championDef(champ).cost * 1000, hand.current?.children[slot])) return;
    haptic("move");
    if (now.current.hint === "card") done("card");
  };
  const pick = (by: number) => setPicked(TRAY[(TRAY.indexOf(now.current.picked) + by + TRAY.length) % TRAY.length]!);

  // The battle's own loop, from the figures being here until the screen goes.
  useLayoutEffect(() => {
    let raf = 0;
    let gone = false;
    const painter = new Painter(canvas.current!);
    painter.use(run);
    const fit = () => board.current && painter.fit(board.current.getBoundingClientRect());
    // (A canvas given a new size is empty, and this comes after the frame's drawing: it's drawn again at once, or a resize blinks.)
    const sized = new ResizeObserver(() => {
      fit();
      painter.draw(run, live.aim, performance.now(), 0);
    });
    let last = 0;
    let shown = "";
    let second = 0;
    const paid: number[] = [];
    const has: number[] = [];
    let whole = -1;
    /** Your champions' cards as they were: whose, and whether a bar was short. */
    const wasShort: (string | null)[] = [];
    let n = 0;
    live.painter = painter;
    live.told.on = (events, met, coils) => {
      painter.hear(events, run, performance.now(), met);
      // (Yours were heard as you tapped them.)
      heard(events, met, run.battle, true);
      coiled(coils);
      for (const e of events) {
        if (e.e === "card") setNote({ text: cardDef(e.card).name, side: e.side, right: e.file < FILES / 2, n: ++n });
        else if (e.e === "drew" || e.e === "sent") (e.e === "drew" || e.kind.startsWith("hero:")) && nextHeroes();
        else if (e.e === "level") setRisen(WORDS.level(e.level));
        else if (e.e === "stopped") run.battle.units.some((u) => u.id === e.unit && u.side === 0) && setStopped(true);
        else if (e.e === "crossed" && e.side === 0) haptic("move");
        else if (e.e === "champIn") (champion(e.champ, "enter", e.side), nextHeroes());
        else if (e.e === "ult") (champion(e.champ, "ult", e.side), setUlt({ id: e.champ, side: e.side, n: ++n }));
        else if (e.e === "over") setTimeout(() => !gone && setPhase("end"), 900);
      }
    };
    // (The heroes on the board are made first, then those in either hand, then as the decks will deal them.)
    const onBoard = () => run.battle.units.flatMap((u) => (u.kind.startsWith("hero:") ? [u.kind.slice("hero:".length)] : []));
    const champsNext = (): ChampionId[] => (!run.champs ? [] : [...run.battle.champs.map((c) => c.champ), ...run.battle.sides.flatMap((s) => s.champs.cards.filter((c) => c !== null)), ...run.battle.sides.flatMap((s) => s.champs.deck)]);
    const nextHeroes = () => {
      const ids = [...onBoard(), ...heroesIn(...run.battle.sides.map((s) => s.hand), ...run.battle.sides.map((s) => s.deck))];
      heroesNext([...ids, ...champsNext()]);
      heroCries(ids);
    };
    if (!still) nextHeroes();
    const frame = (at: number) => {
      raf = requestAnimationFrame(frame);
      const ms = last ? Math.min(250, at - last) : 16;
      last = at;
      const on = now.current.phase === "on";
      if (on) run.advance(ms);
      clockwork(on && !run.battle.over ? run.battle : null);
      const s = run.battle.sides[0];
      const bar = run.bar;
      if (fill.current) fill.current.style.transform = `scaleX(${bar / BAR_MAX})`;
      // (Its whole units, as a number.)
      if (amount.current && whole !== Math.floor(bar / 1000)) amount.current.textContent = String((whole = Math.floor(bar / 1000)));
      // (A canvas given a new size is empty: it's drawn in this same frame.)
      if (on && painter.slowed(ms)) fit();
      painter.draw(run, live.aim, performance.now(), ms);
      // What the page itself shows is drawn again only when it changed.
      const b = run.battle;
      // (A piece that can't be paid for yet fills up with the bar, and says so when it can.)
      const can = TRAY.map((p, i) => {
        const share = Math.min(1, Math.floor((bar * 48) / unitDef(b, 0, p).cost) / 48);
        if (share !== has[i]) {
          const el = tray.current?.children[i];
          el?.querySelector<HTMLElement>(".rb-fills")?.style.setProperty("transform", `scaleY(${share})`);
          if (share === 1 && has[i]! < 1 && on) nudge(el, "lit");
          has[i] = share;
        }
        return share === 1 ? 1 : 0;
      }).join("");
      const cards = s.hand.map((c) => `${c}${bar >= cardDef(c).cost ? 1 : 0}`).join();
      // (How much of its price each card has: the line along its foot.)
      slots.current.forEach((c, i) => {
        const share = c && bar < cardDef(c).cost ? Math.floor((bar * 60) / cardDef(c).cost) / 60 : 1;
        if (share === paid[i]) return;
        paid[i] = share;
        const line = hand.current?.children[i]?.querySelector<HTMLElement>(".rb-paid");
        if (line) line.style.transform = `scaleX(${share})`;
        else delete paid[i];
      });
      if (champFill.current) champFill.current.style.transform = `scaleX(${run.champBar / CHAMP_BAR})`;
      // (A champion whose price both bars have come to says so.)
      const champCards = !run.champs ? "" : s.champs.cards.map((c, i) => {
        const no = c && whyNot(b, 0, c);
        const isShort = no === "bar" || no === "champBar" ? c : null;
        if (on && c && !no && wasShort[i] === c) (nudge(hand.current?.children[i], "lit"), playRush("ready"));
        wasShort[i] = isShort;
        return `${c}${no}`;
      }).join();
      const secs = Math.ceil((TIME_STEPS - b.tick) / (1000 / TICK_MS));
      if (on && secs !== second && secs > 0 && TIME_STEPS - b.tick <= LAST_STEPS) playRush("wind", { notch: secs > 3 ? 0 : 5, level: 0.7 });
      second = secs;
      const key = `${s.points} ${b.sides[1].points} ${b.level} ${Math.ceil(((TIME_STEPS - b.tick) * TICK_MS) / 1000)} ${can} ${cards} ${champCards}`;
      if (key !== shown) ((shown = key), redraw(0));
    };
    // The bar and both arrows as they start, from the first frame: nothing moves when it's loaded.
    fit();
    frame(performance.now());
    cancelAnimationFrame(raf);
    const tens = [...new Set(run.champs?.flat())];
    // (A scene stands still: it draws the few it shows.)
    void Promise.all([still ? null : ready([...heroesIn(...run.decks), ...tens], championSoundSteps(tens)), document.fonts?.ready]).then(() => {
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
      clockwork(null);
      rushSong(false);
      sized.disconnect();
      delete (window as { __rush?: unknown }).__rush;
    };
  }, []);

  useEffect(() => {
    if (phase === "on" && !still) (paced("play"), rushSong(true));
    if (phase === "end") (rushSong(false), onEnd?.());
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
      const waits = unseen();
      if (!waits) {
        setRisen(WORDS.go);
        playRush("send");
      }
      // (Out of sight as it ends, it waits for you: the page comes back to a pause, never to a battle under way.)
      setPhase(waits ? "paused" : "on");
    }, COUNT_MS);
    return () => clearInterval(t);
  }, [phase]);

  // The next hint not seen yet, once the battle is on and the last one was followed.
  useEffect(() => {
    if (phase !== "on" || hint || still) return;
    const next = (["tap", "cross", "aim", "hand", "card"] as const).find((h) => !seenHints().includes(h) && (h !== "hand" || stopped) && (h !== "card" || CARDS || run.champs));
    if (!next) return;
    const t = setTimeout(() => setHint(next), next === "tap" || next === "cross" ? 300 : next === "hand" ? 600 : 2500);
    return () => clearTimeout(t);
  }, [phase, hint, stopped]);
  useEffect(() => {
    const ms = hint && HINT_MS[hint];
    if (!ms) return;
    const t = setTimeout(() => done(hint), ms);
    return () => clearTimeout(t);
  }, [hint]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 1500);
    return () => clearTimeout(t);
  }, [note]);

  useEffect(() => {
    if (!ult) return;
    const t = setTimeout(() => setUlt(null), 1200);
    return () => clearTimeout(t);
  }, [ult]);

  useEffect(() => {
    if (!risen) return;
    const t = setTimeout(() => setRisen(null), risen === WORDS.go ? 450 : extraPoints(run.battle) ? 2600 : 1300);
    return () => clearTimeout(t);
  }, [risen]);

  // The keys, heard by the window. (Named by their places: 1 to = send a piece, Q to T play a card.)
  useLayoutEffect(() => {
    const away = () => now.current.phase === "on" && unseen() && setPhase("paused");
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as Element | null)?.closest?.("input, textarea, [contenteditable]")) return;
      if (now.current.phase !== "on") return;
      const k = e.code;
      const [piece, card] = [PIECE_KEYS.indexOf(k), CARD_KEYS.indexOf(k)];
      if (k === "ArrowLeft") aimAt(live.aim - 1);
      else if (k === "ArrowRight") aimAt(live.aim + 1);
      else if (k === "KeyA") pick(-1);
      else if (k === "KeyD") pick(1);
      else if (k === "Space" || k === "ArrowUp") !e.repeat && send(now.current.picked);
      else if (piece >= 0) !e.repeat && send(TRAY[piece]!);
      else if (run.champs && card >= 0) !e.repeat && playChamp(card);
      else if (CARDS && card >= 0) !e.repeat && play(card);
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    document.addEventListener("visibilitychange", away);
    addEventListener("resize", away);
    addEventListener("keydown", down, true);
    return () => {
      document.removeEventListener("visibilitychange", away);
      removeEventListener("resize", away);
      removeEventListener("keydown", down, true);
    };
  }, []);

  /** The file under a point, over the board or either strip. */
  const fileAt = (x: number) => {
    const r = board.current!.getBoundingClientRect();
    return Math.floor(((x - r.left) / r.width) * FILES);
  };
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
    if (live.painter) live.painter.card = id ? { def: cardDef(id), ok: run.bar >= cardDef(id).cost && cardDef(id).tier <= run.battle.level } : null;
  };

  const b = run.battle;
  const left = TIME_STEPS - b.tick;
  const more = extraPoints(b);
  // (A card played by its number leaves from under the mouse, which never says it left.)
  const shown = read && you.hand.includes(read) ? cardDef(read) : null;
  const champShown = champRead && you.champs.cards.includes(champRead.id) ? champRead : null;
  return (
    <div class={`rb${CARDS || run.champs ? "" : " plain"}`} data-phase={phase} onContextMenu={(e) => e.preventDefault()}>
      <div class={`rb-page${run.champs ? " champs" : ""}`}>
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
        {champShown ? (
          <ChampFace champ={champShown} shape="whole" />
        ) : shown ? (
          <CardFace card={shown} shape="tall" />
        ) : (
          <>
            <Fig piece={picked} ready={phase !== "loading"} />
            <b>{PIECE_NAME[picked]}</b>
            <i>{WORDS.points(unitDef(b, 0, picked).points + more)}</i>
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
            aimAt(fileAt(e.clientX));
            send(now.current.picked);
          } else {
            aiming.current = e.pointerId;
            aimAt(fileAt(e.clientX));
          }
        }}
        onPointerMove={(e) => {
          if (e.pointerType === "mouse" || aiming.current === e.pointerId) aimAt(fileAt(e.clientX));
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
        {hint && phase === "on" && <div class={`rb-hint ${hint}`}>{hint === "cross" ? WORDS.hintCross(PIECE_NAME[picked], unitDef(run.battle, 0, picked).points + more) : hint === "tap" ? (mouse ? WORDS.hintTapMouse : WORDS.hintTap) : hint === "aim" ? (mouse ? WORDS.hintAimMouse : WORDS.hintAim) : hint === "hand" ? WORDS.hintHand : run.champs ? WORDS.hintChamp : WORDS.hintCard}</div>}
        {risen && phase === "on" && (
          <div class="rb-over level">
            <div key={risen} class={`rb-count ${risen === WORDS.go ? "go" : "level"}`}>
              {risen}
              {more > 0 && risen !== WORDS.go && <p class="rb-more">{WORDS.scoresMore(more)}</p>}
            </div>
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
        {ult && phase === "on" && <UltBanner key={ult.n} id={ult.id} side={ult.side} />}
        {champShown && (
          <div class="rb-read">
            <ChampFace champ={champShown} shape="whole" />
          </div>
        )}
        {shown && (
          <div class="rb-read">
            <CardFace card={shown} shape="row" />
          </div>
        )}
      </div>

      <div class="rb-bar" aria-label={WORDS.bar}>
        <div class="rb-bar-in">
          <div class="rb-bar-spent" ref={spent} />
          <div class="rb-bar-fill" ref={fill} />
          <div class="rb-bar-short" ref={short} />
          <div class="rb-bar-marks" />
        </div>
        <b class="rb-bar-has" ref={amount} />
        <b class="rb-bar-went" ref={went} aria-hidden="true" />
      </div>

      {run.champs && <ChampRow battle={b} dealt={run.dealt} keys={mouse ? "QWERT" : undefined} hand={hand} fill={champFill} onPlay={playChamp} onRead={setChampRead} />}
      {CARDS && !run.champs && <div class="rb-hand" ref={hand} aria-label={WORDS.hand}>
        {slots.current.map((id, i) => {
          if (!id) return <div key={i} class="rb-slot" />;
          const c = cardDef(id);
          const shut = c.tier > b.level;
          return (
            <button
              key={i}
              type="button"
              aria-label={cardSaid(c)}
              class={`rb-slot full${shut || run.bar < c.cost ? " dimmed" : ""}${lifted === i ? " lifted" : ""}`}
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
      </div>}

      <div class="rb-tray" ref={tray} aria-label={WORDS.tray}>
        {TRAY.map((p, i) => {
          const d = unitDef(b, 0, p);
          const name = PIECE_TILE[p] ?? PIECE_NAME[p];
          return (
            <div
              key={p}
              role="button"
              aria-label={WORDS.tile(PIECE_NAME[p], units(d.cost), d.points + more)}
              data-piece={p}
              class={`rb-piece${mouse && picked === p ? " picked" : ""}${run.bar < d.cost ? " dimmed" : ""}${hint === "hand" && p === "hand" ? " shown" : ""}`}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.preventDefault();
                send(p);
              }}
            >
              <i class="rb-fills" />
              <Fig piece={p} ready={phase !== "loading"} />
              <b class="rb-cost">{units(d.cost)}</b>
              {mouse && <span class="rb-key">{KEY_NAMES[i]}</span>}
              <span class="rb-name">
                {name}
                {(!ONE_NUMBER || more > 0) && <b class="rb-worth">+{d.points + more}</b>}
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
