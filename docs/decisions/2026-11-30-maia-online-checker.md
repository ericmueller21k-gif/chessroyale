# The online Maia raid's checker (Nov 30, 2026)

`maia.spec.ts`'s online raid never ran (two run-once marks) and failed on main: its checking device, a fresh iPhone, never loads Maia.
That is the game's rule since Nov 10 (E1: a phone loads it to check only if its files are saved), so the test's second device is now a
computer, and the test reads off the wire that it checked his move with the host's seed. Run that way, it showed a real gap: a device
whose speed check came in after the battle began missed the start's one draw of loaders, so his first Maia move went unchecked and the
whole match paid as solo. The call: such a speed check tops the loaders up to `BOSS_CHECK.loaders` (`speed()` in `lobby.ts`).
