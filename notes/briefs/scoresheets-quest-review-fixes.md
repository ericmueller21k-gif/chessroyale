# Fix round: PR #1444, Scoresheets part 4 review findings (Opus, high; full lane)

Branch `claude/scoresheets-quest` (head e76121c9). Work on it, push to it (no force-push, no rebase). Don't open a PR; report with
send_message to "@parent" when pushed, with an updated PR-body file's text in the message (NOT committed). About an hour.
The review (director's summary; the reviewer's measurements stand):

**Do all of these:**
1. **Quests card overflow (Medium; Eric's "nothing hidden", phone-first).** The card scrolls in `.qo-back`, so "Got it" sits below the fold
   when there are 4 rows (now every new account's card) or 5. Fix so the common 4-row card fits at every key size, the small phone too:
   - caption the Forge Crate reward "Crate" like every quest crate (its art says FORGE), so its row doesn't wrap at 360 px;
   - raise both `@media (max-height: 760px)` blocks in `packages/app/src/styles.css` (about lines 30816 and 30886) to 800px;
   - add the smallest tighter step (row padding, gaps, icon size) so 4 rows plus the weekly fit at 360×640 with "Got it" on screen.
   5 rows may still scroll at the smallest sizes; say what's left in the report. Check the `forger-quest` scene and an ordinary
   3-row card at every key size (`node scripts/key-sizes.mjs <out.png> --scene <id>`), light and dark; publish the sheets to
   `stills/scoresheets-quest` (sheets only; that branch's README and sheets, nothing else).
2. **Ledger guard (Low 1):** add `"forge_crates"` to `BALANCE_TABLES` in `packages/server/test/ledger.test.ts` and the `NOT_YET` entry
   `"scoresheets.ts": { forge_crates: { n: 1, why: "not a balance: the Item Forger's pop-up closed (seen_at)" } }`.
3. **Switch off hides it (Low 2):** server `quests.ts` about :276, show a 'once' row only when the Item Forger is open
   (`def && shown(q, day) && (q.period !== "once" || forger)`); counting may stay. A unit test.
4. **Test switch (Low 4):** `setTestQuests` (quests.ts about :493) refuses `item-forger:N` when the account already has a Forge Crate
   (return false), so no row sticks at 5/5. A unit test.
5. **Nits:** delete the merge leftover in `docs/areas/scoresheets.md` (about 148-151, the old Tests text repeated); ledger.ts :93, :367, :690
   name `forge-crate.ts`, which doesn't exist (say scoresheets.ts / scoresheets-store.ts); core scoresheets.ts: move the Forge Crate section
   off `tierChance`'s doc comment; Crates.tsx about :1100 the comment says "Open another greyed" but the button is dropped (fix the comment);
   `weightedColor` in core scoresheets.ts: reuse `rollCrate`'s color pick (crates.ts about :683) if it's the same, else leave a one-line why.

**Director's calls (record in the decision note, a line each):** two auto pop-ups in that one home visit (the quests card, then "Quest
complete!") is accepted: Eric asked for the finish pop-up and it follows the card the player opened. The quest's free Forge on a copy farmed
through a throwaway account is accepted for now: one Forge per account, 5 games each, and the 30-day forged wait on trades.
The end toast keeps no art row.

Checks: typecheck; the unit tests of the files you touched; `e2e/scoresheets.spec.ts` (the Item Forger test) and any quests-card spec your
CSS touches (`node scripts/impact.mjs --diff`). The PR body lists changed checks old → new. Helpers never list processes, inspect /proc or
the environment, print env vars, call session/agent tools beyond the report, or read auth/config files. Never touch the real database or the
Cloudflare account. American English; commit messages end with the `Claude-Session:` line only.
