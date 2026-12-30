# New-player gifts, part 1: the Welcome Chest opens properly, and the last end card

Eric, Dec 30: "make sure like the fucking chest opens up, it loads properly. Like it seems like we deal with issues where like it's kind of buggy when it opens up."
Read first: `notes/briefs/rules-common.md`; the design `docs/ideas/new-player-gifts.md` on `claude/new-player-gifts` ("Openings that load properly" and part 1 of "Building it"); `docs/areas/tutorial.md`,
`docs/areas/shop.md`'s crate openings; CLAUDE.md. Branch `claude/gifts-1-chest`, off main. Lane: targeted (screens; no stored data, odds or items change: what the chest gives stays as it is).

**Build**
1. **The chest's opening starts as the free tutorial crate's does:** the chest's picture on the gold beam, held until all four items (pictures, letters, shapes, sounds) and the champion's code are ready, 10 s at
   most, then the first card. Reuse the free crate's code; don't write a second waiting step. Nothing half-drawn ever shows; no stop of over 0.1 s as a card appears at normal speed.
2. **The end card after the fifth part:** "Open your Welcome Chest" is the one dark button, "Finish later" the quiet one (the app's own two button looks). One tap starts the opening itself; its page is skipped.
   The chest's page stays for a chest left for later.
3. **Parts played out of order:** the fifth finished part, whichever it is, offers the chest; never "Next: Boss Battle" when that one is done.
4. **The fourth item's button** says "Next" while the champion is still to come, not "Go to your locker".
5. **Between two screens nothing else shows:** no white frame, no second pawn, no page in full light for a moment. Check the joins frame by frame: end card to chest, item to item, last item to champion, champion to
   what follows; and today's walk through the locker after the first free crate (the mock-up's boards walk showed a white frame, then a pawn drawn twice: find out whether the real walk does too, and fix it if so).

**Tests:** hold back one item's picture and check on every frame that nothing of the first card shows until it's in (the pattern in `e2e/tutorial-crates.spec.ts`); out-of-order parts; the end card's two buttons. Both projects.
Try it slowed down too (processor 4x, 1.6 Mbps, 300 ms), as the design did, and say the numbers before and after.
New words, if any, in six languages (tutorials' own text stays English today: see `docs/areas/languages.md`). `TUTORIAL.live` stays false.

**Finish:** all of packages/app/test, packages/server/test, packages/core/test and the typecheck on the sha you send. Every key size, light and dark; a clip of the whole opening on a phone and a computer on
`stills/gifts-1-chest`. Body `notes/pr-body-gifts-1-chest.md` on claude/director-notes, a decision note of about five lines, the tutorial area page updated in place. Report the sha to the director; no PR.
