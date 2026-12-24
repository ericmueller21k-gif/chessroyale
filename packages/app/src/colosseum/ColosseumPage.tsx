import { lazyGroup } from "../lazy.tsx";

/**
 * Inside the Colosseum (/colosseum; the first look, Oct 30: docs/areas/colosseum.md), loaded when it opens: its code, art
 * and styles are their own chunk, never in the main bundle or the town's first load. Until it arrives (a moment) the page
 * is its plain background; not arriving, it says so, with Try again (lazy.tsx).
 */
export const ColosseumPage = lazyGroup(() => import("./Colosseum.tsx"), ["colosseum", "match"]).screen("ColosseumScreen", <div class="screen col-screen" />);
