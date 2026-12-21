# Ranked 1v1 flakes: the search waits for its stage; the start's zones measured at rest

Branch `claude/ranked-1v1-flakes-dec21`. Fixes the two ranked 1 v 1 checks that passed only on retry in #1587's full run (e2e run
50728811678, phone): `e2e/ranked-1v1.spec.ts:325` (failing at :366) and `:814` (failing at :849).

**1. The stage (`:814`): a real app bug, fixed in the app.** `/1v1`, home's 1 v 1 button and a town table's Ranked sent the search's
first ask while the match's chunk, where the stage lives, was still loading. With Ann already waiting, the match was made in one round
trip, and the server's 2.5 s versus moment (its clock, from when both connect) ran behind the plain loading screen. Recorded from Bo's
first frame, his stage first appeared with both names already on it every time, even unthrottled. With the CPU slowed 8×, only 1 to 1.7 s
of the moment was left; on the CI runner none was ("element(s) not found" for 20 s), and the game opened on the vote. The old check passed
when its read happened to land in whatever was left of the moment. Fix: `searchOnceDrawn` in App.tsx sends the first ask once
`game.preload()` settles (a chunk that fails to load starts the search anyway, as before), so the search stage is up before a match can be
found. Decision note: `docs/decisions/2026-12-21-duel-search-after-stage.md`.

**2. The start (`:325`): a moving element, fixed in the test.** At rest, the lines' first row sits 0.43 px below the zones. The winning
zone's flash (`zone-win`: scale 1.06, three times in 1.5 s) pushes its bounding box 1.18 px past the lines' top at its peak (probed every
frame; CI read 1.11 px). It's drawn behind the buttons (z-index 1 vs 5), as its 18 px glow already is, so this is no layout overlap.
The check now reads each zone's laid-out box (parent top + computed `top` + `height`), the same rule as LESSONS' "a layout is measured from
settled state".

**Player-visible change:** a player who meets a waiting opponent the moment they queue now sees their search stage and then the
whole versus moment, instead of a blank screen and part (or none) of it. The search may start a moment later on a phone that hasn't loaded
the match's screens yet. It couldn't be drawn without them anyway.

**Changed checks (old → new)**
- `e2e/ranked-1v1.spec.ts` "the start", lines clear of the zones: *old* = each line's top ≥ each zone's `getBoundingClientRect().bottom` − 1
  → *new* = each line's top ≥ each zone's laid-out bottom (before its flash's transform) − 1. Same tolerance.
- `e2e/ranked-1v1.spec.ts` "the stage", Bo's side: *old* = read at once on Bo's page, `.dv-st-you .dv-st-name` "Bo Stage" and `.dv-st-them
  .dv-st-name` "Ann Stage" (20 s polls) → *new* = recorded on Bo's page from its first frame (`watchSpans(b, …, { fromNextLoad: true })`):
  both names drawn, his own name before Ann's arrives (his search stage first), and Ann's name held more than `versusMs` − 1000 on his
  page, the same bound as Ann's own. Red on the old app 4/4 (unthrottled), green on the new.
- `e2e/helpers.ts` `watchSpans`: a new `{ fromNextLoad }` option (through `addInitScript`). Its default behavior is unchanged.
- No guard check of `docs/rules/eric.md` changed. The spec guards rule 148, tapping a vote zone, and those checks are untouched.

**Local runs** (`--trace off`, `--retries 0`, under the e2e lock):
- both tests, phone, ×10 on the old build: 20/20 passed, both flakes latent;
- the new stage check on the old build: 4/4 failed ("his search stage before she arrives");
- both tests, phone, ×10 with the fix: 20/20 passed; again with the CPU slowed 6× (CDP): 20/20 passed;
- the whole spec, both projects: 20 passed, 1 skipped (phone-only on desktop);
- `npm run typecheck` clean.

Lane: targeted (a small logic change in the 1 v 1's way in, plus test fixes). Area page `docs/areas/ranked.md` updated; new lesson in
`docs/history/lessons.md` and `.claude/LESSONS.md` ("What starts a moment on the server's clock waits until the screen can draw it").

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
