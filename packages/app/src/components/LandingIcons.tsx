import type { ComponentChildren } from "preact";
import { RankEmblem } from "./RankEmblem.tsx";

/**
 * The landing's three badges (Eric, Dec 3: Chess first's "looks pretty ugly", AntiCheat "probably ... like our own logo or something",
 * Rank Protection "close to looking right"): one family, a 36 px rounded square in the section's color with a white mark drawn here
 * (no font glyphs). Each has options for Eric to pick from (`IconSheet`, the mockup's ?lpicons); the page shows the recommended set.
 */

/** The badge: its section's color (the `--lp-accent` of the card it's in, or `color`), a white mark. */
function Badge({ children, color }: { children: ComponentChildren; color?: string }) {
  return (
    <span class="lp-badge" style={color ? { background: color } : undefined} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="24" height="24">
        {children}
      </svg>
    </span>
  );
}

const SHIELD = "M12 2.2 4.2 5.1v6.2c0 4.8 3.3 8.7 7.8 10.5 4.5-1.8 7.8-5.7 7.8-10.5V5.1z";

/** Chess first: a king, drawn (option 1, recommended), a pawn (2) or a crown (3). */
export function ChessFirstIcon({ v = 1 }: { v?: 1 | 2 | 3 }) {
  return (
    <Badge>
      {v === 1 && (
        <g fill="#fff">
          <rect x="11" y="1.6" width="2" height="5.2" rx="0.6" />
          <rect x="9" y="3.2" width="6" height="2" rx="0.6" />
          <path d="M6.6 8.6h10.8l-1.4 7.6H8z" />
          <rect x="7.6" y="17" width="8.8" height="1.8" rx="0.5" />
          <rect x="5.8" y="19.4" width="12.4" height="2.6" rx="1" />
        </g>
      )}
      {v === 2 && (
        <g fill="#fff">
          <circle cx="12" cy="6" r="3.2" />
          <path d="M9.4 10.2h5.2l1.2 6H8.2z" />
          <rect x="6.6" y="16.8" width="10.8" height="2" rx="0.6" />
          <rect x="5.4" y="19.4" width="13.2" height="2.6" rx="1" />
        </g>
      )}
      {v === 3 && (
        <g fill="#fff">
          <path d="M3.6 8.2 8 11.4l4-6.2 4 6.2 4.4-3.2-1.8 9.6H5.4z" />
          <rect x="5.2" y="18.8" width="13.6" height="2.8" rx="1" />
        </g>
      )}
    </Badge>
  );
}

/** HunChess AntiCheat: a shield with our HC (option 1, recommended), with a check (2) or with a king (3). */
export function AntiCheatIcon({ v = 1 }: { v?: 1 | 2 | 3 }) {
  return (
    <Badge>
      <path d={SHIELD} fill="#fff" />
      {v === 1 && (
        <text x="12" y="14.6" text-anchor="middle" font-family="'Archivo Black', Archivo, sans-serif" font-size="7.6" letter-spacing="-0.3" fill="var(--lp-accent)">
          HC
        </text>
      )}
      {v === 2 && <path d="m8.4 12 2.6 2.6 4.8-5.2" fill="none" stroke="var(--lp-accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />}
      {v === 3 && (
        <g fill="var(--lp-accent)">
          <rect x="11.3" y="5.6" width="1.4" height="3.4" rx="0.4" />
          <rect x="10" y="6.6" width="4" height="1.3" rx="0.4" />
          <path d="M8.8 10h6.4l-0.9 4.6H9.7z" />
          <rect x="8.4" y="15.4" width="7.2" height="1.8" rx="0.6" />
        </g>
      )}
    </Badge>
  );
}

/** Rank Protection: a shield with rising chevrons (option 1, recommended), the Gold I emblem as now (2), or an up arrow in a ring (3). */
export function RankProtectionIcon({ v = 1 }: { v?: 1 | 2 | 3 }) {
  if (v === 2) return <RankEmblem id="gold-d1" class="lp-emblem" />;
  return (
    <Badge>
      {v === 1 && (
        <>
          <path d={SHIELD} fill="#fff" />
          <path d="m8.2 12.4 3.8-3.2 3.8 3.2M8.2 16.2l3.8-3.2 3.8 3.2" fill="none" stroke="var(--lp-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </>
      )}
      {v === 3 && (
        <>
          <circle cx="12" cy="12" r="8.6" fill="none" stroke="#fff" stroke-width="2.2" />
          <path d="M12 16.6V7.8M8.4 11.2 12 7.6l3.6 3.6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
        </>
      )}
    </Badge>
  );
}

/** The options side by side for Eric (the mockup's ?lpicons): each section's three, its color, the recommended one first. */
export function IconSheet() {
  const row = (cls: string, title: string, icons: ComponentChildren[]) => (
    <div class={`lp-card ${cls} lp-icon-row`}>
      <strong>{title}</strong>
      {icons.map((icon, i) => (
        <span class="lp-icon-opt" key={i}>
          {icon}
          <small>{i === 0 ? "1 (recommended)" : String(i + 1)}</small>
        </span>
      ))}
    </div>
  );
  return (
    <div class="lp-icon-sheet">
      {row("lp-chess", "Chess first", [<ChessFirstIcon v={1} />, <ChessFirstIcon v={2} />, <ChessFirstIcon v={3} />])}
      {row("lp-anticheat", "HunChess AntiCheat", [<AntiCheatIcon v={1} />, <AntiCheatIcon v={2} />, <AntiCheatIcon v={3} />])}
      {row("lp-rank", "Rank Protection", [<RankProtectionIcon v={1} />, <RankProtectionIcon v={2} />, <RankProtectionIcon v={3} />])}
    </div>
  );
}
