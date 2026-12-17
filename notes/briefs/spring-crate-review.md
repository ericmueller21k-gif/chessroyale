# Brief: independent review of PR #1495, Spring Crate #1 (full lane; Dec 17)

You are a fresh, read-only reviewer for the HunChess director. Branch `claude/spring-crate` (PR #1495). Don't push to it.
Read: `CLAUDE.md`, `.claude/LESSONS.md`, `docs/rules/eric.md`, `docs/rules/writing.md`, `docs/areas/shop.md`, `.claude/agents/item-builder.md`,
and Eric's spec in `notes/briefs/spring-crate.md` (branch `claude/director-notes`).

Review the diff against origin/main (`git diff origin/main...HEAD`) for:
1. **Odds and money** (the reason this is full lane): the crate's tier odds; the carrot's color odds (Orange 80 / Yellow 10 / Purple 10) on the
   server roll and everywhere colors are copied (rollCrate, cleanLook, admin copies, trades if any); `only` keeping these items out of the
   Mythic and Forge Crates; the bundle's draw (Winter, Beta, Spring evenly) and the bonus pool; the 75-coin price; the server's openCrate and
   buy paths; nothing a client can send to get an item or color it shouldn't.
2. **Eric's spec met**: each named item as he described (the hood like the ski mask with your face showing, always white, inner ears rolled;
   basket eggs solid yellow/green/blue with handle and body rolled; staff black with tips and swirl colors, reusing the cane's twirl; hose with a
   rare cheap squirt and two colors; carrot orange with the purity effects; "yellow" never called shiny).
3. **Lag**: the animated items (staff, hose, rabbit) cost nothing per frame in the town beyond what the candy cane already costs.
4. **Key sizes**: the stills on `claude/spring-crate-stills` and `claude/spring-crate-magic-stills`; the Shop at 1366 × 768 (six cards, names wrapping
   to two lines: is that acceptable or should the card text fit?).
5. Text players read, against writing.md.

Run the crate unit tests (core crates, shop, spring-magic; server crate-buy) to confirm. No e2e runs (CI runs the full suite).
Write findings to `notes/review/spring-crate-1495.md` on `claude/director-notes` (git pull --no-rebase before pushing), each BLOCKING or nit with file:line
and the fix. Then report to the director with send_message (session_id "@parent"), a short summary, and end your run.

Standing limits: never print secrets or env vars, never touch Cloudflare, never inspect processes or auth files, never call session tools beyond your report. American English.
