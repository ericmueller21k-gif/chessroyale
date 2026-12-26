# First-day fixes: a friend's invite on a phone, and two pop-ups in the way

Found Dec 26 by walking the game as a brand-new player (local copy). All three are on main today. Branch: `claude/first-day-fixes`, from main. Lane: targeted. Follow `notes/briefs/rules-common.md`.
Run `node scripts/impact.mjs <files>` first; read `docs/areas/hub.md` and the accounts page.

1. **A friend's invite link cuts off the sign-up form on phones (the one that matters most).** With no account, open `/lobby/CODE` on a phone: the heading "Create your account to join lobby RVBG5" stays on one line (a `.fit` label,
   `white-space: nowrap`), the page becomes 454 px wide, and the fields, the Google button and Play run off the right edge at 320, 360, 390 and 440 wide. Find why Fit doesn't shrink it here (its box grows with it?) and fix that cause.
   Eric's rule: smaller text over bigger boxes, nothing shifts. The heading may also take two lines if smaller text would go under about 14 px. Look at every other heading this page can show (squad, party, 50 v 50, tower, a friend's invite,
   signing in instead of up), and at the longest words the languages branch gives it (`git grep` on `origin/claude/languages-in`), since those go in soon.
2. **A friend who signs up from that link gets the 13-card tour on top of the "Join lobby" window,** with the host waiting. The tour should wait until that player is next on home with no invite in hand; it isn't lost, and it still comes before
   the quests card and the Cup (Eric, Dec 8). The same for the first tutorial that follows the tour, and for any other window that opens by itself over an invite. Check a player who declines, one whose lobby is gone, one who reloads in the lobby, and one who signs in rather than up.
3. **The Daily Quests card can open over "Play with friends"** (computer: after the first match, shop, then Play with friends in the side menu). `useQuests` in Home.tsx is told it's busy only while queueing. It must not open over any window you opened yourself
   (the Nov 9 note). Reuse the check that already exists (`otherNoticeUp`, or what the tutorials use) before writing a new one.

**Checks:** 1: the page no wider than the window at every key size plus 320x568, through the real invite link, in the spec that has the invite link already. 2 and 3: one focused check each in an existing spec. Say in the PR text what the old code does with each.
Watch out: the landing page shows locally only with `/api/auth/config` faked; look in `e2e/helpers.ts` before writing a helper. Guard tests (docs/rules/eric.md) aren't edited. New English text: none, please (the languages PR is waiting).
**Pictures:** the key-sizes sheet of the invite page (before and after), one still each of 2 and 3, on the branch's session by message or a `stills` branch if you can push one. No fuzz, no long runs: about an hour.
**Report by message:** the head, a PR text of 40 lines or fewer, what you decided, what you didn't check. Don't open a PR.
