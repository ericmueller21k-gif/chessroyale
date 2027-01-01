import { findAgain, type ElementNote } from "./find-element.ts";
import type { Edit } from "./request.ts";

/**
 * What he tries on a screen, put on the game's own page in the frame (only his: nothing is written anywhere). A text gets its new words, a
 * thing its place and size, by styles of their own (`translate`, `scale`) that no layout reads, so nothing around it moves. The game may
 * draw a part again at any moment, so the edits are put on again every time (`apply`), on the same element, or on the one found for it.
 */
export class FrameEdits {
  /** Each edited element as it was found: by the edit's id. */
  private held = new Map<number, Element>();
  private put: { edit: Edit; undo: () => void }[] = [];

  /** The element an edit was made on, kept so it isn't looked for. */
  hold(id: number, el: Element): void {
    this.held.set(id, el);
  }
  /** A new page in the frame: every element has to be found again. */
  forget(): void {
    this.held.clear();
    this.put = [];
  }
  /** The element of an edit or a mark, on this page now. */
  element(doc: Document, id: number, note: ElementNote): Element | null {
    const had = this.held.get(id);
    if (had?.isConnected && had.ownerDocument === doc) return had;
    const found = findAgain(doc, note)?.el ?? null;
    if (found) this.held.set(id, found);
    else this.held.delete(id);
    return found;
  }

  /** The page as it is without them. */
  clear(): void {
    for (const p of this.put.reverse()) p.undo();
    this.put = [];
  }
  apply(doc: Document, edits: readonly Edit[]): void {
    this.clear();
    for (const edit of edits) {
      const el = this.element(doc, edit.id, edit.el);
      if (!el) continue;
      const undo = edit.kind === "words" ? putWords(el, edit) : putThing(el as HTMLElement, edit);
      if (undo) this.put.push({ edit, undo });
    }
  }
}

export function textsOf(el: Element): Text[] {
  return Array.from(el.childNodes).filter((n): n is Text => n.nodeType === Node.TEXT_NODE && !!(n as Text).data.trim());
}

// (The text node's own letters are changed, never the node itself: the game goes on drawing into the nodes it made.)
function putWords(el: Element, e: Extract<Edit, { kind: "words" }>): (() => void) | null {
  const node = textsOf(el)[e.nth];
  if (!node) return null;
  const was = node.data;
  node.data = e.now;
  return () => {
    if (node.data === e.now) node.data = was;
  };
}

function putThing(el: HTMLElement, e: Extract<Edit, { kind: "thing" }>): () => void {
  const set: [string, string][] = [];
  if (e.dx || e.dy) set.push(["translate", `${e.dx}px ${e.dy}px`]);
  if (e.scale !== 1) set.push(["scale", String(e.scale)]);
  if (e.hidden) set.push(["visibility", "hidden"]);
  // (A word in a line can't be moved or scaled as it is.)
  if (set.length && el.ownerDocument.defaultView!.getComputedStyle(el).display === "inline") set.push(["display", "inline-block"]);
  if (e.dx || e.dy || e.scale > 1) set.push(["z-index", "50"]);
  const was = set.map(([k]) => [k, el.style.getPropertyValue(k), el.style.getPropertyPriority(k)] as const);
  for (const [k, v] of set) el.style.setProperty(k, v, "important");
  return () => {
    for (const [k, v, p] of was) if (v) el.style.setProperty(k, v, p);
    else el.style.removeProperty(k);
  };
}
