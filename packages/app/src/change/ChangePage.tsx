import type { JSX } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { SCENES, sceneOf } from "../scenes.ts";
import { frameSize } from "../sizes/frame-size.ts";
import { KEY_SIZES } from "../sizes/key-sizes.ts";
import { frameUrl } from "../sizes/SizesPage.tsx";
import { boxOf, noteOf, textAt, thingAt, type Box } from "./find-element.ts";
import { FrameEdits, textsOf } from "./frame-edits.ts";
import { markBox, markShape } from "./marks.tsx";
import { NO_CHANGES, isNothing, sayEdit, sayMark, type Changes, type Edit, type Mark, type On, type Pt, type Shown } from "./request.ts";
import "./change.css";

/**
 * "Change a page" (Eric, Dec 31: "I could pull up a page and actually draw on it or type on it, and then that page gets submitted
 * somewhere"; docs/areas/control-room.md). Admins only, at /sizes?change, in the sizes page's own chunk, so no player ever loads it.
 *
 * One live frame of the game at a real size (the sizes page's: frame-size.ts), a sheet of glass over it, and the tools. Everything he
 * draws or tries is on this page and in his own frame; the game's data is never touched.
 *
 * On a phone it's three steps (pick a screen, change it, send it), on a computer the same three side by side.
 */
type Tool = "hand" | "pen" | "arrow" | "box" | "note" | "words" | "move";
type Step = "pick" | "change" | "send" | "sent";
type Theme = "light" | "dark";
const SMALL = "(max-width: 899px)";
const DRAFT = "hunchess.change.draft";
const PHOTOS = 3;
const PHOTO_SIDE = 1600;

const TOOLS: readonly { id: Tool; name: string; hint: string; icon: string }[] = [
  { id: "hand", name: "Use", hint: "Use the page as you would in the game. Pick a tool to mark what you see.", icon: "M8 13V6a1.5 1.5 0 0 1 3 0v5V4.5a1.5 1.5 0 0 1 3 0V11V6a1.5 1.5 0 0 1 3 0v8c0 4-2.5 6.5-5.5 6.5S8 19 5 14c-.9-1.5.9-2.8 2-1.5l1 1.5" },
  { id: "pen", name: "Pen", hint: "Draw on the page.", icon: "M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5L17.5 10" },
  { id: "arrow", name: "Arrow", hint: "Drag from anywhere to the thing you mean.", icon: "M5 19L19 5M10 5h9v9" },
  { id: "box", name: "Box", hint: "Drag a box around the part you mean.", icon: "M4.5 5.5h15v13h-15z" },
  { id: "note", name: "Note", hint: "Tap a spot, then type your note here.", icon: "M12 21s-6.5-6.5-6.5-11.5a6.5 6.5 0 0 1 13 0C18.5 14.5 12 21 12 21zM12 7v5M9.5 9.5h5" },
  { id: "words", name: "Words", hint: "Tap a text on the page, then type the new words here.", icon: "M5 7V5h14v2M12 5v14M9 19h6" },
  { id: "move", name: "Move", hint: "Tap a thing or drag it.", icon: "M12 3v18M3 12h18M9.5 5.5L12 3l2.5 2.5M9.5 18.5L12 21l2.5-2.5M5.5 9.5L3 12l2.5 2.5M18.5 9.5L21 12l-2.5 2.5" },
];
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);

/** A scene's name without what's only for its address ("(&focus: in Focus mode)"). */
const plainName = (name: string) => name.replace(/\s*\((?:[^)]*&[^)]*|the same)\)/g, "");
const nameOfScene = (id: string | null) => (id ? plainName(sceneOf(id)?.name ?? id) : "The game");
const round = (n: number) => Math.round(n * 10) / 10;

interface Draft {
  scene: string | null;
  size: string;
  theme: Theme;
  changes: Changes;
  say: string;
}
function readDraft(): Partial<Draft> {
  try {
    return JSON.parse(localStorage.getItem(DRAFT) ?? "{}") as Partial<Draft>;
  } catch {
    return {};
  }
}

/** A photo of his, small enough to send: a JPEG of at most PHOTO_SIDE px a side. */
async function smallPhoto(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, PHOTO_SIDE / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  [c.width, c.height] = [Math.round(img.width * k), Math.round(img.height * k)];
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return c.toDataURL("image/jpeg", 0.8);
}

