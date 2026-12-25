import { t, locale, type Key } from "../i18n/index.ts";
import { Fragment } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { useEscape } from "../hooks.ts";
import { FAIRPLAY, HIDDEN_ROOM, RECLUSE_FORMS, bossDef, bossInfo, itemDef, itemName, shownLook, tierInfo, type ItemLook, type RecluseForm } from "@chessroyale/core";
import { wornDetails } from "../item-details.ts";
import { FdButton, WORN_ORDER } from "./FrontDoor.tsx";
import { ItemArt } from "./Items.tsx";
import { BossPortrait } from "./BossPortrait.tsx";
import { FINAL_FORM } from "../characters/portraits.ts";
import { reportPlayer, tooYoung, type PublicProfile } from "../account.ts";
import { EtchPlate } from "../scoresheets/etchings.tsx";
import { tierWord } from "../i18n/shop-parts.tsx";
import { globalTestRoom } from "../global-chat.ts";
import { chatTestRoom, mayTownChat, reportChatYoung } from "../town/chat-net.ts";
import { nth, recluseFormsShown, towerBestsLine, towerBestsParts } from "../public-profile.ts";

/**
 * Pieces of a profile that today's profile (screens/PlayerProfile.tsx, yours) and the public one (screens/PublicProfile.tsx,
 * anyone's) both show: what they wear, their recent matches and the report sheet. Moved here unchanged, Oct 28, 2026.
 */

/** "today", "yesterday", "3 days ago", else the date. */
export function when(at: number, now = Date.now()): string {
  const day = (ms: number) => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60_000) / 86_400_000);
  const d = day(now) - day(at);
  if (d <= 0) return t("profile.today");
  if (d === 1) return t("profile.yesterday");
  if (d < 7) return t("profile.daysAgo", { n: d });
  return new Date(at).toLocaleDateString(locale(), { month: "short", day: "numeric" });
}

/** The items they wear, in the order they're listed (slot, item, its definition). */
function wornRows(look: ItemLook) {
  const shown = shownLook(look);
  return WORN_ORDER.flatMap((slot) => {
    const it = shown[slot];
    const d = it && itemDef(it.def);
    return it && d ? [{ slot, it, d }] : [];
  });
}

/**
 * Their best Battle Tower floors (Dec 4; towerBestsLine): one line where there's room (`.pp-wide`), else two, "Battle Tower: best solo
 * floor 12" over "Best squad floor 30", always the same lines for a size, so nothing moves as the numbers come. Read aloud as one line.
 */
export function TowerBests({ bests, class: cls = "" }: { bests: PublicProfile["towerBests"]; class?: string }) {
  const { solo, squad } = towerBestsParts(bests);
  return (
    <div class={`tower-bests ${cls}`} role="img" aria-label={towerBestsLine(bests)} title={towerBestsLine(bests)}>
      <span aria-hidden="true">{solo}</span>
      <span class="tower-bests-squad" aria-hidden="true">
        <span class="tower-bests-one">{` · ${squad}`}</span>
        <span class="tower-bests-two">{squad.charAt(0).toUpperCase() + squad.slice(1)}</span>
      </span>
    </div>
  );
}

/**
 * One row per item: the item itself (as it looks on them), slot, color, purity and tier; under an item with etchings, its Scoresheet
 * (Dec 17: the item card's plate, `etchings` by slot as their profile has them).
 */
export function WearingRows({ look, etchings }: { look: ItemLook; etchings?: PublicProfile["etchings"] }) {
  return (
    <>
      {wornRows(look).map(({ slot, it, d }) => {
        const tier = tierInfo(d.tier);
        return (
          <Fragment key={slot}>
          <div class="fd-item">
            <span class="fd-thumb" aria-hidden="true">
              <ItemArt def={it.def} finish={it} live />
            </span>
            <span class="fd-item-text">
              <strong>{itemName(it)}</strong>
              <span>
                {/* Each detail stays whole; a narrow row breaks between them. */}
                {/* (A HunChess ride: no purity or shine, and "Not tradeable": item-details.ts.) */}
                {wornDetails(slot, it).map((detail, i) => (
                  <Fragment key={i}>
                    {i > 0 && " · "}
                    <span class="fd-nowrap">{detail}</span>
                  </Fragment>
                ))}
              </span>
            </span>
            <span class="fd-tier" style={{ background: tier.color }}>
              {tierWord(d.tier)}
            </span>
          </div>
          <EtchPlate list={etchings?.[slot]} />
          </Fragment>
        );
      })}
    </>
  );
}

