# What an update does to a page that's already open (December 24, 2026)

Pages from an hour, a day and a week ago were played against today's server, with the server swapped under each game, crate, purchase, search
and town. No game or coin was lost. Three things broke for the player, now fixed:

- **An item newer than the page.** The crate was spent and the item yours, but the page showed a raw error, then broke. A crate, the Forge
  Crate and the Welcome Chest now say "Reload the page to see your new item.", and the crate's and chest's reveal waits for that.
- **A 1 v 1 or Auto Chess search.** Every deploy ended it with "Couldn't find a match". It asks again now, 10 times in a row at most.
- **The app's styles missing** for some seconds after a deploy left the page unstyled. It says "Couldn't load the game." and loads again.

**Calls made:** a search the server keeps failing says so after about 20 seconds, where it used to at once. A paused mode still stops it at once.
