# The staging check cleans up even when Ctrl-C is pressed twice

**For players:** nothing changes. No game code is touched.

- `scripts/load/staging.sh check --yes`: the clean-up now runs in a session of its own (`setsid -w`), which the terminal's Ctrl-C doesn't reach. Before, a second Ctrl-C could stop wrangler's delete halfway and leave staging up, because Node listens for Ctrl-C again as it starts.
- A clean-up that failed runs once more. On a Mac, which has no `setsid`, this is what finishes a delete that was cut off.
- `lobby-do-stale-core.test.ts`: one more case, a player with a seat who comes back. The existing "hello" case can't fail for a core held across the joining read, because its player is refused a seat and nothing is stored.

**Checks changed:** one case added. None changed or removed.

**Results**
- Stand-in tools only, each a real Node program; nothing ran against Cloudflare. Ctrl-C three times: the old script left the Worker and the database up, the new one deletes both. Also tried: Ctrl-C once, Ctrl-C twice without `setsid`, a delete that fails once (the second try finishes it), and a delete that never works (says "Staging NOT fully deleted" and exits 1).
- The new case fails when the lobby's core is built before the joining read on purpose, and passes on the real code. All 8 tests in the file pass, and so does the server typecheck.

**Lane:** light (a script and a test).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuix7qdEpYKVnDp31v
