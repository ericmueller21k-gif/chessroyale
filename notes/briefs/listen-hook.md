# One shared hook for every "listen for changes" (Dec 24)

**The bug, seen in CI** (#1766's run 51518531571, shard 3, `e2e/squads-play.spec.ts:489`, phone): the Squads party window has its code, but the members' list stays empty for 5 s and the
leader reads "Waiting for the leader to press PLAY", with no PLAY button. I read the cause from the code and the page's snapshot; nobody has reproduced it yet, so do that first.
`SquadsParty.tsx:45` is `useEffect(() => party?.subscribe(() => redraw(…)), [party])`, and `App.tsx:912` the same. An effect runs after the paint. A change that lands between the
render and the effect redraws nothing, and the window shows the old state until the next change. A leader alone in a party gets no next change. The same gap has bitten three
times before (Nov 14 twice, Dec 23): Eric's rule is to fix the cause (`docs/decisions/2026-11-13-fix-the-cause.md`).

**Build:** one small hook in `packages/app/src/hooks.ts` (it has one for matches at line 23; `live.ts` and `profile-nav.ts` may already do it right). It starts listening, and redraws
once if anything changed since the render. Look first at whether `useSyncExternalStore` (preact/compat, only if it's already in the bundle), a version number, or a layout effect plus
one redraw is the least code. No extra redraw when nothing changed: the match's screens redraw often, and lag matters more than elegance.
Then move every bare one in a component onto it: `git grep -n "\.subscribe(\|onAccountChange(" packages/app/src` (App.tsx 903 to 1925, ChatNotice, ChatPicks, FrontDoor, QuickChat, SignIn,
Forge, CrowdParty, Duel, PlayerProfile, Profile, PublicProfile, SquadsParty, TwoBoards, BoardKeeper, ShopRoom, tutorial Floor and others). A listener outside a component, or one that
already reads the state as it starts, stays: list those in the decision note's one line.

**Tests:** a unit test of the hook: a change between render and effect shows; no change means no extra redraw. One check in an existing spec that forces the party's case (the state landing
before the window listens), red before and green after. A guard so the bare form doesn't come back, if it's a few lines in an existing check.
**Leave alone:** `e2e/squads-play.spec.ts`'s 5 s wait (raising it would hide the bug). Open PRs that touch App.tsx: #1762 (sign-up), #1764 (languages), claude/layout-fixes-14. Keep your
lines there few, so merging stays easy.

Branch `claude/listen-hook` from main. Targeted lane; it touches App.tsx, so CI runs nearly everything. Decision note of about five lines; the lesson in `.claude/LESSONS.md` if it isn't there.
PR text in `notes/pr-body-listen-hook.md` on claude/director-notes (40 lines at most). Rules: `rules-common.md`, `wave2-common.md`.
