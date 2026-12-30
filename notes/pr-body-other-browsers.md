# Settings and birthday menus keep their size in Safari on a Mac; what Firefox and Safari really do

Branch `claude/other-browsers`. Lane: targeted (CSS, one unit check, docs).

**For players.** Safari on a Mac drew its own menu for Language and Country in Settings, 22 px tall instead of 44. These menus and the coin
shop's birthday question (Month, Year) now draw our own look in every browser, with a small arrow in the text's color. No new text.

**The three Firefox faults are not the game's:**
- Resume: Playwright's Firefox 142 takes about 10 s to score the first move, and a battle is kept once that's done. Mozilla's 144.0.2,
  153.9 ESR and 162.0.2 keep it and offer Resume.
- Back after a reload: Playwright's Firefox reloads as a new page load and loses `history.state`. The same three Mozilla versions go back.
- Missing ground squares: GitHub's virtual Mac draws old Firefox with "Apple Software Renderer" at 3 fps, and that leaves triangles out.
  162 draws with Metal and has no holes. Not checked on a physical Mac with an old Firefox.

**Safari and WebKit:**
- The crash on a reload after Back and Forward is inside Playwright's WebKit. Safari 27.2 reloads and goes back.
- Sign-up works in Playwright's WebKit over https. It answers 401 on plain `http://localhost`, where our Secure cookie isn't kept.
- The walk passes in Firefox 162 (1366x768) and in Playwright's WebKit (phone and 1366x768).

**Not proven:** Safari's own pictures (on GitHub's Macs even a plain text page is blank, so only its measurements count), sign-up in Safari
itself, sound on the first tap in Safari (it is proven in Firefox 162), and a physical iPhone.

**Checks.** New: `safari-css.test.ts`, "a menu a player picks from has its look and height from us" (fails without the CSS). Changed: none.
Local: app, server and core unit tests 601 files, 10,070 passed, 4 skipped; typecheck clean; the languages guard on Settings and the
birthday question, 3 passed. The temporary workflow is removed.

**Stills:** `stills/final/` on branch `stills/other-browsers` (the menus in every key size, light and dark; before and after in WebKit).
Decision note: `docs/decisions/2026-12-30-other-browsers.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtVzzBx1NmkCsqqPVv
