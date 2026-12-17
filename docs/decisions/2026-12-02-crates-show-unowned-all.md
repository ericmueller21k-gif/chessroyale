# Crates: "Show unowned" hides every crate you don't hold (Dec 2, 2026)

Eric, Dec 2 (the Crates tab with the box unticked): "Why does it show these crates even though I don't have show unowned [checked]? ...
it shouldn't be showing all these grayed out crates, right?" His Nov 24 exception to "nothing hidden" covered only the boss crates; it
now covers every crate you don't hold. Unticked, More crates lists only the Welcome Crates still being earned and one line, "Check Show
unowned to see the crates you don't have."; ticked, every unowned crate as before (series crates, the Mythic Crate, the Coin Boost Crate
and the boss crate choice at none, the boss crates). The box is still remembered on this device.

Call made: the line shows whenever the box is unticked, also under a Welcome Crate still being earned, since unowned crates are hidden
either way; one line in one place moves nothing. `Crates.tsx`; check: `e2e/shop.spec.ts` ("Show unowned (Dec 2)").
