# The first purchase's words are owed until they're read (Dec 31)

- On main (c7c95f27, stripe-window.spec:264) the words "Your coins are in. Your refundable balance is always in your profile." never came. The first payment's answer was still on its way as the next payment's form closed; the next one's watch ended the first's (`watchPaid`), and its answer was dropped.
- Now an ended watch asks a last time, and a paid answer is still heard. The words are owed from the answer that says "first" until the player closes them (`firstOwed`, Coins.tsx), and show whenever no other moment is up and no coins are about to show. So they come after the coins, never over Stripe's form.
- A payment whose watch was ended still gets no reveal. If the next form was closed (its ✕), the line box says "200 coins added." for it; before, nothing did.
- A reveal that takes another's place starts afresh (`key`): it used to count the first pack's coins.
