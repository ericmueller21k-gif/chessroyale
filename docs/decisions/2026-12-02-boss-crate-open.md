# The boss crate opens like the others (Dec 2, 2026)

- Eric, Dec 2: the boss crate's opening "should function the same" as the winter and beta crates'; it "seemed like a bit cheaply built".
- Every crate already used the one `CrateOpening`. The difference was what was under it. A series crate opens from the Crates tab, a page the town stops drawing under. A boss crate also opens from its shop's "Open now" and the claw machine, over a room that kept drawing every frame: on a phone at 4× slower, the claw's opening got about half the frames (34 ms a frame against 17).
- The fix: while an opening is up, the town and the shop rooms draw nothing (`crate-open/cover.ts`), whichever screen opened it. Every Open button uses the same tap (`openTap`: the sound unlock, the tap sound, the sounds made ahead; the claw's Open now had none of them), and the shop's and the claw's crate cards make the opening's sounds ahead, as a crate's page does.
- The check: `watchOpening` and `expectOpeningStart` (e2e/helpers.ts) hold the winter and beta openings (crate-banner.spec.ts) and Boingo's "Open now" (shop.spec.ts) to the same first frames, and the room to no frames under it.
