# A ride may ship before its sound (Dec 5, 2026)

Eric, Dec 5, about the five crate riders (#997) failing the "every ride has a sound" test: "change the test so that you can get the
rider thing fixed. I don't care that some of them don't have. When I said all of them need sound, that just means, like, that we
just need to remember to get those added to the game."

Changed: `ride-sound.test.ts` keeps a `SOUND_TO_MAKE` list. A ride on it may ship silent. The list is the reminder of which sounds
are still to make, and the test fails if a ride on it already has a sound, so the list can't go stale. The five crate riders start on it.
Every other ride still needs a sound or a place on `WAITING` (made, waiting for Eric's second listen).
