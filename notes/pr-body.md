## Crates: "Show unowned" hides every crate you don't hold

Eric, Dec 2: "it shouldn't be showing all these grayed out crates, right?" Light lane (one screen rule, no new logic beyond the gate).

**What changed:** With "Show unowned" unticked, More crates now lists only the Welcome Crates still being earned plus one line, "Check
Show unowned to see the crates you don't have." The unowned series crates, Mythic Crate, Coin Boost Crate (none), boss crate choice (none)
and boss crates show only when ticked. The box is still remembered on the device. Decision: `docs/decisions/2026-12-02-crates-show-unowned-all.md`;
`docs/rules/eric.md` names the exception; `docs/areas/shop.md` updated.

**Player-visible:** unticked (the default), the greyed unowned crate rows are gone from More crates; the old boss-only lines are replaced by one line.

**Checks (old → new):**
- New: `e2e/shop.spec.ts` "Show unowned (Dec 2)", phone and computer: unticked, no unowned series, Mythic, boost, pick or boss rows and the line; ticked, all of them.
- `e2e/shop.spec.ts` Mythic Crate: "listed whether ticked or not" → hidden unticked, listed greyed with a padlock once ticked.
- `e2e/shop.spec.ts` coin boost, shop width, rare frames; `e2e/test-switches.spec.ts`; `e2e/crate-banner.spec.ts` (every test, `beforeEach`): tick the box first (they open or count unowned rows).
- `e2e/welcome-crate.spec.ts`: waits for More crates' line instead of the first series row.

Run locally: the touched shop / test-switches / welcome-crate tests (9 passed) and `crate-banner.spec.ts` (12 passed). Typecheck clean.

Stills (unticked), branch `stills/crates-show-unowned`: `crates-show-unowned-phone.png`, `crates-show-unowned-desktop.png`.
