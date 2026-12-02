## Flake: zebra-home.spec.ts:285, Don Dough's music never starts (main, Dec 2)

**Found.** Main's run 46910634196 (2e4c6caa, shard 15, phone) passed `zebra-home.spec.ts:285` only on its retry: the battle was on
screen with neither `music:splash:zebra` nor `music:carry:zebra` logged. The failed attempt kept no trace. The retry's trace showed the
theme's two requests only at his splash, 32 s after the Challenge tap. Don's Challenge card in his back room never started the download
(Eric's Nov 29 rule: "the moment you hit challenge... it should start the download"); only the street's door, the boss menu and the splash
did. The splash then waits 2 s at most (`MUSIC.splashHoldMs`). On a busy runner the 2 MB loop decoded after the splash had gone, and
`splashMusic` dropped any theme decoded after its end (`tok !== splashTok`), even with the battle on. That left silence until "START!".
A slow phone on a first visit gets the same silent splash, so this is an app bug.

**Fix.**
- `ShopRoom.tsx`: the boss card's Challenge starts the theme's download as it's tapped (`roomMusicLoad(homeTheme(def.home))`). His beat
  and the walk-out (about 20 s) play meanwhile.
- `music.ts` `splashMusic`: a theme decoded after the splash is gone is carried on by its battle if that battle is on (logged `splash`
  and `carry`, as on Nov 24). A challenge called off still plays nothing.

**Proof.** A copy of the spec with the loop's download held 4 s (`context.route`; service worker blocked so the hold applies):
- before (main's app code): 3 of 3 failed with CI's exact error (`Array []` at the music poll);
- after: 4 of 4 passed, the real spec 4 of 4 (`--repeat-each 4 --retries 0`, phone), and the whole `zebra-home.spec.ts` on both projects.
- New unit test (`music.test.ts`, "a theme decoded only after the splash is gone"): fails on main, passes with the fix. `npm run typecheck`
  and the app's unit tests (3304) pass.

**Player-visible.** Challenging Don Dough from his back room, his theme now starts with his splash on a slow device too. Before, it could
start only at "START!".

**Checks changed (old → new).** None changed or removed. Added: `zebra-home.spec.ts:285` checks that both pieces of his theme were fetched
by the end of his beat (`his theme fetched as you challenge him`), and the unit test above. No guard test of `docs/rules/eric.md` touched.

**Lane:** targeted (music logic + one screen's tap). Docs: `docs/areas/bosses.md`, `docs/decisions/2026-12-02-don-theme-on-challenge-tap.md`,
lesson story in `docs/history/lessons.md` and its rule in `.claude/LESSONS.md` ("Eric's rules hold").
