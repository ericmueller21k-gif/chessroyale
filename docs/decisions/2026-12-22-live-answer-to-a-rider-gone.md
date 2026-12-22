# A live answer goes only to the riders still on it

`e2e/town-chat.spec.ts`'s "chat off" test failed once on #1612's run and passed on its retry. It was the game.

- **The cause:** turning chat on in the town reopens its feed, which asks again from line 0. A live poll sent before the tap and still out
  answered "nothing after line 3" into the reopened feed, whose count jumped to 3, so the lines already said never came.
- **The call:** `live.ts` hands an answer only to riders still on. The feed that replaced one asks for itself as soon as that poll is back
  (it already did). The global chat rides the same way, so it's covered too.
- **A send's answer** carries lines too, so the town's feed takes it only if it hasn't reopened since the send (`chat-net.ts`).
- **The proof:** the "chat off" test now holds a poll out across the tap, every run; `live.test.ts` checks the same without a browser.
