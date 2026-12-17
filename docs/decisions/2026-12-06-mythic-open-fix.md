# The Mythic Crate's opening: the second strip, the banner's flash (Dec 6, 2026)

- **Eric, Dec 6, on his iPhone:** the first animation "doesn't look like it's merged the current Transcendent Shockwave opening yet,
  because it still uses an old confetti one"; the second strip "goes way too fast. We have to apply the same thing we did a week ago,
  where it actually waits ... before it spins and properly loads ... and it kind of glitches"; "a random white flash of a container ...
  when the banner comes up".
- **The confetti is the Shockwave.** The Mythic Crate's first strip lands on Transcendent like every other crate's, so it already gets the
  Shockwave (#1285). Its Transcendent version is violet, cyan and gold rings plus rainbow confetti, as in the mockup Eric picked
  (`notes/assets/epic-landing/`, "B"). Before it, a Transcendent landing had no confetti. Recorded on this branch's base, the rings, the
  jolt and the flash are all there. My call: no change.
- **The second strip** had no pull-back (`pull` defaulted to off for a beam ending), so it skipped the first strip's wait and still. It
  showed 100 to 520 ms before moving, at full speed from its first frame (25 to 109 px in, with no wind-up). It also cut in from the first
  strip, which reappears for about 0.3 s as the banner leaves. Now it takes the pull-back, so the same unseen wait, `CRATE_OPEN.stillMs`
  still and pull-back as the first, after waiting for its tiles' ride drawings (each its own chunk; at most 10 s from the answer, my
  call). The first strip stays until the second has shown, in the same frame: otherwise the room showed empty for about three frames.
  The rider landing, which had been told apart by "beam with a pull-back", is its own `rider` prop.
- **The white flash** was the board banner's `.fb-flash`: on a board it lights the whole board, but here it lit only the banner's box
  (55% white, about 0.2 s). It's off inside the crate opening (`crate-open.css`). The Shockwave has flashed the whole stage 0.7 s before.
- Nothing else changes: what's rolled, the sounds, the strips' tiles and `spinMs`, and the other crates' first strips. Every
  Transcendent second strip (Beta's, Winter's, a boss crate's) gets the same start, since it's the same code.
