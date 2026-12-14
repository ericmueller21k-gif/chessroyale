# Split the three floor specs (Dec 14, 2026)

The pipeline audit (Dec 14, T1): a full e2e run waited on one spec file's phone job (town-chat 1,064 s, battle-tower 1,183 s, town 855 s),
since CI spreads whole files. Each is now two files by topic, about even in time, with the tests moved whole and unchanged:
`town-chat.spec.ts` (modes, typing, players' messages) and `town-chat-box.spec.ts` (the box, its stream, look and moving it);
`town.spec.ts` and `town-looks.spec.ts` (the person cards, rides, an item that plays); `battle-tower.spec.ts` (the climb, the seal's
shop, the items) and `battle-tower-shared.spec.ts` (shared floors). Eric's guard tests stay in their old files, so `docs/rules/eric.md` is unchanged.
Call made: `ci-timings.json` had no battle-tower entry, so both halves get this run's measured times.
