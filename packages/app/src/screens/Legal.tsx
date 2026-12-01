import type { ComponentChildren } from "preact";
import { AGE_GATE, CHAT_MOD, ENGINE_SERVER, FAIRPLAY, FRIENDS, GLOBAL_CHAT, LOBBY_LIFE, LEAVES, OPS, RANKED_1V1, SOLO_ABANDON, SUPPORT_EMAIL, TOWN_CHAT } from "@chessroyale/core";

/**
 * The privacy policy (/privacy), terms of service (/terms) and copyright page (/copyright): drafts written from what
 * the code does; the legal calls are ours (Eric, Nov 30: no lawyer needed; docs/decisions/2026-11-30-legal-calls.md). Plain words, short
 * sections. Numbers that live in settings.ts are read from there; the cookie lifetimes are the server's (api.ts,
 * accounts.ts). A PR that changes what the game stores changes these words too.
 */

/** The contact address (core's SUPPORT_EMAIL, the ban screen's too): a placeholder until Eric sets up its forwarding (ROADMAP.md, "Needs Eric"). */
export const CONTACT = SUPPORT_EMAIL;
export const UPDATED = "October 16, 2026";

const hours = (ms: number) => Math.round(ms / 3_600_000);
/** The report sheet's reason for a name or icon. */
const OFFENSIVE = FAIRPLAY.reports.reasons.find((r) => r.startsWith("Offensive")) ?? "Offensive name or icon";

/** Words still to be decided, in brackets so nobody takes them for final. */
const Blank = ({ children }: { children: ComponentChildren }) => <span class="legal-blank">[{children}]</span>;

const Mail = () => <a href={`mailto:${CONTACT}`}>{CONTACT}</a>;

/** The draft notice and the details only Eric can give: the top of every legal page, until they're in. */
function Draft() {
  return (
    <section class="legal-draft" aria-labelledby="legal-draft-title">
      <h2 id="legal-draft-title">DRAFT — not yet reviewed</h2>
      <p>
        Written from what HunChess does today. It's final once the details marked (Eric) below are in. Words in [brackets] are
        placeholders.
      </p>
      <h3>To decide before it's final</h3>
      <ol>
        <li>
          <strong>Who runs HunChess:</strong> HunChess LLC (decided Nov 30); still its postal address, a P.O. box (Eric).
        </li>
        <li>
          <strong>The contact address:</strong> {CONTACT}, one address for everything (Eric, Oct 17). It has to reach a real
          inbox before launch: Cloudflare Email Routing, with a catch-all so replies to login@ and fairplay@ arrive too (Eric).
        </li>
        <li>
          <strong>Minimum age:</strong> 13 everywhere (decided Nov 30), asked as a neutral birth month and year before an account
          is made; under 13, guest play only. The EU's higher ages (up to 16) are for data used on consent; ours is used to run the
          game and keep it fair, never on consent.
        </li>
        <li>
          <strong>Governing law:</strong> Illinois, and its state or federal courts, no arbitration (decided Nov 30).
        </li>
        <li>
          <strong>A DMCA agent:</strong> HunChess LLC, Attn: Copyright Agent; still its postal address and phone, and its registration
          with the US Copyright Office ($6, renewed every 3 years) (Eric).
        </li>
        <li>
          <strong>Real-money purchases:</strong> none today. The countries are decided (the payments design: the US and Canada first,
          never Belgium); the refund and consumer-law sections come with the purchases themselves.
        </li>
        <li>
          <strong>EU and UK players:</strong> the legal bases are below ("Why we're allowed to"); transfers under the Standard
          Contractual Clauses. No EU or UK representative and no UK Online Safety Act assessment while HunChess isn't offered or
          marketed there (decided Nov 30; looked at again before it is).
        </li>
        <li>
          <strong>How long fair-play records are kept:</strong> as each item below says; a ban's record, with its hashed email or
          Google id, as long as the ban stands, even after the account is deleted, so it can't be dodged (decided Nov 30).
        </li>
      </ol>
    </section>
  );
}

/** One kind of data: what it is, why we keep it, and for how long. */
function Item({ title, what, why, kept }: { title: string; what: ComponentChildren; why: ComponentChildren; kept: ComponentChildren }) {
  return (
    <div class="legal-item">
      <h3>{title}</h3>
      {what}
      <p>
        <strong>Why:</strong> {why}
      </p>
      <p>
        <strong>Kept:</strong> {kept}
      </p>
    </div>
  );
}

