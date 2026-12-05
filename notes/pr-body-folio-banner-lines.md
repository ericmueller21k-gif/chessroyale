**Lane:** boss lane (targeted, plus the boss kit). The PR runs the whole e2e suite: the font file and `ShopRoom.tsx` are shared foundations in `e2e/areas.json`.

**Eric, Dec 5 (his iPhone, Folio's REVISION):** "this is the second version of the banner message that I said was shit"; "he says the same line like 4 times ... outside the town, when he goes into the building, and then right when the game starts. Like, he should only say that once. He needs more lines." And then: the polished REVISION with the ghost copy is the unapproved look, and every banner that looks like it goes back.

## What changed

**Banners: what Eric's iPhone drew wasn't what he approved, on every boss**
- Folio has no banner styling of its own. Every boss's power banner, the God King's cut-in, START! and the queen banners share one title rule (`.fb-text`); a tone changes only the band, the name's color and the glow's color.
- **The face.** The title named "Arial Black", which no iPhone has, so his phone drew Helvetica Neue. That reads like Nov 28's rejected face. Our stills, the ones he picked on Nov 29, drew Inter Black Italic, the fallback on our machines. So no iPhone ever showed the approved look. Fix: Inter Black Italic now ships with the game (`/fonts/inter-black-italic.woff2`, a 20 KB Latin subset, OFL; the family "Banner Inter", first in `.fb-text` and `BANNER_FONT`), fetched as soon as the page has loaded (not before: a fetch before the page's load held it open, and stale.ts's reload in that window cut it off, the xp.spec.ts:675 flake on this PR), so no banner's first frame uses a fallback.
- **The ghost copy.** The title's 5 px hard shadow was a `text-shadow` under a `-webkit-text-stroke`. Safari casts that shadow from the dark outline alone, which is the hollow ghost behind REVISION, on every banner on an iPhone. Fix: every title's shadow and glow is now a `filter: drop-shadow(...)`, cast from the whole title (10 rules). A drop-shadow's blur is σ where text-shadow's is 2σ, so each glow is `calc(var(--fb-glow, 24px) / 2)`: in Chrome the glow is as tight, and as cheap, as main's (the computer's 12 px cut in `board-size.css` still halves it). The chained glow is also cast from the hard shadow, so its edge is a little stronger than main's (`notes/assets/review-dec5/glow-compare.png`).
- **Not checked in WebKit:** this container has no WebKit, so the Safari behavior is reasoned from the CSS and Eric's still (zoomed: an outline ring with no fill). Eric's phone confirms it.
- Archivo, Nov 28's face, reaches no banner (checked every stack).

**Lines: a boss says a line once a visit**
- **The cause.** Folio's one line sat in three separate pools: the town's bubbles and the select stage (`SELECT_LINES`), its building (`BOSS_INTROS`), and its battle's entrance (`FOLIO_LINES`). The town also repeated a one-line pool every few seconds. No place knew what another had said.
- **Fix.** One memory, `characters/said.ts`, read by every place a boss speaks its own lines:
  - the town's bubbles (`world.ts` `pickLines`);
  - the select stage (`selectLine`);
  - the building (`challenge.ts` `lineOf`: its own lines, then its town lines);
  - the battle's entrance (`boss-beats.ts` `pickLine`, picked once for the moment).
- A place whose lines are all said goes quiet. The battle's entrance is the exception: it says the line said longest ago, so a battle never begins in silence.
- A visit starts as the town opens or the select shows, and again with a visit's second battle (a rematch, the next floor).
- The battle's other beats keep their pick by the moment's key, the same on every device.

