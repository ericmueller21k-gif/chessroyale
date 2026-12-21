import { PAWN_PATH } from "./Items.tsx";

/** The pawn cut in two at its rim (y 36), as the champion's opening cuts it (champion-open/ChampionOpen.tsx): the hollow lid and its base. */
const LID = PAWN_PATH.replace(/L 33\.8,36\.5.*L 12,36 /, "A 10.5,1.7 0 0 1 12,36 ");
const BASE = "M 10.6,36.9 L 10.6,39.3 A 11.9,2 0 0 0 34.4,39.3 L 34.4,36.9 Z";

/** The Welcome Champion Capsule: the opening's big hollow pawn, small, its lid a little off its base with gold light in the gap. */
export function CapsuleArt() {
  return (
    <span class="item-art capsule-art">
      <svg viewBox="2 2 41 41" aria-hidden="true">
        <defs>
          <linearGradient id="capsule-stone" x1="0" x2="1">
            <stop offset="0" stop-color="#8d89a3" />
            <stop offset="0.28" stop-color="#ffffff" />
            <stop offset="0.6" stop-color="#dcd9e6" />
            <stop offset="1" stop-color="#5f5b78" />
          </linearGradient>
          <radialGradient id="capsule-glow">
            <stop offset="0" stop-color="#ffe27a" />
            <stop offset="0.45" stop-color="#f2c14e" stop-opacity="0.75" />
            <stop offset="1" stop-color="#f2c14e" stop-opacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="22.5" cy="35" rx="20" ry="7.5" fill="url(#capsule-glow)" />
        <g stroke="#0b0b14" stroke-width="1.1" stroke-linejoin="round">
          <path d={BASE} fill="url(#capsule-stone)" />
          <ellipse cx="22.5" cy="36.9" rx="11.9" ry="2" fill="#ffe9a6" />
          <g transform="translate(0 -4.6)">
            <path d={LID} fill="url(#capsule-stone)" />
            <ellipse cx="22.5" cy="36" rx="10.5" ry="1.7" fill="#f2c14e" />
          </g>
        </g>
      </svg>
    </span>
  );
}
