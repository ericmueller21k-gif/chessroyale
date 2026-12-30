/**
 * The board keeper's list (the town shop, Dec 12; the mockup Eric approved Nov 28): his card, in the middle of the room, a list of his
 * fifteen boards (core's BOARD_SKINS: the seven rank boards, the five basics, then since Dec 19 the three winter boards), each with its
 * colors, its name, a line and one button: its price to buy, "Put on" for one you own, "✓ On" (greyed) for the one on your boards. A rank
 * board you haven't reached is greyed with "Reach <Rank> to buy"; a winter board, until you've beaten Santa, greyed with "Complete the
 * Holiday Dungeon to unlock" (Eric, Dec 19); short of coins, greyed with how many more you need; a guest, greyed with "Make a free account
 * to buy". Your coins at its top right.
 *
 * Buying asks first ("Buy the Walnut board for 150 coins?"), then says it's yours, with Put on (Eric, Dec 12: "what it should look like
 * when you actually purchase"): both over the list, the list's size kept. A tap on a board's colors or name opens its preview over the
 * list: the Italian on a loop on the game's own board (BoardPreview.tsx, a chunk of its own, "Loading preview…" in its place while it
 * loads). The server checks everything again: its price, the rank, the win against Santa, the coins (accounts.ts buyItem).
 */
import { useEffect, useState } from "preact/hooks";
import { BOARD_SKINS, MYTHIC_BOARDS, boardFrame, boardItemId, canBuyBoard, type BoardSkin } from "@chessroyale/core";
import { account, beatSantaOf, boardOn, buyBoard, itemPrice, limitedGuest, onAccountChange, peakTierOf, putOnBoard } from "../account.ts";
import { useRedrawOn } from "../hooks.ts";
import { useMedia } from "../components/QuickChat.tsx";
import { OnTop } from "../back-steps.ts";
import { Coin } from "../components/Coin.tsx";
import { Fit } from "../components/Fit.tsx";
import { t } from "../i18n/index.ts";
import { chunk } from "../stale.ts";
import { MythicBorder } from "../board/MythicBorder.tsx";
import "./board-keeper.css";

/** Why a board isn't for sale to you yet (the server's own refusal is core's `reachLine`). */
const reach = (b: BoardSkin) => (b.unlock === "santa" ? t("town.unlockDungeon") : t("town.reachRank", { rank: b.rank! }));

/** What a board's row says and offers now. */
export interface BoardRow {
  board: BoardSkin;
  item: string;
  price: number;
  /** "buy", "on" (Put on), "worn" (✓ On), or greyed: "rank" (a rank not reached), "dungeon" (a winter board, Santa not beaten), "short", "guest". */
  state: "buy" | "on" | "worn" | "rank" | "dungeon" | "short" | "guest" | "earn";
  /** (MOCK-UP: a Mythic board, its label and its own row.) */
  mythic?: boolean;
  /** Why it's greyed; none otherwise: its name and its button say the rest (Dec 24). */
  line: string | null;
}
/**
 * Each board's row, from what the account holds (`coins`, `owned`, the board `worn`, the best rank ever `peak`, whether it has beaten Santa
 * `santa`, a `guest`).
 */
export function boardRows(a: { coins: number; owned: readonly string[]; worn: string | null; peak: string | null; santa: boolean; guest: boolean }): BoardRow[] {
  return BOARD_SKINS.map((board) => {
    const item = boardItemId(board.id);
    // (The price the server last said, where it refused this page's own: account.ts itemPrice.)
    const price = itemPrice(item);
    const base = { board, item, price };
    if (a.owned.includes(item)) return a.worn === item ? { ...base, state: "worn", line: null } : { ...base, state: "on", line: null };
    // (A winter board says how to unlock it to a guest too: the dungeon comes before the account's buy.)
    if (board.unlock === "santa" && !a.santa) return { ...base, state: "dungeon", line: reach(board) };
    if (a.guest) return { ...base, state: "guest", line: t("town.guestBuy") };
    if (!canBuyBoard(board, a)) return { ...base, state: "rank", line: reach(board) };
    if (a.coins < price) return { ...base, state: "short", line: t("town.needCoins", { n: price - a.coins }) };
    return { ...base, state: "buy", line: null };
  });
}

