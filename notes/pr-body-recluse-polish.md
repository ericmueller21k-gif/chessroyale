## Hidden Boss polish: part 1 (his lines), part 2 not started

Eric, Dec 6: "he says too many lines... drop it to half."

**Changed**
- `RECLUSE_TALK` (`settings.ts`): `everyMs` 15 s → 30 s, `jitterMs` 3 s → 6 s. Stages unchanged.
- His child form's optional line chances (`kits.ts`): capture 0.35 → 0.175, hurt 0.4 → 0.2, check 0.5 → 0.25, rattled 0.3 → 0.15, smug 0.2 → 0.1.
- His adult form's optional `rattled` chance: 0.3 → 0.15.
- Comments and the docs line in `docs/areas/bosses.md`; decision note `docs/decisions/2026-12-06-recluse-polish.md`.

**What players see:** he talks about half as often in both phases, and says his optional lines half as often.
Intro, growing-up, beaten, victory, moments and the God King's mock are unchanged.

**Checks changed (old → new)**
- `packages/app/test/recluse-talk.test.ts`: none of its assertions changed. They read `RECLUSE_TALK`, so they test the new
  30 s / 6 s. The test titles and comments that say "15 s" now say "30 s".
- Guard tests in `docs/rules/eric.md`: none touched.

**Checks run:** `npm run typecheck` passes. `npx vitest run packages/app/test/recluse-talk.test.ts`: 7 of 7 pass.

**Not done (job 2, the Players box):** no change. Its stills need a four-player room fight (the boss-alone fight has no Players
tab). No e2e check was added.
