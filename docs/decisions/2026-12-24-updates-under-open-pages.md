# What an update does to a page that's already open (December 24, 2026)

Pages from an hour, a day and a week ago were played against today's server, with the server swapped under each game, crate, purchase, search
and town. No game or coin was lost. Three things broke for the player, now fixed:

- **An item newer than the page.** The crate was spent and the item yours, but the page showed a raw error, then broke. A crate, the Forge
  Crate and the Welcome Chest now say "Reload to see your new item.", with a **Reload** button in Done's place (an app installed on a phone
  has no reload of its own). The page loads again at the crates and the reveal shows by itself. A champion newer than the page, bought or
  from the capsule, has Reload in Buy's or Open's place.
- **A 1 v 1 or Auto Chess search.** Every deploy ended it with "Couldn't find a match". It asks again now, 10 times in a row at most.
- **The app's styles missing** for some seconds after a deploy left the page unstyled. It says "Couldn't load the game." and loads again.

**Calls made:** a search the server keeps failing says so after about 20 seconds, where it used to at once. A paused mode still stops it at once.

## The lesson: the search that every update ended

A 1 v 1 search is an ask the server holds for a couple of seconds, over and over, so there's nearly always one out. A deploy restarts the
server under it, the ask fails, and the app took that for "Couldn't find a match". A dropped connection was asked again; a server error
wasn't. No test restarted the server under a search. Playing yesterday's page against today's server found it, along with a crate whose new
item the older page couldn't draw.
