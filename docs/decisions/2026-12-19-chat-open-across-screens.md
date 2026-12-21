# The chat's open lines, emoji and words stay through a turn change (Dec 19, 2026)

**What happened.** `e2e/chat.spec.ts:81` timed out on main (6da63728, desktop) waiting for the computer's "Send brilliant" button. Its
page snapshot shows the chat with its quick lines closed, at a turn's end ("0 seconds left", "White is voting"). Each phase of a match
draws a screen of its own (Crowd, Vote, Reveal, Play), and each draws its own chat panel. The field's quick lines, its emoji picker and
the words typed so far were the field's own state, so they closed, and the words were lost, whenever the turn moved on. The test opened
the lines, and the turn changed before its click. A player about to tap a line saw the same thing.

**The fix.** The cause is the one found for a name's menu on Oct 16 (`2026-10-16-flaky-e2e-batch-4.md`): what's open belongs to the
match's chat, not the panel. `MatchChat.typeBar` keeps the quick lines, the emoji picker and the draft, and `MatchChat.pick` a phone's
chat tab popover. Opening or closing that popover starts its field afresh, as before.

**The check.** chat.spec now waits for a turn change with the computer's lines open and checks they're still there. With the old code it
fails there (`element(s) not found`); with the fix it passes.