function Privacy() {
  return (
    <>
      <h2>Who we are</h2>
      <p>
        HunChess is run by HunChess LLC, an Illinois limited liability company, <Blank>postal address</Blank>, who decides how your data is
        used (the "controller" under EU and UK law). Questions about your data: <Mail />.
      </p>

      <h2>In short</h2>
      <ul>
        <li>No ads, no ad tracking and no analytics services. We never sell your data.</li>
        <li>Guests play solo against bots without signing in: no email, no Google account.</li>
        <li>Accounts are for players {AGE_GATE.minAge} and older. Younger players play as guests.</li>
        <li>Your email is for signing in and for fair-play notices. Never newsletters.</li>
        <li>Everything is stored by Cloudflare, which hosts the game.</li>
        <li>Download your data or delete your account any time, in Settings.</li>
      </ul>

      <h2>What we keep, why, and for how long</h2>
      <Item
        title="Your account"
        what={
          <p>
            A random account id, your display name, your icon (an emoji or a drawing you make), and when you joined. If you sign in:
            your email address, or your Google account id and the email Google has verified, and when you told us you're{" "}
            {AGE_GATE.minAge} or older (never your birth date). There's no password to keep.
          </p>
        }
        why="to run your account and keep your profile on every device you sign in on."
        kept={
          <>
            until you delete your account. A new account is called "Player" until you pick a name: we never take one from your
            Google account or your email.
          </>
        }
      />
      <Item
        title="Staying signed in"
        what={<p>A sign-in session for each device, stored only as a hash, and the cookie that holds it.</p>}
        why="so you don't have to sign in every time."
        kept="a year, or until you sign out on that device."
      />
      <Item
        title="Sign-in codes"
        what={<p>Your email address, the code (stored only as a hash), when it was sent, and how many tries and sends it has had.</p>}
        why="to check the code, and to stop abuse (5 tries a code, 5 codes an hour)."
        kept="about an hour after the code was sent."
      />
      <Item
        title="Matches and stats"
        what={
          <p>
            For each match: the mode, your placement and the number of players, your team and whether it won, your scores and stats
            (best move, cuts and strikes survived, the boss you met), your rating after it, the date, the match code, whether it
            counted for ranking, and whether your eval bar was on. Solo results are sent by your device, with the game's number, so each
            is recorded once.
          </p>
        }
        why="your profile, stats, rating and rank, and balancing the game (for example, how often each boss wins)."
        kept="with your account. If you delete it, your results stay without your account, name, match code or exact time (below)."
      />
      <Item
        title="1 v 1 (ranked)"
        what={
          <>
            <p>
              Your 1 v 1 rank: your tier, division and rank points (or how many placement games you've played), the highest you've
              reached, your wins, losses and draws, your current run of wins, when you last played, and a hidden rating of how well you play (a number and how sure it is) that
              decides your rank points and whom you're matched with; and, from before Nov 25, 2026, how many of one day's ranked games
              paid you coins (no longer counted: a ranked game's coins are kept with its XP, below).
            </p>
            <p>
              Each ranked game: the two players, the time control, the result and how it ended, the rank points it moved for each
              player, every move, how long each move took, when it started and ended, and each player's hidden rating going in. Fair play checks every ranked game:
              the engine's view of each move is kept with the game. A game called off before both first moves keeps nothing, and neither does a game
              against a bot (it's played on your device).
            </p>
            <p>
              Leaving ranked games early, which can delay your queue: each time you left one before it started, or by resigning very early
              or abandoning it (which game, when, and the rank points it cost), and how many ranked games you'd played by then.
            </p>
          </>
        }
        why="your rank and record (on your profile, for anyone: your rank, your highest, your run of wins, and your last five games with whom you played and the rank points; never the hidden rating), matching you with players near your strength, the rank points and waits for leaving ranked games early, and checking games for fair play."
        kept={
          <>
            your rank with your account. A game usually {RANKED_1V1.gamesKeepDays} days after it ends; longer only while a
            fair-play review of a player in it is open, or their appeal of a ban. Each time you left early, {LEAVES.keepDays} days. If
            you delete your account, your rank and those go, and in the games still kept you become the shared "deleted" account
            (your opponent's games stay theirs).
          </>
        }
      />
      <Item
        title="50 v 50 (ranked)"
        what={
          <>
            <p>
              Your 50 v 50 rank, kept apart from your 1 v 1 rank: your tier, division and rank points (or how many placement matches
              you've played), the highest you've reached, how many matches counted and how many you won, when your last counted match
              ended and which it was, and a hidden rating of how well you play 50 v 50 (a number and how sure it is) that decides your
              rank points and the other players' in your matches. Each 50 v 50 result keeps the rank points it moved.
            </p>
            <p>
              Leaving a ranked 50 v 50 mid-match: which match, when, the rank points it cost, and how many matches you'd played by then.
            </p>
          </>
        }
        why="your rank (on your profile and the 50 v 50 ladder, for anyone: your rank, your highest, your matches and wins, and each recent match's rank points; never the hidden rating), the other players' rank points in your matches, and the rank points for leaving a match early."
        kept={
          <>
            your rank with your account. Each time you left early, {LEAVES.keepDays} days. If you delete your account, your rank and
            those go, and your results stay without their rank points (above).
          </>
        }
      />
      <Item
        title="Online now and last seen"
        what={<p>When your app last checked in. It checks in every few seconds while it's open.</p>}
        why={'the "online" count on the home screen, "Online now" or "last seen" on your profile, and whether your friends see you online.'}
        kept="only the latest time, written over about once a minute. Whether you're in a match is never written down: it's kept in memory while you're online."
      />
      <Item
        title="Your locker, coins and shop"
        what={
          <p>
            The crate items you own (each with its color, purity and pattern), what you wear, your default pawn color (white or black),
            your coins, earned crates and crate keys, your shop items, and the quick-chat lines you picked. And a record of each change to your coins, crates, keys, XP, tokens and
            items: what, how many, why (a game, a battle, a crate, a buy) and when.
          </p>
        }
        why="so what you own is yours on every device, and every coin and item can be accounted for."
        kept="until you delete an item or the account is deleted; the record of changes until the account is deleted, and then without your account."
      />
      <Item
        title="Boss tokens"
        what={
          <p>
            How many of each boss's tokens you have, each token a boss battle gave you (when, and which battle), when a solo boss
            battle you're playing began, and the boss crates you hold and haven't opened yet (which, whether it came as a bonus, and when you got each).
          </p>
        }
        why="so a token is yours on every device, the game can tell how many you've had in the last day, and a solo battle's length is timed by our server, not your device."
        kept="your tokens until you spend them or the account is deleted; each token's record for 30 days; a solo battle's start until it ends; a boss crate until you open it."
      />
      <Item
        title="XP, levels and quests"
        what={
          <p>
            Your XP (your level is worked out from it), and for each game you finish: how long you played it and how many moves you made,
            the XP it gave you and what for, or why it gave none, the coins it gave you (and what for, with your coins from games that day so
            far, or why it gave none), and the crates and keys it gave you (the daily reward, your levels' and your quests'). The crates you hold by series (and how many of them came as a bonus), and the boss crates you have to pick. When a game you play on your device began
            (our server times it), and once you've made {SOLO_ABANDON.minMoves} moves in it, when, with its mode, the number of players, your team and
            the boss (and how strong he plays), so leaving it counts as a loss. Your quests: which ones you have, when each was given and finished, which games moved each one, and the
            day a reroll gave it.
          </p>
        }
        why="so your level and quests are yours on every device, a game's XP, rewards and quest progress are counted once, and the result screen can show what a game gave you."
        kept="your XP, crates and boss crates to pick until you open or pick them, or the account is deleted; each game's XP and coins with its result (a deleted account's results are kept without the account, as above); a game's start until its result comes in or it counts as left; a daily quest until the day after it's finished (one not finished waits), the weekly until the week ends, each with the games that moved it."
      />
      <Item
        title="The Battle Tower"
        what={
          <p>
            Your climbs: the floor each is on (or ended on), the bosses dealt for each floor so far, whether it's going, finished,
            lost or set aside (when signing in brought two climbs together, the lower one), the last floor result your device sent, when it began
            and last changed, and when a floor you're playing began (our server times it). Your best floor. The bosses you've unlocked by
            beating them there, and when; and when you saw a boss's farewell there, so it plays once. A party's climb: your own copy
            of it, which names the players who climbed it with you (their accounts), and theirs name you.
          </p>
        }
        why="so you can stop after any floor and carry on later, on any device, a floor's result counts once (sent again, it gets the same answer), your best floor is yours, a boss you've beaten there stays yours to pick, and the players you climbed with can climb on together with you later."
        kept="a climb, whether it's going, ended or set aside, until you start your next one, or the account is deleted; your best floor and the bosses you've unlocked until the account is deleted. Deleting your account takes your name off the other players' copies of a party's climb."
      />
      <Item
        title="The engine server"
        what={<p>How many times today your account asked our engine server for a deeper look at a solo game's moves, or to wake it.</p>}
        why={`so no one can use up the server's day for everyone: at most ${ENGINE_SERVER.perAccountDaily} a day, then your device checks on its own.`}
        kept="until the day ends (UTC), then it's deleted."
      />
      <Item
        title="Chat"
        what={
          <>
            <p>
              Chat is preset lines and emoji, except in the town square, the global chat and match chat, where signed-in players type. Lines in a
              match go to its players and stay with the match until its lobby closes, up to {LOBBY_LIFE.lobbyResultsKeepMinutes} minutes
              after the end. Lines in the global chat carry your name, rating and icon. Whether you turned chat on is kept with your
              account (a guest's on the device).
            </p>
            <p>
              What you type in the global chat goes to everyone reading it, with your name, and is kept with its last{" "}
              {GLOBAL_CHAT.keep} lines (none older than {hours(GLOBAL_CHAT.maxAgeMs)} hours). What you type in the town square goes to the
              signed-in players there, with your name. A filter checks every message first and refuses slurs, swearing, links and
              contact details. It isn't stored: the server holds each message in memory for{" "}
              {TOWN_CHAT.lineMs / 60_000} minutes, and then it's gone. If someone reports a message, the report keeps its words and when it
              was said, for a moderator to read.
            </p>
            <p>
              A moderator's decision about your chat or your name keeps what it was (a warning, a chat ban and until when, lifting a
              ban, or resetting your name and icon), when, who decided and why, and any note to you. Decisions about a guest's chat
              join your account when you sign in from it. Muting a player is kept on your device only. Names with slurs or hate in
              them are refused, and nothing about that is kept; nor about a message the filter refuses.
            </p>
          </>
        }
        why="to pass your lines to other players, and to act when a name, an icon or how someone chats breaks the rules."
        kept={
          <>
            global chat keeps its last {GLOBAL_CHAT.keep} lines and shows none older than {hours(GLOBAL_CHAT.maxAgeMs)} hours. A town
            square message: {TOWN_CHAT.lineMs / 60_000} minutes in memory, never stored (a reported one: its words with the report). A
            moderator's decision: {CHAT_MOD.keepDecisionsDays} days after it ends (a chat ban with no end, while it lasts). A mute: on
            your device until you unmute.
          </>
        }
      />
      <Item
        title="Fair play"
        what={
          <ul>
            <li>
              Every judged move in your online matches: the position, your move, how it compares with the engine's best and with
              the other players' picks, how long you took, and how often the page was hidden while your clock ran.
            </li>
            <li>
              A short summary of each online match: how strong your moves were, and a fair-play score. For ranked 1 v 1, a fair-play score
              over your recent games, kept while it's high enough for a person to look at.
            </li>
            <li>
              Reports you make and reports about you: the reason and the match, and for a report of a town square message, its words
              and when it was said.
            </li>
            <li>If we look into your account: its status, each decision and why, and any appeal you send with our reply.</li>
            <li>A random device marker (a cookie), with the accounts that played online from that device.</li>
            <li>If you're banned: a hash of your email address or Google id, so a new account made with it is banned too.</li>
            <li>
              Every boss battle you play (a boss alone, a solo raid, each Battle Tower floor, an online boss battle): when, which boss,
              how strong he played, the floor, whether you won, how many moves you made and how long it took. For an online one, also
              who hosted the boss and whether a second device checked his moves (and if not, why). With them, your online strength at
              the time.
            </li>
          </ul>
        }
        why="to keep online matches fair, and solo boss battles and the Battle Tower too: wins far beyond your online strength are flagged for a person to look at. A report or a flag never bans anyone by itself, and borderline cases go to a person. While a boss flag stands, you're left off the Battle Tower's leaderboards."
        kept={
          <>
            judged moves for {FAIRPLAY.evidenceDaysUnflagged} days, or {FAIRPLAY.evidenceDays} days if you were reported or flagged,
            and longer only while a review of your account is open. Boss battles for {FAIRPLAY.bosses.keepDays} days, and longer only
            while a boss flag stands. The rest until you delete your account, unless fair play has acted on it (below).
          </>
        }
      />
      <Item
        title="Scoring moves on players' devices"
        what={
          <p>
            In online matches, players' browsers score the positions (the Stockfish engine runs in your browser). Your device gets
            positions and picks, never names. For that match only, we note whether your device is a phone or a computer and how fast
            its engine runs. Some positions go to our engine server for a deeper look: positions and moves only.
          </p>
        }
        why="fair, fast scoring without running servers we don't need."
        kept="the device facts only while the match runs."
      />
      <Item
        title="Error reports and feedback"
        what={
          <p>
            When something goes wrong: what went wrong (the error and where in the app), the app's version, the screen, mode and
            boss, the match code, device facts (your browser and system as its user agent gives them, your screen size and a rough
            memory class), the last 20 or so things the app did (screens, moments and the moves you sent; never chat or anything you
            typed), and your account id if you're signed in. A bug you report sends the same with the note you choose to write;
            feedback and ideas are just your note. Never your IP address, and any email address in a note is removed.
          </p>
        }
        why="to find and fix bugs, and to hear what you think."
        kept={`${OPS.store.keepDays} days.`}
      />
      <Item
        title="Friends"
        what={
          <p>
            Your friends, friend requests waiting for an answer, the players you block, your settings for who may invite you,
            whether others see when you're online and Do Not Disturb, game invites to you, and counts that limit how many requests and invites you send.
          </p>
        }
        why="so you can add friends and invite players to your games, and keep away from players you block."
        kept={`friends and blocks until you remove them or the account is deleted; a request until it's answered, or ${FRIENDS.requestDays} days; an invite ${FRIENDS.inviteMinutes} minutes; the counts a day.`}
      />

      <h2>What other players see</h2>
      <p>
        Your profile: your name, your icon (the drawing you made, shown blurred behind your pawn), the items you wear, your default
        pawn color, when you joined, "Online now" or when you were last seen (unless you hide it in Settings), your rating, rank and "Top %", your 1 v 1
        rank, record, best rank and win streak, your last five 1 v 1 games (who you played and the rank points each moved), your 50 v 50 rank,
        matches, wins and best rank, your stats and last 10 matches (only their day while you hide when you're online; a 50 v 50's with the
        rank points it moved), and "Banned" if you are.
        Your friends also see whether you're online or in a match, unless you hide it. Nobody
        sees who you've blocked. Never your email or how you sign in. In matches and chat,
        players see your name, icon, look and rating, and your picks.
      </p>

      <h2>Why we're allowed to</h2>
      <p>For players in the EU and UK, the legal reasons:</p>
      <ul>
        <li>
          <strong>Running the game and your account</strong> (your account, matches, locker, chat, sign-in emails): it's what you
          asked for when you started playing.
        </li>
        <li>
          <strong>Fair play, security and fixing bugs:</strong> our legitimate interest, and every player's, in a fair game that
          works. You can object (below).
        </li>
      </ul>

      <h2>Cookies and storage on your device</h2>
      <p>
        Only what the game needs to work: signing in, the answer to the age question, and fair play's device marker and ban mark
        against ban dodging. Nothing for advertising or analytics and nothing from other companies, so there's nothing to accept.
      </p>
      <ul>
        <li>
          <strong>hc_session</strong> keeps you signed in. A year.
        </li>
        <li>
          <strong>hc_device</strong> is the fair-play device marker: a random value and nothing else. 400 days.
        </li>
        <li>
          <strong>hc_banned</strong> is set only if an account banned for fair play (or for getting around a ban) was used or signed
          in to on this device: that account's random id. While the ban stands, the whole device is banned: it shows only the ban to
          everyone who uses it, and no account can sign in on it. 400 days, or until the ban is lifted.
        </li>
        <li>
          <strong>hc_oauth</strong> and <strong>hc_next</strong> exist only during "Continue with Google". 10 minutes.
        </li>
        <li>
          <strong>hc_age</strong> holds this device's answer to "when were you born?": only whether you're {AGE_GATE.minAge} or
          older, never the date. "Old enough" lasts {AGE_GATE.answerMinutes} minutes from the answer or from starting a sign-in, or
          until you sign in; "under{" "}
          {AGE_GATE.minAge}" lasts {AGE_GATE.tooYoungDays} days.
        </li>
        <li>
          <strong>Local storage</strong> keeps your settings and choices on this device: theme, sound, eval bar, chat on or off,
          players you muted, your boss picks, the match you're in, so you can rejoin it, the solo game you're playing (a boss battle as it
          stands, so you can resume it) and its result until our server has it, an "under {AGE_GATE.minAge}" answer, and
          that a banned account was used here.
        </li>
        <li>
          <strong>The app's files</strong> are kept on your device (a service worker) so it opens quickly. No personal data.
        </li>
      </ul>

      <h2>Who else handles your data</h2>
      <ul>
        <li>
          <strong>Cloudflare</strong> hosts the game and stores everything above, in the United States and on its servers in other
          countries.
          Like any web host, it sees your IP address to deliver the game and keeps short-lived request logs. We use your IP address
          only for a moment, in memory, to limit abuse, and never store it.
        </li>
        <li>
          <strong>Google</strong>, only if you choose "Continue with Google": you sign in on Google's page, and Google tells us your
          account id and verified email.
        </li>
        <li>
          <strong>Resend</strong> sends our emails (sign-in codes and fair-play notices). It gets your email address and the message.
        </li>
      </ul>
      <p>
        We share data only when the law requires it. We never sell it or share it for advertising. For EU and UK players, your data
        goes to the United States under the European Commission's Standard Contractual Clauses (with the UK's addendum to them for UK
        players).
      </p>

      <h2>Children</h2>
      <p>
        HunChess is a game for a general audience, not directed to children under {AGE_GATE.minAge}. Accounts are for players{" "}
        {AGE_GATE.minAge} and older.
      </p>
      <p>
        Before an account is made, we ask the birth month and year, and we ask once at the next sign-in of an account made before
        we asked. An account that has answered signs in without the question. The date is checked on the device and never sent to
        us or kept: only the answer is. Signing in with an email sends a code first; if that email has no account yet, the
        question comes before the account, and if the answer is under {AGE_GATE.minAge}, nothing is made and the code's record,
        the only thing kept, goes about an hour later. Under {AGE_GATE.minAge}, you play as a guest: no sign-in and no email, the
        default name and icon, and nothing you type reaches us or other players (a bug report sends its details without a note). Guests can't play online,
        post in the global chat, type in the town square or see other players' messages there, add friends or get invites. The
        device remembers the answer, so it can't simply be answered again.
      </p>
      <p>
        If we learn we have personal information from a child under {AGE_GATE.minAge}, we delete it. Parents: email <Mail />.
      </p>

      <h2>Why we're allowed to</h2>
      <p>
        For EU and UK players, the legal bases: running the game you signed up for (your account, matches, results, items) is
        needed to provide it; keeping matches fair, stopping cheating and ban dodging, and keeping the servers safe and working are
        our legitimate interests, and they never override your rights; and we keep what the law requires. We use nothing on
        consent: there are no ads, no ad tracking and no analytics.
      </p>

      <h2>Your rights</h2>
      <ul>
        <li>
          <strong>See it, or get a copy:</strong> Settings → Download my data gives you a file (JSON) of everything we keep about your
          account, your bug reports and the error records with your account included. Fair play's detection records aren't in
          it, as they'd show how cheating is found, nor the reasons and names behind moderators' decisions about your chat (the
          decisions and their notes to you are in it): email <Mail /> for those, and a person answers. A report you made of a
          town square message is in it without the message's words: they're the other player's.
        </li>
        <li>
          <strong>Correct it:</strong> change your name and icon in your profile, or email us.
        </li>
        <li>
          <strong>Delete it:</strong> Settings → Delete account (below), or email <Mail />.
        </li>
        <li>
          <strong>Object or restrict:</strong> ask us to stop or limit a use of your data, such as one based on our legitimate
          interest.
        </li>
        <li>
          <strong>Complain:</strong> to your data protection authority, if you're in the EU or UK.
        </li>
      </ul>
      <p>We answer within 30 days.</p>

      <h2>Deleting your account</h2>
      <p>Settings → Delete account, after a confirmation. It can't be undone.</p>
      <ul>
        <li>
          <strong>Deleted:</strong> your account (name, icon, email or Google id, when you joined and were last seen), every
          sign-in session (you're signed out on every device), your sign-in code's record, your items, coins, crates, crate keys and
          shop items, your boss tokens and their records, your Battle Tower climbs and best floors, your quick-chat picks, your 1 v 1 and 50 v 50 ranks, reports you made and reports about you, moderators' decisions about your chat, fair
          play's records about you, your friends, requests, blocks and invites (from the other players' lists too), your lines
          in the global chat and any of your town square messages still there, the bug reports you sent, and your account id on
          error records.
        </li>
        <li>
          <strong>Kept, without you:</strong> your match results, moved to one shared "deleted" account and kept without your
          account, name, match code or exact time (only the day), rating, best move or eval-bar setting, so the game's numbers
          stay right. Your 1 v 1 games still kept (usually {RANKED_1V1.gamesKeepDays} days; longer while a player in the game is
          under review) stay as the shared "deleted" account's, so your opponents' games stay whole. The record of changes to your coins
          and items stays, naming nobody. Error records stay counted, without your account. Feedback and ideas never carry your
          account, so they stay until they expire ({OPS.store.keepDays} days).
        </li>
        <li>
          <strong>Kept if fair play has acted on your account:</strong> if it's banned, or fair play is looking into it, its
          record (decisions and why), the hash of your email or Google id, and the device markers stay, under your old
          account's random id, so a new account can't get around fair play. Nothing else.
        </li>
        <li>
          <strong>A match or Squads party you're in</strong> shows your name to its players until it closes (a match at most{" "}
          {LOBBY_LIFE.lobbyResultsKeepMinutes} minutes after it ends), and records nothing for you.
        </li>
        <li>
          <strong>This device</strong> forgets you too: the app clears its settings and choices (an "under {AGE_GATE.minAge}"
          answer stays with the device).
        </li>
        <li>
          <strong>Backups:</strong> our database host keeps restore points for up to 30 days; after that, what you deleted is
          gone from them too.
        </li>
      </ul>

      <h2>Changes</h2>
      <p>We'll update this page and its date. For a big change, we'll tell you in the game first.</p>

      <h2>Contact</h2>
      <p>
        <Mail />
      </p>
    </>
  );
}

function Terms() {
  return (
    <>
      <h2>The basics</h2>
      <p>
        These terms are between you and HunChess LLC ("we"), who run HunChess. By playing, you agree to them. If you
        don't, please don't play. How we handle your data is in the <a href="/privacy">privacy policy</a>.
      </p>

      <h2>Who can play</h2>
      <p>
        Anyone can play as a guest. To make an account (sign in), you must be {AGE_GATE.minAge} or older, or the minimum age where
        you live if it's higher. One account per person. Under {AGE_GATE.minAge}, you play as a guest only, with the default name
        and icon.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>You can play solo as a guest. Online play needs you to sign in, with Google or a code we email you.</li>
        <li>Keep your sign-in to yourself. You're responsible for what's played on your account.</li>
        <li>You can stop playing at any time, and delete your account in Settings.</li>
      </ul>

      <h2>Fair play</h2>
      <ul>
        <li>
          No engines, bots, other devices or anyone else's help picking your moves in online matches. Our testers' practice mode is
          allowed: it's marked, and practice never counts toward a ranking.
        </li>
        <li>No second accounts to get around a ban, and no arranging results with other players.</li>
        <li>Don't exploit bugs. Report them.</li>
        <li>
          We check online moves for engine help. While an account is under review, its online results are held off the rankings. A
          banned account can't sign in or play at all. Borderline cases go to a person, and you can appeal a ban by email to
          support@hunchess.com.
        </li>
      </ul>

      <h2>Conduct and chat</h2>
      <ul>
        <li>
          Chat is preset lines and emoji, except in the town square, the global chat and match chat, where signed-in players type. Don't use chat
          to harass anyone or to spam.
        </li>
        <li>
          In the town square: no slurs, hate, swearing, links or contact details. The filter refuses them, a moderator can take a
          message down, and you can report one by tapping it. The same goes for the global chat, where you report a player by
          tapping their name.
        </li>
        <li>Don't attack, overload or scrape the game, and don't play with bots or scripts.</li>
        <li>Names and icons that offend, and names with slurs or hate in them, aren't allowed.</li>
        <li>
          We can turn off your chat (for a while or for good), reset your name and icon, or suspend or remove an account that breaks
          these terms. To report a player, tap their name.
        </li>
      </ul>

      <h2>Virtual items</h2>
      <ul>
        <li>Crates, coins, items, God King effects and chat packs are cosmetic. They never change how a match is played or scored.</li>
        <li>They have no cash value, and they can't be sold, traded or exchanged for money, in the game or outside it.</li>
        <li>You get a license to use them in the game, not ownership. They go when your account is deleted.</li>
        <li>Every crate's odds are in the FAQ (Crates and items), and crates are opened by our server, never your device.</li>
        <li>Today items are earned or free, never bought with real money. If that changes, these terms will cover purchases first.</li>
        <li>We may change or retire items, and items, coins and stats from the testing period may be reset at launch.</li>
      </ul>

      <h2>Names and drawn icons</h2>
      <ul>
        <li>
          No personal information, yours or anyone's: no full real names, phone numbers, addresses, emails or social media
          handles.
        </li>
        <li>Nothing offensive, hateful, sexual or harassing.</li>
        <li>No one else's trademarks, logos, characters or art.</li>
        <li>Don't pretend to be someone else: another player, a famous person, or us.</li>
        <li>
          Your drawings are yours. You give us a free, worldwide license to store your name and icon and show them in the game for
          as long as they're on your account.
        </li>
        <li>
          We can rename you or reset your icon if they break these rules. To report one, tap the player's name and
          choose "{OFFENSIVE}".
        </li>
      </ul>

      <h2>Copyright</h2>
      <p>
        If a name or icon in HunChess copies your work, follow the steps on our <a href="/copyright">copyright page</a>. We take down
        what infringes, and we close the accounts of repeat infringers.
      </p>

      <h2>The game can change</h2>
      <p>
        HunChess is free and still growing. We may change its rules, modes, ratings and features, reset ratings or stats, or pause or
        end the game. For a big change, we'll tell you in the game first when we can.
      </p>

      <h2>Not affiliated</h2>
      <p>
        HunChess isn't affiliated with or endorsed by FIDE, Chess.com, Lichess, or any other real person or organization. Its
        characters are fictional.
      </p>

      <h2>Open-source parts</h2>
      <p>
        Stockfish (GPL-3.0) and Maia-3 (AGPL-3.0) run in your browser as separate programs under their own licenses, linked in
        the HunChess Handbook's <a href="/faq#faq-credits">"Copyright, credits and licenses"</a> section (Settings → HunChess Handbook).
        Nothing here limits your rights under those licenses.
      </p>

      <h2>No warranty, limited liability</h2>
      <p>
        HunChess is provided as it is, without warranties. As far as the law allows, we aren't liable for indirect losses, for lost
        stats or items, or for what other players do, and our total liability is limited to the greater of $100 or what you paid us in the 12 months before the claim. Nothing here takes
        away rights you have as a consumer where you live.
      </p>

      <h2>Ending</h2>
      <p>
        You can stop at any time. We can suspend or end your access if you break these terms, and we'll tell you why unless the law
        or someone's safety stops us.
      </p>

      <h2>Changes to these terms</h2>
      <p>We'll post changes here with a new date, and tell you in the game for big ones. Playing after a change means you accept it.</p>

      <h2>Governing law</h2>
      <p>
        The law of Illinois governs these terms, and disputes go to the state or federal courts in Illinois,
        except where your own consumer law says otherwise.
      </p>

      <h2>Contact</h2>
      <p>
        <Mail />
      </p>
    </>
  );
}

function Copyright() {
  return (
    <>
      <p>
        Players show two things others can see: a display name and a drawn icon. If you believe one copies your copyrighted work,
        send a notice to our designated agent.
      </p>

      <h2>Our designated agent</h2>
      <p>
        HunChess LLC, Attn: Copyright Agent, <Blank>postal address</Blank>, <Mail />, <Blank>phone</Blank>. Registered with the US Copyright
        Office: <Blank>registration number</Blank>.
      </p>

      <h2>What a notice needs</h2>
      <ol>
        <li>Your physical or electronic signature.</li>
        <li>The copyrighted work you say was copied.</li>
        <li>The name or icon that copies it, and where it appears (the player's name, or a link to their profile).</li>
        <li>Your name, postal address, phone number and email.</li>
        <li>A statement that you believe in good faith the use isn't allowed by the copyright's owner, its agent or the law.</li>
        <li>
          A statement that the notice is accurate and, under penalty of perjury, that you own the copyright or may act for its
          owner.
        </li>
      </ol>

      <h2>What we do</h2>
      <p>We reset the icon or rename the player, and tell them, with a copy of the notice.</p>

      <h2>If yours was taken down by mistake</h2>
      <p>Send our agent a counter-notice with:</p>
      <ol>
        <li>Your physical or electronic signature.</li>
        <li>What was taken down, and where it appeared.</li>
        <li>
          A statement, under penalty of perjury, that you believe in good faith it was taken down by mistake or because it was
          misidentified.
        </li>
        <li>
          Your name, postal address and phone number; that you consent to the jurisdiction of the federal district court for your
          address (outside the US, any district where we can be found); and that you'll accept service from the person who sent
          the notice.
        </li>
      </ol>
      <p>
        We pass it on to them and put your name or icon back in 10 to 14 business days, unless they tell us they've gone to court.
      </p>

      <h2>Repeat infringers</h2>
      <p>We close the accounts of players who infringe again and again.</p>

      <h2>Anything else</h2>
      <p>
        For a name or icon that's offensive but not a copyright matter, tap the player's name and report it. The open-source
        software in the game is credited in Settings and the FAQ. Other questions: <Mail />.
      </p>
    </>
  );
}

import type { LegalPage } from "./legal-page.ts";
export { leaveLegal, legalPageOf, type LegalPage } from "./legal-page.ts";
const TITLES: Record<LegalPage, string> = { privacy: "Privacy policy", terms: "Terms of service", copyright: "Copyright" };


/** A legal page: the draft notice first, then the page, then links to the other two. */
export function LegalScreen({ page, onBack }: { page: LegalPage; onBack: () => void }) {
  return (
    <div class="screen legal">
      <h1>{TITLES[page]}</h1>
      <p class="muted small">Last updated {UPDATED} (draft)</p>
      <Draft />
      {page === "privacy" ? <Privacy /> : page === "terms" ? <Terms /> : <Copyright />}
      <p class="legal-other">
        {(Object.keys(TITLES) as LegalPage[])
          .filter((p) => p !== page)
          .map((p) => (
            <a key={p} href={`/${p}`}>
              {TITLES[p]}
            </a>
          ))}
      </p>
      <button type="button" class="btn btn-secondary" onClick={onBack}>
        Back
      </button>
    </div>
  );
}

