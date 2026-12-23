# The tutorials share one kit (Dec 23, 2026)

Eric: "a master tutorial … when you make a new account", "make sure this skip tutorial is the exact same on all tutorials", "not a real voice just
mumbling style text on the screen like pikmin", and "it can be like a checklist for each mode like part 2 of 5 completed etc." He picked the hum.

- **The game's own screens**, played by a script, so a tutorial changes when the screen does.
- **The tutorial has its own clock**, read by the screens as `Date.now()`, so no screen needed changing to be held still. What must keep real time
  reads `deviceNow()`. The risk is a new reader that needs real time and doesn't, so no tutorial opens over a live match.
- **The server takes the device's word** that a part was finished, but no sooner than `minPlaySec` after its start. The prize is one untradeable chest.
- **"New" is when the account was made,** guest or not. Someone who first came as a guest before go-live and signs up later isn't taken in: they know
  the game, and the checklist is there for them.
- **Finishes are kept on the device by account** until the server answers, so a lost connection or a second account loses none.
- **The tower's door says who, the kit says when:** an account that has never climbed, by the server's answer, opens it by the new accounts' own path.
