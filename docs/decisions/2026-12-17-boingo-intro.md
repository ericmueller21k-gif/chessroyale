# Boingo's own challenge intro (Dec 17, 2026)

Eric, Dec 17: every boss should have its own intro when you challenge it in its building, "not just the default one where they walk
up to the board". Boingo's had the default.

What changed: `town/shops/intros/clown.ts`, on the shared timeline, in Birdie's light pattern with no new art. He says his line
("Step right up! Honk honk!") and honks his nose twice at its end. Then the park table drops onto his mat, lands with his pogo's boing
and bounces twice before it settles. His pie swing and the default wipe (his slide whistle) follow as before.

Calls: the file is named for his home id (`clown`), since intro.ts finds an intro by that name. The bouncing table is a prop drawn
with the table's own picture, because only a prop with art can lift; the room's table takes over once it settles, so the shared code
is unchanged. The intro runs 0.4 s longer than the default.
