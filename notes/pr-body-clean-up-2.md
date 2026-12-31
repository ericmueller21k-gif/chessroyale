Part 2 of the clean-up Eric asked for (Dec 31). Nothing a player sees changes. +101/−1,936 over 29 files.

- **Rooms:** mock-ups and sketches in the shops' intro files that nothing draws, Ginger's review board (still painted as his file loaded), Folio's first crumple sketch, and the rooms' `?back=2d` test path.
- **Styles:** 118 classes and 3 keyframes no page carries.
- **Tests that sometimes failed, fixed at their cause:** `page.route(…, { times })` turns interception off mid-load and a file sometimes never comes (Chess Town left blank): `routeFirst` counts by hand, in 8 places. `/sizes` gets 90 s for its eight games (26 s on a slow machine). Rush's quick-taps test measures its card again if it was dealt anew. The Shopkeeper's place in `town-chat-box.spec.ts` is read once he's drawn.

**Proof:** every export that stays in the 12 room modules is identical to main's; a recorder met none of the removed classes on 917 pages; computed styles are the same on over 1,000 pages at all 8 key sizes. The rooms were read and run by a second helper ("merge, nothing a player would see or hear"); so were the styles ("merge", by its own search of 3,282 files and its own recorder).

**Screens:** none change, so no size sheet.

**Test checks changed:** none removed. `e2e/sizes.spec.ts`: a frame may take 20 s → 90 s. No guard test touched.

Decision: `docs/decisions/2026-12-31-clean-up-2.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
