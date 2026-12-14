/**
 * Birdie's lines (Nov 23; docs/decisions/2026-11-23-birdie-rules.md): **placeholders for Eric**, short, in a young conductor's cheerful
 * voice (Eric's own mourning dove on his toy diesel, who loves his train and his timetable).
 *
 * - `entrance`: his hello as the battle begins; `power`: his train's warning, said as he signals; `powerHit`: his train's ride.
 * - `ultimate`: his fall, said as his ult's piece whistles, before he's knocked off his train (the cutscene says the rest).
 * - The rest are every boss's beats.
 */
import type { Beat } from "./boss-beats.ts";

export const BIRDIE_LINES: Partial<Record<Beat, readonly string[]>> = {
  entrance: ["All aboard! Next stop: checkmate!", "Tickets, please!", "Your seat is ready. Watch the platform."],
  move: ["Right on schedule.", "Choo choo!", "Next stop!"],
  capture: ["Coo!", "That one's off the line!", "Ticket punched!"],
  hurt: ["Hey! That was my car!", "Coo… ow.", "Ow! That was my favorite car!"],
  strike: ["Ticket punched!", "Fare collected!", "End of your ride!"],
  thinking: ["Checking the timetable…", "Hmm, which track…", "One moment, checking the signals…"],
  check: ["Check! Mind the gap!", "Check! Clear the tracks!", "Check! Please stand behind the line."],
  smug: ["Never late. Never.", "Coo coo!", "On time, every time. Coo!"],
  rattled: ["Oh no, oh no, delays!", "This isn't on the timetable!", "Who moved the switches?!"],
  power: ["Train coming! Clear the line!", "Mind the crossing!", "Stand clear of the tracks!", "Signal's green. Hop on board!"],
  powerHit: ["Full steam ahead!", "Toot toot!", "Right on the platform. Coo!"],
  ultimate: ["Hear that whistle? That's my train!", "Uh oh… is that my train?", "The express is coming through!", "Last call for the last train!"],
  victory: ["End of the line!", "Coo! Right on time!", "Thanks for riding! Coo!"],
  defeat: ["The last train's gone…", "Coo… out of steam.", "Ticket refund, please… coo."],
};

/**
 * His words in the dock when his train's warning is on a line with none of your pieces (Eric, Dec 13: "target rows where you don't even
 * have any pieces sometimes"): through your turn and as it rides, in place of "Move your knight!". The seed's pick (`pick` on the
 * warning and its event), the same on every device. Short enough to be whole in a phone's dock with his name ("Birdie: Bishop smashed!",
 * the longest of his dock lines, measured whole on Nov 24).
 */
export const BIRDIE_CLEAR_LINES: readonly string[] = ["Track's clear!", "All clear! Coo!", "Just passing!"];

/** The empty line's dock line for a pick (none: the first). */
export const birdieClearLine = (pick: number | undefined): string => BIRDIE_CLEAR_LINES[Math.abs(pick ?? 0) % BIRDIE_CLEAR_LINES.length]!;
