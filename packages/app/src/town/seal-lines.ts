/**
 * The seal's lines that depend on your climb (Dec 8; town/TowerShop.tsx): plain strings, so the e2e reads them too. His stocked shop's lines
 * are the room's (shops.ts `SHOPS.tower.aside.says`).
 */

/**
 * His line as a climb's start tickets are paid (Eric, Dec 7: "he says like, oh, it's your first time. Here's an extra 100 tickets to get you
 * started"; server tower.ts payStartTickets: your first visit once the climb has won a floor).
 */
export const sealStart = (n: number) => `First time at my counter this climb? Here are ${n} tickets to get you started.`;

/**
 * His line with no climb of yours open and no tower party (Eric, Dec 7: "it shouldn't be showing you anything in the shop ... He can just
 * say like, come back when you've started a run."): the page shows nothing else, his own exception to "nothing hidden".
 */
export const SEAL_CLOSED = "Come back once you've started a climb.";
