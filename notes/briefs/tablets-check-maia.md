# Tablets that are fast enough check Maia like computers (branch `claude/tablets-check-maia`). Opus, high. Targeted lane. About 1.5 hours.

high: who checks the boss's moves online and who hosts; a slip gives slow devices strikes or loads Maia on phones.

Eric, Nov 30: tablets and iPads should check Maia too ("I think a lot of people play with like desktops and laptops… or tablets").
Today `deviceKind()` (`packages/app/src/net.ts`) is `pointer: coarse` → "phone", so every tablet is a phone: it never loads Maia to check
unless it's saved (E1, Nov 10) and is a host only after computers. The director's call: a touchscreen with a tablet-size screen (its
short side 700 CSS px or more) whose speed check passes a bar counts as a computer for checking Maia and for host preference; phones
unchanged (E1 stays: a phone never downloads Maia just to check). Decide by the measured speed so a slow tablet never gets
missed-window strikes. Read CLAUDE.md, `notes/briefs/rules-common.md`, `docs/areas/engine.md` (who loads Maia to check, "Two devices play
each online boss move"), the decisions `2026-11-10-boss-and-lone-devices.md` and `2026-11-30-maia-online-checker.md`. Keep the protocol's
`device` values ("phone" | "computer") as they are if you can (an old server or app must still work); put any new bar in settings.ts.
Proven by: typecheck; the server and app unit tests you touch, with new ones (a fast tablet is drawn to load Maia and hosts before a
phone; a slow tablet isn't; a phone without Maia saved still never is); `e2e/maia.spec.ts` with a tablet-size second device if it's
simple. A decision note of about five lines; `docs/areas/engine.md` updated. PR body in `.pr-body.md` (at most 40 lines). Commit AND push
`.done` (`git add -f`), check `git ls-remote`, stop. No PRs, no comments. Commits end ONLY with `Claude-Session:` and your link.
