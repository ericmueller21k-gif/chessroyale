/**
 * The pictures of the walkthrough's two cards (Eric, Jan 1: "a middle popup with like a phone and desktop image … maybe a handbook img"), drawn in CSS. No
 * words in either but the game's name, so they're the same in every language. Each has its shape from the first frame (styles.css, `.wt-pic`), so nothing shifts.
 */

/** The game on a computer, a tablet and a phone, side by side: each floats a little and its pawn hops, one after the other (still with reduced motion). */
export function AnywherePicture() {
  return (
    <div class="wt-pic wt-devices" aria-hidden="true">
      {["computer", "tablet", "phone"].map((k) => (
        <span key={k} class={`wt-device wt-${k}`}>
          <span class="wt-screen hb-pieces">
            <b>
              Hun<i>Chess</i>
            </b>
            <piece class="white pawn" />
          </span>
        </span>
      ))}
    </div>
  );
}

/** A knight in the middle of a five by five board, and the eight squares it reaches. */
const REACH = [1, 3, 5, 9, 15, 19, 21, 23];
export function HandbookPicture() {
  return (
    <div class="wt-pic wt-book" aria-hidden="true">
      <span class="wt-cover">
        <span class="wt-page">
          <span class="wt-diagram hb-pieces">
            {Array.from({ length: 25 }, (_, i) => (
              <i key={i} class={REACH.includes(i) ? "to" : undefined} />
            ))}
            <piece class="white knight" />
          </span>
        </span>
        <span class="wt-page">
          <span class="wt-lines">
            <b />
            {[100, 92, 97, 64].map((w) => (
              <i key={w} style={{ width: `${w}%` }} />
            ))}
            <b />
            {[96, 88, 52].map((w) => (
              <i key={w} style={{ width: `${w}%` }} />
            ))}
          </span>
        </span>
        <span class="wt-ribbon" />
      </span>
    </div>
  );
}
