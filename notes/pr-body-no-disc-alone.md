**What changed.** The colored disc under your pawn in a boss battle shows only when you have teammates beside you.

**Why.** Eric, Dec 22: "Where … did this orange shadow come from under my guy?" and "we can have the shadows when there's like a reason to, but if you're solo, even if it's in a mode, … you don't need that shadow." The disc is a party's color marker. The server runs Santa's and the Abominable Snowman's matches as a party of one, so it showed there with nobody to tell apart.

**What a player sees.** Alone: nothing under your pawn. With friends or bots: the same as before.

**Tests.** Two checks added, none changed: no disc in the Snowman's match (`dungeon-tokens.spec.ts`), three discs beside two bots (`boss-party.spec.ts`). A new rule in `docs/rules/eric.md` names both.

**Lane.** Light. Decision: `docs/decisions/2026-12-22-no-disc-alone.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
