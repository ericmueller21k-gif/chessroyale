# One history step per page (Dec 3)

From the flows review (orphan branch review/fable-flows, review.md, "The one change I'd make first", problems 1 and 2): the phone's back
gesture leaves HunChess from every menu page (Chat, Quests, the shop, Friends, Settings), because pages open with `replaceState` or no
address; and the in-app Back always goes home, wherever you came from. Chess Town's layers already do it right (`components/PageLayer.tsx`).
Agent `hub`, Opus, effort high (navigation across every screen). Branch `claude/history-steps`. Targeted lane (App.tsx is likely a shared
foundation, so the whole suite will run).

Do:
1. Every front-door page (Settings, Shop/locker, Quests, Friends, Chat, Profile, the public profile, Ladder, Boss Battle, Events, the
   Handbook) gets its own history step, reusing PageLayer's mechanism (one way, not a second one). The phone's back gesture and the
   page's Back both return to the page before, and a page opened from another page returns there (Profile → Settings → Back is Profile).
2. Pages that lack an address get one, so a reload keeps you on the page (check `App.tsx:468-512` and its address handling; keep the
   existing addresses: /handbook, /profile, /privacy and the rest).
3. Back from home on the first step still leaves the site as today (don't trap a player). A match or a queue is not a page: don't add
   steps inside a game; record what the back gesture does there today and keep it.
4. The town's own layers keep working; Settings from the town opens over the town as Profile does (review problem 4's "Leave Chess
   Town?"), if that falls out of the same change; otherwise note it.
Not in this PR: the queue arrow's meanings, words, merged pages (later PRs).

Tests: one focused check in an existing spec (home-layout or front-door): open Settings from Profile, the back gesture
(`page.goBack()`) returns to Profile, again returns home, and a reload on Settings stays on Settings; the same for one town layer. Docs:
docs/areas/hub.md, a five-line decision note. One still isn't needed (no visual change). Read CLAUDE.md, docs/rules/eric.md (check no guard
test covers today's Back; if one does, stop and tell me), .claude/LESSONS.md first. Push at each real step; at the end write
`notes/pr-body-history-steps.md` on your branch and report in 5 lines. Don't open the PR. Commits end with only
`Claude-Session: <your session URL>`, no Co-Authored-By.
