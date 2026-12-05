# Review: #1257 (claude/folio-banner-lines): the banner face bundled, a solid shadow, a line said once a visit, new lines

Boss lane, one pass, read-only. Reviewed head `b4778257`. Still: `notes/assets/review-dec5/glow-compare.png`.

## Verdict

**Merge after two small fixes (A and B below). Neither needs a re-review.** The director's worry turned out to be an impression:
the bundled face is the true italic, at the same slant and weight as the Nov 29 FUNHOUSE! still, measured. The font loading, the
precache and said.ts's flows hold up. A is a CSS change (the glow's blur is twice what it was). B is one new line that says the wrong
thing. The rest are notes.

CI at review time: `check` and unit green; e2e (all 15 shards, the whole suite) still running. I ran the six touched unit files
(124 passed) and the boss kit (56 passed) locally.

## The director's worry: is "Now" REVISION less slanted than the Nov 29 FUNHOUSE!?

No. Both are Inter Black Italic, drawn at the same slant and weight.

- **The file** (`public/fonts/inter-black-italic.woff2`, read with fontTools):
  - name "Inter Black / Italic", "Inter Black Italic", Version 4.000;git-a52131595;
  - OS/2 `usWeightClass` 900, `fsSelection` 0b10000001 (ITALIC and USE_TYPO_METRICS), `macStyle` italic, `post.italicAngle` −9.4°;
  - a static CFF font, with no `fvar` or `STAT` (no axes to resolve wrongly);
  - 247 glyphs / 200 code points, A–Z and "!" present;
  - the outlines are identical to the system's `Inter-BlackItalic.otf` (the "I" has the same bounds and advance).
- **The CSS:** the `@font-face` declares `font-weight: 900; font-style: italic`, and `.fb-text` asks for `font-weight: 900;
  font-style: italic`. The descriptors match, so no browser synthesizes an oblique or bold on top. No title rule overrides the
  weight or style (I checked every `.fb-text`/`.kc-text` rule). `BANNER_FONT` is the same stack.
