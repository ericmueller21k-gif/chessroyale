## The boss crate opens like the others (Eric, Dec 2)

**Targeted lane.** `ShopRoom.tsx` counts as a shared foundation in `e2e/areas.json`, so the PR's e2e run is the whole suite.

Eric: "it should function the same" as the winter and beta crates; the boss crate's opening "seemed like a bit cheaply built".

### What was different

Every crate already opens through the one `CrateOpening`, and from the Crates tab a boss crate's opening matched a winter crate's frame
for frame. The difference was where it opens. A series crate opens from the Crates tab, a page the town stops drawing under. A boss crate
also opens from its shop's "Open now" and from the claw machine, over a room whose frame loop kept running under the opening. Recorded on a
phone (CPU 4× slower, slow network, cold cache), the claw's opening got about half the frames (34 ms a frame, p95 53 ms, against 17 ms and
22 ms for a winter crate). The claw's "Open now" also skipped the tap sound, the audio unlock and the sounds made ahead that every other
Open button has, and neither shop card made the opening's sounds ahead.

### What players see

- A boss crate's opening from its shop or the claw machine runs as smoothly as from the Crates tab, with the same tap sound.
- The room under it stops while the opening is up and goes on as it closes (it's hidden under the opening the whole time).
- Stills for Eric: branch `stills/boss-crate-open` (a before/after GIF at real timing with the frames painted, and a frame strip).

### What changed

- `crate-open/cover.ts` (new): one signal that an opening is up, set by `OpenLayer`. The town (`Town.tsx`, beside the page layer's
  `covered`) and the shop rooms (`ShopRoom.tsx`'s loop) draw no frames while it's up.
- `openTap()` in `Crates.tsx`: one Open tap for the crate page, the Welcome Crate, a shop's "Open now" and the claw's "Open now".
- The shop's "You got …!" card and the claw's "You won …!" make the opening's sounds ahead, as a crate's page does as it opens.
- Test hook: `__shopCam().frames`, the frames the room has drawn.

### Checks

- New: `watchOpening` and `expectOpeningStart` (`e2e/helpers.ts`) record an opening every frame from its layer's first one: the strip
  still under "Opening…", then only the pull-back (at most `CRATE_OPEN.pullPx`), then the spin one way with no jump back, and the room
  under it drawing no frames. Used in `crate-banner.spec.ts` (the winter and beta crates' opening) and `shop.spec.ts` (Boingo's "Open
  now", which also checks the room draws again after Done). With the cover turned off, Boingo's test fails ("the room under it drew no
  frames: 252 → 623").
- New unit test: `crate-open.test.ts`, "the opening's cover".
- Run locally: typecheck; the app's unit tests (3281 passed); `crate-banner.spec.ts:10`, `shop.spec.ts:1572`, `claw.spec.ts` (phone).
- No check changed or removed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsvnTb7ecQyfkShVsj
