# Bramble's Last Stand test counts his splats (Dec 29, 2026)

Main's run on 3c6195ac needed a retry: "brambleSwing, expected at least 4, received 3".

- The test asks for four or more of each of a boss's hit sounds. Bramble's attack is drawn with ten splats (one a hit) but only three
  swings: his drop, his windup and his leap off. The fourth it counted was his drop into the battle, about 14 seconds earlier.
- So it now counts `brambleSplat` alone, as Don Dough's counts his one pop. His swing is still asked for in the test of his mate.
- Every other boss in that list has at least four of each sound asked for in the attack itself.
