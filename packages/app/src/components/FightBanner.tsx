import type { ComponentChildren } from "preact";
import { useEffect } from "preact/hooks";
import { LANGUAGES, lang } from "../i18n/index.ts";
import { play, type SoundName } from "../sound.ts";

// (Every banner's title face, bundled (styles.css `.fb-text`), is fetched on first use: ask for it now, so no banner's first frame
// draws in a fallback. Once the page has loaded: a font fetched before that holds the page's load open, and a reload from stale.ts
// in that window cut it off, #1257's xp.spec.ts:675 run. The language's own name asks for its letters' file too: Cyrillic for Russian.)
if (typeof document !== "undefined") {
  const face = () => void document.fonts?.load('italic 900 10px "Banner Inter"', `A ${LANGUAGES.find((l) => l.code === lang())?.name}`).catch(() => {});
  if (document.readyState === "complete") face();
  else addEventListener("load", face, { once: true });
}

/**
 * A fighting-game banner across the board: a slanted band shoots in over speed
 * lines, big italic text slams down with a flash, holds, and the band shoots
 * off the other side, gone by `ms` (a boss's banners: BOSS_BANNER.ms, 1.5 s;
 * without it 2.5 s, FISCHER RANDOM!'s). "START!" opens a boss battle (with its
 * whoosh); the boss's banners ("QUEEN DOWN!") carry its face; yours ("QUEEN
 * SLAIN!") carry the God King's. The queen banners are silent for now (Eric,
 * Oct 11). Sits over the board.
 */
export function FightBanner({
  text,
  sub,
  face,
  tone = "start",
  sound,
  ms,
}: {
  text: string;
  sub?: string;
  /** The boss's face (its icon for now; a sprite later). */
  face?: ComponentChildren;
  tone?: "start" | "boss" | "hero";
  sound?: SoundName;
  /** How long it shows (ms): its band is off the board by then. */
  ms?: number;
}) {
  useEffect(() => {
    if (sound) play(sound);
  }, []);
  return (
    <div class={`fight-banner ${tone}`} style={bannerLength(ms)} role="alert" aria-label={sub ? `${text} ${sub}` : text}>
      <div class="fb-flash" />
      <div class="fb-band">
        <div class="fb-lines" />
        {face && <span class="fb-face">{face}</span>}
        <span class="fb-words">
          <span class="fb-text">{text}</span>
          {sub && <span class="fb-sub">{sub}</span>}
        </span>
      </div>
    </div>
  );
}

/** A banner's length for styles.css (`--fb-ms`: its band's exit ends then); none, the stylesheet's 2.5 s. */
export const bannerLength = (ms: number | undefined) => (ms === undefined ? undefined : { "--fb-ms": `${Math.round(ms)}ms` });
