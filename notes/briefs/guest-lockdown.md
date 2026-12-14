# Guests: solo bosses only, a 15-minute trial, nothing on our servers (Opus, xhigh, alone; full lane)

## Eric's words (Dec 14, verbatim where it matters)
"We don't care about guest accounts. Guests is wasting resources. Somebody can make a damn account and sign it... It takes 2 seconds to
sign in. They can make a fake email. It doesn't matter... You don't need to worry about keeping guest shit on the books for anything."
"I don't even want guests playing any mode with other players, because they could just cheat so much easier. So I would limit guests
to honestly just playing against the bosses." "After 15 minutes, it kicks them out, and then they can obviously like reset their cookies
to reset that. That's fine, but we'll give them a message that just says like, your guest trial has ended... please use an email to
sign up... we don't care if you use a fake email... it helps preserve the integrity of the game... That's why we have to limit guest
stuff, because we don't want cheaters." "When they're on guest mode, the end game screen should just be completely wiped and just be
like nothing here, sign in to view." "I don't want anything wasting our server resources for them. So like the solo boss mode is the
only thing that doesn't cost us anything."

(He first said 50 v 50 and solo bosses, then narrowed it to the bosses alone: the narrower one is the rule.)

## What to build (replaces docs/decisions/2026-12-02-guest-limits.md)
- **A guest may only play solo boss battles** (keep today's first-3-bosses limit: `GUEST` in core `guest.ts`). Everything else is locked
  for guests, client and server: 50 v 50 (the one-a-day claim and `guest-crowd.ts` go), bots, 1 v 1, Squads, parties, private lobbies,
  the town, the tower, the shop, ranked, chat, profiles' edits. Locked items show greyed with the sign-up prompt (eric.md: nothing hidden).
- **Nothing on our servers for a guest.** No results, XP, coins, tickets, stats or engine-server calls are stored or spent for a guest;
  a guest's solo boss battle runs on the device only (Stockfish in the browser; never the engine server). Find every write and server
  call a guest makes today and cut it. Decide whether a guest needs a D1 `users` row and session at all: prefer none (a device-only
  guest) if it's clean; if a row must stay, say why in the decision note. Nothing of a guest's carries to an account at sign-up (the
  existing guest merge of results, XP, ratings, tower and shop goes; keep only what sign-up itself needs).
- **The 15-minute trial**: a setting (`GUEST.trialMinutes: 15`) counted on the device from the first visit (a cookie or storage; a reset
  starting over is fine, Eric said so). At the end, mid-battle too, the guest is sent to a full screen with the sign-up and sign-in
  buttons and this message (write it per docs/rules/writing.md, keep its points): their guest trial has ended; sign up with an email
  to keep playing; any email works, even a throwaway one; accounts help us keep cheaters out, which is why guests can only try the
  bosses. Show Eric the wording in the PR.
- **The end-game screen for a guest**: none of the results, standings, rewards or stats; one plain line to sign in to see results, with
  the sign-up and sign-in buttons. The screen keeps its size and place (eric.md).
- **Where sign-in isn't set up** (dev, tests): keep today's behavior for those switches so the e2e suite still runs.
- Settings in settings.ts / `GUEST`; area pages (accounts.md, the front door's page, fairplay if it mentions guests); a new decision
  note quoting Eric that replaces the Dec 2 one (mark the old one replaced); the Handbook and FAQ lines about guests; the legal pages if
  they describe guest data.
- **Eric's rules:** docs/rules/eric.md lines 177 ("the street town is everyone's (players and guests)") and 272 mention guests. Eric's
  new words above change them: update those lines and any guard test they name, and list each changed check in the PR (Eric's OK is
  this message of his).
- Checks: unit tests for each lock on the server (a guest's request to each refused), the trial's end, the wiped end screen; one e2e
  that a guest can play a boss, sees the wiped end screen, can't enter the others, and sees the trial's end (use a test switch to
  shorten the trial). Key sizes for the trial screen and the guest end screen (`node scripts/key-sizes.mjs`; locally the pinned
  headless shell is missing: copy the script to your scratchpad with `executablePath: "/opt/pw-browsers/chromium"`).

Branch `claude/guest-lockdown` from origin/main. Run `node scripts/impact.mjs` before starting and `--diff` before pushing. Push
work in progress at each real step; no force-push, no rebase, no empty commits. Don't open the PR: put the PR body in your report
(what changed, what a player sees, changed checks old → new, the e2e specs and why) and send the key-size sheet paths. Report with
send_message to "@parent". Commit messages end with the Claude-Session line only (no Co-Authored-By). American English. Never touch
the real database or the Cloudflare account. Helpers never list processes, inspect /proc or the environment, print env vars, call
session/agent tools, or read auth/config files. Never disable TLS verification.
