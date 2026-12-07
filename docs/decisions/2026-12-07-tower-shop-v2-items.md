# Tower shop v2, phase B: the items' effects (Dec 7)

Built per `docs/ideas/tower-shop-v2.md`; details in battle-tower.md. The calls, with the review of #1318's fixes:

1. **A menu item deals the turn again**, as a roll does, after the move's time so far comes off the bank.
2. **Extra Time** adds 30 s to the bank (a party's team clock too).
3. **Hush** quiets the next turn change where a passive, an ultimate or a warning would come, spent only there; his move's doing still shows. It can't stop a step, and waits out an ultimate unless it's his last.
4. **Slow Start** quiets turn changes 1 to 6.
5. **Sleepy Bosses:** their 1st, 3rd, 5th, 7th and 9th moves are the Strike's weaker move; the God King claims none.
6. **Freeze and Roadblock** take the bosses' best move's piece or square, never spent on nothing.
7. **Lullaby** also calls off a boss's own warning or meter (`BossRules.calm`).
8. **"1 a climb":** a landed Queen's Return counts at its floor's counted end; a held one then goes in off ("One a climb."). Extra Life: checked on its run.
9. **Waiting:** Spyglass and Cleanse, for the boss kits (step 3f); Second Stand, for Eric (the tower never calls the Last Stand, Nov 19).
10. **Party:** a busy member carries nothing in; a free leave gives back what it used; a board-wide start item uses one copy. A guest's counter moves only with a counted end, theirs or the host's (m7, kept).