/** What they wear, one row per item: the item itself (as it looks on them), slot, color, purity and tier. */
export function Wearing({ look, own, etchings }: { look: ItemLook; own: boolean; etchings?: PublicProfile["etchings"] }) {
  return (
    <section class="fd-section" aria-labelledby="wearing-label">
      <h2 class="fd-label" id="wearing-label">
        {t("profile.wearingHead")}
      </h2>
      {!wornRows(look).length && <p class="fd-note">{t(own ? "profile.nothingYours" : "profile.nothingTheirs")}</p>}
      <WearingRows look={look} etchings={etchings} />
    </section>
  );
}

/** Each of the Hidden Boss's forms' faces (characters/portraits.ts, on the first load): the child, the man, his final form (the four boards). */
const FORM_FACE: Record<RecluseForm, { name: string; form?: "child" }> = {
  child: { name: bossDef(HIDDEN_ROOM.boss)!.name, form: "child" },
  adult: { name: bossDef(HIDDEN_ROOM.boss)!.name },
  four: { name: FINAL_FORM },
};

/**
 * The Hidden Boss's three forms in a match-history row (Eric, Nov 13: "show like all three of his forms... gray out the ones you
 * beat"): his faces in the order his fight meets them (RECLUSE_FORMS), the first `beaten` grayed and dimmed. Always all three, so the
 * strip takes the same room whatever the count.
 */
export function RecluseForms({ beaten, class: cls = "" }: { beaten: number; class?: string }) {
  return (
    <span class={`rf-forms ${cls}`} role="img" aria-label={t("profile.formsBeaten", { n: beaten, of: RECLUSE_FORMS.length })}>
      {RECLUSE_FORMS.map((f, i) => (
        <span key={f} class={`rf-face${i < beaten ? " beaten" : ""}`} data-form={f}>
          <BossPortrait boss={{ ...FORM_FACE[f], icon: "" }} label="" />
        </span>
      ))}
    </span>
  );
}

/** `mark`: one match to point out (when it was played), scrolled to: "See your result" for a lobby that has closed. */
export function Recent({ p, mark, bare }: { p: PublicProfile; mark?: number; /** In a sheet that has its own title: no heading of its own. */ bare?: boolean }) {
  const marked = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => marked.current?.scrollIntoView({ block: "center" }), [p, mark]);
  return (
    <section class="fd-section">
      {!bare && <h2 class="fd-label">{t("profile.recentHead")}</h2>}
      {!p.recent.length && <p class="fd-note">{t("profile.noMatches")}</p>}
      {p.recent.map((r, i) => {
        const boss = r.mode === "boss";
        const place = boss ? (r.won === true ? t("profile.won") : r.won === false ? t("profile.lost") : r.survived === false ? t("profile.out") : r.survived === true ? t("profile.drawn") : nth(r.placement)) : nth(r.placement);
        const gold = boss ? r.won === true : r.placement === 1;
        const forms = recluseFormsShown(r);
        // (A Crowd match with no team: everyone moves, a choice until Oct 15, 2026. Older records keep saying so. His fight: his name
        // alone, as the card has it, and no "unranked" (his fights never are), so the line stays one beside his forms on a 360 phone.)
        const mode =
          r.mode === "crowd"
            ? t("profile.rowCrowd", { kind: t(r.team ? "common.crowd" : "profile.everyoneMoves") })
            : forms !== null
              ? bossInfo(r.bossElo ?? 0, r.bossId).name
              : boss
                ? t("profile.rowBoss", { boss: r.bossElo ? `${bossInfo(r.bossElo, r.bossId).name} ${r.bossElo}` : t("profile.aBoss") })
                : t("profile.rowClassic", { n: r.players });
        return (
          <div
            key={`${r.playedAt}-${i}`}
            class={`fd-match${mark !== undefined && r.playedAt === mark ? " marked" : ""}`}
            ref={mark !== undefined && r.playedAt === mark ? marked : undefined}
            aria-current={mark !== undefined && r.playedAt === mark ? "true" : undefined}
          >
            <span class={`fd-place${gold ? " gold" : ""}`}>{place}</span>
            <span class="fd-match-text">
              <strong>
                {mode}
                {r.online ? (r.ranked === false && forms === null ? t("profile.unrankedTag") : "") : t("profile.soloTag")}
              </strong>
              <span>{[r.bestMove ? t("profile.bestMove", { move: r.bestMove }) : null, when(r.playedAt)].filter(Boolean).join(" · ")}</span>
            </span>
            {forms !== null && <RecluseForms beaten={forms} />}
          </div>
        );
      })}
    </section>
  );
}

