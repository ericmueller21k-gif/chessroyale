import type { ComponentChildren } from "preact";
import { CHAT_MOD, FAIRPLAY, FRIENDS, GUEST, LEAVES, OPS, PASSWORD, PAYMENTS, PLAYER_AGE, RANKED_1V1, SHOP, SIGN_IN, SUPPORT_EMAIL, TRADES, TUTORIAL, WELCOME_GIFT, XP, dollars } from "@chessroyale/core";
import { countryNames, exceptRegions } from "../handbook/content.ts";

/**
 * The privacy policy, the terms of service and Contact, the HunChess Handbook's last sections (screens/Handbook.tsx; /privacy, /terms and
 * /contact open the Handbook at them, /copyright at the terms' copyright line: Eric, Dec 1; the terms' Buying coins and Contact came with
 * payments PR 11, Dec 2: docs/decisions/2026-12-02-payments-public-pages.md): drafts written from what
 * the code does; the legal calls are ours (Eric, Nov 30: no lawyer needed; docs/decisions/2026-11-30-legal-calls.md). Plain words, short
 * sections. Numbers that live in settings.ts are read from there; the cookie lifetimes are the server's (api.ts,
 * accounts.ts). A PR that changes what the game stores changes these words too.
 */

/** The contact address (core's SUPPORT_EMAIL, the ban screen's too): a placeholder until Eric sets up its forwarding (ROADMAP.md, "Needs Eric"). */
export const CONTACT = SUPPORT_EMAIL;
/** (The day TUTORIAL.live turns on, this becomes that day's date: the tutorials' sentence, below, shows from then. Until then only admins have their rows.) */
export const UPDATED = "December 25, 2026";

/** How long a sale's record is kept after its account is deleted, in years from the sale (tax records; PAYMENTS.salesKeepYears, erased by the server since Dec 3). */
export const SALES_KEEP_YEARS = PAYMENTS.salesKeepYears;

/** The report sheet's reason for a name or icon. */
/** Whether players can get a champion: bought in the Shop, or free in the Welcome Champion Capsule. */
const CHAMPIONS_GIVEN = SHOP.champions.roll.length + WELCOME_GIFT.championCapsule.length > 0;
const OFFENSIVE = FAIRPLAY.reports.reasons.find((r) => r.startsWith("Offensive")) ?? "Offensive name or icon";

/** Words still to be decided, in brackets so nobody takes them for final. */
const Blank = ({ children }: { children: ComponentChildren }) => <span class="legal-blank">[{children}]</span>;

const Mail = () => <a href={`mailto:${CONTACT}`}>{CONTACT}</a>;

