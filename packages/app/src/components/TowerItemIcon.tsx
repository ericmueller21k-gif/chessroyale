import type { JSX } from "preact";
import type { TowerItemId } from "@chessroyale/core";
import "./tower-item-icon.css";

/**
 * Every Battle Tower item's icon (Eric, Dec 7: "I see nothing drawn for some of these ... We need to make sure we've drawn things"), the one
 * set the seal's shop, your inventory, the match's top bar and the God King's menu all draw. Typed by every item id, so an item without an
 * icon doesn't compile (LESSONS: a table keyed by a closed set is typed by that set). Each is drawn on a 32 x 32 grid: a cream figure with a
 * dark outline (`tws-ink`) or the item's own colors, and a tint glowing behind it on the shop's slots. An item that adds something (Extra
 * Pawn, Extra Time, Extra Strike) wears the green plus.
 */
const PLUS = (
  <>
    <circle cx="25" cy="8" r="5.2" fill="#3fbf6a" stroke="#1a1c24" stroke-width="1.4" />
    <path d="M25 5v6M22 8h6" stroke="#fff" stroke-width="1.8" stroke-linecap="round" />
  </>
);
const BASE = <rect x="7.5" y="24.5" width="17" height="4.5" rx="1.2" />;
const BOLT = "M18.5 3L8 18h7l-2 11 11-16h-7z";

