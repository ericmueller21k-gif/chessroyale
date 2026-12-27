/**
 * The light on parts of a screen: everything dims but the lit things, each cut out of one dim layer at its exact box and radius. Home's
 * walkthrough and the tutorials share it (Eric, Dec 23), so there is one way to measure a lit thing and one way to draw it.
 */
export interface SpotBox {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: number;
  scale: number;
}

/**
 * The cut-out for an element: its exact box and radius (no padding, so no page colour shows round it). A lit element is
 * scaled about its centre, so its centre stays put and its size comes from offsetWidth/offsetHeight (untransformed): the
 * cut-out is the same whether or not the lift is on yet. Measured from the walkthrough's own corner and in its own px, as it's
 * drawn: on a tablet its page is moved down (on its side) or zoomed (upright), so the screen's px put the light beside the button.
 */
export function boxOf(el: HTMLElement, lit: boolean, root: HTMLElement, grow = 1): SpotBox {
  const r = el.getBoundingClientRect();
  const o = root.getBoundingClientRect();
  const zoom = o.width / root.offsetWidth || 1;
  const w = el.offsetWidth || r.width / zoom;
  const h = el.offsetHeight || r.height / zoom;
  const cx = (r.left + r.width / 2 - o.left) / zoom;
  const cy = (r.top + r.height / 2 - o.top) / zoom;
  const own = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  return {
    top: cy - h / 2,
    left: cx - w / 2,
    width: w,
    height: h,
    radius: Math.min(own, Math.min(w, h) / 2),
    scale: lit ? grow : 1,
  };
}

/** The cut-out's box with the lift on (the scaled box, about the centre): where the dim has its hole. */
export function holeOf(s: SpotBox) {
  const w = s.width * s.scale;
  const h = s.height * s.scale;
  return { x: s.left + (s.width - w) / 2, y: s.top + (s.height - h) / 2, width: w, height: h, rx: s.radius * s.scale };
}

/**
 * The dim, with a hole for each lit element (a mask: the holes never dim, whatever overlaps them). `glide`: the holes move to their new places.
 * `half`: places that dim less (a tutorial's board, so the game can still be read), by `spare` of the dark. `dark`: how dark the rest is.
 */
export function Dim({ id, holes, half, spare = 0.6, dark = 0.62, glide, class: cls = "" }: { id: string; holes: readonly ReturnType<typeof holeOf>[]; half?: readonly SpotBox[]; spare?: number; dark?: number; glide: boolean; class?: string }) {
  return (
    <svg class={`wt-dim ${cls}`.trim()} aria-hidden="true">
      <defs>
        <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
          <rect x="0" y="0" width="100%" height="100%" fill="#fff" />
          {half?.map((h, i) => <rect key={`half${i}`} class="wt-half" x={h.left} y={h.top} width={h.width} height={h.height} rx={h.radius} fill="#000" fill-opacity={spare} />)}
          {holes.map((h, i) => (
            <rect
              key={i}
              class={`wt-hole${glide ? " wt-glide" : ""}`}
              x={h.x}
              y={h.y}
              width={h.width}
              height={h.height}
              rx={h.rx}
              style={`x:${h.x}px;y:${h.y}px;width:${h.width}px;height:${h.height}px`}
              fill="#000"
            />
          ))}
        </mask>
      </defs>
      <rect x="0" y="0" width="100%" height="100%" fill={`rgba(8, 10, 14, ${dark})`} mask={`url(#${id})`} />
    </svg>
  );
}
