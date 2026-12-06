/**
 * A player's country flag in 1 v 1 (Eric, Dec 5: "turned on by default, but then they can turn it off ... the only place it shows up
 * should be 1v1"; docs/decisions/2026-12-06-country-flags.md). The account keeps a country (users.country: first the one it connected
 * from, then its own pick) and whether to show it (users.flag_off). The flag is the emoji's two regional-indicator letters.
 */

/**
 * The countries a player may pick: ISO 3166-1's two-letter codes, and XK (Kosovo, which Cloudflare reports and every emoji set draws).
 * Anything else Cloudflare reports (XX: unknown, T1: Tor) is no country: nothing is saved and no flag shows.
 */
export const COUNTRY_CODES: readonly string[] = (
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ " +
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR " +
  "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT " +
  "MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW " +
  "SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ " +
  "UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW"
).split(" ");

const KNOWN = new Set(COUNTRY_CODES);

/** A country to save or show: one of COUNTRY_CODES (two capital letters), or null. */
export const cleanCountry = (v: unknown): string | null => (typeof v === "string" && KNOWN.has(v) ? v : null);

/** A country's flag emoji: its two letters as regional indicators ("US" → 🇺🇸). */
export const flagEmoji = (code: string): string => String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));

/** The flag a player shows in 1 v 1: their country unless they turned it off (users.flag_off = 1), or none. */
export const shownFlag = (country: string | null | undefined, flagOff: number | null | undefined): string | null => (flagOff === 1 ? null : cleanCountry(country));
