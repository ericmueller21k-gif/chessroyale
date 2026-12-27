import { Avatar } from "../../components/Items.tsx";
import { PlayerName } from "../../components/PlayerName.tsx";
import { t } from "../../i18n/index.ts";
import { pawnLook } from "../../looks.ts";
import { nth } from "../../screens/StageBreak.tsx";
import { tt } from "../words.ts";
import type { CrowdDemo, ExampleRow } from "./demo.ts";

/** What this game would do to four of its players' ranks (demo.ts, `rankExample`): three of the team that lost, one of the team that won. */
export function RankExample({ demo }: { demo: CrowdDemo }) {
  const team = (side: "b" | "w") => (
    <section class="crowd-ex-team" data-tut={`rank-ex-${side}`}>
      <h3>{tt(`tutorial.crowd.ex.${side}`)}</h3>
      {demo.rankExample.filter((r) => r.player.team === side).map((r) => <Row key={r.player.id} {...r} />)}
    </section>
  );
  return (
    <div class="tower-overlay crowd-ex" role="dialog" aria-label={tt("tutorial.crowd.ex.title")}>
      <div class="tower-sheet" data-tut="rank-ex">
        <div class="tower-sheet-head">
          <strong>{tt("tutorial.crowd.ex.title")}</strong>
          <span class="crowd-ex-tag">{tt("tutorial.crowd.ex.tag")}</span>
        </div>
        {team("b")}
        {team("w")}
      </div>
    </div>
  );
}

function Row({ player: p, points }: ExampleRow) {
  return (
    <div class="crowd-ex-row">
      <span class="crowd-ex-place">{nth(p.placement!)}</span>
      <span class="crowd-ex-pawn">
        <Avatar look={pawnLook(p).look} side={p.team === "b" ? "b" : "w"} outlined />
      </span>
      <span class="crowd-ex-who">
        <PlayerName name={p.name} bot={p.isBot} />
        <span class="muted">{p.outAtMove == null ? t("results.inAtEnd") : t("results.outAtSmall", { n: p.outAtMove })}</span>
      </span>
      <strong class={points < 0 ? "down" : undefined}>
        {points < 0 ? "−" : "+"}
        {Math.abs(points)}
        {t("home.rp")}
      </strong>
    </div>
  );
}
