## Tower party floors and the Hidden Boss's room pay as a Boss Battle party

**Lane: full** (money, fair play). **Label: `full-e2e`.** Branch `claude/audit-party-pay`, from main at `ec334540`. The outside audit of
Dec 4, finding 1; the triage is `notes/audit-pass1-triage.md` on `claude/director-notes`.

No checker is drawn from a party (`bossCheckers`), so in a Battle Tower party floor and the Hidden Boss's room every boss move is the
host's device alone. On Dec 3 both rooms were left out of `SOLO_PAY` because our server was to play their bosses, which isn't built yet,
so a modified host with a second account could farm coins, boss tokens and level rewards on every floor.

- `soloPayRoom` answers `party` for a tower party floor and `room` for the Hidden Boss's room. They pay XP under the solo caps, the daily
  reward and quests, but no play coins and no boss token, and their levels wait for a game that earns coins.
- Core `SoloPay` gains `room`, with the strip line "This boss fight doesn't earn coins." (it never names him).
- The tower's party crates are unchanged: holding them until a run is checked would pay none at all today. That's the director's call
  (options in the triage and the decision note).
- Docs: `docs/decisions/2026-12-04-audit-party-pay.md`; accounts, bosses, payments, shop and battle-tower pages; the internal handbook.

**What players see:** a tower party floor's or the Hidden Boss fight's result shows no coins, with "Boss battles with friends don't earn
coins." or "This boss fight doesn't earn coins.", and no boss token. The Handbook's XP section says "Battle Tower floors" instead of
"Battle Tower floors you climb alone".

**Checks changed (old → new):** `server/test/xp.test.ts` "SOLO_PAY's rooms": `soloPayRoom` of a tower party and of the Hidden Boss's room
`null` → `party` and `room`, with the game's `soloPay`. Core `play-coins.test.ts`: the kinds loop and the strip's lines gain `room`. No
guard test in `docs/rules/eric.md` touched.

**Run here:** typecheck; core and server unit tests (177 files, 2,954 tests); `e2e/tower-party.spec.ts` (phone).

**After the delta review (D2, D3):** `docs/areas/accounts.md` and the comments on `SoloPay` and `soloPayRoom` name the tower floor's own kind, `tower`, and the page lists the strip's fifth line. Docs and comments only. Head 1f7c6b77.