/** The age for an account, and Quebec's (PLAYER_AGE, the one table the sign-up and the coin shop read). */
const AGE = `${PLAYER_AGE.min} or older (${PLAYER_AGE.byRegion["CA-QC"]} in Quebec)`;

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
          <strong>Who runs HunChess:</strong> HunChess LLC (decided Nov 30); still its postal address, a P.O. box, for the privacy
          policy (Eric). Contact gives only the email address: no postal address or phone before launch (Eric, Dec 2).
        </li>
        <li>
          <strong>The contact address:</strong> {CONTACT}, one address for everything (Eric, Oct 17). It has to reach a real
          inbox before launch: Cloudflare Email Routing, with a catch-all so replies to login@ and fairplay@ arrive too (Eric).
        </li>
        <li>
          <strong>Minimum age:</strong> {PLAYER_AGE.min} everywhere and {PLAYER_AGE.byRegion["CA-QC"]} in Quebec, said under the sign-up's Play (decided Dec 24). A
          birth month and year are asked only at the first purchase; an answer under the age closes the account, and it's deleted{" "}
          {PLAYER_AGE.closedDays} days later. The EU's higher ages (up to 16) are for data used on consent; ours is used to run the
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
          <strong>Real-money purchases:</strong> none sold yet. Buying coins, the refund policy, prices and Contact are written (Dec 2).
          Before purchases open: Stripe's email receipts on. No French pages for Quebec before launch (Eric, Dec 2).
        </li>
        <li>
          <strong>EU and UK players:</strong> the legal bases are below ("Why we're allowed to"); transfers under the Standard
          Contractual Clauses. No EU or UK representative and no UK Online Safety Act assessment while HunChess isn't offered or
          marketed there (decided Nov 30; looked at again before it is).
        </li>
        <li>
          <strong>How long fair-play records are kept:</strong> as each item below says; a ban's record, with its hashed email or
          Google id, as long as the ban stands, even after the account is deleted, so it can't be dodged (decided Nov 30). An account
          deleted while in review or pooled keeps its hashed identities and browser identifiers until a person decides it, or{" "}
          {FAIRPLAY.deletedKeepDays} days at most (decided Dec 2).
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
        <li>Guests play without an account, so we never get their email, and nothing they play is stored on our servers.</li>
        <li>
          We email you to sign you in, about your account's security and about any fair-play decision on your account. Anything else we
          send only if you turn it on in Settings: news about your account, fair play and game updates, and news about events, sponsors
          and offers. Both start off, and every one of those emails has a link to stop them. We never share or sell your email address, and
          sponsors' offers come from us.
        </li>
        <li>You can download your data or delete your account at any time in Settings.</li>
      </ul>

      <h3>What we keep, why, and for how long</h3>
      <Item
        title="Your account"
        what={
          <p>
            Your account id, username, icon and when you joined, and when you changed your username. If you change it, we keep the old one too, so
            nobody else can take it. Your email address, if you gave one. We keep one you typed when you signed up even before you confirm it, so you can get back in with it if you forget
            your password. Until you confirm it, we send it nothing but codes. Your Google account id if you use Google, and which emails you agreed to. If you have a password, we keep only a scrambled
            form of it (a salted hash, sealed with a key that isn't in the database) and when you set it. We can't read your password. We
            don't ask your age or birthday to make an account, and we never take your name from Google or your email.
          </p>
        }
        why="to run your account on every device you sign in on."
        kept={`until you delete your account. An older guest account, one never signed in to, is deleted the same way once it goes ${GUEST.idleDays} days without being used.`}
      />
      <Item
        title="Your country"
        what={
          <p>
            The country you were connecting from when we first saw your account, as Cloudflare reports it, or the one you pick in
            Settings. Its flag shows after your name in 1 v 1 games, and you can turn it off with Show my flag in Settings.
          </p>
        }
        why="to show your flag in 1 v 1 games."
        kept="until you delete your account."
      />
      <Item
        title="Signing in"
        what={<p>A sign-in cookie for each device, the codes we email you, how many wrong passwords were tried in the last hour, and how many wrong usernames were typed for your email in a day. While you sign in, the email or Google id you just proved is yours.</p>}
        why="to sign you in and to stop abuse."
        kept="a sign-in for a year or until you sign out on that device; a code for about an hour, or a day after a wrong code is tried for your address; the count of wrong passwords for about an hour, and of wrong usernames for about a day; an email or Google id you just proved for up to 25 minutes."
      />
      <Item
        title="Online status"
        what={<p>When you were last online. Whether you're in a match is never stored.</p>}
        why={'the online count, and "Online now" or "last seen" on your profile and for your friends.'}
        kept="only the latest time."
      />
      <Item
        title="Matches, ratings and ranks"
        what={
          <p>
            Each match's mode and result, your placement, scores and stats, and the date. Your ratings, your 1 v 1, 50 v 50 and Squads
            ranks and records, and hidden ratings that match you with players near your strength. The moves of each ranked 1 v 1 game, and
            each time you left a ranked game early. When an opponent is banned for cheating and we give you back the rank points you lost
            to them, we keep when it happened, the mode and how many points (never who it was). For the Weekly Cup, we keep when you
            signed up and checked in, your games, points and place, and any prize. Games against a bot, and games called off before the
            first moves, aren't kept.
          </p>
        }
        why="your profile, ratings and ranks, fair matchmaking, the cost of leaving early, giving back points lost to cheaters, and balancing the game."
        kept={
          <>
            with your account. A ranked 1 v 1 game's moves and think times usually {RANKED_1V1.gamesKeepDays} days, and longer only while
            a fair-play review or a ban appeal of a player in it is open. The rest of the game's record (who played it, when, how it ended,
            the rank points it moved and the hidden ratings it started from) stays with your account, so we can give back points you lost
            to a player we ban later. Each time you left early, {LEAVES.keepDays} days. If you delete your account, your ranks go and your
            results stay without your name (below).
          </>
        }
      />
      <Item
        title="Your locker and rewards"
        what={<p>Your items,{CHAMPIONS_GIVEN ? " champions," : ""} coins, crates, keys, boss tokens, XP, quests and quick-chat picks, and a record of each change to them. The bosses you've unlocked for Boss Battle, and when.{TUTORIAL.live && " The tutorials you've started and finished, and when."}</p>}
        why="so what you own and earn is yours on every device, each reward counts once, and every coin and item can be accounted for."
        kept="until you use them or delete your account, but a boss token's record for 30 days, a daily quest until the day after it's finished and the weekly one until the week ends. After you delete your account, the record of changes stays without it."
      />
      <Item
        title="Purchases"
        what={
          <p>
            If you buy coins: each purchase, with its pack, price and tax, when you bought it, its order number, how many of its coins
            you haven't spent, and whether it was refunded or charged back. Stripe's reference for the payment and your card's country,
            never your card number. Each refund and chargeback, the note you wrote with a refund, and the items you returned. Which age
            group you're in for buying (under {PAYMENTS.buyers.minAge}, {PAYMENTS.buyers.minAge} or {PAYMENTS.buyers.adultAge - 1}, or{" "}
            {PAYMENTS.buyers.adultAge} or older) and when you told us, never your birth date. How many refunds and chargebacks you've had,
            whether buying is paused on your account or the account is closed, how often you tapped Buy while it was paused, and
            whether you hid the coin screen's heads-up.
          </p>
        }
        why="to sell you coins and refund them, keep to the monthly limit for players under 18, stop refunds and chargebacks from being abused, and keep the sales records tax law asks for."
        kept={
          <>
            with your account. If you delete it, your purchases and refunds stay as sales records for {SALES_KEEP_YEARS} years from each sale, under
            one shared "deleted" account, with only the day and without your note, and with Stripe's reference so a late refund or
            chargeback can still be handled. A refund that's still on its way to you keeps its exact time until it's sent. If your account is closed after a second chargeback, everything is kept for{" "}
            {PAYMENTS.closed.keepDays} days in case it was a mistake, then deleted the way Delete account deletes it. From the closing
            until {PAYMENTS.closed.barYears} years after that deletion, we keep a hash of its email address and Google account id. A hash can't be turned back into the
            address, and we use it only to stop a new account made with either from buying coins after those chargebacks. If you delete
            an account that has had refunds or chargebacks, where buying is paused, or whose coin balance is below zero, we keep those counts,
            when the pause ends and that balance for{" "}
            {PAYMENTS.closed.barYears} years under the same kind of hash, so a new account made with that email address or Google account
            carries them on.
          </>
        }
      />
      <Item
        title="The Battle Tower"
        what={<p>Your climbs and whether each one is a solo or a squad climb, your best solo and squad floors, and whether you turned off the heads-up about squad climbs. A party's climb names the players who climbed it with you. Your tickets and each time you earned or spent them, the item you carry, and how many floors the seal's shop has changed its items for.</p>}
        why="so you can carry on a climb on any device and keep what you've earned."
        kept="a climb until you start your next one, and the rest until you delete your account, which also takes your name off other players' copies of a party's climb."
      />
      <Item
        title="The Holiday Dungeon"
        what={
          <p>
            When each match you start against Santa or the Abominable Snowman began and ended. If the prize for a win (the Claus Crate or the
            golden present) waits for a person to check the match, we keep which match it was, when, and what they decided. When you're signed
            in, we also keep your run through the maze so it follows you to another device: where you stand, the minions you've beaten, your
            tokens and extra lives, the presents you've opened, the pieces you've picked up, the part of the map you've seen and the way you've
            walked.
          </p>
        }
        why="to limit how many of these matches you can play in a day, because our server plays the boss's side of each one, to give each prize only for a fair win, and so you can carry on with your run on any device."
        kept="each match for about a day, and a prize's check and your maze run until you delete your account."
      />
      <Item
        title="Chat"
        what={
          <p>
            Your chat messages and your name, whether your chat is on, and moderators' decisions about your chat or your name. Messages
            and names the filter refuses aren't kept. Players you mute are kept on your device only.
          </p>
        }
        why="to pass your messages to other players, and to act when a name, an icon or a message breaks the rules."
        kept={
          <>
            match chat is gone shortly after the match ends. The global chat keeps only recent messages, and town square messages aren't
            stored. If someone reports your chat, the report keeps your recent messages and when you sent them for{" "}
            {CHAT_MOD.keepDecisionsDays} days, so a moderator can read them. A moderator's decision: {CHAT_MOD.keepDecisionsDays} days
            after it ends.
          </>
        }
      />
      <Item
        title="Friends"
        what={<p>Your friends, friend requests, blocks, game invites and your friend settings.</p>}
        why="so you can add friends, invite players to your games, and keep away from players you block."
        kept={`friends and blocks until you remove them or delete your account; a request until it's answered, or ${FRIENDS.requestDays} days; an invite ${FRIENDS.inviteMinutes} minutes.`}
      />
      <Item
        title="Trades"
        what={
          <p>
            The trades you make with friends: who with, what each of you gave, and when. Also each time you confirmed by an emailed code to
            keep trading: when, for which trade, and how many items you had received that week.
          </p>
        }
        why="to move the items between your lockers, to check that it's you trading, and to look into a trade made from an account someone else got into."
        kept={`an open trade until it's finished, canceled, or left unchanged for ${TRADES.openHours / 24} days; a finished trade's record and each confirmation for ${TRADES.keepDays} days.`}
      />
      <Item
        title="Fair play"
        what={
          <p>
            Each online match's moves and how they compare with strong play, a fair-play score, and the same for your boss battles.
            For ranked 1 v 1, how your moves compare with the way players at your level usually play, and your hidden rating over
            your recent games. How many times you switched away from the game while it was your move. Reports you make and reports about you, our decisions about your account, and any appeal. A random identifier stored in
            your browser, with the accounts that played online with it. If you're banned, or while we look into your account, a
            fingerprint of your email or Google id, so a new account made with it can't be used to get around our decision.
          </p>
        }
        why="to keep matches, boss battles and the Battle Tower fair. A report or a flag never bans anyone by itself, and borderline cases go to a person."
        kept={
          <>
            your moves for {FAIRPLAY.evidenceDaysUnflagged} days, or {FAIRPLAY.evidenceDays} days if you were reported or flagged,
            and longer only while a review of your account is open. Boss battles for {FAIRPLAY.bosses.keepDays} days, and longer only
            while a flag on them stands. When we delete a ranked 1 v 1 game's moves, we keep a small part of its fair-play check for up to{" "}
            {FAIRPLAY.duel.slow.days} days after the game. It's a set of numbers from the check, and it doesn't include the
            moves. The rest until you delete your account, unless fair play has acted on it (below).
          </>
        }
      />
      <Item
        title="Engine checks"
        what={
          <p>
            In online matches, players' browsers score the positions with the Stockfish engine, and some positions go to our engine
            server. Your device gets positions and picks, never names. We also count how often your account asks our engine server to
            check a solo game.
          </p>
        }
        why="fair, fast scoring without running servers we don't need, and so no one can use up the engine server."
        kept="what we learn about your device only while the match runs; the count until the day ends."
      />
      <Item
        title="Beta testing"
        what={
          <p>
            If we add you as a beta tester: your email address, even before you have an account, a short note about you, when we added
            you and when you joined, and the coins we give you.
          </p>
        }
        why="to give you your starting coins, to know who's testing the game, and to let you try parts of it that aren't open to everyone yet."
        kept="until we remove you from the testers or you delete your account. If you were given the coins, we keep a hash of your email address for as long as we run the game, so they're only given once. The record of the coins is kept as Your locker and rewards says above."
      />
      <Item
        title="Bug reports and feedback"
        what={
          <p>
            When something goes wrong, details of the error and your device and browser, and your account id if you're signed in,
            never what you typed. A bug report or feedback adds the note you write. We never keep your IP address.
          </p>
        }
        why="to find and fix bugs, and to hear what you think."
        kept={`${OPS.store.keepDays} days.`}
      />

      <h3>What other players see</h3>
      <p>
        Your profile shows your name, icon, the items you wear, when you joined, when you were last online (unless you hide it in
        Settings), your ratings, ranks, stats and recent matches, and whether you're banned. Your hidden ratings are never shown. Your
        friends also see whether you're online or in a match, unless you hide it. Nobody sees your email, how you sign in or whom
        you've blocked. In matches and chat, players see your name, icon, look, rating and picks, and in 1 v 1 your country's flag unless you
        turn it off. In a Weekly Cup, anyone can see who
        entered, the standings, the games and who won the prizes.
      </p>

      <h3>Why we're allowed to</h3>
      <p>
        For EU and UK players, the legal bases are these. Running the game and your account is needed to provide what you asked for.
        Keeping matches fair, stopping cheating and ban dodging, testing the game, fixing bugs, keeping the servers safe and showing your country's flag in
        1 v 1 games are our legitimate interests, and every player's; they never override your rights, and you can object (below). We also keep what the law requires. Nothing
        is based on consent, because there are no ads, no ad tracking and no analytics services.
      </p>

      <h3>Cookies and storage on your device</h3>
      <p>
        We only store what the game needs to work. The one exception is hc_guest, a cookie that helps us count how many guests sign up, and we
        don't set it in the EU, the EEA, the UK, Switzerland or France's overseas territories. There's nothing to accept, and none of it comes from other companies.
      </p>
      <ul>
        <li>
          <strong>hc_session</strong> keeps you signed in, for a year.
        </li>
        <li>
          <strong>hc_device</strong> is fair play's random identifier, for 400 days.
        </li>
        <li>
          <strong>hc_banned</strong> is set only if a banned account was used on this device. While the ban stands, no account can
          sign in on it. It lasts 400 days, or until the ban is lifted.
        </li>
        <li>
          <strong>hc_oauth</strong> and <strong>hc_next</strong> exist only during "Continue with Google", for 10 minutes.
        </li>
        <li>
          <strong>hc_known</strong> shows that you've signed in with your password on this browser before, so someone else's wrong guesses
          can't lock you out of it. It lasts 400 days.
        </li>
        <li>
          <strong>hc_claim</strong> is set when you prove an email that an account gave but never confirmed, while we ask for that account's
          username. It lasts {SIGN_IN.claimMinutes} minutes, or until you sign in.
        </li>
        <li>
          <strong>hc_support</strong> holds the code we show you when you sign in to a closed account, for {PASSWORD.supportCode.showMinutes} minutes.
        </li>
        <li>
          <strong>hc_young</strong> is set when an account is closed because its player is too young for one. No new account can be made on
          that browser for a day. It holds only the age for an account, never yours.
        </li>
        <li>
          <strong>hc_guest</strong> says only that this browser chose to play as a guest. It lasts {GUEST.markDays} days, or until you sign
          in. If you make an account while it's there, we add one to a daily count of guests who signed up, and that count doesn't say who you
          are.
        </li>
        <li>
          <strong>Local storage</strong> keeps your settings and the game you're in so you can come back to it. The app's own files are also kept so it opens quickly.
        </li>
      </ul>

      <h3>Who else handles your data</h3>
      <ul>
        <li>
          <strong>Cloudflare</strong> hosts the game and stores everything above, in the United States and other countries. Like any
          web host, it sees your IP address to deliver the game. We use your IP address only for a moment, to limit abuse, and never
          store it. When you make an account or ask for a sign-in code, Cloudflare may also check that you're a person (Turnstile). That check looks at
          your browser and your IP address, and Cloudflare uses what it sees only to run the check.
        </li>
        <li>
          <strong>Google</strong>, only if you choose "Continue with Google", tells us your account id and verified email.
        </li>
        <li>
          <strong>Resend</strong> sends our emails, so it gets your email address and the message.
        </li>
        <li>
          <strong>Stripe</strong> takes payments for coins on its own page, once purchases open. It gets your card details and what
          else you enter there, and tells us whether the payment went through, the tax and your card's country.
        </li>
      </ul>
      <p>
        We share data only when the law requires it, and never sell it or share it for advertising. For EU and UK players, your data
        goes to the United States under the European Commission's Standard Contractual Clauses (with the UK's addendum for UK players).
      </p>

      <h3>Children</h3>
      <p>
        HunChess is a game for a general audience and isn't directed to children under {PLAYER_AGE.min}. You must be {AGE} to have an
        account. If you're younger, you can play as a guest, with the default name and icon and nothing you type sent to us.
      </p>
      <p>
        If we learn that an account's player is younger than that, we close it at once. Nobody can sign in to it or see it, and we use
        what's in it for nothing. We delete it {PLAYER_AGE.closedDays} days later, the way Delete account does. Those days are there only
        so that a wrong birthday can be put right: email <Mail /> before they're over and we'll look at it with you. Parents can email the
        same address at any time, and we'll delete the account sooner if they ask.
      </p>

      <h3>Your rights</h3>
      <ul>
        <li>
          <strong>See it or get a copy:</strong> Settings → Download my data gives you a file of everything we keep about your account,
          except fair play's detection records, the reasons behind moderators' decisions and our beta testing records; email <Mail /> for those, and a person
          answers. A chat report you made is in it without the other player's words.
        </li>
        <li>
          <strong>Correct it:</strong> change your icon at any time and your username once in your profile, or email us.
        </li>
        <li>
          <strong>Delete it:</strong> Settings → Delete account (below), or email <Mail />.
        </li>
        <li>
          <strong>If your account is closed or banned,</strong> you can't sign in to Settings, so email <Mail /> from the account's email
          address to get a copy of its data or to delete it, and a person answers. If your account has no email, send us your username. A
          closed account shows you a code when you sign in, so send that too. Never send us your password. We may ask you something else about the account before we send its data.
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
          <strong>We delete</strong> everything above that's about you, from your account and sign-ins (you're signed out everywhere)
          to your items, ranks, friends, chat messages, reports and fair play's records, apart from what's below.
        </li>
        <li>
          <strong>We keep, without you,</strong> your match results under one shared "deleted" account, with only the day and no name,
          so the game's numbers stay right, and your ranked 1 v 1 games, so your opponents' games stay whole. Your rank points and hidden
          rating in each of those games go when its moves do. The record of
          changes to coins and items stays, naming nobody, and so do the records of your trades, for the friends you traded with. A match you're in shows your name to its players until it closes. Your purchases and refunds stay as sales records, as Purchases says above.
          If we gave you coins as a beta tester, a hash of your email address stays, as Beta testing says above.
        </li>
        <li>
          <strong>If fair play has acted on your account</strong> (it's banned, or we're looking into it), its record, the fingerprint of your
          email or Google id and the browser identifiers stay, so a new account can't get around it. If it's banned, they stay as long
          as the ban does. If we were still looking into it, the fingerprint and the browser identifiers are deleted when we decide, or{" "}
          {FAIRPLAY.deletedKeepDays} days after you deleted your account if that comes first.
        </li>
        <li>
          <strong>If we close your account after a second chargeback,</strong> we keep its data for {PAYMENTS.closed.keepDays} days in case it's
          reopened, and then delete it the same way. Until then, other players see it as a deleted account. Children, above, says what we do
          when a player is too young for an account.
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
        Anyone can play as a guest. To make an account, you must be {AGE}, or the minimum age where you live if it's higher, and
        each person may have one account. If you're younger, you can play as a guest with the default name and icon. We close an account
        whose player is too young for one, and delete it {PLAYER_AGE.closedDays} days later.
      </p>

      <h3>Your account</h3>
      <ul>
        <li>
          Guests can try the first few bosses on their own device for {GUEST.trialMinutes} minutes. To keep playing, and for everything
          else, make an account with a username and a password, or with Google. An email address is optional, but ranked 1 v 1 needs one you've confirmed.
        </li>
        <li>Your username must follow the chat rules, and you can change it once.</li>
        <li>
          Pick a password of {PASSWORD.min} or more characters that you don't use anywhere else, and keep it to yourself. You're responsible for
          what's played on your account.
        </li>
        <li>You can stop playing at any time, and delete your account in Settings.</li>
      </ul>

      <h3>Fair play</h3>
      <ul>
        <li>
          Don't let engines, bots, other devices or other people help pick your moves in online matches. Our testers' practice mode
          is allowed, because it's marked and never counts toward a ranking.
        </li>
        <li>The ranked 1 v 1 queue includes computer practice players we run. They can move your rank like any opponent, and they appear on the ladder.</li>
        <li>No second accounts to get around a ban, and no arranging results with other players.</li>
        <li>Don't exploit bugs. Report them.</li>
        <li>
          We check online moves for engine help, and an account under review is held off the rankings. While we look into an account,
          matchmaking may pair it with other players we suspect of cheating. A banned account can't sign in or play at all. Borderline
          cases go to a person, and you can appeal a ban at <Mail />.
        </li>
      </ul>

      <h3>Conduct and chat</h3>
      <ul>
        <li>Don't use chat to harass anyone or to spam.</li>
        <li>
          No slurs, hate, swearing, links or contact details in any chat. The filter refuses them, and a moderator can take a message
          down. To report a town square message, tap it. To report a player, or something they typed in another chat, tap their name and
          use Report on their profile.
        </li>
        <li>Don't attack, overload or scrape the game, and don't use bots or scripts to play.</li>
        <li>
          We can turn off your chat for a while or for good, reset your name and icon, or suspend or remove an account that breaks
          these terms.
        </li>
      </ul>

      <h3>Virtual items</h3>
      <ul>
        <li>
          Crates, coins, items,{CHAMPIONS_GIVEN ? " champions," : ""} God King effects and chat packs are cosmetic and never change how a match is
          played or scored.
        </li>
        {/* (Friend trades, Dec 16: once trading is open to players (TRADES.enabled), items move between friends, and a deal made outside
            the game is the players' own. Selling them for money isn't allowed (Eric, Dec 25). Until then, the line before it.
            docs/decisions/2026-12-16-friend-trades.md, 2026-12-25-no-selling-items.md.) */}
        {TRADES.enabled ? (
          <>
            <li>They have no cash value. We never buy them back, sell them for money or pay anything out for them.</li>
            <li>
              You can trade items from your locker with your friends, or give them as gifts, as <a href="#hb-trades">Trades</a> says.
              Trades are final, and we can't undo one.
            </li>
            <li>
              After you receive {TRADES.checkEvery} items in trades and gifts in {TRADES.checkDays} days, we email you a code to enter before
              you can receive more.
            </li>
            <li>
              Selling items for real money isn't allowed. Anything you agree to outside HunChess is between you and the other player. We
              aren't part of it, we can't see it, and we can't refund or reverse it.
            </li>
            <li>
              If someone got into your account and traded your items away, email us. We look into it, and we can put the items back and
              ban the account that took them.
            </li>
          </>
        ) : (
          <li>They have no cash value and can't be sold, traded or exchanged for money, in the game or outside it.</li>
        )}
        <li>You get a license to use them in the game, not ownership. They go when your account is deleted.</li>
        <li>
          {CHAMPIONS_GIVEN ? "Every crate's odds and a random champion's" : "Every crate's odds"} are in <a href="#hb-crates">Crates and items</a>, above, and our
          server {CHAMPIONS_GIVEN ? "rolls every one" : "opens every crate"}.
        </li>
        <li>
          Only coins can be bought with real money, as <a href="#hb-buying">Buying coins</a> below says. Everything else is earned by
          playing or bought with coins. {SHOP.champions.roll.length ? "Crates, crate keys and random champions" : "Crates and crate keys"} are
          sold for coins in the Shop, except in Belgium.
        </li>
        <li>We may change or retire items, and items, coins and stats from the testing period may be reset at launch.</li>
      </ul>

      {/* (Payments PR 11, Dec 2: who may buy, the pause, chargebacks and closing, word for word with the code: core's buyAnswer,
          purchases.ts chargeback and closedSignIn. docs/decisions/2026-12-02-payments-public-pages.md.) */}
      <h3 id="hb-buying">Buying coins</h3>
      <ul>
        <li>
          Coins you buy are the same as coins you earn, with no cash value. Their prices are in{" "}
          <a href="#hb-prices">Coins and prices</a>, and the <a href="#hb-refunds">refund policy</a> is part of these terms.
        </li>
        <li>
          To buy coins, you must be signed in, {PAYMENTS.buyers.minAge} or older, and in {countryNames(PAYMENTS.buyers.countries)}
          {exceptRegions(PAYMENTS.buyers.notIn, PAYMENTS.buyers.countries)}. If
          you're {PAYMENTS.buyers.minAge} or {PAYMENTS.buyers.adultAge - 1}, you can spend up to {dollars(PAYMENTS.buyers.minorCapCents)}{" "}
          before tax in each month, which starts at {XP.dayStartUtcHour}:00 UTC on the 1st. The first time you buy, we ask your birth month and year and keep only which of these
          groups you're in (if you're too young for an account, we close it), and we ask again every {PAYMENTS.buyers.askAgainMonths} months until you're {PAYMENTS.buyers.adultAge}.
        </li>
        <li>You can have one checkout open at a time. Stripe takes the payment, and we never see your card number.</li>
        <li>We may pause buying on an account without giving a reason, as the refund policy's pause does.</li>
        <li>
          Please ask us for a refund before going to your bank. It's quicker, and every chargeback costs us a fee. We never contest a
          chargeback. Its coins come off your balance, even ones you've spent, so your balance can go below zero, and the coins you earn
          pay that back before you can spend or buy coins again. After a first chargeback, the game shows you a message. A second closes the account.
        </li>
        <li>
          If you charged back because we didn't deliver your coins or didn't refund what we owed you, it doesn't count against you.
          Email <Mail /> and we'll reopen the account or lift the pause.
        </li>
        <li>Deleting your account and making a new one with the same email address or Google account doesn't start your refunds, chargebacks or a pause over. A coin balance below zero carries over to the new account too.</li>
        <li>
          An account closed after a second chargeback can't sign in, with a password, by email or with Google, and its coins and items can't be used. We keep its data for{" "}
          {PAYMENTS.closed.keepDays} days in case the closing was a mistake, then delete it the way Delete account does. From the
          closing until {PAYMENTS.closed.barYears} years after that, a new account made with the same email address or Google account can play but
          can't buy coins. Questions about a closed account go to <Mail />. If we close
          an account because its player is too young, Children in the <a href="#hb-privacy">privacy policy</a> says what happens.
        </li>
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

/**
 * Contact (payments PR 11, Dec 2): the one address, what to put in an email, and who we are. Email only (Eric, Dec 2: no postal address
 * or phone before launch; docs/decisions/2026-12-02-canada-later.md).
 */
export function Contact() {
  return (
    <>
      <p>
        Email <Mail /> about anything: a purchase, a refund, your account, a ban, your data or these pages. A person reads and answers
        every email.
      </p>
      <ul>
        <li>
          <strong>About a purchase,</strong> give its order number (it's in Purchases) and what went wrong.
        </li>
        <li>
          <strong>About your account,</strong> write from the email address you sign in with, or tell us you sign in with Google.
        </li>
        <li>
          <strong>Never send</strong> your card number or a sign-in code. We'll never ask for them.
        </li>
      </ul>
      <p>HunChess is run by HunChess LLC.</p>
    </>
  );
}
