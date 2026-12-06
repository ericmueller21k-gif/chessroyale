# Every banner in the look Eric picked; a boss's line said once a visit (Dec 5, 2026)

**Eric (Dec 5, his iPhone, Folio's REVISION):** "this is the second version of the banner ... that I said was shit"; "he says the same
line like 4 times ... outside the town, when he goes into the building, and then right when the game starts. He should only say that
once. He needs more lines." Then: Folio's REVISION, the polished look with the ghost copy behind it, is the unapproved one.

**Banners.** Every boss's banner, the God King's cut-in, START! and the queen banners share one title rule (`.fb-text`); Folio has none
of its own. Two things made his iPhone differ from the stills he picked on Nov 29:
- The title named "Arial Black", which no iPhone has. His phone drew Helvetica Neue, which reads like Nov 28's rejected face, while our
  stills drew Inter Black Italic (our machines' fallback). The call: bundle Inter Black Italic (OFL, a 20 KB Latin subset) as the
  title's face, so every device draws what he picked.
- The title's hard shadow, as a `text-shadow` under a `-webkit-text-stroke`, is cast by Safari from the outline alone: the hollow ghost
  copy behind REVISION, on every banner on an iPhone. The call: the shadow and glow as `filter: drop-shadow(...)`, cast from the whole
  title. A drop-shadow's blur is σ where text-shadow's is 2σ, so each glow is `calc(var(--fb-glow, 24px) / 2)`, as tight and as cheap
  as before; the chained glow is also cast from the hard shadow, so its edge is a little stronger than main's. Not checked in WebKit here (no WebKit in this container); reasoned from the CSS and Eric's still.

**Lines.** Folio's one line sat in three pools: the town's (`SELECT_LINES`), its building's (`BOSS_INTROS`) and its battle's entrance.
The cause was that no place knew what another had said. The fix is one memory (`characters/said.ts`), read by every place a boss speaks
its own lines. The calls:
- A place whose lines are all said goes quiet (the town's bubbles too, after a long stay). The battle's entrance instead says the line
  said longest ago, so a battle never begins in silence.
- A visit ends with its battle: a rematch or the Hidden Boss's second form starts a new one; a tower floor's starts as the town
  reopens after the last floor's match. The entrance reads this device's memory, so online players can see different entrance lines.

**Lines added** (the first of each beat kept as written):
- Folio: four entrance lines, two more each for power, fold, ultimateWarn and revision, three town lines and two building lines.
- Hollow `ultimate`, Chub & Chirp `pawnBounce`, `turfHop` and `doubleHop`, Don Dough `ultimateWarn` and `ultimate`,
  Chandy `strike`, `ultimateWarn` and `ultimate`, Birdie `strike`, the Stranger `strike`, `ultimateWarn` and `ultimate`: two more each.
- Left at one line: Hollow's `darkFirst` (said once a game), Dash's rush `close` and `far` (once a rush), and Wrangler's `ready`, Eric's
  Oct 13 tell, "I've got you in my sights." (at most twice a battle; the director's call after review: two more lines read as a lasso
  pull, not the showdown, so his one line stays).
