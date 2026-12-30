import { championFile } from "./champion-load.ts";
import type { Area } from "./i18n/index.ts";
import { lazyGroup } from "./lazy.tsx";
import { focusMode } from "./scoresheets/focus.ts";

/** The areas a match's screens' texts are in (i18n/). Anything else that draws those screens (a tutorial) loads the same. */
export const GAME_WORDS: readonly Area[] = ["match", "crowd", "squads", "duel", "vote", "results", "boss", "tower"];

/**
 * A match's screens (screens/game-screens.ts): their own chunk, off the first load (Nov 10, phone load: home starts fast), loaded when
 * play is near (App.tsx) or next (Home.tsx: the Bot level box, Play with friends, the Boss Battle screen, a moment after home shows).
 * With them every boss's figure, his powers on screen and the God King (Nov 16, the bundle split): home and the boss select draw the
 * bosses' portraits from the first load (BossPortrait.tsx) and the select's stage figure from here. The bosses' art that paints as it
 * loads comes first, in pieces (match-load.ts, Dec 11), so no one task is long. Once it's in, the page says so (`<html data-match-chunk>`):
 * the e2e helpers wait for it where a player would have it, before the tap into a match
 * (docs/decisions/2026-11-17-match-chunk-on-intent.md).
 */
export const game = lazyGroup(
  () =>
    import("./match-load.ts")
      .then((load) => load?.loadGame())
      .then((m) => {
        // (Only once it's in: a load that failed (stale.ts: Vite's import then gives nothing) is tried again, and no test waits past it.)
        if (m && typeof document !== "undefined") document.documentElement.dataset.matchChunk = "";
        return m;
      }),
  GAME_WORDS,
);

/** Focus mode's 1 v 1 screen (screens/DuelFocus.tsx), a small chunk of its own: loaded only by a player who has it on. */
export const focusScreen = lazyGroup(() => import("./screens/DuelFocus.tsx"), ["duel", "match"]);

/**
 * The 1 v 1 search starts once its stage can be drawn (Dec 21, docs/decisions/2026-12-21-duel-search-after-stage.md): the stage is in the
 * match's chunk, and a search sent before it loaded could meet a waiting opponent at once, so the versus moment (2.5 s, the server's
 * clock) ran out behind the plain loading screen and the game opened on the vote. (A chunk that won't load: the search starts anyway, as
 * before; its screen says so with Try again.) In Focus mode, its own screen too: that versus moment is drawn there.
 */
export const searchOnceDrawn = (q: { start(): void }) => void Promise.all([game.preload(), focusMode() && focusScreen.preload()]).then(() => q.start());
/** A battle's screens before it starts: a boss's (`boss`) with your champion too (champion-load.ts). */
export const battleScreens = (boss: boolean) => (boss ? Promise.all([game.preload(), championFile.load()]).then(([m]) => m) : game.preload());
