/**
 * Inside CSS `zoom`, Safari (and Chrome before 128) gives an element's box in the element's own px: a box drawn 200 px wide in a page zoomed
 * by 2 says 100, at half its real place. Everything here compares boxes with each other, the window and a finger's `clientX`, so there a
 * box is given as it's drawn, as other browsers give it (Dec 24: an upright iPad's pages, a phone's boss end page).
 */
const zoomOf = (el: Element | null): number => {
  let z = 1;
  for (; el; el = el.parentElement) z *= parseFloat(getComputedStyle(el).zoom) || 1;
  return z;
};
const drawn = (r: DOMRect, z: number) => (z === 1 ? r : new DOMRect(r.x * z, r.y * z, r.width * z, r.height * z));

function drawnRects(proto: Element | Range, from: (it: never) => Element | null): void {
  const { getBoundingClientRect: box, getClientRects: boxes } = proto;
  proto.getBoundingClientRect = function (this: never) {
    const r = box.call(this);
    return r.width || r.height ? drawn(r, zoomOf(from(this))) : r;
  };
  proto.getClientRects = function (this: never) {
    const list = boxes.call(this);
    const z = list.length ? zoomOf(from(this)) : 1;
    return z === 1 ? list : ([...list].map((r) => drawn(r, z)) as unknown as DOMRectList);
  };
}

if (!("currentCSSZoom" in Element.prototype)) {
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;width:10px;height:1px;zoom:2";
  document.documentElement.append(probe);
  const own = probe.getBoundingClientRect().width < 15;
  probe.remove();
  if (own) {
    drawnRects(Element.prototype, (el: Element) => el);
    drawnRects(Range.prototype, (r: Range) => (r.commonAncestorContainer instanceof Element ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement));
  }
}
