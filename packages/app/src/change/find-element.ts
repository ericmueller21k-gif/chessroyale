/**
 * An element of the game written down so it can be found again in another build (the Control Room's "Change a page", Dec 31;
 * docs/areas/control-room.md). Our class names, test ids and words are written by hand and don't change from build to build, so what's
 * kept is those: its own, and those of everything it sits in. Finding it scores every element of the same kind against them, so one that
 * lost a class, moved a step or had its words changed is still found, and the answer says how sure it is.
 *
 * Everything here is plain data and DOM calls: the page uses it on the game's frame, and scripts/request.mjs in a page of its own.
 */
export interface ElementNote {
  tag: string;
  id?: string;
  testid?: string;
  classes: string[];
  /** Its aria-label, alt or title. */
  label?: string;
  /** Its words (what's drawn in it, 120 letters at most): compared when it's looked for again. */
  text: string;
  /** The same words as a person reads them, a space where the page starts a new line or column. */
  said: string;
  /** What it sits in, the nearest first: "div#app", "button.fd-play", "section[home-card]". */
  path: string[];
  /** Which one of those just like it on the page (0 the first), of how many. */
  nth: number;
  of: number;
  /** Where it was, in the screen's own pixels. */
  box: Box;
}
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Found {
  el: Element;
  /** 0 to 1: how much of what was written down still holds. */
  score: number;
  /** Nothing else on the page comes as close, and most of it holds. */
  sure: boolean;
}

const classesOf = (el: Element): string[] => Array.from(el.classList);
const testidOf = (el: Element): string | undefined => el.getAttribute("data-testid") ?? undefined;
const labelOf = (el: Element): string | undefined => el.getAttribute("aria-label") ?? el.getAttribute("alt") ?? el.getAttribute("title") ?? undefined;
const words = (s: string | null | undefined, most = 120): string => (s ?? "").replace(/\s+/g, " ").trim().slice(0, most);

/** One step of a path: its tag, and its test id, else its id, else its classes. */
function step(el: Element): string {
  const tag = el.tagName.toLowerCase();
  const testid = testidOf(el);
  if (testid) return `${tag}[${testid}]`;
  if (el.id) return `${tag}#${el.id}`;
  return [tag, ...classesOf(el)].join(".");
}

function pathOf(el: Element): string[] {
  const out: string[] = [];
  for (let p = el.parentElement; p && p !== el.ownerDocument.body; p = p.parentElement) out.push(step(p));
  return out;
}

export function boxOf(el: Element): Box {
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
}

/** Those just like it: the same tag, test id and classes, in the page's order. */
const alike = (el: Element): Element[] => Array.from(el.ownerDocument.querySelectorAll(el.tagName)).filter((o) => step(o) === step(el));

export function noteOf(el: Element): ElementNote {
  const same = alike(el);
  const [id, testid, label] = [el.id || undefined, testidOf(el), labelOf(el)];
  return {
    tag: el.tagName.toLowerCase(),
    ...(id ? { id } : {}),
    ...(testid ? { testid } : {}),
    classes: classesOf(el),
    ...(label ? { label: words(label) } : {}),
    text: words(el.textContent),
    said: words((el as HTMLElement).innerText ?? el.textContent),
    path: pathOf(el),
    nth: same.indexOf(el),
    of: same.length,
    box: boxOf(el),
  };
}

/** How much two lists share, 0 to 1. */
function shared(a: readonly string[], b: readonly string[]): number {
  if (!a.length && !b.length) return 1;
  const both = a.filter((x) => b.includes(x)).length;
  return both / (a.length + b.length - both);
}

/** How much of the path still holds, in its order; the steps nearest the element count the most. */
function pathHolds(was: readonly string[], now: readonly string[]): number {
  if (!was.length) return now.length ? 0 : 1;
  let [at, got, all] = [0, 0, 0];
  was.forEach((s, i) => {
    const weight = 1 / (i + 1);
    all += weight;
    const j = now.indexOf(s, at);
    if (j < 0) return;
    got += weight;
    at = j + 1;
  });
  return got / all;
}

