# Running by itself, and support mail

Branch `claude/fairplay-runs-itself`. Newest first. Nothing here changes how a player is judged: that's the other lanes'.

## Where it stands (Dec 31)
| What | State |
|---|---|
| Answers to our fair play emails reach support@ | PR #1996, open |
| A review closes by itself once its games read clean | built and tested, not pushed: waits for #1996 and claude/fair-reviews |
| The contact form and "Needs you" | mockup for Eric, `stills/contact-form` |
| The rest below | designed only |

**A review closes by itself (`closeClean`).** Each 15-minute run looks at up to 10 reviews. One the crowd's rule opened goes back to watch when every match it was opened on is deep-checked, none of theirs waits, and by the scores now the rule wouldn't have opened it then or at any match since. Reviews opened by reports, evasion, the reviewer or a person stay. It can only be as quick as the deep check, whose searches are capped a day.

**What it costs the deep check.** Every legal move of a counted move is searched, 8 at a time: about 4.9 searches a move (35 legal moves on average over the 1,311 positions of the fair play bank). A crowd match has 8 to 13 counted moves in the sim (medians, 1500 to 2400), so about 40 to 65 searches. A review of ten matches takes about 400 to 650, less what was read before it opened. **At 500 searches a day for everyone, that's about one ten-match review a day, or two of five matches,** if nothing else is waiting. With more reviews than that, they pile up, and honest players wait in review. These are estimates from simulated matches, not a count from the live game; one from a live demo had 9 to 32 moves read a match, which would cost more.

So the closing itself is not the limit, the search budget is. Until the speed lane has something better, honest players' reviews will mostly be waiting for searches, or for a person.

## From start to finish without a person
| Step | Who |
|---|---|
| Every ranked game and online match is read | code |
| Watch: deeper checks, closes after 30 quiet days | code |
| Review: closes to watch once it reads clean | code (above) |
| The silent pool, and the way out of it | code; the way out is being redone by the 1 v 1 and crowd lanes |
| The lock | code; a person lifts it |
| Someone writes in: filed, and their newest games sent for a fresh check | code (to build) |
| The answer | a person presses Send; later an agent drafts |
| A ban, lifting a lock or a ban, money | a person, always |

## The scheduled agent: a second reader that nothing waits for
- A cloud scheduled task on Eric's plan, every 6 hours, no API key. https://code.claude.com/docs/en/routines
- **Its first month it only writes notes.** Then it may clear, watch and review, at most 20 clears a day. Never a ban, a lift, a release from the pool, money, or a player's words.
- It gets its own small repository and its own path in the API. **Before it starts, its answer must hold no text a player wrote,** so there's nothing in it to steer the agent. It also needs a shorter case answer.
- When it doesn't run, nothing changes for any player. The digest says when it last ran.
- Cost: about 9 million tokens a week, mostly re-read. That's a guess at steps and context; the first real run settles it.

## Support mail
- **Before the opening: a form at /contact.** Topic, message, Send, and one line after it. It files a request on the review page, in one list, "Needs you", oldest due first. support@ stays for everyone who can't use the form.
- **Soon after: support@ into the same list,** forwarded to our Worker.
- Looked at and left: an agent with its own access to the mailbox (it would hold everything the account can reach), and Cloudflare Email Routing (it refuses a domain whose mail is elsewhere, as ours is).
- **An agent drafts, a person sends,** since the Contact page promises that a person answers. The drafter sees the topic and the words with addresses and codes removed, never a case. The two agents are separate, so a message can't talk its way into a case.
- Every fair play request gets the same treatment and a true answer. "Is there a limit on my account?" goes to a person, who looks and answers truthfully.
- **Always a person:** money, law, press, threats or self-harm, a child or a parent, a lock that can't be settled.
- Before an agent reads any message, the privacy policy must say so.

## Discord
Code posts, never the agent. An urgent request at once with its number and link, the rest as one digest line, and one ping when something is past its time. Never a name, an address or a player's words.

## How we'd know it's going wrong
- **Honest people locked:** residents play like people, and their matches record what detection would have done, so that share is a standing false-alarm meter. Also lifted locks, and locked players who write in.
- **A brake:** more than 3 times the usual locks in a day, and new ones wait for a person while the player stays pooled. It goes with the lock's PR or right after it.
- **The agent wrong:** cleared players pooled again within 30 days, 5 of its clears reread a week, and a few cases already decided mixed in.
- **Mail unanswered:** the oldest wait is in every digest. A week with no request while people play is reported too: the form may be broken.

## Waits until after the opening
The agent's own path and its shorter answer, the agent itself, support@ into the list, and the drafter.

## Not known
Whether support@ takes mail from strangers (nobody has sent a real one), what a real agent run costs, and whether the 20 clears and the 3 times are right: they're starting numbers.