/** MOCK-UP: the Mythic boards' price, Eric's to pick, and their rows (nothing here is sold: the buttons do nothing). */
const MYTHIC_PRICE = 250;
const mythicRows = (coins: number): BoardRow[] =>
  MYTHIC_BOARDS.filter((b) => b.id !== "fire-in-ice").map((board) => {
    const base = { board, item: boardItemId(board.id), price: MYTHIC_PRICE, mythic: true, line: board.blurb };
    if (board.id === "fire-and-ice") return { ...base, state: "earn" };
    return coins < MYTHIC_PRICE ? { ...base, state: "short", line: t("town.needCoins", { n: MYTHIC_PRICE - coins }) } : { ...base, state: "buy" };
  });

/** A board's colors: four by four of its squares, in its frame (core boardFrame, as on the board). */
export function Swatch({ board }: { board: BoardSkin }) {
  return <span class="bk-swatch" aria-hidden="true" style={{ "--l": board.light, "--d": board.dark, "--e": boardFrame(board) }} />;
}
/** MOCK-UP: a Mythic board's top right corner, its squares and its own frame, still (it moves in the preview). */
function MythicSwatch({ board }: { board: BoardSkin }) {
  return (
    <span class="bk-mythic-swatch board-row" aria-hidden="true" data-board-colors={board.id}>
      <span class="hb">
        <span class="hb-container">
          <span class="hb-board" />
        </span>
        <MythicBorder skin={board.id} still />
      </span>
    </span>
  );
}

type Preview = typeof import("./BoardPreview.tsx");

