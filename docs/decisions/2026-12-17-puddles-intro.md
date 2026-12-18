# Puddles' own challenge intro (Dec 17, 2026)

Eric, Dec 17: every boss should have its own intro when you challenge it in its building, "not just the default one where they walk up to the board".

What changed: challenging Puddles in his Botanical Garden now plays his own intro (`shops/intros/gardener.ts`), as light as Birdie's. After his line he tosses a seed onto the circle. A sprout comes up, a bud swells and pops, and his table is there. Then his attack and the usual flash and wipe with his splash.

Calls made:
- Reused his board art from his seeds power (the seed, the sprout, the bud) and his own sounds, so there is no new art or sound.
- The file is named by his home's id (`gardener.ts`), because `intro.ts` finds an intro by that name.
- The table stays the park table, as in his default intro.
- His line is unchanged.
