# The tests' random tags pass the chat filter

Main's run on fd53940e9 had one retry-pass: `town-afk.spec.ts`, "a guest watches". The server answered 400 to its chat line.

**Cause: an unlucky tag.** The test ends its line with six random letters and digits, and now and then they spell something the filter
refuses ("14f" is an age and a sex). The filter was right. Every spec that ends a chat line or a player's name with a random tag had the
same small chance.

**Fix:** `plainTag` (`e2e/plain-tag.ts`) draws again until the server's own `chatRefusal` and `nameRefusal` let every text the tag ends
through. Used in `town-afk`, `town-chat-history`, `chat-mod`, `global-chat`, `boss-challenge` and `friends`. `town-chat-box`
had a tag it never used, now gone. Tags for rooms, pools and emails stay as they are: no filter reads them.

**Left out: `town-chat.spec.ts`.** It has the same small chance, but it guards a rule in `eric.md`, so editing it waits for Eric's OK.

**Player-visible changes:** none. **Changed or removed checks:** none.

**Proof, random tags against the filter (refused before → now)**
- `town-afk`: 72 → 0 of 200,000 (about 1 in 2,800, with both of its lines).
- Of 20,000 each: `town-chat-history` 10 → 0, `chat-mod` 12 → 0, `global-chat` 6 → 0, `boss-challenge` 10 → 0,
  `friends` 1 → 0 ("1488").
- `global-chat`'s window sizes: 1,309 → 0 of 20,000. "Col1920" has four digits, so three more made it read as a phone number.
- Run locally on the phone and passing: 7 tests in four of the changed specs, "a guest watches" among them, and the typecheck.
  `global-chat` and `boss-challenge` were not run locally.

CI runs 12 of 171 spec files: `areas.json` places the new file with the specs that use it.

Lane: light (tests and a note).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsBTUxJ7Smdi7VUfAx
