import { PASSWORD } from "./settings.ts";

/**
 * Making an account (Eric, Dec 24: "I want it as easy as possible for players to sign up"): Google, or a username and a password with an
 * optional email. The words and the rules the app and the server share. docs/decisions/2026-12-24-sign-up.md.
 */

/** A password's length as people count it (an emoji is one). */
export const passwordLength = (p: string): number => [...p].length;

/** Why a password can't be one by its length, or null. (The commonest ones and the username itself: the server's, passwords.ts.) */
export function passwordLengthProblem(p: string): string | null {
  const n = passwordLength(p);
  if (n < PASSWORD.min) return SIGN_UP_LINES.short;
  return n > PASSWORD.max ? SIGN_UP_LINES.long : null;
}

export const SIGN_UP_LINES = {
  title: "Create your account",
  signInTitle: "Sign in",
  codeTitle: "Sign in with a code",
  username: "Username",
  /** The password's rule is the field's gray placeholder, gone at the first letter (Eric, Dec 24). */
  password: `Password (${PASSWORD.min} or more characters)`,
  email: "Email (optional)",
  emailWhy: "An email gets you back in if you forget your password.",
  have: "I already have an account",
  none: "Create an account",
  who: "Username or email",
  forgot: "Forgot your password?",
  codeHow: "We'll email you a code to sign in with.",
  usePassword: "Use my password",
  /** Under the ways in, before the Terms and the Privacy Policy's links. */
  age: (min: number) => `By playing, you're ${min} or older and agree to our`,
  short: `Your password needs ${PASSWORD.min} or more characters.`,
  long: `Your password can have at most ${PASSWORD.max} characters.`,
  common: "Too many people use that password. Pick another.",
  sameAsName: "Your password can't be your username.",
  noName: "Pick a username.",
  noPassword: "Enter your password.",
  noWho: "Enter your username or email.",
  taken: "That username is taken. Try another.",
  /** An "@" would read as an email where a player signs in. */
  noAt: "A username can't have an @ in it.",
  badEmail: "That doesn't look like an email address.",
  /** One answer for a wrong name and a wrong password: it never says whether an account exists. */
  wrong: "That username and password don't match.",
  /** Where the server has no key to keep passwords with (server passwords.ts). */
  off: "Usernames and passwords aren't working right now. Continue with Google or get a code by email.",
  noNow: "Enter the password you have now.",
  wrongNow: "That isn't the password you have now.",
  tooMany: "Too many wrong passwords. Try again in an hour, or get a code if your account has an email.",
  /** A password or an email is added to an account with no password only just after signing in (PASSWORD.freshMinutes). */
  signAgain: "Sign out and sign in again first, so we know it's you.",
  fromHere: "Too many tries from here. Wait a minute and try again.",
  /** An email typed at sign-up and never confirmed, now proven: the account's username is asked for, never shown (server typed-emails.ts). */
  claimTitle: "Get back in",
  claimHow: "An account was made with this email. Type its username to get back in. If you make a new account, this email moves to it.",
  claimNot: "Not your account?",
  claimNew: "Make a new account",
  claimEmpty: "Type the username.",
  claimWrong: "That isn't the username on an account made with this email.",
  claimCapped: "Too many wrong usernames today. Email support@hunchess.com, or make a new account.",
  claimOver: "That took too long. Sign in again.",
  pickTitle: "Pick your username",
  pickNote: "You can change it once later.",
  /** Before a password is set on an account whose name wouldn't sign it in (server names.ts opensByName). */
  pickFirst: "Pick a username to sign in with. Your name now can't be used for that.",
} as const;

/** The edit sheet's lines about the one name change an account has (Eric, Dec 24). */
export const NAME_CHANGE_LINES = {
  before: "You can change your name once.",
  used: "You've used your one name change.",
} as const;

/** The card that takes an email's code (components/ConfirmEmail.tsx). */
export const CONFIRM_EMAIL_LINES = {
  title: "Confirm your email",
  why: "A confirmed email gets you back in if you forget your password, and lets you play ranked 1 v 1.",
  sent: "We sent you a code. Enter it here.",
  has: "This account already has a confirmed email.",
  others: "Another HunChess account uses that email. Sign in with it to play there, or use a different email here.",
} as const;

/** The card that sets or changes a password (components/PasswordCard.tsx). */
export const PASSWORD_CARD_LINES = {
  set: "Set a password",
  change: "Set a new password",
  why: "You'll be signed out on your other devices.",
  now: "The password you have now",
  next: `New password (${PASSWORD.min} or more characters)`,
} as const;

/** Ranked 1 v 1 without a confirmed email (Eric, Dec 24): the greyed button's line and the server's refusal. */
export const RANKED_EMAIL_LINE = "Confirm your email to play ranked 1 v 1.";

/** Beside the code a closed or banned account's player sees after signing in (server support-code.ts). */
export const SUPPORT_CODE_LINE = "If you email us about it, send your username and this code, and never your password:";
