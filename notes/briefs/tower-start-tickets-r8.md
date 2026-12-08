# Tower tickets, round 8: the delta re-review's leftovers (Opus, effort xhigh: wallet and items)

Branch `claude/tower-start-tickets` (#1335, head 18252088). Commit on it, no force, no rebase. The re-review (Dec 8) found no important bug:
- **m1' (minor):** starting over still isn't refused while the climb being ended is HOSTING a party floor. tower.ts:640 calls busyElsewhere
  with `except: open.id` (the climb it ends); tower.ts:648's batch guard runs after the DELETE; tower.ts:1699 guestEnd's `!host` branch runs
  `giveBackFree(..., cond("1"))`. Ann (solo climb, holds a Freeze) hosts floor 1 for Cy, the Freeze lands, Ann starts over in another tab
  (200), leaves the room before her 2nd move: she holds the Freeze in the new climb. Fix: refuse too when the open row you read has a fight
  with `lobby` (after settleStale), and in the batch end/delete that row only while it has no lobby fight (the reviewer: add
  `AND (fight IS NULL OR json_extract(fight,'$.lobby') IS NULL)` to the `id = ?` arm of `gone` and to endHoldings' `when`), so the batch is
  refused and the catch answers 409 elsewhere. Test this scenario; it must fail before.
- **nit 2:** commitPartyFloor's `idle` (tower.ts:1502) doesn't check each listed item is still held: a carrier's start-over during the
  lobby create (squads-do.ts:928-934) leaves the room listing items she no longer holds. Add `EXISTS (... tower_items ... n > 0)` per
  listed (holder, item) to `idle`. Test.
- **nit 3:** Town.tsx:1374 ("Run can't be played" -> New run) drops newRun(true)'s answer: show body.message as Tower.tsx:93 does.
- **nit 1:** the up-front look at tower.ts:640 isn't what the m1 test proves: keep it and fix the test's claim (or drop the look).
- Also: one test for n2's Extra Life path (tower-shop.ts:678).
Prove: typecheck, server tower-shop/tower/tower-party/tower-items/tower-squad, core tower-shop. Update notes/pr-body.md (under 40 lines) and
the decision note (under 250 words). Push, send_message session_01JuCWRuPpvjpkJLcU3sM3cR, stop. Commits end with only `Claude-Session: <URL>`.
