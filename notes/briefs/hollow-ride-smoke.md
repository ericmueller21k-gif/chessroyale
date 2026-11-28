# Hollow's ride: a dark smoke cloud instead of the bulb (Eric, Nov 28). item-builder, Opus high. Boss lane for art. About 1.5 hours.

high: crate item art Eric reviews.

Eric, Nov 28: "The light bulb for Hollow, like the rider, it's just like it's junk. It doesn't fit with the rest. It looks really cheap.
I think what we want to replace it with is a cloud of dark smoke, like the stuff that he throws onto the board, basically, just like
that. Almost like a cloud, a little mini cloud that you sit on that's dark, and then leaves a little, like, you know, has a dark trail."

Read CLAUDE.md, `.claude/agents/item-builder.md`, `.claude/LESSONS.md`, `notes/briefs/rules-common.md`, the shop/items area page and how
the other rides were drawn with the art API (the Birdie ride redraw, Nov 23; ride art in `docs/areas/`). The item is `hollow-bulb`
(packages/core/src/crates.ts:190, mythic ride, 2 colors). **Keep its id** (players own it; stored data), its tier and its color count;
change its art (drawn with the art API from Hollow's own dark smoke on the board as the reference: his darkness effect's sprite),
its name and description (American English; e.g. "Hollow's Smog"? your call, short) and its motion: your pawn sits on a small dark cloud
that bobs, leaving a short dark trail as it moves (reuse an existing ride's trail or wake code before writing new; simple beats flashy).
Its two colors: dark smoke and a second that suits Hollow (his lights?). Its ride sound: reuse the closest existing one if any.
Stills: the fitting sheet (`npm run preview:items -- out.png items=hollow-bulb`), the ride in the town (phone), a short GIF of its trail,
before and after, on an orphan `stills/hollow-ride-smoke` branch. Typecheck, the items' unit tests, the item's e2e if it has one.
Decision note (about five lines), the area page. Commit AND push `.pr-body.md` (at most 30 lines) and `.done` (`git add -f`), check
`git ls-remote`, stop. No PRs, no comments. Report the art API's cost. Commits end ONLY with `Claude-Session:` and your link.
