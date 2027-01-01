## What changes for players
- The first-time walkthrough's **Handbook** and **Play anywhere** steps are now small cards in the middle of the screen with pictures (Eric, Jan 1). Play anywhere shows a computer, a tablet and a phone, each saying HunChess, with a little movement.
- The Handbook step lights the Handbook in a computer's side menu (Settings on a phone, where the Handbook is).
- The "Your welcome crates" step is gone. The crates themselves stay.

## Checks changed (old → new)
- walkthrough.spec: 13 slides → 12. The Handbook slide lit nothing → lights the Handbook (Settings on a phone).
- walkthrough.spec, box heights: Handbook 67/100 px, Play anywhere 83/120 px, crates 161 px (computer/phone) → the two picture cards at most 300 px, in the middle, whole on the screen and clear of what's lit.
- walkthrough.spec, "Tap anywhere": outside the box in gold on every slide → inside the card, in dark gold, on the two cards.
- Removed with the crates slide: walkthrough.spec's two Welcome Crates and "Go to your inventory" checks; tutorial.test's "crate progress", its crate labels and "the last slide's Welcome Crates".

## Lane
Targeted. Both cards were looked at in every key size.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