**New lines** (each boss's first line per beat kept as written):
- **Folio, entrance:** "Every game's a draft. Write one?" (kept), "I'll be honest with you all game.", "Write carefully. I keep every page.", "Fold the corner if you need to stop. I won't.", "I read every move twice. Go ahead."
- **Folio, power:** "That one's marked. I won't hide it.", "A little ink. You know what it means."
- **Folio, fold:** "Creased flat. It can rest a while.", "Tucked away for now."
- **Folio, ultimateWarn:** "The page is about to fold.", "See the pencil line? That's where it folds."
- **Folio, revision:** "Neither of us meant that. Once more.", "Crossed out. We'll try that line again."
- **Folio, town and select:** "I was a letter once. Nobody sent it.", "Mind the edges. I'm sharper than I look.", "Sit a while. The page is still blank."
- **Folio, building:** "You found the quiet room. Welcome.", "This page is clean. Let's write on it."
- **Hollow, ultimate:** "Now it's dark.", "Close your eyes."
- **Chub & Chirp:**
  - pawnBounce: "Bounce! Off you go!", "Chirp says no thank you!"
  - turfHop: "Our turf now, Chirp!", "Hop! That square's ours."
  - doubleHop: "One more hop!", "Chirp wants another go!"
- **Don Dough:**
  - ultimateWarn: "Get the good flour out.", "Something special's in the oven."
  - ultimate: "Solid gold. No pawn's touching her.", "Shiny, huh? Your pawns can look, not touch."
- **Chandy:**
  - strike: "Target down.", "Right on the mark."
  - ultimateWarn: "My scope is on you now.", "Lining up the shot. Run if you like."
  - ultimate: "Let's see you move.", "Here it comes."
- **Birdie, strike:** "Fare collected!", "End of your ride!"
- **The Stranger:**
  - strike: "Fallen.", "Gone."
  - ultimateWarn: "You've earned a look at my world.", "Now you'll see where I come from."
  - ultimate: "Two blades. Stand still.", "This ends it."
- Left at one line: Hollow's `darkFirst` (once a game), Dash's rush `close` and `far` (once a rush), and Wrangler's `ready`, Eric's Oct 13 tell "I've got you in my sights." (at most twice a battle; the director's call after review).

## Player-visible changes
- Every banner's title, on every boss and every device: the heavy italic from the Nov 29 stills, with a solid shadow. On an iPhone, Helvetica Neue and the hollow ghost copy are gone.
- A boss never says the same line twice in one visit. Folio has new lines, and every beat that used to say one line every time now has three (but Wrangler's tell, which stays Eric's one line).
- Town bosses go quiet once they've said all their lines (a call; see the decision).

## Checks changed (old → new)
None guards a rule in `docs/rules/eric.md`.
- `banners.test.ts`, "the old look": `.fb-text` starts with "Arial Black" → "Banner Inter" then the old stack; the `@font-face` and the file exist; no title rule uses `text-shadow:`; `.fb-text` has the filter; new: every title's glow `drop-shadow` is `calc(var(--fb-glow, 24px) / 2)` (11 glows). `BANNER_FONT` → with "Banner Inter" first.
- `e2e/grex.spec.ts` (SPARKLER!): the title's face contains "Arial Black" → contains "Banner Inter", and that face is loaded.
- `boss-select.test.ts`:
  - "never says the same line twice running" → also each line once a visit, then quiet; the Hidden Boss's two in turn, then quiet until a new visit; Folio's one-line check dropped (it has four).
  - "uses each boss's own lines": Folio exempt like Chub & Chirp (its town lines are its own).
  - New: "Eric, Dec 5 … a visit says a line once …" (select stage, building, entrance never repeat; the same moment keeps its line; a rematch picks again; all said, the oldest).
- `folio-wired.test.ts`: its seven lines word for word → the first of each beat as written, four or more entrance lines, three or more for each other beat, unique, no "he"; power lines `toBe` the first → one of the beat's pool; "its select line is its entrance" → its own four.
- `shop-grex.test.ts`: Grex's four calls, each now in a visit of its own (`newVisit()` between picks).
- `hopper.test.ts`: 63 lines → 69; `pawnBounce`, `turfHop` and `doubleHop` → three each.
- `e2e/folio.spec.ts`: power, fold and revision lines `[0]` → any of the pool; the warning "said once" counts any of its pool.
- `e2e/boss-select.spec.ts`: Folio's bubble `toBe` its one line → one of `SELECT_LINES.folio`.

## Tests run
- `npm run typecheck`; the app's unit tests (238 files, 3405 tests).
- `boss-kit.test.ts`; e2e (phone): `folio.spec.ts`, `boss-select.spec.ts`, Grex's banner test and `pig.spec.ts`'s meter test (25 passed).
- `@perf` (phone, slowed): Saw Swap and Super Freeze, both timed from a banner:
  - before (text-shadow): 6% and 1% of frames dropped;
  - after (filter), two runs: 12% then 3%, and 4% then 2%;
  - all within budget, and the spread is noise.
  - after the glow fix (σ halved): 6% and 5%, p95 33.3 and 16.8 ms, within budget. The `@perf` specs skip the desktop project by design; on a computer the glow is now σ 6, below main's cost there.

## Stills (claude/director-notes, `notes/assets/banners-dec5/`)
- `face-before-after.png`: Eric's iPhone, the Nov 29 still he picked, and now.
- `every-banner-phone.jpg` and `every-banner-computer.jpg`: all 53 power banners at a 390 px and a 640 px board, labeled, with the God King's cut-in and START!.
- `key-sizes-draft.png`: Folio's DRAFT in a real battle at all eight key sizes.
- The sheet's page: `npm run dev`, then `/banner-sheet.html` (`?boss=folio`, `?w=640`).

Decision: `docs/decisions/2026-12-05-banners-and-lines-once.md`. Area pages: `bosses.md` ("Every power banner", "Lines said once a visit"), `town-square.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtxeNN6wCcEfUL5SaV
