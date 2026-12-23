# Part 3: Boss Battle against Hollow. Branch `claude/tutorial-boss`, from main. Read tutorial-common.md first.

You're the main for this mode's fight; `claude/tutorial-town` builds the walk that leads to it and ends as Hollow's normal fight sequence starts. Agree the handover with that helper through the director. Read docs/areas/bosses.md (Hollow, his ten bulbs, ultimates, Boss alone), god-king.md for the player's champion powers.

Eric: "have it be vs hollow … then once in game does the tutorial … 'I don't remember if there's a piece there' and then highlight a hidden square so it's the only one you can move your piece to etc, then the voice explains after what's happening and is like 'careful it looks like when we just did that the lights got a little darker' have hollow use his normal ult after the voice explains ults and moves etc, then in a slowed down version of explains it."

1. The room and the screen, one thing at a time: Hollow and his bar, his strand of bulbs, your side and your champion's powers, the clocks.
2. A normal move or two. His dark covers a square: what it is.
3. "I don't remember if there's a piece there": the covered square is the only one that glows, you try it, it wasn't possible, a bulb goes out. "Careful …": then what just happened and what happens when they're all out.
4. What an ultimate is and how his meter fills. Then he uses his real one at its real speed. Then he takes you through it again slowly, stopping at each thing it did.
5. Your own powers: one used by you, chosen for you.
6. How a boss battle is won and lost, what you can earn, that others can join you (Boss raid, with friends). Then the kit's end card.

All of it is Hollow's real rules and animations driven by a script (the runner with a stand-in engine, as scene-views.tsx does); nothing is redrawn for the tutorial.