export const TOWER_ICONS: Readonly<Record<TowerItemId, { tint: string; d: JSX.Element }>> = {
  // (A stopwatch, its hand on the quarter, and the plus: more time on your clock.)
  "extra-time": {
    tint: "#2a6a8a",
    d: (
      <>
        <g class="tws-ink">
          <rect x="12.5" y="2.5" width="6" height="3.5" rx="1" />
          <rect x="14.2" y="6" width="2.6" height="3" />
          <path d="M23.4 9.2l2.2-2.2 2 2-2.2 2.2z" />
          <circle cx="15.5" cy="19" r="10" />
        </g>
        <path d="M15.5 11.5v2M23 19h-2M15.5 26.5v-2M8 19h2" stroke="#1a1c24" stroke-width="1.4" stroke-linecap="round" />
        <path d="M15.5 19v-5.5M15.5 19l4 2.4" stroke="#c8860d" stroke-width="2" stroke-linecap="round" />
        <circle cx="15.5" cy="19" r="1.4" fill="#1a1c24" />
        {PLUS}
      </>
    ),
  },
  // (A brass spyglass on its little stand, looking up at what comes.)
  spyglass: {
    tint: "#4a4a7a",
    d: (
      <g stroke="#1a1c24" stroke-width="1.4" stroke-linejoin="round">
        <path d="M9 26l5-7M14 19l4 7" fill="none" stroke-width="1.8" stroke-linecap="round" />
        <path d="M4.5 21.5l13.5-9.5 3 4.4-13.5 9.5z" fill="#e8b84a" />
        <path d="M18 12l7-5 3.6 5.2-7 5z" fill="#c8860d" />
        <path d="M3 20.6l2.6-1.8 3.2 4.6-2.6 1.8z" fill="#f4efe2" />
      </g>
    ),
  },
  // (A sparkle, everything clean again. Not built yet.)
  cleanse: {
    tint: "#2a7a8a",
    d: <path d="M16 3l2.6 8.4L27 14l-8.4 2.6L16 25l-2.6-8.4L5 14l8.4-2.6zM25 21l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="#e8fbff" stroke="#1a1c24" stroke-width="1.4" stroke-linejoin="round" />,
  },
  // (A boss's power, the bolt, crossed out: their next power doesn't come.)
  hush: {
    tint: "#5a3a5a",
    d: (
      <>
        <circle cx="16" cy="16" r="12" fill="#2b2730" stroke="#1a1c24" stroke-width="4.6" />
        <circle cx="16" cy="16" r="12" fill="none" stroke="#ff5a6e" stroke-width="2.6" />
        <path d={BOLT} transform="translate(16 16) scale(.8) translate(-16 -16)" fill="#f2c14e" stroke="#1a1c24" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M7.6 7.6l16.8 16.8" stroke="#1a1c24" stroke-width="4.6" />
        <path d="M7.6 7.6l16.8 16.8" stroke="#ff5a6e" stroke-width="2.6" />
      </>
    ),
  },
  "extra-pawn": {
    tint: "#2f7d4f",
    d: (
      <>
        <g class="tws-ink">
          <circle cx="15" cy="9" r="4.6" />
          <path d="M10.5 14.5h9l-1.8 2.6 2.6 7.4H9.7l2.6-7.4z" />
          <rect x="6.5" y="24.5" width="17" height="4.5" rx="1.2" />
        </g>
        {PLUS}
      </>
    ),
  },
  "slow-start": {
    tint: "#3a5a9a",
    d: (
      <>
        <g stroke="#1a1c24" stroke-width="1.6" stroke-linejoin="round">
          <rect x="7" y="3" width="18" height="3.5" rx="1" fill="#c8860d" />
          <rect x="7" y="25.5" width="18" height="3.5" rx="1" fill="#c8860d" />
          <path d="M9.5 6.5h13c0 6-5 7.5-5 9.5s5 3.5 5 9H9.5c0-5.5 5-7 5-9s-5-3.5-5-9.5z" fill="#d9ecff" />
        </g>
        <path d="M12 9.5h8c-1 2.5-4 3.6-4 5.6 0-2-3-3.1-4-5.6zM11.4 24.4c1-2.6 4.6-3.4 4.6-5.4 0 2 3.6 2.8 4.6 5.4z" fill="#f2c14e" />
      </>
    ),
  },
  // (The God King's Strike, his gold bolt, and the plus: one more.)
  "extra-strike": {
    tint: "#8a6a1a",
    d: (
      <>
        <path d={BOLT} transform="translate(-2 1)" fill="#f2c14e" stroke="#1a1c24" stroke-width="1.6" stroke-linejoin="round" />
        <path d="M15.5 5.5l-6.4 9.2" stroke="#fff4c8" stroke-width="1.4" stroke-linecap="round" />
        {PLUS}
      </>
    ),
  },
  // (A striped gold and charcoal barrier on two legs, as it stands on the board's square.)
  roadblock: {
    tint: "#8a5a1a",
    d: (
      <g stroke="#1a1c24" stroke-width="1.4" stroke-linejoin="round">
        <rect x="7" y="16" width="3.2" height="10.5" fill="#6b6f7c" />
        <rect x="21.8" y="16" width="3.2" height="10.5" fill="#6b6f7c" />
        <rect x="4.5" y="25.5" width="8" height="3" rx="1" fill="#3a3d48" />
        <rect x="19.5" y="25.5" width="8" height="3" rx="1" fill="#3a3d48" />
        <rect x="3" y="8.5" width="26" height="8.5" rx="1.2" fill="#f2c14e" />
        <path d="M8 8.5h4.5L8 17H3.5zM17 8.5h4.5L17 17h-4.5zM26 8.5h3V12l-2.6 5h-4.5z" fill="#2b2730" stroke="none" />
        <rect x="3" y="8.5" width="26" height="8.5" rx="1.2" fill="none" />
      </g>
    ),
  },
  // (A snowflake: the piece they want to move, frozen.)
  freeze: {
    tint: "#2a6a9a",
    d: (
      <g stroke-linecap="round" fill="none">
        <path d="M16 3.5v25M5.2 9.75l21.6 12.5M5.2 22.25l21.6-12.5M12.5 5.5L16 8l3.5-2.5M12.5 26.5L16 24l3.5 2.5M5 14.3l4-1.6-.6-4.2M27 17.7l-4 1.6.6 4.2M5 17.7l4 1.6-.6 4.2M27 14.3l-4-1.6.6-4.2" stroke="#1a1c24" stroke-width="4" stroke-linejoin="round" />
        <path d="M16 3.5v25M5.2 9.75l21.6 12.5M5.2 22.25l21.6-12.5M12.5 5.5L16 8l3.5-2.5M12.5 26.5L16 24l3.5 2.5M5 14.3l4-1.6-.6-4.2M27 17.7l-4 1.6.6 4.2M5 17.7l4 1.6-.6 4.2M27 14.3l-4-1.6.6-4.2" stroke="#dff3ff" stroke-width="2" stroke-linejoin="round" />
      </g>
    ),
  },
  // (Two notes of a lullaby: their ultimate meters sung back to sleep.)
  lullaby: {
    tint: "#6a3a8a",
    d: (
      <>
        <g class="tws-ink">
          <path d="M12 9.5l14-4.5v4L12 13.5z" />
          <rect x="11" y="10.5" width="2.2" height="13" />
          <rect x="24.2" y="6.5" width="2.2" height="13" />
          <ellipse cx="9" cy="23.6" rx="4.2" ry="3.2" transform="rotate(-18 9 23.6)" />
          <ellipse cx="22.2" cy="19.6" rx="4.2" ry="3.2" transform="rotate(-18 22.2 19.6)" />
        </g>
        <path d="M3.5 5h4l-4 4.5h4" fill="none" stroke="#c9b8ff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
      </>
    ),
  },
  // (A boss asleep in his nightcap, his eyes shut, his z's rising.)
  "sleepy-bosses": {
    tint: "#3a4a8a",
    d: (
      <>
        <circle class="tws-ink" cx="13.5" cy="18.5" r="9.5" />
        <path d="M4.5 15.5c1-6.5 5-10 10.5-10 3.8 0 6.6 2 9.2 5.4l2.2 4" fill="#4f8cff" stroke="#1a1c24" stroke-width="1.5" stroke-linejoin="round" />
        <path d="M3.8 15.2c3.2-1.6 13.4-1.8 19.4 0" fill="none" stroke="#1a1c24" stroke-width="3.4" stroke-linecap="round" />
        <path d="M3.8 15.2c3.2-1.6 13.4-1.8 19.4 0" fill="none" stroke="#f4efe2" stroke-width="1.6" stroke-linecap="round" />
        <circle cx="26.6" cy="16" r="2.4" fill="#f4efe2" stroke="#1a1c24" stroke-width="1.3" />
        <path d="M8.2 19.6c1 1 2.4 1 3.4 0M15.4 19.6c1 1 2.4 1 3.4 0M12 24h3" fill="none" stroke="#1a1c24" stroke-width="1.4" stroke-linecap="round" />
        <path d="M23 3.5h4.5l-4.5 5h4.5" fill="none" stroke="#c9d6ff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
      </>
    ),
  },
  // (Two pawns, one behind the other: a pawn joins you twice.)
  "pawn-pair": {
    tint: "#2f7d4f",
    d: (
      <>
        <g class="tws-ink" style="fill:#cfc6b0">
          <circle cx="20.5" cy="7.5" r="3.9" />
          <path d="M16.6 12.2h7.8l-1.5 2.2 2.2 7H15.9l2.2-7z" />
          <rect x="14" y="21.4" width="13" height="3.8" rx="1.1" />
        </g>
        <g class="tws-ink">
          <circle cx="11.5" cy="11" r="4.3" />
          <path d="M7.2 16.2h8.6l-1.7 2.4 2.4 5.9H6.5l2.4-5.9z" />
          <rect x="3.5" y="24.5" width="16" height="4.5" rx="1.2" />
        </g>
      </>
    ),
  },
  // (The God King's shield with a 2: his Last Stand saves you twice. Not built yet.)
  "second-stand": {
    tint: "#8a6a2a",
    d: (
      <>
        <path d="M16 3.5l10.5 3.6v8.2c0 6.6-4.6 11.2-10.5 13.7C10.1 26.5 5.5 21.9 5.5 15.3V7.1z" fill="#e8b84a" stroke="#1a1c24" stroke-width="1.6" stroke-linejoin="round" />
        <path d="M16 6.4l8 2.8v6.1c0 5-3.4 8.6-8 10.7z" fill="#c8860d" />
        <path d="M12 12.6c.4-2.2 2-3.3 4.1-3.3 2.4 0 4 1.5 4 3.6 0 3.4-4.4 4.6-7.8 8.6h8" fill="none" stroke="#1a1c24" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      </>
    ),
  },
  // (Reinforcement Bishop, Comeback Knight, Reserve Rook and Queen's Return: the piece that joins you, on its base.)
  "reinforcement-bishop": {
    tint: "#8a6a2a",
    d: (
      <g class="tws-ink">
        <path d="M16 3.5c3.6 2.6 6 6.2 6 9.6 0 2.8-1.6 4.4-3.4 5.2l1.4 6.2H12l1.4-6.2c-1.8-.8-3.4-2.4-3.4-5.2 0-3.4 2.4-7 6-9.6z" />
        {BASE}
        <path d="M18.4 8.4l-3.6 4.2" fill="none" />
      </g>
    ),
  },
  "comeback-knight": {
    tint: "#7a4a9a",
    d: (
      <>
        <g class="tws-ink">
          <path d="M10.5 24.5c.4-4.6 4.6-6.2 5.6-9.4l-3.4 1.6-1.4 1.8-3-1.2.4-2.4 4-5.6.6-3 2 1.6c5.6.4 9.2 4.4 9.2 10.4v6.2z" />
          {BASE}
        </g>
        <circle cx="14.2" cy="10.6" r="1.1" fill="#1a1c24" />
      </>
    ),
  },
  // (The Dice Block, Dec 6: the cube in the shop's charcoal and gold, a pawn on its face.)
  "dice-block": {
    tint: "#6a4a8a",
    d: (
      <g stroke="#1a1c24" stroke-width="1.4" stroke-linejoin="round">
        <path d="M16 3.5l11 5.5-11 5.5-11-5.5z" fill="#4a4152" />
        <path d="M5 9l11 5.5V28L5 22.5z" fill="#2b2730" />
        <path d="M27 9l-11 5.5V28l11-5.5z" fill="#3a3441" />
        <path d="M16 3.5l11 5.5-11 5.5-11-5.5zM5 9v13.5L16 28l11-5.5V9M16 14.5V28" fill="none" stroke="#e8b84a" stroke-width="1.3" />
        <circle cx="10.4" cy="15.6" r="1.9" fill="#f4ead2" stroke="none" />
        <path d="M8.6 21.4l1-3.2h1.6l1 3.2z" fill="#f4ead2" stroke="none" />
        <path d="M21.6 15.2l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.3 1.3.4-2.6-1.9-1.8 2.6-.4z" fill="#e8b84a" stroke="none" />
      </g>
    ),
  },
  // (A crystal ball on its gold stand, a glint and a sparkle in it: the best moves, seen.)
  "crystal-ball": {
    tint: "#4a5aaa",
    d: (
      <>
        <circle cx="16" cy="13.5" r="10" fill="#9fb4ff" stroke="#1a1c24" stroke-width="1.6" />
        <circle cx="17.5" cy="15" r="7" fill="#7f93f0" />
        <path d="M10.5 10.5c1-2.4 3-3.8 5.4-4.2" fill="none" stroke="#f4f7ff" stroke-width="2" stroke-linecap="round" />
        <path d="M19 10.5l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z" fill="#fff" />
        <path d="M9.5 22.5h13l2.5 6.5H7z" fill="#e8b84a" stroke="#1a1c24" stroke-width="1.5" stroke-linejoin="round" />
        <path d="M10 25.6h12" stroke="#c8860d" stroke-width="1.4" />
      </>
    ),
  },
  "reserve-rook": {
    tint: "#6a5a3a",
    d: (
      <g class="tws-ink">
        <path d="M8.5 4.5h3.4v3h2.4v-3h3.4v3h2.4v-3h3.4v6.5l-2.6 2.2v8L23.5 24.5h-15l2.6-3.3v-8L8.5 11z" />
        <path d="M11.1 13.2h9.8" fill="none" />
        {BASE}
      </g>
    ),
  },
  // (Extra Life: a heart, one more life for the climb.)
  "extra-life": {
    tint: "#9a2f3f",
    d: <path d="M16 27C6 20 3.5 15 3.5 11a6 6 0 0 1 12.5-2.5A6 6 0 0 1 28.5 11c0 4-2.5 9-12.5 16z" fill="#ff5a6e" stroke="#1a1c24" stroke-width="1.6" stroke-linejoin="round" />,
  },
  "queens-return": {
    tint: "#8a3a8a",
    d: (
      <>
        <g class="tws-ink">
          <path d="M6.5 9l4.4 10h10.2l4.4-10-5.2 4.4L16 6.5l-4.3 6.9z" />
          <path d="M10.9 19h10.2l-1 5.5h-8.2z" />
          {BASE}
        </g>
        <g fill="#f2c14e" stroke="#1a1c24" stroke-width="1.2">
          <circle cx="6.5" cy="8.4" r="1.8" />
          <circle cx="16" cy="5.2" r="1.8" />
          <circle cx="25.5" cy="8.4" r="1.8" />
        </g>
      </>
    ),
  },
};

/** One item's icon: on its tint's glow (`glow`, the shop's slots), or alone (a small one in a line: the top bar's chip, the God King's menu). */
export function TowerItemIcon({ id, glow = true, class: cls = "" }: { id: TowerItemId; glow?: boolean; class?: string }) {
  const icon = TOWER_ICONS[id];
  return (
    <svg class={`tws-icon${glow ? "" : " tws-bare"}${cls ? ` ${cls}` : ""}`} viewBox="0 0 32 32" data-icon={id} style={{ "--tint": icon.tint }} aria-hidden="true">
      {icon.d}
    </svg>
  );
}
