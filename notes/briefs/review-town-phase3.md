# Independent review: town phase 3 (PR #1060, branch `claude/town-phase3`). Opus, high, read-only. About 40 minutes.

Read `notes/briefs/rules-common.md`, `DESIGN.md` §2 phase 3 on `origin/claude/town-architecture`, the PR body (#1060) and the phase 2
reviews (`REVIEW.md`, `REVIEW2.md` on `claude/town-phase2-review`). Review `git diff origin/main...origin/claude/town-phase3`. Look at:
- **The shader step** (`stepLevel`, `ctx.step`): every picture that used to be a darker copy gets exactly its ramp step; nothing that
  shouldn't be stepped is (figures, tags, bubbles, the device-made pictures, glows); WebGL 1 vs 2 and iOS Safari precision (mediump
  on phones: read from the code); a lost context restores it.
- **Roofs one sheet a box and the two-half faces:** seams along the diagonal (a gap or overlap of a pixel at any camera turn or zoom),
  the face's light step at every quarter, the admin's town and every building listed in `townWants`.
- **Manifest v3:** an old tab or a half-deployed site with a v2 manifest or v2 files cached by the service worker: the Retry card or a
  clean reload, never a broken town.
- **The changed checks** (PR body) still guard what they guarded; the new budgets aren't loosened past what's measured.
Write `REVIEW.md` (blockers, should-fix, nits with file:line and a failing case; Checked; Not reached) on `claude/town-phase3-review`;
commit AND push with `.done` (`git add -f`), check `git ls-remote`, stop. No code fixes, no PRs, no comments. Commits end ONLY with
`Claude-Session:` and your link.
