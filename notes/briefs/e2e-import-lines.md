# e2e specs read boss lines from the game, not copies (Haiku, xhigh, light lane)

Why: #1399 (Dec 13) gave bosses more lines to pick from, and five e2e specs broke because they spelled lines out word for
word (pig.spec:275, formats.spec:270, boss-challenge.spec:271, recluse.spec:1166, sawyer.spec:159, boss-select.spec:36).
Every new line will break them again. The cause: specs copy the text instead of importing it. Many specs already import
from the app (e.g. `import { SEAL_BUY } from "../packages/app/src/town/seal-lines.ts"` in e2e); do the same for boss lines.

Steps:
1. Branch `claude/e2e-import-lines` from origin/main.
2. `grep -n` the e2e specs for literal boss/God King lines: regexes or strings with a boss's spoken text (look in the six
   places above first, then hollow.spec's TAUNT_LINES and any `toHaveText(/.../)` / `toMatch(/^(...)$/)` on a speech bubble,
   status line, dock or banner line).
3. For each, find where the game defines that text (`packages/app/src/characters/*-lines.ts`, the character files, the
   components). If it's already an exported list or constant, import it. If it's inline (not exported), export it as a named
   constant in place, with no change to the words, and import that.
4. Build regexes from the lists with one small helper in `e2e/helpers.ts`, e.g.
   `export const anyOf = (lines: readonly string[]) => new RegExp("^(" + lines.map(l => l.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")$")`.
   Keep each check as strict as it is now (an exact line stays exact; a "contains" stays a contains).
5. Never change a word the player sees. Never touch a guard test listed in docs/rules/eric.md (if one spells a line, leave it
   and list it in the PR body).
6. Proof: `npm run typecheck`; run only the specs you changed, under the e2e lock, phone project
   (`npx playwright test <files> --project phone --trace off`).
7. Push, write `notes/pr-body-e2e-import-lines.md` on branch claude/director-notes (what changed, the specs, changed checks
   old → new), and report with send_message to the director. Short decision note: docs/decisions/2026-12-13-e2e-import-lines.md
   (about five lines).
