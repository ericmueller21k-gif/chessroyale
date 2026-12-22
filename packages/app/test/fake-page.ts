import { vi } from "vitest";

/** Just enough of a page for Preact to draw into: elements with their class, no layout and no canvas. */
export class El {
  childNodes: El[] = [];
  parentNode: El | null = null;
  style: Record<string, unknown> = { setProperty() {} };
  attrs: Record<string, string> = {};
  nodeType = 1;
  namespaceURI = "http://www.w3.org/1999/xhtml";
  constructor(readonly localName: string) {}
  get firstChild() {
    return this.childNodes[0] ?? null;
  }
  get nextSibling(): El | null {
    const all = this.parentNode?.childNodes ?? [];
    return all[all.indexOf(this) + 1] ?? null;
  }
  setAttribute(k: string, v: unknown) {
    this.attrs[k] = String(v);
  }
  removeAttribute(k: string) {
    delete this.attrs[k];
  }
  addEventListener() {}
  removeEventListener() {}
  contains(o: El | null): boolean {
    for (; o; o = o.parentNode) if (o === this) return true;
    return false;
  }
  insertBefore(n: El, before: El | null) {
    n.remove();
    n.parentNode = this;
    this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, n);
    return n;
  }
  appendChild(n: El) {
    return this.insertBefore(n, null);
  }
  removeChild(n: El) {
    this.childNodes.splice(this.childNodes.indexOf(n), 1);
    n.parentNode = null;
    return n;
  }
  remove() {
    this.parentNode?.removeChild(this);
  }
  closest() {
    return null;
  }
  getContext() {
    return null;
  }
}
/** `e` and every element in it, in order. */
export const elements = (e: El): El[] => [e, ...e.childNodes.flatMap(elements)];

/** Stands the page in for a test under vitest's fake timers (set those first; `vi.unstubAllGlobals()` puts everything back). */
export function stubPage() {
  const make = (_ns: string, tag: string) => new El(tag);
  vi.stubGlobal("document", { visibilityState: "visible", createElementNS: make, createElement: (t: string) => new El(t), createTextNode: () => new El("#text"), addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [] });
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("requestAnimationFrame", (fn: () => void) => setTimeout(fn, 16));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
}
