# Home: View profile under your rank, a gold Tutorial button you can hide, and no box in the Events box

**Players see** (Eric, Dec 24, from his phone):

- **View profile** sits right under your rank, lined up with it, on every screen size and in every mode. It was in the card's corner.
- **Tutorial 0/5** is a gold button that fills the card's bottom right corner (smaller on short cards). It was a small blue link. The
  small card shown while you search doesn't have it. Admins and test servers only, as before.
- **"Don't show this on my home page"** at the foot of the tutorials' list takes the button off home, on that device. Settings keeps it.
- **Events:** the countdown, LIVE and Check in lose the box round them.
- On short cards, the rank line leaves out the mode's name (the picked mode is lit just below), a name over 10 letters is smaller, and on
  phones under 387 px wide the pawn is a little smaller, so your words never reach the button.

**Lane:** light, plus the layout watch. No stored data, no protocol. `docs/decisions/2026-12-24-home-card-tutorial-button.md`.

**Changed checks** (`e2e/home-layout.spec.ts`; Eric asked for the new places):

- "View profile sits in its bottom-right corner, 12 px in" → right under the rank, lined up within 1 px, 44 px tall, opens your profile.
- "phone: View profile never covers your name" and "computer: View profile moves nothing else on home" → removed: it's a line of the tag
  now, so it can't cover the name.
- New: the Tutorial button fills the corner and covers no name, rank or View profile, at 10 sizes with a
  16-letter name, with and without a mode picked.
- "the name whole in its card from 360 px" (ends in "…" at 320) → whole at 320 px too.
- New (`e2e/tutorial-kit.spec.ts`): the box ticked hides the button, for good; Settings keeps the list; unticked, it's back.

**Checked:** home, ranked, events and tutorial-kit specs here; both types; 136 unit tests; 1,503 cases of phone size, name and rank (the
layout watch had found a long name pushing View profile under the button at 720 to 780 px tall); pictures light and dark; all 24 rides against the button on three tall phones and a tablet (the train's last pixel touches its edge on one).

![Home at every key size](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/claude/director-notes/notes/sheets/home-card.png)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
