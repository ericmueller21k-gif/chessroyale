/**
 * The Welcome Chest (Dec 23), wherever it's shown: its page, its row in the Crates tab, the tutorials' checklist. A domed chest in the Welcome
 * Crate's black and gold, with a gold medallion for its lock and a pawn on it, so it's taken neither for that crate (a flat box with the
 * name on it) nor for the Weekly Cup's secret chest (brown wood, a "?").
 */
export function WelcomeChestArt() {
  const line = { stroke: "#1d1d1f", "stroke-width": 2.6, "stroke-linejoin": "round" } as const;
  return (
    <span class="item-art crate-art">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="wchest-lid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#4a3d28" />
            <stop offset="1" stop-color="#1c1710" />
          </linearGradient>
          <linearGradient id="wchest-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#2a2318" />
            <stop offset="1" stop-color="#0b0906" />
          </linearGradient>
          <linearGradient id="wchest-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#fff0b8" />
            <stop offset="0.45" stop-color="#f2c14e" />
            <stop offset="1" stop-color="#a87a14" />
          </linearGradient>
        </defs>
        {/* (A gold edge all the way round: its black wood would vanish on a dark row.) */}
        <path d="M8 46 C8 20 24 12 50 12 C76 12 92 20 92 46 L90 50 V88 H10 V50 Z" fill="none" stroke="#c9942a" stroke-width="6.4" stroke-linejoin="round" />
        <path d="M8 46 C8 20 24 12 50 12 C76 12 92 20 92 46 Z" fill="url(#wchest-lid)" {...line} />
        <rect x="10" y="50" width="80" height="38" rx="3" fill="url(#wchest-body)" {...line} />
        <g fill="url(#wchest-gold)" {...line} stroke-width="1.8">
          <path d="M18 24 C20 21 24 18 29 16 V46 H18 Z" />
          <path d="M82 24 C80 21 76 18 71 16 V46 H82 Z" />
          <rect x="18" y="52" width="11" height="36" />
          <rect x="71" y="52" width="11" height="36" />
          <rect x="5" y="44" width="90" height="9" rx="2.5" />
          <circle cx="50" cy="52" r="19" />
        </g>
        <circle cx="50" cy="52" r="14.6" fill="#1c1710" stroke="#7a5608" stroke-width="1.2" />
        <g fill="url(#wchest-gold)">
          <circle cx="50" cy="45.4" r="4.3" />
          <rect x="45" y="48.8" width="10" height="2.4" rx="1.2" />
          <path d="M47.6 51 H52.4 L54.6 58.6 H45.4 Z" />
          <rect x="42.6" y="58" width="14.8" height="3.8" rx="1.4" />
        </g>
        <g fill="#fff0b8" stroke="#7a5608" stroke-width="0.8">
          <circle cx="23.5" cy="58" r="1.9" />
          <circle cx="23.5" cy="82" r="1.9" />
          <circle cx="76.5" cy="58" r="1.9" />
          <circle cx="76.5" cy="82" r="1.9" />
        </g>
      </svg>
    </span>
  );
}
