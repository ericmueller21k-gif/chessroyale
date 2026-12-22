Lane: targeted. No server change, no new screen and no new text. The director's call, Dec 22.

### What players see

- **A dungeon minion's fight forfeited past 10 moves costs a life**, as losing it does. Home's card already said "Forfeiting counts as a
  loss", but the maze kept the fight and started it again. "Forfeit your game in progress?" follows the same rule. Under 10 moves the
  fight still waits in the maze and starts again.
- **With the maze on screen, you stay there** and its line says who won. With no extra lives left, the run starts over.
- **A black screen is gone.** When a minion's fight started while a game was kept, the question opened under the fight's black transition,
  with nothing to tap. It now shows above it, and a waiting fight doesn't start while home's card is over the maze.

### How

- The life and the kept game go in the same step on the device, so closing the page can't save the life. The loss then goes to the
  account's saved run (`dungeon-tokens/forfeit.ts`, loaded only for this). If that code won't load, nothing is forfeited and the card stays.
- A maze on screen takes the loss as a fight's result (App.tsx `keptLost`). Another minion's kept fight costs this run nothing.

### Not changed

- A kept fight that goes stale and is recorded as left costs no life (the director's call, in the decision note).
- A pair's kept match has no card on home, so it can't be forfeited there.

### Every key size, light and dark

The question over the black transition, looked at in all eight sizes: centered and whole in each, both buttons in full. On `claude/director-notes`:
`notes/sheets/forfeit-question-light.png` and `notes/sheets/forfeit-question-dark.png`.

### Checks changed (old → new)

- `dungeon-save.spec` "a minion's fight left for home and resumed": its setup moved into a helper, the queen lit in the run. The same expectations.
- New in `dungeon-save.spec`: a fight forfeited from home's card (10 moves and 9), and one forfeited over the maze (from the card, from the
  question, and another minion's). The first failed before the fix: the life and the fight stayed.
- New in `solo-resume.test`: the life and the kept game go together; no life for a fight under the mark, not waiting, or on another account's
  run; the maze's code not loading.
