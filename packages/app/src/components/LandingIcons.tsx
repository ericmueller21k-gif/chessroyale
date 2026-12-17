import type { ComponentChildren } from "preact";

/**
 * The landing's three badges (Eric, Dec 3: Chess first's old glyph "looks pretty ugly", AntiCheat "probably ... like our own logo or
 * something"; his picks from the options): one family, a 36 px rounded square in the section's color (`--lp-accent`) with a white mark
 * drawn here, no font glyphs. Chess first a pawn, HunChess AntiCheat a shield with a king, Rank Protection a shield with rising chevrons.
 */
function Badge({ children }: { children: ComponentChildren }) {
  return (
    <span class="lp-badge" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="24" height="24">
        {children}
      </svg>
    </span>
  );
}

const SHIELD = "M12 2.2 4.2 5.1v6.2c0 4.8 3.3 8.7 7.8 10.5 4.5-1.8 7.8-5.7 7.8-10.5V5.1z";

/** Chess first: a pawn. */
export function ChessFirstIcon() {
  return (
    <Badge>
      <g fill="#fff">
        <circle cx="12" cy="6" r="3.2" />
        <path d="M9.4 10.2h5.2l1.2 6H8.2z" />
        <rect x="6.6" y="16.8" width="10.8" height="2" rx="0.6" />
        <rect x="5.4" y="19.4" width="13.2" height="2.6" rx="1" />
      </g>
    </Badge>
  );
}

/** HunChess AntiCheat: a shield with a king. */
export function AntiCheatIcon() {
  return (
    <Badge>
      <path d={SHIELD} fill="#fff" />
      <g fill="var(--lp-accent)">
        <rect x="11.3" y="5.6" width="1.4" height="3.4" rx="0.4" />
        <rect x="10" y="6.6" width="4" height="1.3" rx="0.4" />
        <path d="M8.8 10h6.4l-0.9 4.6H9.7z" />
        <rect x="8.4" y="15.4" width="7.2" height="1.8" rx="0.6" />
      </g>
    </Badge>
  );
}

/** Rank Protection: a shield with rising chevrons. */
export function RankProtectionIcon() {
  return (
    <Badge>
      <path d={SHIELD} fill="#fff" />
      <path d="m8.2 12.4 3.8-3.2 3.8 3.2M8.2 16.2l3.8-3.2 3.8 3.2" fill="none" stroke="var(--lp-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </Badge>
  );
}
