# The queue and chat fit, and 40 px taps on touch (Dec 17, 2026)

From the Crowd 50 v 50 playtest (findings 1, 2, 6 and 13). Nothing shifts (docs/rules/eric.md).
- **A page's chat keeps its height** while its options, a name's menu or "chat off" show (`QuickChat.tsx` holds the computed height from the tap).
- **The queue's chat is the room left** on a phone, a fixed 124 px under 800 px tall. The quick lines open inside it and scroll.
  Short screens get 8 px gaps and a grid no wider than the height left for it.
- **"View profile ›"** sits on its own line in the queue's small card.
- **Touch screens (`hover: none`):** chat and scoreboard headers 40 px tall, the type bar's buttons 40 px. Power-ups and Team / All keep
  their look inside a 40 px tap box. A phone's gear is 44 px over its old footprint. The box under the board gives up the 20 px; the board doesn't move.
