import type { ComponentChildren } from "preact";
import { AGE_GATE, CHAT_MOD, ENGINE_SERVER, FAIRPLAY, FRIENDS, GLOBAL_CHAT, LOBBY_LIFE, LEAVES, OPS, RANKED_1V1, SOLO_ABANDON, SUPPORT_EMAIL, TOWN_CHAT } from "@chessroyale/core";

/**
 * The privacy policy and the terms of service, the HunChess Handbook's last two sections (screens/Handbook.tsx; /privacy and /terms
 * open the Handbook at them, /copyright at the terms' copyright line: Eric, Dec 1): drafts written from what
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

/**
 * The draft notice, atop each legal section until the details only Eric can give are in: one line for players; for admins, the
 * list of what's still to decide too (Eric, Dec 1: an admin's things stay where admins see them, never for players).
 */
export function Draft({ admin }: { admin: boolean }) {
  return (
    <aside class="legal-draft">
      <p>
        <strong>Draft</strong>, last updated {UPDATED}. Written from what HunChess does today; words in [brackets] are still to come.
      </p>
      {admin && <DraftList />}
    </aside>
  );
}

function DraftList() {
  return (
    <>
      <h4>To decide before it's final (admins only)</h4>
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
    </>
  );
}

/** One kind of data: what it is, why we keep it, and for how long. */
function Item({ title, what, why, kept }: { title: string; what: ComponentChildren; why: ComponentChildren; kept: ComponentChildren }) {
  return (
    <div class="legal-item">
      <h4>{title}</h4>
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

export function Privacy() {
  return (
    <>
      <h3>Who we are</h3>
      <p>
        HunChess is run by HunChess LLC, an Illinois limited liability company, <Blank>postal address</Blank>. We decide how your data
        is used (the "controller" under EU and UK law). Questions about your data: <Mail />.
      </p>

      <h3>In short</h3>
      <ul>
        <li>There are no ads, no ad tracking and no analytics services, and we never sell your data.</li>
        <li>Guests play solo against bots without signing in, so we never get their email or Google account.</li>
        <li>Accounts are for players {AGE_GATE.minAge} and older. Younger players play as guests.</li>
        <li>We use your email to sign you in and for fair-play notices, never for newsletters.</li>
        <li>You can download your data or delete your account at any time in Settings.</li>
      </ul>

      <h3>What we keep, why, and for how long</h3>
      <Item
        title="Your account"
        what={
          <p>
            A random account id, your display name and icon, and when you joined. If you sign in, your email address (or your Google
            account id and the email Google has verified) and when you told us you're {AGE_GATE.minAge} or older, never your birth
            date. There's no password. A new account is called "Player" until you pick a name: we never take one from Google or your email.
          </p>
        }
        why="to run your account on every device you sign in on."
        kept="until you delete your account."
      />
      <Item
        title="Staying signed in"
        what={<p>A sign-in session for each device, in a cookie.</p>}
        why="so you don't have to sign in every time."
        kept="a year, or until you sign out on that device."
      />
      <Item
        title="Sign-in codes"
        what={<p>Your email address, the code we sent you, and how many tries and sends it has had.</p>}
        why="to check the code and to stop abuse."
        kept="about an hour after the code was sent."
      />
      <Item
        title="Matches and stats"
        what={
          <p>
            For each match: the mode, your placement, your team and whether it won, your scores and stats, your rating after it, the
            date, the match code, and whether it counted for ranking.
          </p>
        }
        why="for your profile, stats, rating and rank, and to balance the game (for example, how often each boss wins)."
        kept="with your account. If you delete it, your results stay without your account, name, match code or exact time (below)."
      />
      <Item
        title="1 v 1 (ranked)"
        what={
          <p>
            Your 1 v 1 rank, record and best rank, and a hidden rating that sets your rank points and whom you're matched with. For
            each ranked game: the two players, the time control, the result, the rank points it moved, every move and how long it took.
            If fair play checks a reported player's games, the engine's view of their moves is kept with the game. Games against a bot,
            and games called off before both first moves, aren't kept. We also keep each time you left a ranked game early and what it
            cost you.
          </p>
        }
        why="your rank and record, matching you with players near your strength, the cost of leaving early, and checking reported games for fair play."
        kept={
          <>
            your rank with your account. A game usually {RANKED_1V1.gamesKeepDays} days after it ends, and longer only while a
            fair-play review or a ban appeal of a player in it is open. Each time you left early, {LEAVES.keepDays} days. If you delete
            your account, your rank and those go, and in the games still kept you become the shared "deleted" account.
          </>
        }
      />
      <Item
        title="50 v 50 (ranked)"
        what={
          <p>
            Your 50 v 50 rank (separate from your 1 v 1 rank), your best rank, matches and wins, and a hidden rating that sets your rank
            points. Each result keeps the rank points it moved, and we keep each time you left a ranked 50 v 50 early and what it cost.
          </p>
        }
        why="your rank, the other players' rank points in your matches, and the cost of leaving early."
        kept={
          <>
            your rank with your account. Each time you left early, {LEAVES.keepDays} days. If you delete your account, your rank and
            those go, and your results stay without their rank points.
          </>
        }
      />
      <Item
        title="Online now and last seen"
        what={<p>When your app last checked in while it was open. Whether you're in a match is never stored.</p>}
        why={'the online count on the home screen, "Online now" or "last seen" on your profile, and whether your friends see you online.'}
        kept="only the latest time."
      />
      <Item
        title="Your locker, coins and shop"
        what={
          <p>
            Your items, what you wear, your default pawn color, your coins, crates, keys and shop items, and the quick-chat lines you
            picked. We also keep a record of each change to your coins, crates, keys, XP, tokens and items: what, how many, why and when.
          </p>
        }
        why="so what you own is yours on every device, and every coin and item can be accounted for."
        kept="until you delete an item or your account. After you delete your account, the record of changes stays without it."
      />
      <Item
        title="Boss tokens"
        what={<p>Your boss tokens and which battle gave each one, the boss crates you haven't opened yet, and when a solo boss battle you're playing began.</p>}
        why="so your tokens are yours on every device, the game can count how many you've had in the last day, and our server times solo battles."
        kept="your tokens until you spend them or delete your account; each token's record for 30 days; a battle's start until it ends; a boss crate until you open it."
      />
      <Item
        title="XP, levels and quests"
        what={
          <p>
            Your XP, and for each game you finish: how long it was, how many moves you made, and the XP, coins, crates and keys it gave
            you and why. The crates you hold and the boss crates you have to pick. When a game on your device began and, once you've
            made {SOLO_ABANDON.minMoves} moves, its mode and boss, so leaving it counts as a loss. Your quests and the games that moved them.
          </p>
        }
        why="so your level and quests are yours on every device, each game's rewards count once, and the result screen can show what a game gave you."
        kept="your XP until you delete your account; crates until you open or pick them; each game's XP and coins with its result (as above if you delete your account); a game's start until its result comes in or it counts as left; a daily quest until the day after it's finished, and the weekly one until the week ends."
      />
      <Item
        title="The Battle Tower"
        what={
          <p>
            Your climbs (the floor, the bosses dealt, whether it's going or over, and when it began and last changed), your best floor,
            the bosses you've unlocked there, and which bosses' farewells you've seen. A party's climb names the players who climbed it
            with you.
          </p>
        }
        why="so you can stop after any floor and carry on later on any device, a floor's result counts once, and your best floor and unlocked bosses stay yours."
        kept="a climb until you start your next one or delete your account; your best floor and unlocked bosses until you delete your account, which also takes your name off other players' copies of a party's climb."
      />
      <Item
        title="The engine server"
        what={<p>How many times today your account asked our engine server to look at a solo game.</p>}
        why={`so no one can use up the server for everyone: at most ${ENGINE_SERVER.perAccountDaily} a day.`}
        kept="until the day ends (UTC)."
      />
      <Item
        title="Chat"
        what={
          <p>
            Your messages, with your name (in the global chat, also your rating and icon), and whether you turned chat on. A
            moderator's decision about your chat or your name: what it was, when, who decided and why, and any note to you (a guest's decisions join the account it signs in to). A filter
            refuses slurs, swearing, links and contact details, and we keep nothing about a refused message or name. Players you mute
            are kept on your device only.
          </p>
        }
        why="to pass your messages to other players, and to act when a name, an icon or a message breaks the rules."
        kept={
          <>
            match chat until the match closes, at most {LOBBY_LIFE.lobbyResultsKeepMinutes} minutes after it ends. The global chat
            keeps its last {GLOBAL_CHAT.keep} lines and shows none older than {hours(GLOBAL_CHAT.maxAgeMs)} hours. Town square messages are
            never stored: each is gone after {TOWN_CHAT.lineMs / 60_000} minutes. If someone reports a message, the report keeps its
            words and when it was said, for a moderator to read. A moderator's decision: {CHAT_MOD.keepDecisionsDays} days after it
            ends (a chat ban with no end, while it lasts).
          </>
        }
      />
      <Item
        title="Fair play"
        what={
          <ul>
            <li>
              Every judged move in your online matches: the position, your move, how it compares with the best moves and the other
              players' picks, how long you took, and how often the page was hidden while your clock ran.
            </li>
            <li>A summary of each online match: how strong your moves were, and a fair-play score.</li>
            <li>Reports you make and reports about you, with the reason and the match (or a reported message's words).</li>
            <li>If we look into your account: each decision and why, and any appeal you send with our reply.</li>
            <li>A random device marker (a cookie), with the accounts that played online on that device.</li>
            <li>If you're banned, a hash of your email address or Google id, so a new account made with it is banned too.</li>
            <li>
              Every boss battle you play: when, which boss and how strong he played, whether you won, your moves and time, and your
              online strength at the time. For an online one, also who hosted the boss and whether a second device checked his moves.
            </li>
          </ul>
        }
        why="to keep online matches, boss battles and the Battle Tower fair. Wins far beyond your online strength are flagged for a person to look at, and while a boss flag stands you're left off the Battle Tower's leaderboards. A report or a flag never bans anyone by itself, and borderline cases go to a person."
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
            In online matches, players' browsers score the positions with the Stockfish engine. Your device gets positions and picks,
            never names. For that match only, we note whether your device is a phone or a computer and how fast its engine runs. Some
            positions go to our engine server, with only the positions and moves.
          </p>
        }
        why="fair, fast scoring without running servers we don't need."
        kept="the device facts only while the match runs."
      />
      <Item
        title="Error reports and feedback"
        what={
          <p>
            When something goes wrong: the error, the app's version, the screen, mode and boss, the match code, your browser, system,
            screen size and a rough memory class, the app's last 20 or so steps, such as screens and the moves you sent (never chat or anything you typed), and your account id
            if you're signed in. A bug report adds the note you write, and feedback is just your note. We never keep your IP address,
            and we remove any email address from a note.
          </p>
        }
        why="to find and fix bugs, and to hear what you think."
        kept={`${OPS.store.keepDays} days.`}
      />
      <Item
        title="Friends"
        what={
          <p>
            Your friends, open friend requests, the players you block, game invites to you, your settings for invites, being seen
            online and Do Not Disturb, and counts that limit how many requests and invites you send.
          </p>
        }
        why="so you can add friends, invite players to your games, and keep away from players you block."
        kept={`friends and blocks until you remove them or delete your account; a request until it's answered, or ${FRIENDS.requestDays} days; an invite ${FRIENDS.inviteMinutes} minutes; the counts a day.`}
      />

      <h3>What other players see</h3>
      <p>
        Your profile shows your name, your icon (your drawing, blurred behind your pawn), the items you wear, your default pawn color,
        when you joined, "Online now" or when you were last seen (unless you hide it in Settings), your rating, rank and "Top %", your
        1 v 1 rank, record, best rank, win streak and last five games (whom you played and the rank points), your 50 v 50 rank, matches,
        wins and best rank, your stats and last 10 matches (only their day if you hide when you're online), and "Banned" if you are. Your hidden ratings are never shown. Your friends
        also see whether you're online or in a match, unless you hide it. Nobody sees whom you've blocked, your email or how you sign
        in. In matches and chat, players see your name, icon, look, rating and picks.
      </p>

      <h3>Why we're allowed to</h3>
      <p>
        For EU and UK players, the legal bases are these. Running the game and your account (your matches, results, items, chat and
        sign-in emails) is needed to provide what you asked for. Keeping matches fair, stopping cheating and ban dodging, fixing bugs
        and keeping the servers safe are our legitimate interests, and every player's; they never override your rights, and you can
        object (below). We also keep what the law requires. Nothing is based on consent, because there are no ads, no ad tracking and
        no analytics.
      </p>

      <h3>Cookies and storage on your device</h3>
      <p>
        We only store what the game needs to work, so there's nothing to accept: nothing for advertising or analytics, and nothing
        from other companies.
      </p>
      <ul>
        <li>
          <strong>hc_session</strong> keeps you signed in, for a year.
        </li>
        <li>
          <strong>hc_device</strong> is the fair-play device marker, a random value, for 400 days.
        </li>
        <li>
          <strong>hc_banned</strong> is set only if an account banned for fair play (or for getting around a ban) was used on this
          device, and holds that account's random id. While the ban stands, the device shows only the ban and no account can sign in on
          it. It lasts 400 days, or until the ban is lifted.
        </li>
        <li>
          <strong>hc_oauth</strong> and <strong>hc_next</strong> exist only during "Continue with Google", for 10 minutes.
        </li>
        <li>
          <strong>hc_age</strong> holds only whether you're {AGE_GATE.minAge} or older, never your birth date. "Old enough" lasts{" "}
          {AGE_GATE.answerMinutes} minutes or until you sign in, and "under {AGE_GATE.minAge}" lasts {AGE_GATE.tooYoungDays} days.
        </li>
        <li>
          <strong>Local storage</strong> keeps your settings and choices on this device (theme, sound, eval bar, chat, mutes, your boss picks),
          the match or solo game you're in so you can come back to it (and a solo result until our server has it), an "under {AGE_GATE.minAge}" answer, and that a banned account
          was used here.
        </li>
        <li>
          <strong>The app's files</strong> are kept on your device so it opens quickly. They hold no personal data.
        </li>
      </ul>

      <h3>Who else handles your data</h3>
      <ul>
        <li>
          <strong>Cloudflare</strong> hosts the game and stores everything above, in the United States and in other countries. Like any
          web host, it sees your IP address to deliver the game and keeps short-lived request logs. We use your IP address only for a
          moment, to limit abuse, and never store it.
        </li>
        <li>
          <strong>Google</strong>, only if you choose "Continue with Google": you sign in on Google's page, and Google tells us your
          account id and verified email.
        </li>
        <li>
          <strong>Resend</strong> sends our emails (sign-in codes and fair-play notices), so it gets your email address and the message.
        </li>
      </ul>
      <p>
        We share data only when the law requires it, and never sell it or share it for advertising. For EU and UK players, your data
        goes to the United States under the European Commission's Standard Contractual Clauses (with the UK's addendum for UK players).
      </p>

      <h3>Children</h3>
      <p>
        HunChess is a game for a general audience and isn't directed to children under {AGE_GATE.minAge}. Accounts are for players{" "}
        {AGE_GATE.minAge} and older.
      </p>
      <p>
        Before an account is made, we ask for a birth month and year. The date is checked on the device and never sent to us: only
        whether you're old enough is kept. If you're under {AGE_GATE.minAge}, no account is made, and you play as a guest with the
        default name and icon. Nothing a guest types reaches us or other players, and guests can't play online, type in chat, see the
        town square's messages, add friends or get invites.
      </p>
      <p>
        If we learn we have personal information from a child under {AGE_GATE.minAge}, we delete it. Parents can email <Mail />.
      </p>

      <h3>Your rights</h3>
      <ul>
        <li>
          <strong>See it or get a copy:</strong> Settings → Download my data gives you a file (JSON) of everything we keep about your
          account. It leaves out fair play's detection records, which would show how cheating is found, and the reasons and names behind
          moderators' decisions about your chat; email <Mail /> for those, and a person answers. A report you made of a town square
          message is in it without the message's words, which are the other player's.
        </li>
        <li>
          <strong>Correct it:</strong> change your name and icon in your profile, or email us.
        </li>
        <li>
          <strong>Delete it:</strong> Settings → Delete account (below), or email <Mail />.
        </li>
        <li>
          <strong>Object or restrict:</strong> ask us to stop or limit a use of your data, such as one based on our legitimate interest.
        </li>
        <li>
          <strong>Complain</strong> to your data protection authority, if you're in the EU or UK.
        </li>
      </ul>
      <p>We answer within 30 days.</p>

      <h3>Deleting your account</h3>
      <p>Settings → Delete account, after a confirmation. It can't be undone.</p>
      <ul>
        <li>
          <strong>We delete</strong> your account (name, icon, email or Google id, when you joined and were last seen), every sign-in
          (you're signed out on every device) and your sign-in code's record, your items, coins, crates, keys and shop items, your boss
          tokens, your Battle Tower climbs and best floors, your quick-chat picks, your ranks, reports you made and reports about you,
          moderators' decisions about your chat, fair play's records about you, your friends, requests, blocks and invites (from other
          players' lists too), your global chat lines and any town square messages still there, your bug reports, and your account id
          on error records.
        </li>
        <li>
          <strong>We keep, without you,</strong> your match results under one shared "deleted" account, with only the day and without
          your name, match code, rating, best move or eval-bar setting, so the game's numbers stay right. Your 1 v 1 games still kept
          (usually {RANKED_1V1.gamesKeepDays} days, longer while a player in the game is under review) stay as the "deleted" account's,
          so your opponents' games stay whole. The record of changes to your coins and items stays, naming nobody. Error records stay
          counted without your account, and feedback, which never carries your account, stays until it expires ({OPS.store.keepDays}{" "}
          days).
        </li>
        <li>
          <strong>If fair play has acted on your account</strong> (it's banned, or under review), its record (decisions and why), the
          hash of your email or Google id and the device markers stay under your old account's random id, so a new account can't get
          around fair play. Nothing else stays.
        </li>
        <li>
          <strong>A match or Squads party you're in</strong> still shows your name to its players until it closes (a match at most{" "}
          {LOBBY_LIFE.lobbyResultsKeepMinutes} minutes after it ends), and records nothing for you.
        </li>
        <li>
          <strong>This device</strong> forgets you too, apart from an "under {AGE_GATE.minAge}" answer.
        </li>
        <li>
          <strong>Backups</strong> of our database are kept for up to 30 days, and after that what you deleted is gone from them too.
        </li>
      </ul>

      <h3>Changes</h3>
      <p>We'll update this page and its date. For a big change, we'll tell you in the game first.</p>

      <h3>Contact</h3>
      <p>
        <Mail />
      </p>
    </>
  );
}

export function Terms() {
  return (
    <>
      <h3>The basics</h3>
      <p>
        These terms are between you and HunChess LLC ("we"), who run HunChess. By playing, you agree to them, so if you
        don't agree, please don't play. How we handle your data is in the <a href="#hb-privacy">privacy policy</a>.
      </p>

      <h3>Who can play</h3>
      <p>
        Anyone can play as a guest. To make an account, you must be {AGE_GATE.minAge} or older, or the minimum age where you live
        if it's higher, and each person may have one account. Under {AGE_GATE.minAge}, you play as a guest with the default name
        and icon.
      </p>

      <h3>Your account</h3>
      <ul>
        <li>Guests play solo. To play online, sign in with Google or with a code we email you.</li>
        <li>Keep your sign-in to yourself. You're responsible for what's played on your account.</li>
        <li>You can stop playing at any time, and delete your account in Settings.</li>
      </ul>

      <h3>Fair play</h3>
      <ul>
        <li>
          Don't let engines, bots, other devices or other people help pick your moves in online matches. Our testers' practice mode
          is allowed, because it's marked and never counts toward a ranking.
        </li>
        <li>No second accounts to get around a ban, and no arranging results with other players.</li>
        <li>Don't exploit bugs. Report them.</li>
        <li>
          We check online moves for engine help, and an account under review is held off the rankings. A banned account can't sign
          in or play at all. Borderline cases go to a person, and you can appeal a ban at <Mail />.
        </li>
      </ul>

      <h3>Conduct and chat</h3>
      <ul>
        <li>Don't use chat to harass anyone or to spam.</li>
        <li>
          No slurs, hate, swearing, links or contact details in any chat. The filter refuses them, and a moderator can take a message
          down. To report a town square message, tap it; to report a player, tap their name.
        </li>
        <li>Don't attack, overload or scrape the game, and don't play with bots or scripts.</li>
        <li>
          We can turn off your chat for a while or for good, reset your name and icon, or suspend or remove an account that breaks
          these terms.
        </li>
      </ul>

      <h3>Virtual items</h3>
      <ul>
        <li>Crates, coins, items, God King effects and chat packs are cosmetic and never change how a match is played or scored.</li>
        <li>They have no cash value and can't be sold, traded or exchanged for money, in the game or outside it.</li>
        <li>You get a license to use them in the game, not ownership. They go when your account is deleted.</li>
        <li>Every crate's odds are in <a href="#hb-crates">Crates and items</a>, above, and our server opens every crate.</li>
        <li>Today items are earned or free and never bought with real money. If that changes, these terms will cover purchases first.</li>
        <li>We may change or retire items, and items, coins and stats from the testing period may be reset at launch.</li>
      </ul>

      <h3>Names and drawn icons</h3>
      <ul>
        <li>
          Don't put personal information in them, yours or anyone's, such as full real names, phone numbers, addresses, emails or
          social media handles.
        </li>
        <li>Nothing offensive, hateful, sexual or harassing, and no slurs or hate in names.</li>
        <li>Don't use anyone else's trademarks, logos, characters or art.</li>
        <li>Don't pretend to be someone else, such as another player, a famous person or us.</li>
        <li>
          Your drawings are yours. You give us a free, worldwide license to store your name and icon and show them in the game for
          as long as they're on your account.
        </li>
        <li>
          We can rename you or reset your icon if they break these rules. To report one, tap the player's name and choose "{OFFENSIVE}".
        </li>
      </ul>

      {/* (The copyright page folded into one line, Eric, Dec 1: "is somebody using your likeness or your work, send us an email". The
          designated agent stays named: a DMCA agent's contact must be on the site.) */}
      <h3 id="hb-copyright">Copyright</h3>
      <p>
        Is someone using your likeness or your work? Email <Mail /> (our copyright agent: HunChess LLC, Attn: Copyright Agent,{" "}
        <Blank>postal address</Blank>). We take down what infringes, and we close the accounts of repeat infringers.
      </p>

      <h3>The game can change</h3>
      <p>
        HunChess is free and still growing. We may change its rules, modes, ratings and features, reset ratings or stats, or pause or
        end the game. For a big change, we'll tell you in the game first when we can.
      </p>

      <h3>Not affiliated</h3>
      <p>
        HunChess isn't affiliated with or endorsed by FIDE, Chess.com, Lichess, or any other real person or organization. Its
        characters are fictional.
      </p>

      <h3>Open-source parts</h3>
      <p>
        Stockfish (GPL-3.0) and Maia-3 (AGPL-3.0) run in your browser as separate programs under their own licenses, linked in
        <a href="#hb-credits">Credits and licenses</a>, below.
        Nothing here limits your rights under those licenses.
      </p>

      <h3>No warranty, limited liability</h3>
      <p>
        HunChess is provided as it is, without warranties. As far as the law allows, we aren't liable for indirect losses, for lost
        stats or items, or for what other players do, and our total liability is limited to the greater of $100 or what you paid us in the 12 months before the claim. Nothing here takes
        away rights you have as a consumer where you live.
      </p>

      <h3>Ending</h3>
      <p>
        You can stop at any time. We can suspend or end your access if you break these terms, and we'll tell you why unless the law
        or someone's safety stops us.
      </p>

      <h3>Changes to these terms</h3>
      <p>We'll post changes here with a new date, and tell you in the game for big ones. Playing after a change means you accept it.</p>

      <h3>Governing law</h3>
      <p>
        The law of Illinois governs these terms, and disputes go to the state or federal courts in Illinois,
        except where your own consumer law says otherwise.
      </p>

      <h3>Contact</h3>
      <p>
        <Mail />
      </p>
    </>
  );
}