- **Slant, measured** on the stills in `face-before-after.png`, from the left edge of the first letter's stem:
  - Nov 29 FUNHOUSE! "F": 9.7°.
  - Now REVISION "R": 9.8°.
  - Eric's iPhone REVISION "R": 13.5° (Helvetica Neue).
  - Chromium here, "Banner Inter": 8.9° (Inter's 9.4° plus the stroke, in pixels).
  - A synthesized oblique of upright Inter Black: 14°. That's what a wrong match would look like, and neither still shows it.
- **Weight, measured** as stem width over cap height:
  - Nov 29 F: 0.250. Now R: 0.247.
  - Rendered at one size: Black 0.263, ExtraBold 0.228, Bold 0.193.
  - Both stills are the Black.
- **Same face as the stills:** in this container the old stack (`"Arial Black", "Helvetica Neue", Impact, system-ui, sans-serif`)
  and `"Banner Inter"` draw pixel-identical titles. fontconfig resolves every name in the old stack to Inter Black Italic.
- **Why it reads as less slanted:** REVISION is mostly round and diagonal letters (V, S, O, N) set larger (cap 73 px against
  FUNHOUSE!'s 60). The stems that show the slant are fewer and shorter in proportion. In the top panel, Eric's iPhone face leans
  about 4° more, so "Now" sits between the two in the eye.

## Findings

### A. important: the glow is now twice as wide, and the computer's perf cut is undone (styles.css, the 10 `filter:` rules)

- **The cause:** the blur value means different things in the two properties.
  - text-shadow's blur radius is 2σ.
  - `drop-shadow()`'s third length is the standard deviation σ itself (Filter Effects 1; Chromium and WebKit both do this).
  - So `drop-shadow(0 0 var(--fb-glow, 24px) …)` blurs with σ = 24, where the old `text-shadow` blurred with σ = 12.
- **Measured** in Chromium at 64 px type: the halo covers +61% more pixels for the glow alone, and +55% (base) to +61% (storm) with
  the hard shadow. The still shows it: `notes/assets/review-dec5/glow-compare.png`.
  - Left: main's text-shadow.
  - Middle: the PR.
  - Right: the proposed fix.
- **The PR body is wrong on this point.** It says "Chrome draws it as before"; the glow doesn't.
- **Why it matters:**
  - **Look:** every title's glow is a broad wash, most visible on STORM!. Eric approved the tight one.
  - **Frame budget:** `board-size.css:82-88` halves `--fb-glow` to 12 px on a computer. That cut came from a dozen 33-117 ms frames at
    1920 × 1080 (eric.md's frame-rate rule). With drop-shadow, 12 px is σ 12, exactly the old 24 px cost, so the cut is undone. The
    PR's @perf run was phone-only, so it couldn't catch this.
  - **iPhone:** on a phone it's σ 24, four times the blurred area of before, on the slam's scaling element. No one has measured
    this on WebKit.
- **Fix:** put `calc(var(--fb-glow, 24px) / 2)` in every glow `drop-shadow(...)`. That's 10 rules (`.fb-text`, `.fight-banner.boss
  .fb-text`, `.hero .fb-text`, `king-cut .kc-text`, `last-stand-cut .kc-text`, `power-cut .kc-text` and its `cold`, `fire`, `dark`,
  `storm` (two glows)). Leave the hard `5px 5px 0` shadow as it is.
  - Example: `filter: drop-shadow(5px 5px 0 #1a0a00) drop-shadow(0 0 calc(var(--fb-glow, 24px) / 2) rgba(255, 200, 80, 0.85));`
  - The right column of the still shows the result: close to main. The glow is a little stronger at the edge, because the chained
    second drop-shadow is also cast from the hard shadow. That's the cost of moving to a filter, and it's small.
- **A guard against this coming back:** `banners.test.ts` already reads these rules, so one assertion that every glow
  `drop-shadow` uses `/ 2` is cheap.

### B. important (a line): Folio's "Watch the middle. A crease is coming." says the wrong thing (folio-lines.ts, `ultimateWarn`)

- The Crease falls on any of the 14 inner lines (`CREASE_LINES`, `packages/chess/src/bosses/folio.ts:125`). It's the engine's pick
  in a cost band, often far from the middle.
- The warning shows the line as a pencil mark while the boss says this, so the words point at the wrong place on most creases.
  Eric's rule for Folio is that it's honest.
- **Fix:** replace it with a line that points at the mark. For example: "See the pencil line? That's where it folds." or "Mind
  the line I've drawn. It folds next turn." The second only works if the crease does land on the next crowd turn (it does: "as the
  next crowd turn begins").

### C. note: the area page claims more than is true (bosses.md, "Lines said once a visit")

- "a beat that can come more than once in a game has at least three lines" is false. A scan of every `*_LINES` pool finds about 100 pools
  with two lines (beyond entrance, victory and defeat; most can come twice in a game), for example Chandy `power`, Hollow `ultimateWarn`, Dash `ultimate`, Gardener `ultimateWarn`,
  Hopper `ultimateWarn` and many `strike`, `check` and `smug` pools.
- The brief asked only for beats with a single line, and the PR did that. Its only single-line repeatable pools left are Dash's rush
  `close`/`far` (`DashRush.tsx:217`, said once a rush).
- **Fix:** "no beat that can come more than once in a game has a single line" (and name Dash's rush `close`/`far` if they stay).

### D. note: online, the entrance line can now differ between devices (boss-beats.ts)

- Entrance picks now read this device's memory (what its own town, building or select said), so two players in one online raid can
  see different entrance lines. This is by design (the memory is per visit, per device), and nothing judged or scored reads it.
- But `boss-beats.ts`'s header still says "online every player sees the same animation and the same line at the same moment".
- **Fix:** add "(but the entrance's line: said.ts)" there. bosses.md already says the other beats keep their key.

### E. note: "the next floor: battleStarts" is not how a tower floor gets its new visit (said.ts header, bosses.md, decision note)

- After a floor's match the town reopens in the tower (`Town.tsx` "Back from a Battle Tower floor's match"), so `createTown` →
  `newVisit` starts the next floor's visit.
- `battleStarts` clearing the memory applies only to a second battle with no town in between: a rematch from the results, or the
  Hidden Boss's second form (solo `nextForm`, net `setBoss`).
- Hidden Boss case: his adult form is a "new visit" by `battleStarts`, so his entrance can repeat the child's line. That's fine, and
  probably wanted.
- The behavior is right; only the wording is off.

### F. note (Eric's call, for the director): the town goes quiet

- Each town boss says each of its `SELECT_LINES` (3-4) once a visit, then nothing until you've battled. A minute in the square
  silences every boss on screen.
- That's a bigger change than Eric's ask, which was about the same line outside → inside → game start. The PR records it as a call.
- If Eric dislikes it, a smaller rule: the town's bubbles cycle as before (never twice running) but are still noted, and the
  building and the entrance pick lines the town hasn't said yet (they already do), with the oldest as the fallback.
- The select stage is the same: the 4th tap on a boss plays its sound with no line. It's fine, but worth one line to Eric.

### G. note: Wrangler's new `ready` lines change his tell (pig.ts)

- Eric's Oct 13 design: the meter fills, "I've got you in my sights." is his only tell, then SHOWDOWN! fires with no warning.
  `ready` comes once a fill, at most 2 a battle (`showdownMax`).
- "Rope's ready. Hold still." and "Got a loop with yer name on it." read as a lasso pull (his ordinary power), not the gunfight
  showdown ("It's high noon!").
- **Suggestion:** keep the variants pointing at the showdown, for example "Hand's on my holster, varmints." and "Noon's comin'. You'll
  hear it." Or keep Eric's line alone: said twice a battle at most, one line doesn't grate.
- The quote sits inside Eric's decision. The director should decide whether to show Eric the variants first.

### H. nits on the new lines (writing.md allows fragments in a character's voice; these are taste)

- Don Dough `ultimate`: "Solid gold. Hands off." and "Shiny, huh? Don't touch." The gold only stops **pawns** taking the piece, so
  "hands off" says more than the power does. Something like "Solid gold. No pawn's touching her." keeps the old line's point.
- Stranger `strike` "Next." echoes his `capture` "Taken. Next." Two near-identical lines in one game.
- Folio entrance "The first move is always the hardest." is a stock saying, the one line of the five not in its voice (paper, pages,
  honesty). For example: "Fold the corner if you need to stop. I won't."
- The rest are in voice: Folio's "Write carefully. I keep every page." and "I was a letter once. Nobody sent it." are good. So are
  Hollow, Chandy, Birdie and Chub & Chirp.

## Checked and fine

- **No text-shadow left on any title rule.** All 14 `.fb-text`/`.kc-text` rules either have the filter or inherit it. Tones that
  set only `color` inherit the base `.power-cut .kc-text` filter, as they inherited the shadow before. No component sets an inline
  `textShadow`. No keyframe animates `filter` (`fb-slam` animates `scale`/`opacity` only), so nothing overrides the drop-shadow
  mid-slam. `.fb-sub` keeps its small 2 px text-shadow; it has no stroke, so it has no ghost.
- **Font loading:**
  - `FightBanner.tsx` asks `document.fonts.load('italic 900 10px "Banner Inter"')` as the match chunk evaluates.
  - `PowerBanner` refits (`loaded` state) once both faces report loaded, so the fit never stays measured in a fallback.
  - The service worker precaches every built file except pictures (`LAZY_FILES` is png/jpg/webp/gif/avif), so the woff2 is
    precached and cached from the second visit on.
  - The one fallback window: a first-ever visit on a slow network where the first banner comes before a 20 KB fetch finishes. With
    `swap` it draws the fallback for those frames. That's acceptable, and a `<link rel=preload>` on the front door would cost every
    visitor the 20 KB.
  - The grex e2e checks the face is loaded.
- **The Safari ghost theory** (a shadow cast from the stroke alone under `paint-order: stroke fill`) fits Eric's still: the ghost is
  an outline ring with the band showing through. `drop-shadow` is cast from the composited alpha, so it's solid on every engine.
  Still unconfirmed on WebKit; it needs Eric's phone, with fix A in.
- **said.ts flows:**
  - **Visit start:** `createTown` and `BossSelect`'s mount call `newVisit`.
  - **Town ↔ building:** the town stays mounted while you're inside (`Town.tsx:282` `inside` state), so town → building → out is
    one visit.
  - **The battle:** `BossScreen` is keyed `boss-loading` | `boss` (`App.tsx:3266`), so the intro after the loading step is a fresh
    mount. Its `useState` initializer runs `resetBeats` → `battleStarts` before `BossCharacter` renders. The loading stage maps to
    "loading", not "intro", so no entrance line is picked (and burned) during loading.
  - **The entrance:** picked once per moment (`onceFor` memo). When everything has been said it falls back to the oldest line, so
    a battle never starts silent.
  - **Rematch:** a fresh mount, then `battleStarts` (`battled` is true, so the memory clears), and the rematch picks again.
  - **Hidden Boss:** his in-turn select works on the unsaid pool.
  - **Grex:** the building's `introLine` null case skips the bubble without touching the intro's timing.
- **Solo and online:** `net.ts` `setBoss` (a form change) calls `resetBeats`, the same as solo's `nextForm`. Other beats keep their
  key-hash pick, so they're the same on every device.
- **The boss kit:** 56/56 locally.
- **Decision note and area pages:** present and short. Only C, D and E above need wording changes.

## For the director

- A and B are small and certain. Hand them to the author or a Haiku helper: about 10 `calc(... / 2)` edits plus one line, then one
  `banners.test.ts` assertion and the folio pool check, which already accepts any of the pool.
- After A, re-take `face-before-after.png`'s "Now" panel. Eric's phone check is still the real test for the ghost and for the
  iPhone's frame rate with a filter on the slam.
- F and G are Eric's calls. C, D, E and H can ride along or go to a follow-up.
