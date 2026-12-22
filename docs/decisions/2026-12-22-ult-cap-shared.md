# A boss's limit on his ultimates is held in one place (Dec 22, 2026)

- Found by the layout helper: the Abominable Snowman cast more than his two Avalanches a battle, and Dash's rage bar filled again after
  his second Time Scramble, with nothing coming.
- Cause: `ultimateMax` was only read by the screens and the quiet window. Each boss had to stop himself.
- Now `prepareTurn` never clears a boss's last ultimate, so his meter stays empty and dimmed for the rest of the battle and the admins'
  trigger refuses. The bosses who already stopped themselves play as before.
- The Snowman's bar stays on the screen, empty, after his last (`spentMeterShown`), as Timber's does.
- Balance: his match lasts three minutes on your clock, so most battles never reached a third. No sim.
