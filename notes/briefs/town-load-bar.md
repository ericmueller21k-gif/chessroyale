# The 3D town's loading bar: smooth 0 to 100, with what's loading underneath (Opus, effort high: loading and frame timing)

Branch `claude/world-engine` (#1333, green 1395/0/0 at 472d28a6; NOT merged until Eric's go). Commit on it, no force, no rebase.
Eric, Dec 8, testing the 3D town: "when we load the town the bar loading should move from 0-100 and [show] way more text underneath
and keep moving as it loads, so people can see it's moving, rn it goes to like 50% and freezes, make it a smoother load bar and add
more lines of what's actually being loaded as it loads ... like even 20 lines, quickly in succession".
Today: packages/app/src/town/Town.tsx (~1598 the card, `LOAD_STEPS` ~1706 has two steps, `onLoading(share, step)`, `loadTown`).
1. Find why it stops near 50%: most likely one long blocking step (building the scene, warmUp compiling every shader program in
   one go: world/engine.ts, town/engine3d.ts). Break it into real pieces with a yield between them (a frame or a microtask
   chain), and move the bar after each piece, so it never sits still more than about half a second on a mid phone. Never slow the
   total load down for looks: measure before/after (load time on phone and computer, in the PR).
2. The bar goes 0 to 100 smoothly: weight the pieces by their measured cost, and ease the drawn bar toward the real share (CSS
   transition or a rAF lerp), never past it and never backward. 100 only when the town is drawn.
3. Under the bar, a short list of what's loading, newest at the bottom, the last few lines visible (the card keeps its size: no
   shift, eric.md): real names of real pieces, about 20 over a load, e.g. "Loading the grass…", "Building the houses…",
   "Placing the lamps…", "Waking up the pawns…", "Compiling the water…" (one per real step: the assets, each building group, each
   shader program, the pawns and their items, the sky, the music). Plain words, docs/rules/writing.md. Lost-context reloads use
   the same card.
4. Every key size sheet of the card mid-load (`node scripts/key-sizes.mjs`), and a short GIF or a frame strip of one load on phone.
5. Keep the e2e town specs green (they may read aria-valuenow or data-step: keep those working; update aria-valuenow to the share).
Prove: typecheck, app unit tests you touch, the town e2e specs on phone and desktop, `npx playwright test --grep @perf --project phone`
for the town. `node scripts/impact.mjs --diff`. Stills in notes/assets/town-load-bar/ on the branch (I move them). Decision note ~5
lines. Update notes/pr-body.md. Push, send_message session_01JuCWRuPpvjpkJLcU3sM3cR, stop. Commits end with only `Claude-Session: <URL>`.
