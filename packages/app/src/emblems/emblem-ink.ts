/**
 * Where each rank emblem's drawing starts and ends in its 48 rows (rank-emblems.png), so a medal can sit an exact distance from the board
 * (Eric, Dec 30: "everything around the board should look nice"). By division, 5 to 1: the wings, then the crown, make it taller.
 * test/captures.test.ts reads them off the sheet.
 */
type Ink = readonly [top: number, bottom: number];
const DIVISION: Record<string, Ink> = { "5": [8, 44], "4": [8, 44], "3": [8, 44], "2": [2, 44], "1": [0, 47] };
const RADIANT: Record<string, Ink> = { "5": [6, 46], "4": [6, 46], "3": [6, 46], "2": [2, 46], "1": [0, 47] };
const TOP: Ink = [2, 47];

export function emblemInk(id: string | null | undefined): Ink {
  if (!id) return [0, 48];
  const [tier, division] = id.split("-d");
  return division ? (tier === "radiant" ? RADIANT : DIVISION)[division]! : TOP;
}