export function BoardKeeper({ close }: { close: () => void }) {
  useRedrawOn(onAccountChange);
  const shop = account().profile?.shop;
  const coins = shop?.coins ?? 0;
  const rows = [...mythicRows(coins), ...boardRows({ coins, owned: shop?.owned ?? [], worn: boardOn(), peak: peakTierOf(), santa: beatSantaOf(), guest: !account().profile || limitedGuest() })];
  /** The buy asked about, the one just bought, the board previewed (by its id). */
  const [ask, setAsk] = useState<string | null>(null);
  const [got, setGot] = useState<string | null>(null);
  const [view, setView] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  // (MOCK-UP: on a computer the preview is always there, beside the list.)
  const wide = useMedia("(min-width: 1280px)");
  // (The preview's chunk, loaded the first time one opens.)
  const [P, setP] = useState<Preview | null>(null);
  useEffect(() => {
    if ((view || wide) && !P) void chunk(import("./BoardPreview.tsx")).then(setP, () => setMsg(t("town.previewFailed")));
  }, [view, wide, P]);
  const rowOf = (id: string | null) => rows.find((r) => r.board.id === id) ?? null;
  const asked = rowOf(ask);
  const bought = rowOf(got);
  const shown = rowOf(view ?? (wide ? rows[0]!.board.id : null));

  const buy = async (r: BoardRow) => {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      await buyBoard(r.item);
      setAsk(null);
      setGot(r.board.id);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : t("town.didntGo"));
    } finally {
      setBusy(false);
    }
  };
  const putOn = async (r: BoardRow) => {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      await putOnBoard(r.item);
      setGot(null);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : t("town.didntGo"));
    } finally {
      setBusy(false);
    }
  };
  /** A row's button: its price (to buy, or greyed), Put on, or ✓ On (greyed). */
  const act = (r: BoardRow, wide = false) =>
    r.state === "on" ? (
      <button type="button" class="bk-act bk-put" disabled={busy} onClick={() => void putOn(r)}>
        <Fit k="town.putOn" />
      </button>
    ) : r.state === "worn" ? (
      <button type="button" class="bk-act bk-worn" disabled>
        ✓ <Fit k="town.on" />
      </button>
    ) : r.state === "earn" ? (
      <button type="button" class="bk-act bk-price" disabled>
        Locked
      </button>
    ) : (
      <button type="button" class="bk-act bk-price" disabled={busy || r.state !== "buy"} aria-label={t("town.buyFor", { n: r.price })} onClick={() => !r.mythic && (setMsg(""), setAsk(r.board.id))}>
        {wide && `${t("town.buy")} · `}
        <Coin size={16} />
        {r.price}
      </button>
    );

  return (
    <div class="bk">
      <p class="bk-coins" aria-label={t("town.coins", { n: coins })}>
        <Coin size={18} />
        {coins}
      </p>
      <div class="bk-body">
        <ul class="bk-list" aria-label={t("town.boards")}>
          {rows.map((r) => (
            <li key={r.board.id} class={`bk-row bk-${r.state}${r.mythic ? " bk-mythic" : ""}${wide && r === shown ? " bk-shown" : ""}`} data-board={r.board.id} data-state={r.state}>
              <button type="button" class="bk-look" aria-label={t("town.previewOf", { board: r.board.name })} onClick={() => (setMsg(""), setView(r.board.id))}>
                {r.mythic ? <MythicSwatch board={r.board} /> : <Swatch board={r.board} />}
                <span class="bk-text">
                  {r.mythic && <span class="bk-tier">Mythic</span>}
                  <strong>{r.board.name}</strong>
                  {r.line && <span class="bk-line">{r.line}</span>}
                </span>
              </button>
              {act(r)}
            </li>
          ))}
        </ul>
        {/* The preview over the list: the game's board, its colors, the Italian on a loop. */}
        {shown && (
          <div class="bk-over bk-preview" data-preview={shown.board.id}>
            {!wide && <OnTop close={() => setView(null)} />}
            {P ? <P.BoardPreview board={shown.board} /> : <div class="bk-loading">{t("town.loadingPreview")}</div>}
            <p class="bk-name">
              <strong>
                {shown.board.name}
                {shown.mythic && <span class="bk-tier">Mythic</span>}
              </strong>
              {shown.line && <span class={`bk-line bk-${shown.state}`}>{shown.line}</span>}
            </p>
            <div class="bk-buttons">
              {act(shown, true)}
              {!wide && (
                <button type="button" class="bk-act" onClick={() => setView(null)}>
                  <Fit k="town.back" />
                </button>
              )}
            </div>
          </div>
        )}
        {/* Buying: the question first. */}
        {asked && (
          <div class="bk-over bk-pop" role="alertdialog" aria-label={t("town.buy")}>
            <OnTop close={() => !busy && setAsk(null)} />
            <Swatch board={asked.board} />
            <p class="bk-pop-text">
              {t(asked.board.rank ? "town.buyAskRank" : "town.buyAsk", { board: asked.board.name, n: asked.price })}
            </p>
            {msg && <p class="bk-msg">{msg}</p>}
            <div class="bk-buttons">
              <button type="button" class="bk-act bk-yes" disabled={busy || asked.state !== "buy"} onClick={() => void buy(asked)}>
                <Fit k="town.buy" />
              </button>
              <button type="button" class="bk-act" disabled={busy} onClick={() => setAsk(null)}>
                <Fit k="town.cancel" />
              </button>
            </div>
          </div>
        )}
        {/* Bought: it's yours, the coins it took gone from the count, and Put on. */}
        {bought && (
          <div class="bk-over bk-pop" role="alertdialog" aria-label={t("town.bought")}>
            <OnTop close={() => !busy && setGot(null)} />
            <Swatch board={bought.board} />
            <p class="bk-pop-text">{t(bought.board.rank ? "town.isYoursRank" : "town.isYours", { board: bought.board.name })}</p>
            {msg && <p class="bk-msg">{msg}</p>}
            <div class="bk-buttons">
              <button type="button" class="bk-act bk-yes" disabled={busy || bought.state !== "on"} onClick={() => void putOn(bought)}>
                <Fit k="town.putOn" />
              </button>
              <button type="button" class="bk-act" disabled={busy} onClick={() => setGot(null)}>
                <Fit k="town.done" />
              </button>
            </div>
          </div>
        )}
        {msg && !asked && !bought && <p class="bk-msg bk-msg-low">{msg}</p>}
      </div>
      <button type="button" class="town-btn" onClick={close}>
        <Fit k="town.close" />
      </button>
    </div>
  );
}
