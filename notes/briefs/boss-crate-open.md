# The boss crate opens like the others (Opus, high; `item-builder`/crates UI; targeted lane)

**Eric, Dec 2:** "I opened, I think, one of the boss crates. I just know it wasn't like one of the key crates ... before it did the
shuffle part on like the winter crate and stuff, or the beta crate too, like it's fine. Like it just sits there for a second. Like we
had already done that fix, but on the boss crate, it did something weird. And I don't remember what it was, but it should function the
same. Like I don't know if it was like it spun for a brief second and then it like loaded or what, but it was just something that seemed
like a bit cheaply built."

Read `CLAUDE.md`, `.claude/LESSONS.md`, `docs/areas/shop.md`, the crate opening code (find every crate kind's open path: the winter and
beta crates', and the boss crates' from boss battles), and the earlier fix Eric mentions (git log / `docs/decisions/` on crate opening:
the "sits there for a second" before the shuffle). Branch `claude/boss-crate-open` from origin/main.

**The job:** make the boss crate's open use exactly the same path and timing as the winter and beta crates (one shared open sequence;
if the boss crate has its own copy, remove the copy). Find what it did differently (a spin before loading, a late asset, a flash) by
watching its open frame by frame with real taps (`npm run frames:boss` or the item tooling), on a phone, cold cache and throttled network.
**Prove it:** a focused e2e check that a boss crate's open shows the same first frames as a winter crate's (no spin or jump before the
shuffle), typecheck; a GIF or frame strip of the boss crate's open, before and after, for Eric. Decision note about five lines. Push; PR
body to `notes/pr-body.md`. Don't open PRs or wait on CI. Commits end with only `Claude-Session: <your session URL>`. American English.
Report in 4 lines.