/** The element a drawn mark is about: the one whose box is most like the mark's own, of those under its middle. */
function under(doc: Document, m: Mark): Element | null {
  if (m.kind === "note") return thingAt(doc, ...m.at);
  if (m.kind === "arrow") return thingAt(doc, ...m.to);
  const b = markBox(m);
  let best: { el: Element; fit: number } | null = null;
  for (let el = doc.elementFromPoint(b.x + b.w / 2, b.y + b.h / 2); el && el !== doc.body && el.id !== "app"; el = el.parentElement) {
    const e = boxOf(el);
    const both = Math.max(0, Math.min(b.x + b.w, e.x + e.w) - Math.max(b.x, e.x)) * Math.max(0, Math.min(b.y + b.h, e.y + e.h) - Math.max(b.y, e.y));
    const fit = both / (b.w * b.h + e.w * e.h - both || 1);
    if (!best || fit > best.fit) best = { el, fit };
  }
  return best?.el ?? null;
}

export function ChangePage() {
  const q = useMemo(() => new URLSearchParams(location.search), []);
  const draft = useMemo(readDraft, []);
  const small = useMemo(() => matchMedia(SMALL).matches, []);
  const asked = sceneOf(q.get("scene"))?.id;
  const kept = !asked || asked === draft.scene ? draft : {};
  const [scene, setScene] = useState<string | null>(asked ?? kept.scene ?? "home");
  const [size, setSize] = useState(q.get("size") ?? kept.size ?? (small ? "phone" : "laptop"));
  const [theme, setTheme] = useState<Theme>((q.get("theme") as Theme | null) ?? kept.theme ?? (document.documentElement.dataset.theme === "light" ? "light" : "dark"));
  const [changes, setChanges] = useState<Changes>(kept.changes ?? NO_CHANGES);
  const [past, setPast] = useState<Changes[]>([]);
  const [say, setSay] = useState(kept.say ?? "");
  const [photos, setPhotos] = useState<string[]>([]);
  const [tool, setTool] = useState<Tool>("pen");
  const [picked, setPicked] = useState<number | null>(null);
  const [step, setStep] = useState<Step>(asked || kept.changes?.marks.length || kept.changes?.edits.length || !small ? "change" : "pick");
  const [find, setFind] = useState("");
  const [sent, setSent] = useState<{ shown: Shown; changes: Changes } | null>(null);
  // Where the screen is on the stage: its scale and its corner.
  const [view, setView] = useState({ k: 0.5, x: 0, y: 0 });
  // Where each mark's element has gone since it was drawn, and the picked thing's box now.
  const [gone, setGone] = useState<{ by: Record<number, Pt>; box: Box | null }>({ by: {}, box: null });
  const [drawing, setDrawing] = useState<Mark | null>(null);

  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const glass = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const edits = useRef(new FrameEdits()).current;
  const paused = useRef<Animation[]>([]);
  const nextId = useRef(1 + Math.max(0, ...[...changes.marks, ...changes.edits].map((c) => c.id)));
  const now = useRef(changes);
  now.current = changes;

  const s = KEY_SIZES.find((k) => k.name === size) ?? KEY_SIZES[1]!;
  const f = frameSize(s);
  // (A page he walked to with Use stays the one shown when the size or the theme changes; a screen behind a game has only its scene.)
  const [walked, setWalked] = useState<string | null>(null);
  const src = useMemo(() => frameUrl(walked ? { path: walked } : { scene: scene ?? "home" }, s, theme), [scene, size, theme, walked]);
  const here = (): string => {
    const at = frame.current?.contentWindow?.location;
    const own = new URLSearchParams(at?.search ?? "");
    for (const k of ["device", "screen", "theme"]) own.delete(k);
    return `${at?.pathname ?? "/"}${own.size ? `?${own}` : ""}`;
  };
  const keepWalk = () => sceneOf(scene)?.path && setWalked(here());
  const doc = () => frame.current?.contentDocument ?? null;

  /** The screen whole and in the middle of the stage. */
  const fit = () => {
    const el = stage.current;
    if (!el || !el.clientWidth) return;
    const k = Math.min((el.clientWidth - 16) / f.width, (el.clientHeight - 16) / f.height, 1);
    setView({ k, x: (el.clientWidth - f.width * k) / 2, y: (el.clientHeight - f.height * k) / 2 });
  };
  useLayoutEffect(() => {
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(stage.current!);
    return () => watch.disconnect();
  }, [size, step === "change"]);
  /** Closer or farther, about a spot of the stage (its middle, else). */
  const zoom = (by: number, at?: Pt) =>
    setView((v) => {
      const el = stage.current!;
      const [cx, cy] = at ?? [el.clientWidth / 2, el.clientHeight / 2];
      const k = Math.max(0.15, Math.min(3, v.k * by));
      return { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k };
    });

  useEffect(() => {
    localStorage.setItem(DRAFT, JSON.stringify({ scene, size, theme, changes, say } satisfies Draft));
  }, [scene, size, theme, changes, say]);
  useEffect(() => {
    const p = new URLSearchParams({ change: "", ...(scene ? { scene } : {}), size, theme });
    history.replaceState(history.state, "", `?${p}`.replace("change=&", "change&"));
  }, [scene, size, theme]);

  /** A change he can undo. */
  const change = (next: Changes) => {
    setPast((p) => [...p.slice(-60), now.current]);
    setChanges(next);
  };
  const setEdit = (e: Edit, undoable = true) => {
    const had = now.current.edits.some((x) => x.id === e.id);
    const next = { ...now.current, edits: had ? now.current.edits.map((x) => (x.id === e.id ? e : x)) : [...now.current.edits, e] };
    if (undoable) change(next);
    else setChanges(next);
  };
  const setMark = (m: Mark, undoable = true) => {
    const had = now.current.marks.some((x) => x.id === m.id);
    const next = { ...now.current, marks: had ? now.current.marks.map((x) => (x.id === m.id ? m : x)) : [...now.current.marks, m] };
    if (undoable) change(next);
    else setChanges(next);
  };
  const drop = (id: number) => {
    change({ marks: now.current.marks.filter((m) => m.id !== id), edits: now.current.edits.filter((e) => e.id !== id) });
    if (picked === id) setPicked(null);
  };
  const undo = () => {
    const was = past.at(-1);
    if (!was) return;
    setPast(past.slice(0, -1));
    setChanges(was);
    setPicked(null);
  };
  const edit = changes.edits.find((e) => e.id === picked) ?? null;
  const note = changes.marks.find((m) => m.id === picked && m.kind === "note") as Extract<Mark, { kind: "note" }> | undefined;

  // His edits on the frame's page, again whenever they change; and, as the game scrolls or draws again, where everything is now.
  const follow = () => {
    const d = doc();
    if (!d?.body) return;
    const by: Record<number, Pt> = {};
    for (const m of now.current.marks) {
      if (!m.on || m.size !== size) continue;
      const el = edits.element(d, m.id, m.on.el);
      if (!el) continue;
      const b = boxOf(el);
      const was = m.on.el.box;
      // (Its middle: a thing made bigger stays where it is.)
      if (b.w || b.h) by[m.id] = [b.x + b.w / 2 - was.x - was.w / 2, b.y + b.h / 2 - was.y - was.h / 2];
    }
    const p = now.current.edits.find((e) => e.id === picked);
    const el = p && edits.element(d, p.id, p.el);
    const next = { by, box: el ? boxOf(el) : null };
    setGone((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
  };
  useEffect(() => {
    const put = () => {
      const d = doc();
      if (!d?.body) return;
      edits.apply(d, now.current.edits);
      follow();
    };
    put();
    const again = setInterval(put, 400);
    const w = frame.current?.contentWindow;
    w?.addEventListener("scroll", follow, true);
    return () => {
      clearInterval(again);
      w?.removeEventListener("scroll", follow, true);
    };
  }, [changes, picked, size, src]);

  // Marking a screen holds its animations still where they are; using it lets them go on.
  const still = (on: boolean) => {
    if (!on) {
      for (const a of paused.current) a.play();
      paused.current = [];
    } else
      for (const a of doc()?.getAnimations() ?? []) {
        if (a.playState !== "running") continue;
        a.pause();
        paused.current.push(a);
      }
  };
  const pickTool = (t: Tool) => {
    setTool(t);
    setPicked(null);
    still(t !== "hand");
  };

  /** The element written down as the game drew it, his own edits off. */
  const noted = (el: Element) => {
    edits.clear();
    const n = noteOf(el);
    edits.apply(doc()!, now.current.edits);
    return n;
  };
  const on = (m: Mark): On | undefined => {
    const el = under(doc()!, m);
    if (!el) return undefined;
    edits.hold(m.id, el);
    return { el: noted(el) };
  };

  const type = () => {
    const el = field.current;
    if (!el) return;
    // (Now, inside the tap: an iPhone opens its keyboard only then.)
    el.disabled = false;
    el.focus();
    requestAnimationFrame(() => el.select());
  };
  const tapWords = ([x, y]: Pt) => {
    const node = textAt(doc()!, x, y);
    const el = node?.parentElement;
    if (!node || !el) return setPicked(null);
    const nth = textsOf(el).indexOf(node);
    const had = now.current.edits.find((e) => e.kind === "words" && e.nth === nth && edits.element(doc()!, e.id, e.el) === el);
    if (had) setPicked(had.id);
    else {
      const id = nextId.current++;
      edits.hold(id, el);
      setEdit({ id, kind: "words", el: noted(el), nth, was: node.data, now: node.data });
      setPicked(id);
    }
    type();
  };
  const takeThing = (el: Element): Extract<Edit, { kind: "thing" }> => {
    const had = now.current.edits.find((e) => e.kind === "thing" && edits.element(doc()!, e.id, e.el) === el);
    if (had?.kind === "thing") {
      setPicked(had.id);
      return had;
    }
    const id = nextId.current++;
    edits.hold(id, el);
    const e: Edit = { id, kind: "thing", el: noted(el), dx: 0, dy: 0, scale: 1, hidden: false, say: "" };
    // (What was picked and never changed goes.)
    change({ ...now.current, edits: [...now.current.edits.filter((x) => !isNothing(x)), e] });
    setPicked(id);
    return e as Extract<Edit, { kind: "thing" }>;
  };

  // One finger or the mouse uses the tool; two fingers move and zoom the screen.
  const fingers = useRef(new Map<number, Pt>()).current;
  const act = useRef<{ mark?: Mark; thing?: Extract<Edit, { kind: "thing" }>; from: Pt } | null>(null);
  const spot = (e: PointerEvent): Pt => {
    const r = glass.current!.getBoundingClientRect();
    return [round((e.clientX - r.left) / view.k), round((e.clientY - r.top) / view.k)];
  };
  const down = (e: PointerEvent) => {
    if (e.button || !doc()?.body) return;
    e.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur?.();
    glass.current!.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size > 1) {
      act.current = null;
      setDrawing(null);
      return;
    }
    const p = spot(e);
    const id = nextId.current;
    if (tool === "pen") act.current = { from: p, mark: { id, kind: "pen", size, pts: [p] } };
    else if (tool === "arrow" || tool === "box") act.current = { from: p, mark: { id, kind: tool, size, from: p, to: p } };
    else if (tool === "move") {
      const el = thingAt(doc()!, ...p);
      if (!el) return setPicked(null);
      act.current = { from: p, thing: takeThing(el) };
    } else act.current = { from: p };
  };
  const move = (e: PointerEvent) => {
    const had = fingers.get(e.pointerId);
    if (!had) return;
    const before = [...fingers.values()];
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2) {
      const after = [...fingers.values()];
      const mid = (l: Pt[]): Pt => [(l[0]![0] + l[1]![0]) / 2, (l[0]![1] + l[1]![1]) / 2];
      const far = (l: Pt[]) => Math.hypot(l[0]![0] - l[1]![0], l[0]![1] - l[1]![1]) || 1;
      const [a, b] = [mid(before), mid(after)];
      const r = stage.current!.getBoundingClientRect();
      zoom(far(after) / far(before), [a[0] - r.left, a[1] - r.top]);
      setView((v) => ({ ...v, x: v.x + b[0] - a[0], y: v.y + b[1] - a[1] }));
      return;
    }
    const now_ = act.current;
    if (!now_) return;
    const p = spot(e);
    if (now_.mark?.kind === "pen") now_.mark = { ...now_.mark, pts: [...now_.mark.pts, p] };
    else if (now_.mark && now_.mark.kind !== "note") now_.mark = { ...now_.mark, to: p };
    if (now_.mark) setDrawing(now_.mark);
    if (now_.thing) setEdit({ ...now_.thing, dx: Math.round(now_.thing.dx + p[0] - now_.from[0]), dy: Math.round(now_.thing.dy + p[1] - now_.from[1]) }, false);
  };
  const up = (e: PointerEvent) => {
    if (!fingers.delete(e.pointerId)) return;
    const done = act.current;
    act.current = null;
    setDrawing(null);
    if (!done || e.type === "pointercancel") return;
    if (done.mark) {
      const b = markBox(done.mark);
      if (Math.max(b.w, b.h) < 4) return;
      nextId.current++;
      const at = on(done.mark);
      setMark({ ...done.mark, ...(at ? { on: at } : {}) });
    } else if (tool === "note") {
      const m: Mark = { id: nextId.current++, kind: "note", size, at: done.from, text: "" };
      const at = on(m);
      setMark({ ...m, ...(at ? { on: at } : {}) });
      setPicked(m.id);
      type();
    } else if (tool === "words") tapWords(done.from);
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    const r = stage.current!.getBoundingClientRect();
    if (e.ctrlKey) return zoom(Math.exp(-e.deltaY / 200), [e.clientX - r.left, e.clientY - r.top]);
    // (The game's page scrolls under the glass, as it would without it.)
    const g = glass.current!.getBoundingClientRect();
    for (let el = doc()?.elementFromPoint((e.clientX - g.left) / view.k, (e.clientY - g.top) / view.k) ?? null; el; el = el.parentElement)
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el.scrollBy(0, e.deltaY);
    doc()?.defaultView?.scrollBy(0, e.deltaY);
  };

  const wider = () => {
    const el = edit && doc() && edits.element(doc()!, edit.id, edit.el)?.parentElement;
    if (el && el !== doc()!.body && el.id !== "app") takeThing(el);
  };
  const thing = edit?.kind === "thing" ? edit : null;
  const line = Math.max(3, 3 / view.k);
  const real = { marks: changes.marks, edits: changes.edits.filter((e) => !isNothing(e)) };
  const count = real.marks.length + real.edits.length;
  const ready = count > 0 || !!say.trim() || photos.length > 0;

  const send = () => {
    const w = frame.current?.contentWindow;
    const front = (w?.history.state as { front?: unknown } | null)?.front;
    const shown: Shown = { ...(scene ? { scene } : {}), path: here(), ...(front ? { front } : {}), size, theme };
    setSent({ shown, changes: real });
    setStep("sent");
  };
  const fresh = (to: string | null) => {
    if (count && !confirm("Leave this screen? What you marked on it goes.")) return;
    edits.forget();
    setChanges(NO_CHANGES);
    setPast([]);
    setPicked(null);
    setWalked(null);
    setScene(to);
    setStep("change");
  };

  const t = TOOLS.find((x) => x.id === tool)!;
  const list = SCENES.filter((x) => plainName(x.name).toLowerCase().includes(find.trim().toLowerCase()));
  let pins = 0;
  const shapes: JSX.Element[] = [...changes.marks, ...(drawing ? [drawing] : [])].map((m) => {
    const n = m.kind === "note" ? ++pins : 0;
    if (m.size !== size) return <g key={m.id} />;
    const [x, y] = gone.by[m.id] ?? [0, 0];
    return (
      <g key={m.id} transform={`translate(${x} ${y})`}>
        {markShape(m, line, n)}
      </g>
    );
  });

  return (
    <div class="ch-page" data-step={step}>
      <header class="ch-head">
        <button type="button" class="ch-btn ch-back" onClick={() => setStep(step === "send" ? "change" : "pick")}>
          {step === "send" ? "Back" : "Screens"}
        </button>
        <h1>{nameOfScene(scene)}</h1>
        <button type="button" class="ch-btn gold ch-next" disabled={!ready} onClick={() => setStep("send")}>
          Next{count ? ` (${count})` : ""}
        </button>
      </header>

      <nav class="ch-screens" aria-label="Screens">
        <h2>Pick a screen</h2>
        <input class="ch-input" type="search" placeholder="Search" aria-label="Search the screens" value={find} onInput={(e) => setFind((e.target as HTMLInputElement).value)} />
        <p class="ch-small">For a page that isn't listed, open Home and walk to it with Use.</p>
        <ul>
          {list.map((x) => (
            <li key={x.id}>
              <button type="button" class={x.id === scene ? "on" : ""} onClick={() => fresh(x.id)}>
                {plainName(x.name)}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <section class="ch-work">
        <div class="ch-options">
          {tool === "words" || tool === "note" ? (
            <input
              ref={field}
              class="ch-input"
              type="text"
              aria-label={tool === "words" ? "The new words" : "Your note"}
              placeholder={t.hint}
              disabled={tool === "words" ? edit?.kind !== "words" : !note}
              value={tool === "words" ? (edit?.kind === "words" ? edit.now : "") : (note?.text ?? "")}
              onInput={(e) => {
                const v = (e.target as HTMLInputElement).value;
                if (edit?.kind === "words") setEdit({ ...edit, now: v }, edit.now === edit.was);
                else if (note) setMark({ ...note, text: v }, false);
              }}
              onKeyDown={(e) => e.key === "Enter" && field.current?.blur()}
            />
          ) : tool === "move" ? (
            <>
              <button type="button" class="ch-btn" disabled={!thing} onClick={() => setEdit({ ...thing!, scale: Math.max(0.3, round(thing!.scale - 0.1)) })}>
                Smaller
              </button>
              <button type="button" class="ch-btn" disabled={!thing} onClick={() => setEdit({ ...thing!, scale: Math.min(4, round(thing!.scale + 0.1)) })}>
                Bigger
              </button>
              <button type="button" class={`ch-btn${thing?.hidden ? " on" : ""}`} disabled={!thing} aria-pressed={!!thing?.hidden} onClick={() => setEdit({ ...thing!, hidden: !thing!.hidden })}>
                Hide
              </button>
              <button type="button" class="ch-btn" disabled={!thing} onClick={wider} title="Take the bigger part it sits in">
                Wider
              </button>
              <input class="ch-input" type="text" aria-label="Say something about it" placeholder={thing ? "Say something about it" : t.hint} disabled={!thing} value={thing?.say ?? ""} onInput={(e) => setEdit({ ...thing!, say: (e.target as HTMLInputElement).value }, !thing!.say)} />
            </>
          ) : (
            <p class="ch-hint">{t.hint}</p>
          )}
        </div>

        <div class="ch-stage" ref={stage} onWheel={wheel}>
          <div class="ch-screen" style={{ width: `${f.width}px`, height: `${f.height}px`, transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
            <iframe
              key={src}
              ref={frame}
              src={src}
              title={`${nameOfScene(scene)}, ${s.name}`}
              width={f.width}
              height={f.height}
              onLoad={() => {
                edits.forget();
                paused.current = [];
              }}
            />
            <div ref={glass} class={`ch-glass${tool === "hand" ? " off" : ""}`} data-tool={tool} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
              <svg viewBox={`0 0 ${f.width} ${f.height}`} width={f.width} height={f.height}>
                {gone.box && <rect class="ch-picked" x={gone.box.x - 3} y={gone.box.y - 3} width={gone.box.w + 6} height={gone.box.h + 6} rx="4" stroke-width={line * 0.7} stroke-dasharray={`${line * 2.5} ${line * 1.5}`} />}
                {shapes}
              </svg>
            </div>
          </div>
        </div>

        <div class="ch-tools" role="group" aria-label="Tools">
          {TOOLS.map((x) => (
            <button key={x.id} type="button" class={x.id === tool ? "on" : ""} aria-pressed={x.id === tool} onClick={() => pickTool(x.id)}>
              <Icon d={x.icon} />
              {x.name}
            </button>
          ))}
          <button type="button" disabled={!past.length} onClick={undo}>
            <Icon d="M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11H9" />
            Undo
          </button>
        </div>
        <div class="ch-view">
          <select aria-label="Screen size" value={size} onChange={(e) => (keepWalk(), setSize((e.target as HTMLSelectElement).value), setPicked(null))}>
            {KEY_SIZES.map((k) => (
              <option key={k.name} value={k.name}>
                {k.name[0]!.toUpperCase() + k.name.slice(1)}
              </option>
            ))}
          </select>
          {(["light", "dark"] as const).map((x) => (
            <button key={x} type="button" class={`ch-btn${theme === x ? " on" : ""}`} aria-pressed={theme === x} onClick={() => theme !== x && (keepWalk(), setTheme(x))}>
              {x === "light" ? "Light" : "Dark"}
            </button>
          ))}
          <span class="ch-gap" />
          <button type="button" class="ch-btn" aria-label="Zoom out" onClick={() => zoom(1 / 1.3)}>
            −
          </button>
          <button type="button" class="ch-btn" onClick={fit}>
            Fit
          </button>
          <button type="button" class="ch-btn" aria-label="Zoom in" onClick={() => zoom(1.3)}>
            +
          </button>
        </div>
      </section>

      <aside class="ch-send">
        {step === "sent" && sent ? (
          <Sent sent={sent} say={say} photos={photos} onBack={() => setStep(small ? "send" : "change")} />
        ) : (
          <>
            <h2>Your changes</h2>
            <ol class="ch-list">
              {real.marks.map((m) => (
                <Row key={m.id} text={sayMark(m, real.marks)} onDrop={() => drop(m.id)} />
              ))}
              {real.edits.map((e) => (
                <Row key={e.id} text={sayEdit(e)} onDrop={() => drop(e.id)} />
              ))}
              {!count && <li class="ch-small">Nothing yet. What you mark on the screen is listed here.</li>}
            </ol>
            <label class="ch-label">
              Anything else?
              <textarea class="ch-input" rows={3} value={say} onInput={(e) => setSay((e.target as HTMLTextAreaElement).value)} placeholder="A line or two in your own words" />
            </label>
            <div class="ch-photos">
              {photos.map((p, i) => (
                <button key={p.length + i} type="button" class="ch-photo" aria-label="Take this photo away" onClick={() => setPhotos(photos.filter((_, j) => j !== i))}>
                  <img src={p} alt="" />
                  <span>×</span>
                </button>
              ))}
              <label class={`ch-btn${photos.length >= PHOTOS ? " off" : ""}`}>
                Add a photo
                <input
                  type="file"
                  accept="image/*"
                  disabled={photos.length >= PHOTOS}
                  onChange={(e) => {
                    const input = e.target as HTMLInputElement;
                    const file = input.files?.[0];
                    input.value = "";
                    if (file) void smallPhoto(file).then((p) => setPhotos((l) => [...l, p].slice(0, PHOTOS)));
                  }}
                />
              </label>
            </div>
            <button type="button" class="ch-btn gold ch-go" disabled={!ready} onClick={send}>
              Send
            </button>
            <p class="ch-small">This is a try-out. Send shows what a helper would get, and nothing leaves this device.</p>
          </>
        )}
      </aside>
    </div>
  );
}

function Row({ text, onDrop }: { text: string; onDrop: () => void }) {
  return (
    <li>
      <span>{text}</span>
      <button type="button" class="ch-x" aria-label={`Take away: ${text}`} onClick={onDrop}>
        ×
      </button>
    </li>
  );
}

/** The try-out's answer to Send: what a helper would read. */
function Sent({ sent, say, photos, onBack }: { sent: { shown: Shown; changes: Changes }; say: string; photos: string[]; onBack: () => void }) {
  const { shown, changes } = sent;
  return (
    <>
      <h2>What a helper would get</h2>
      <p class="ch-small">Nothing was sent. This is a try-out on your device.</p>
      <p>
        {nameOfScene(shown.scene ?? null)}, {shown.size}, {shown.theme}
      </p>
      <ol class="ch-list">
        {changes.marks.map((m) => (
          <li key={m.id}>{sayMark(m, changes.marks)}</li>
        ))}
        {changes.edits.map((e) => (
          <li key={e.id}>{sayEdit(e)}</li>
        ))}
        {say.trim() && <li>{say}</li>}
        {photos.length > 0 && <li>{photos.length === 1 ? "1 photo" : `${photos.length} photos`}</li>}
      </ol>
      <h3>The facts behind it</h3>
      <pre class="ch-facts">{JSON.stringify({ ...shown, ...changes }, null, 1)}</pre>
      <button type="button" class="ch-btn" onClick={onBack}>
        Back to the screen
      </button>
    </>
  );
}
