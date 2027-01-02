# Brief: information pop-ups show once (Eric, Jan 1)

Read first: `CLAUDE.md`, `notes/briefs/rules-common.md` (this branch), `docs/rules/writing.md`, `docs/areas/front-door.md`, `.claude/LESSONS.md`.
Branch: `claude/seen-once`, from main. Targeted lane. Push as you go; the director opens the PR from your body file.

## What Eric said
"I got a pop-up that I lost 10 points for leaving a game early. It should go away. Once you click X on it, it should never come back. Or if
you move screen, it should basically appear once... verify that it's at least shown on the screen for like 3 seconds... and even if they
haven't clicked exit out of it, make a switch for it. This applies for all those kind of pop-ups... It doesn't have to disappear on its own
then, but if they were to refresh the page, then it would be gone because the flag has said it's already sat there for a 3-second period...
I refreshed the game, went into another mode, and it was still there."

## The rule to build
1. X (or OK, Escape, its button): seen at once, for good.
2. On screen for 3 seconds in all: seen for good. It stays where it is; nothing closes by itself and nothing moves. The next time that
   screen is drawn (a refresh, another screen and back, another mode) it isn't there.
3. The 3 seconds count only while a person could see it: the page visible (`visibilityState`), and the notice really on the screen, not
   under a loading card, a tour or another sheet. Gone before 3 seconds: it may show again, and its count goes on from where it was or starts
   over, whichever is simpler.
4. Seen belongs to **the event** (this leave, this match ending), never to its words: a new leave shows a new notice, and a changed language,
   a ticking time or a reworded line doesn't bring an old one back.

## Where
- The one he saw: `leavesNote` / `modeLeavesNote` in `packages/app/src/App.tsx` (about line 3595-3600 and 4300). `leavesDismissed` is only
  React state, so a refresh brings it back, and its key holds the text. Give each an id from the event (`leaves.dodged.at`, or the newest
  leave's own time and mode; add the smallest field to the server's answer only if there's none).
- Then every notice of the same kind: home's `Notice` (`endedNote`, `squadsNote`, `towerPartyNote`), `PointsBackNotice`, `WelcomeNotice`,
  `UnlockNotice`, "You've been dropped from the town", and any other you find. **First list them all** in your report: what it is, when it
  shows, what stops it today, what you changed.
- Leave as they are, and say so in the list: anything that asks a question or needs an answer (Turn on chat?, Resume, sign-in, cookies),
  errors and "can't connect" lines, lines that are true right now ("Too many leaves: 1 v 1 opens in 12:00" beside Play), and the three that
  a person must take in: a ban, a moderator's chat notice, a payment dispute.
- One small shared piece (a hook and a helper, for example `packages/app/src/seen-once.ts`), the 3 seconds in `settings.ts`. Keep what's seen
  on the device, by account, a short capped list. Where the server already keeps a "seen" mark (`chatNoticeSeen`, `pointsBackSeen`), call it
  at 3 seconds too, so it counts on his other devices. No new table.
- No wording, size or place changes: nothing hidden, nothing shifts.

## Proof
- Unit tests of the helper: X, 3 s, 2 s then away, a hidden tab, a new event after an old one, two accounts on one device, storage that throws.
- One e2e in an existing front-door spec, phone and desktop: the leave notice shows, stays past 3 s, is gone after a reload and after another
  screen; X then reload; gone before 3 s, still there next time.
- Update `docs/areas/front-door.md` and one short decision note (Eric's words, at most 150 words).
- No stills: nothing looks different. PR body `notes/pr-body-seen-once.md` in your report (40 lines at most, changed checks old → new).
Report to the director: the list of notices, the sha, CI's result.