/** The marks an element gets against the note: each part it has, by its weight. */
function scoreOf(el: Element, n: ElementNote): number {
  let [got, all] = [0, 0];
  const part = (weight: number, holds: number) => {
    all += weight;
    got += weight * holds;
  };
  if (n.testid) part(40, testidOf(el) === n.testid ? 1 : 0);
  if (n.id) part(30, el.id === n.id ? 1 : 0);
  part(25, shared(n.classes, classesOf(el)));
  part(25, pathHolds(n.path, pathOf(el)));
  if (n.label) part(10, words(labelOf(el)) === n.label ? 1 : 0);
  const text = words(el.textContent);
  if (n.text || text) part(20, text === n.text ? 1 : shared(n.text.toLowerCase().split(" "), text.toLowerCase().split(" ")) * 0.8);
  return got / all;
}

/** The element a note is about, on this page; null when nothing here is like it. */
export function findAgain(doc: Document, n: ElementNote): Found | null {
  let best: { el: Element; score: number } | null = null;
  let next = 0;
  const ties: Element[] = [];
  for (const el of Array.from(doc.querySelectorAll(n.tag))) {
    const score = scoreOf(el, n);
    if (!best || score > best.score + 1e-9) {
      next = best?.score ?? 0;
      best = { el, score };
      ties.length = 0;
      ties.push(el);
    } else if (score > best.score - 1e-9) ties.push(el);
    else next = Math.max(next, score);
  }
  if (!best || best.score < 0.45) return null;
  // (Several exactly alike, such as the squares of a board: the one in the same place in their order, if there are as many as there were.)
  const same = ties.length === 1 || n.of === alike(best.el).length;
  const el = ties.length === 1 ? best.el : (alike(best.el)[n.nth] ?? best.el);
  return { el, score: best.score, sure: same && best.score >= 0.7 && best.score - next > 0.02 };
}

/** What a person would call it: its words, else its label, else what kind of thing it is. */
export function nameOf(n: ElementNote): string {
  const kind = n.tag === "button" ? " button" : n.tag === "canvas" ? " drawing" : n.tag === "img" || n.tag === "svg" ? " picture" : "";
  const said = n.said.length > 0 && n.said.length <= 40 ? n.said : (n.label ?? (n.said ? `${n.said.slice(0, 38).trimEnd()}…` : ""));
  if (said) return kind ? `the “${said}”${kind}` : `“${said}”`;
  return kind ? `a${kind}` : "a part of the screen";
}

const HIT = 14;

/** The text at a spot: the text node drawn there, or the nearest within a fingertip in the same part of the page. */
export function textAt(doc: Document, x: number, y: number): Text | null {
  let best: { node: Text; far: number } | null = null;
  let up: Element | null = doc.elementFromPoint(x, y);
  for (let i = 0; up && i < 3 && !best; i++, up = up.parentElement) {
    const walk = doc.createTreeWalker(up, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
      if (!node.data.trim() || !node.parentElement?.checkVisibility?.({ visibilityProperty: true, opacityProperty: true })) continue;
      const range = doc.createRange();
      range.selectNodeContents(node);
      for (const r of Array.from(range.getClientRects())) {
        const far = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
        if (far <= HIT && (!best || far < best.far)) best = { node, far };
      }
    }
  }
  return best?.node ?? null;
}

/** The thing at a spot: what a finger would take hold of (the whole button rather than a word or a line of its drawing). */
export function thingAt(doc: Document, x: number, y: number): Element | null {
  const el = doc.elementFromPoint(x, y);
  if (!el || el === doc.body || el === doc.documentElement || el.id === "app") return null;
  return el.closest("svg") ?? (/^(I|B|EM|STRONG|SPAN|SMALL)$/.test(el.tagName) ? (el.closest("button, a") ?? el) : el);
}
