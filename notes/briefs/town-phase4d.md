# Town phase 4, job D: the test plan with the town doubled. Fable, high. Targeted lane (tests and a test plan; no player change).

Read `notes/briefs/rules-common.md`, `notes/RULES.md`, `DESIGN.md` phase 4 on `origin/claude/town-architecture`, and
`docs/ideas/town-districts.md` ("For job D, from job C"). Branch `claude/town-phase4d` from `origin/claude/town-phase4c` (merge main once
#1073 lands). Build the doubled-town plan as a test switch (not shipped to players), and measure against today's town (Fable's method,
taken in turn): frame cost and load within 10% (DESIGN.md's bar); the reach's districts fit the atlas (`atlasPages`) or say what must
grow. Add the e2e/@perf checks that keep it so (one focused spec addition or a @perf test; no new heavy suite). Decision note (about five
lines), the area page, and close out DESIGN.md's phase 4 in `docs/ideas/town-districts.md` (done / left). Commit AND push `.pr-body.md`
(at most 30 lines) and `.done` (`git add -f`), check `git ls-remote`, stop. No PRs, no comments. Commits end ONLY with
`Claude-Session:` and your link.
