# Tower shop v2, phase B: the new items' effects (Opus, xhigh, alone)

Phase A merged (#1316, main 3179953c). Read `notes/briefs/tower-shop-v2-build.md` (the whole build; you do phase B) and phase A's two
reviews: `notes/review-tower-shop-v2-a.md`, `notes/delta-review-tower-shop-v2-a.md` (all on `claude/director-notes`). Branch
`claude/tower-shop-v2-b` from origin/main.

## Phase B
1. **The items** in the build brief's B list, plus **Slow Start, Cleanse and Extra Life** (the director's call: they're in the catalog,
   so they're built here, as the design doc says). Each flips to `ready: true` only when its effect is built and tested. Tested against
   every tower boss with powers.
2. **The party-floor marks, from the delta review** (fix these first, in their own commit):
   - **n2:** a party's START leaves out a member's items while a floor of theirs is under way elsewhere (the review's one condition in
     `carriedItems` or `preparePartyFloor`, no refusal), and `startTowerFloor`'s check goes into its guarded UPDATE's `WHERE`. Test as
     the review says.
   - **n1:** when the room writes a guest's end, take them off the host's `with` (guarded by the fight's text) and move their counter
     there if their leave counts, never at the host's end. Test as the review says.
   - **Nits:** strip `with` in `viewOf`; the Handbook line says "new items" if the pool still can't show three new ones.
3. Everything else as the build brief's "Each phase" says (impact map, key sizes to `notes/assets/tower-shop-v2/`, PR body in
   `notes/pr-body.md` at most 40 lines, decision note at most 250 words). Push at each real step. When done, stop and say so: the
   director opens the PR, starts the review and merges on green.