/** Each reason in the language shown (the server is sent its English, FAIRPLAY.reports.reasons). */
const REASONS: Record<(typeof FAIRPLAY.reports.reasons)[number], Key> = {
  Cheating: "profile.reason.cheating",
  "Offensive name or icon": "profile.reason.name",
  "Something they typed in chat": "profile.reason.typed",
  "Something else": "profile.reason.other",
};

/**
 * The report sheet: a reason, then the server's answer. `match`: the lobby's code when it's opened during a match. The chat reason
 * (FAIRPLAY.reports.typedReason: the server attaches what they typed, from its own copy) is for those who may type: greyed with why
 * for a guest or a device marked too young.
 */
export function ReportSheet({ p, match, onClose, demo = false }: { p: Pick<PublicProfile, "id" | "name">; match?: string; onClose: () => void; /** The tutorial's: shown as it is, its reasons sending nothing. */ demo?: boolean }) {
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEscape(onClose, !demo);
  const typed = FAIRPLAY.reports.typedReason;
  const mayTyped = mayTownChat();
  // (A device answered too young, signed in or not: words that never ask a child to sign in or to change their age. The review of #1228, S3.)
  const typedWhy = mayTyped ? null : tooYoung() ? reportChatYoung() : t("profile.reportSignIn");
  return (
    <div class="fd-sheet-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="fd-sheet" role="dialog" aria-modal="true" aria-labelledby="report-title" data-tut="report-sheet">
        <div class="fd-sheet-head">
          <h2 id="report-title">{t("profile.reportName", { name: p.name })}</h2>
          <button type="button" class="fd-icon-btn" aria-label={t("common.close")} onClick={onClose}>
            ✕
          </button>
        </div>
        {sent ? (
          <p class="fd-sub">{sent}</p>
        ) : (
          <>
            <p class="fd-sub">{t("profile.reportAbout")}</p>
            {FAIRPLAY.reports.reasons.map((r) => (
              <FdButton
                key={r}
                disabled={busy || (r === typed && !mayTyped)}
                onClick={() => {
                  if (demo) return;
                  setBusy(true);
                  // (A test's own chat rooms, where the test switches count, so the server reads that test's lines.)
                  const rooms = r === typed ? { townroom: chatTestRoom() ?? undefined, chatroom: globalTestRoom() ?? undefined } : {};
                  void reportPlayer(p.id, r, match, undefined, rooms.townroom, rooms.chatroom)
                    .then((m) => setSent(m))
                    .catch((e: Error) => setSent(e.message))
                    .finally(() => setBusy(false));
                }}
              >
                {t(REASONS[r])}
              </FdButton>
            ))}
            {typedWhy && <p class="fd-sub">{typedWhy}</p>}
          </>
        )}
      </div>
    </div>
  );
}
