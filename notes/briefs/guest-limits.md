# Guests: a small taste, then sign up; and email choices at sign-up (Opus, xhigh; `hub` with accounts; FULL lane: stored data)

**Eric, Dec 2:** "I think also guests should be super limited, a few bosses unlocked, no ranked, 50v50 allowed but 1 game only per device
per day, no shop, no town, I really don't see the point in giving them much access, we can add a pop up that's like 'signing up is easy
and free, we store only the essentials, you will not be emailed without your consent (turning on email alerts in setting, not yet
built)' then we also add in the signup page a default checkbox for 'send me critical emails about my account, cheaters, game updates'
then a 2 box under it that says send me emails about events, sponsors, etc all the other stuff sites like to spam".

Read `CLAUDE.md` ("nothing hidden, nothing shifts": locked things show greyed with the sign-up prompt, never vanish), `docs/rules/
writing.md`, `.claude/LESSONS.md`, `docs/areas/accounts.md`, `hub.md`, `matchmaking.md`, `ranked.md`, `crowd.md`, `shop.md`,
`town-square.md`, `bosses.md`. Branch `claude/guest-limits` from origin/main.

**Guests can:** play the first 3 bosses in the boss menu's order (the director's call for "a few"; the rest greyed); play one 50 v 50 game
per device per day (the device marker fair play already keeps; server-enforced, the day in UTC as XP's is; the button greyed after with
"Sign up to play more today"). **Guests can't:** ranked (1 v 1, Squads, ranked 50 v 50 beyond that one casual game if they differ: decide
from the code and say), the shop, the town, the Battle Tower (the director's call: treat it as a boss mode beyond the three). Every lock
is enforced on the server, not only greyed in the app. What a guest already has keeps merging into an account on sign-in as today.

**The sign-up prompt** (tapping anything locked, and once after a guest's first finished game; never more than that): plain text
(`docs/rules/writing.md`), the director's draft, true to what we do:
> **Sign up to play everything.** It's free and takes a few seconds. We keep only what the game needs, and we never send you marketing
> emails unless you say yes.
(Not "you will not be emailed without your consent": sign-in codes are emails. Fix the words if the code says otherwise.)

**Email choices at sign-up (the director's legal call; `docs/decisions/` note):** two checkboxes, stored on the account and changeable in
Settings (the Settings rows can come now, greyed "Email alerts are coming soon" until any email besides sign-in exists):
1. Checked by default: "Email me about my account, fair play (like points returned after a cheater is caught) and game updates."
2. Unchecked by default: "Email me about events, sponsors and offers."
Sign-in codes and security notices are sent regardless (they're the service). Pre-checked box 1 is fine where we operate (US; the CAN-SPAM
Act needs an unsubscribe link in each marketing email and honoring it); we aren't offered in the EU/UK, where box 1's "game updates" would
have to be unchecked: say so in the note. We never share or sell addresses (sponsors' offers are sent by us). Update the privacy policy's
email lines (category level).

Prove it: server tests for each lock and the daily 50 v 50 cap (a second game refused, the next UTC day allowed, a signed-in account
unaffected), the e2e specs of the touched areas (guest home, the prompt, the cap), typecheck. One still per platform of a guest's home and
the prompt. Decision notes (< 200 words each). Push at each real step; PR body to `notes/pr-body.md` (< 35 lines). Don't open PRs or wait
on CI. Commits end with only `Claude-Session: <your session URL>`. American English. Report in 6 lines.
