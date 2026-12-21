# A board pick always wins over the account's load (Dec 21)

The flake at `board-colors.spec.ts:348` was a real bug. Since #1592 the locker opens before your account loads. A free board picked then
only changed this device's colors, and the load put the account's board (Santa's Board) back on, unsaved.

The call: the pick is kept (`boardWanted`, `account.ts`) and saved once the account loads, the same as the locker's look picks
(`lookWanted`). Board saves go one at a time and the latest pick is sent last. An older answer never shows over a newer pick, and a failed
save shows the account's board again. A pick is kept only while the account is loading; after a failed load, the device's pick alone changes.
