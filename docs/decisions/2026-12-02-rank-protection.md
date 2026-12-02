# Rank Protection (Dec 2, 2026)

Eric, Dec 1: "we need to give back points lost to players." Dec 2: "less lost for new accounts, and we try to avoid pairing proven
accounts with new ones."

- **Points back:** a person's ban lists, in its own write, each ranked match an opponent lost rank points in to them, and pays the
  stored points once a match (`PAUSE_POINTS_BACK` holds it). The notice shows once.
- **Calls:** every match we keep counts, with no cap (the sim: at most 2.3% of rank points moved). The hidden rating stays; Glicko
  settles it. Placements moved no points, so pay none. A leave's fee comes back with its loss. Banned opponents and pool games are
  skipped (a release restores those). In 50 v 50, players behind the banned one get their match's loss back. An account deleted
  mid-case lists its opponents as it goes.
- **New accounts** (under 10 rated games): a loss to one costs half. They meet each other first (+300 range), others only after 20 s
  with neither's own kind near. Sim: established players' games against them fall from 31% to 0.8% (busy) for +3 s of wait.

The review of #1143 changed some of these calls the same day (placements, 50 v 50, the half loss, games past 30 days):
[2026-12-02-rank-protection-fixes.md](2026-12-02-rank-protection-fixes.md).
