import { render, type ComponentChildren as Kids } from "preact";
import "../board/pieces.css";
import "../styles.css";
import "./control-mock.css";
import { ITEM_COLORS, EXCLUSIVE_COLORS, itemDef, itemColorName, tierInfo, SLOT_NAMES, type ItemLook } from "@chessroyale/core";
import { Avatar, ItemArt, KeyArt, WinterCrateArt } from "../components/Items.tsx";
import { CapsuleArt } from "../components/CapsuleArt.tsx";
import { Coin } from "../components/Coin.tsx";
import { RankEmblem } from "../components/RankEmblem.tsx";
import { Logo } from "../components/FrontDoor.tsx";

const q = new URLSearchParams(location.search);
const theme = q.get("t") ?? "light";
const pc = innerWidth > 700;
const fin = (def: string, color = "red", blemish = 18, color2 = "emerald") => ({ def, color, color2, blemish, seed: 5 });
const Art = ({ d, c = "red", b = 18, bare = false }: { d: string; c?: string; b?: number; bare?: boolean }) => <span class="art"><ItemArt def={d} finish={fin(d, c, b)} bare={bare} /></span>;
const look = (o: Record<string, [string, string]>): ItemLook => Object.fromEntries(Object.entries(o).map(([s, [d, c]]) => [s, fin(d, c)])) as ItemLook;
const MAPLE = look({ face: ["scarf", "red"], weapon: ["candy-cane", "red"] });
const MAPLE_HAT = look({ head: ["santa-hat", "red"], face: ["scarf", "red"], weapon: ["candy-cane", "red"] });
const TULIP = look({ head: ["flower-crown", "yellow"], weapon: ["tulip", "red"] });
const ROOK = look({ head: ["ninja-hood", "midnight"], weapon: ["katana", "cobalt"] });
const P = ({ l }: { l?: ItemLook }) => <span class="paw"><Avatar look={l} outlined="dark" /></span>;

const I = ({ d, s = 20 }: { d: string; s?: number }) => <svg class="ic" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={d} /></svg>;
const IC = {
  back: "M15 5l-7 7 7 7", go: "M9 5l7 7-7 7", find: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.5 16.5L21 21", lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  check: "M5 12.5l4.5 4.5L19 7.5", undo: "M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2", redo: "M15 7l5 5-5 5M20 12H10a5 5 0 0 0 0 10h2", pen: "M4 20l1-5L16 4l4 4L9 19zM14 6l4 4", arrow: "M5 19L19 5M10 5h9v9", box: "M4 6h16v12H4z",
  note: "M4 5h16v11h-9l-4 4v-4H4z", words: "M5 6V4h14v2M12 4v16M9 20h6", hand: "M5 3l6 17 2.5-7L20 10.5z", photo: "M4 6h16v13H4zM4 16l5-5 4 4 2-2 5 4M15.5 9.5h.01", send: "M4 12L20 4l-6 16-3-7z", face: "M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M9 9v1.5M15 9v1.5M12 9v4h-1M9 15.5c1.8 1.4 4.200 1.400 6 0", x: "M6 6l12 12M18 6L6 18", big: "M4 10V4h6M20 14v6h-6M4 4l7 7M20 20l-7-7", eye: "M4 4l16 16M9.500 5.500A9 9 0 0 1 21 12a13 13 0 0 1-2.500 3.200M6 7.500A13 13 0 0 0 3 12a9.500 9.500 0 0 0 12 5.500", move: "M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3",
};
const NAV = ["Home", "Players", "Give items", "Fair play", "Payments", "Events", "Testers", "Change a page", "My requests", "Site"];
const Top = ({ title, on, right }: { title?: string; on: string; right?: Kids }) =>
  pc ? (
    <header class="top"><div class="brand"><Logo /><i>Control Room</i></div><nav>{NAV.map((n) => <a class={n === on ? "on" : ""}>{n}{n === "My requests" && <b class="n">2</b>}</a>)}</nav></header>
  ) : (
    <header class="top ph">{title ? <><button class="sq" aria-label="Back"><I d={IC.back} s={22} /></button><h1>{title}</h1></> : <div class="brand"><Logo /><i>Control Room</i></div>}<span class="r">{right ?? <span class="lock"><I d={IC.lock} s={15} />Only you</span>}</span></header>
  );
const Card = ({ h, more, children, c = "" }: { h?: Kids; more?: string; children: Kids; c?: string }) => <section class={`card ${c}`}>{h && <h2>{h}{more && <a>{more}</a>}</h2>}{children}</section>;
const Search = ({ v, ph }: { v?: string; ph: string }) => <label class="find"><I d={IC.find} s={20} /><span class={v ? "" : "ph"}>{v ?? ph}</span>{v && <em><I d={IC.x} s={16} /></em>}</label>;

/* ---- Home ---- */
const NEEDS: [Kids, string, string, string, string, string][] = [
  [<P l={MAPLE} />, "A purchase or refund", "MapleKnight, message 142", "4 days", "1 day late", "late"],
  [<Art d="folio-crane" c="pearl" bare />, "A parent or guardian", "Not signed in, message 147", "2 hours", "Answer first", "hot"],
  [<Art d="present" c="red" />, "A gift: 2,500 coins", pc ? "Claude prepared it for TulipRook" : "Claude's, for TulipRook", "3 hours", "Your OK", "gold"],
  [<Art d="smudgy-brush" c="red" bare />, "A question for you", pc ? "Request 31: the Events button" : "Request 31, Events button", "1 hour", "Your answer", "gold"],
  [<P l={ROOK} />, "Fair play", "QuietRook, message 145", "2 days", "Due in 5 days", ""],
];
const Needs = () => (
  <Card h={<>Needs you <b class="n big">5</b></>} c="needs">
    {NEEDS.map(([a, t, w, d, due, k]) => <a class="nrow"><span class="pic">{a}</span><span class="tx"><b>{t}</b><small>{w}</small></span><span class={`due ${k}`}><b>{due}</b><small>waiting {d}</small></span><I d={IC.go} s={18} /></a>)}
  </Card>
);
const TILES: [Kids, string, string, string?][] = [
  [<P l={TULIP} />, "Players", "Find anyone"],
  [<Art d="present" c="emerald" />, "Give items", "Coins, crates too"],
  [<Art d="spyglass" c="yellow" />, "Fair play", "1 to review"],
  [<span class="coin"><Coin size={pc ? 58 : 44} /></span>, "Payments", "1 to answer"],
  [<Art d="smudgy-brush" c="red" bare />, "Change a page", "Draw on it"],
  [<Art d="folio-crane" c="pearl" bare />, "My requests", "1 ready to look at", "2"],
  [<Art d="fire-ice-crown" c="cobalt" />, "Events", "Cup on Sunday"],
  [<Art d="ski-goggles" c="cobalt" />, "Testers", "14 people"],
  [<Art d="rocket" c="red" bare />, "Site", "Live, 12 on now"],
];
const LATELY: [string, string, string, boolean][] = [
  ["Claude, for you", "Gave DeskPawn 1 crate key. Their Winter Crate didn't open.", "2 hours ago", true],
  ["You", "Put request 28 live: the new words on the Shop page.", "Yesterday", false],
  ["You", "Gave TulipRook a Party Hat (Yellow).", "Dec 29", true],
];
const Lately = () => <Card h="Done lately" more="See all">{LATELY.map(([w, t, d, u]) => <div class="lrow"><span><b class={w === "You" ? "" : "cl"}>{w}</b><small>{d}</small><p>{t}</p></span><button class="btn sm" disabled={!u}>Undo</button></div>)}</Card>;
const Tiles = () => <div class="tiles">{TILES.map(([a, t, s, n]) => <a class="tile"><span class="pic">{a}</span><b>{t}</b><small>{s}</small>{n && <b class="n">{n}</b>}</a>)}</div>;
const Home = () => (
  <><Top on="Home" />
    <main class={pc ? "two" : ""}>
      {pc ? <><div><Needs /><Lately /></div><div><Search ph="Find a player or an item" /><Tiles /></div></> : <><Needs /><Search ph="Find a player or an item" /><Tiles /><Lately /></>}
    </main></>
);

/* ---- A player's page ---- */
const OWNS: [string, string, number][] = [["candy-cane", "red", 9], ["scarf", "red", 22], ["katana", "cobalt", 31], ["snowman", "red", 12], ["ski-goggles", "emerald", 40], ["gift-tube", "opal", 15], ["skateboard", "sage", 8], ["beanie", "yellow", 55], ["wizard-hat", "midnight", 26], ["christmas-board", "holly", 5]].filter(([d]) => d !== "christmas-board") as [string, string, number][];
const STORY: [string, string, Kids, string?, string?][] = [
  ["Today", "9:12 AM", <>Opened a Winter Crate and got a <b>Candy Cane</b> (Red).</>],
  ["Yesterday", "8:41 PM", <>Sold a <b>Santa Hat</b> (Red). <i class="up">+40 coins</i></>, "Put back", "gold"],
  ["", "8:30 PM", <>Traded a <b>Fedora</b> (Sage) to <a>TulipRook</a> for a <b>Katana</b> (Cobalt).</>, "Trade"],
  ["Dec 28", "6:02 PM", <>Bought 520 coins for $4.99. <i class="up">+520 coins</i></>, "Payment"],
  ["Dec 27", "11:20 AM", <><b class="cl">Claude, for you:</b> gave 1 crate key. “Their crate didn't open.” <small>Used already, so it can't be undone.</small></>, "Undo"],
  ["Dec 26", "4:15 PM", <>Reached level 12. <i class="up">+1 Winter Crate</i></>],
];
const Player = () => {
  const head = (
    <Card c="who"><span class="big"><P l={MAPLE} /></span><div class="id"><h1>MapleKnight</h1><span class="pill ok"><I d={IC.check} s={13} />Good standing</span><p>Level 12, joined Nov 9<br />maple@example.com<br />Friend code K7QF-2MXD</p></div>
      <div class="nums"><span><Coin size={26} /><b>1,240</b><small>coins, 520 bought</small></span><span><i class="mini"><WinterCrateArt /></i><b>3</b><small>crates</small></span><span><i class="mini"><KeyArt /></i><b>1</b><small>key</small></span></div>
    </Card>
  );
  const acts = <div class="acts"><button class="btn main">Give something</button><button class="btn">Take something</button><button class="btn">Fair play case</button><button class="btn">Payments<b class="n">1</b></button><button class="btn">Trades</button><button class="btn">Messages<b class="n">1</b></button></div>;
  const story = <Card h="What changed on the account" more="See all">{STORY.map(([d, h, t, b, k]) => <div class={`srow${d ? "" : " same"}`}><span class="d"><b>{d}</b><small>{h}</small></span><p>{t}</p>{b && <button class={`btn sm ${k ?? ""}`} disabled={b === "Undo"}>{b}</button>}</div>)}</Card>;
  const owns = <Card h="What they own" more="All 34"><div class="grid">{OWNS.slice(0, pc ? 8 : 8).map(([d, c, b]) => <a class="it" style={{ "--tier": tierInfo(itemDef(d)!.tier).color }}><Art d={d} c={c} b={b} /><small>{itemDef(d)!.name}</small></a>)}</div></Card>;
  const ranks = <Card h="Ranks"><div class="ranks">{[["gold-d3", "1 v 1", "Gold 3"], ["silver-d1", "50 v 50", "Silver 1"], ["wood-d2", "Squads", "Wood 2"]].map(([e, m, n]) => <span><RankEmblem id={e} scale={1} /><b>{n}</b><small>{m}</small></span>)}</div></Card>;
  const bought = <Card h="Purchases" more="See all">{[["520 coins", "$4.99", "Dec 28"], ["200 coins", "$1.99", "Dec 2"]].map(([a, m, d]) => <div class="grow"><span><b>{a}</b></span><span>{m}</span><small>{d}</small></div>)}</Card>;
  const games = <Card h="Recent matches" more="See all">{[["Won", "1 v 1 against QuietRook", "Yesterday"], ["Lost", "50 v 50, 31st of 100", "Yesterday"], ["Won", "Boss battle: Ginger", "Dec 28"]].map(([r, w, d]) => <div class="grow"><b class={r === "Won" ? "up" : "bad"}>{r}</b><span>{w}</span><small>{d}</small></div>)}</Card>;
  return <><Top title="Player" on="Players" />{pc ? <main class="p3"><div>{head}{acts}{ranks}</div><div>{story}{bought}</div><div>{owns}{games}</div></main> : <main>{head}{acts}{story}{owns}{ranks}{games}{bought}</main>}</>;
};

/* ---- Give an item ---- */
const FOUND: [string, string][] = [["santa-hat", "red"], ["santa-beard", "red"], ["snowman", "red"], ["present", "red"], ["candy-cane", "red"], ["gift-tube", "red"], ["beanie", "red"], ["antlers", "red"], ["scarf", "red"]];
const To = ({ small }: { small?: boolean }) => <div class="to"><span class="pic"><P l={MAPLE} /></span><span><small>Giving to</small><b>MapleKnight</b></span>{!small && <button class="btn sm">Change</button>}</div>;
const Kinds = () => <div class="seg">{["Items", "Coins", "Crates", "Champions", "Boards"].map((x, i) => <a class={i ? "" : "on"}>{x}</a>)}</div>;
const Filters = () => <div class="chips">{["Kind", "Color", "Rarity", "Crate", "Boss"].map((x, i) => <a class={i === 1 ? "on" : ""}>{i === 1 ? <><i class="dot" style="background:#d6342f" />Red</> : x}<I d="M6 9l6 6 6-6" s={14} /></a>)}</div>;
const Results = ({ pick }: { pick?: string }) => <div class="res">{FOUND.map(([d, c]) => { const t = tierInfo(itemDef(d)!.tier); return <a class={`it lg${pick === d ? " on" : ""}`} style={{ "--tier": t.color }}><Art d={d} c={c} /><b>{itemDef(d)!.name}</b><small><i class="dot" style={{ background: t.color }} />{t.name}</small></a>; })}</div>;
const Pick = () => (
  <div class="pick"><div class="prev"><span class="tile0" style={{ "--tier": tierInfo("rare").color }}><Art d="santa-hat" /></span><span class="tile0 on2"><P l={MAPLE_HAT} /></span></div>
    <h3>Santa Hat <small><i class="dot" style={{ background: tierInfo("rare").color }} />Rare, {SLOT_NAMES.head}, Winter Crate</small></h3>
    <h4>Color <b>{itemColorName("red")}</b></h4>
    <div class="sw">{ITEM_COLORS.map((c, i) => <i class={i ? "" : "on"} style={{ background: c.hex2 ? `linear-gradient(135deg,${c.hex},${c.hex2})` : c.hex }} />)}</div>
    <h4>Special colors <small>only on a boss's own ride</small></h4>
    <div class="sw off">{EXCLUSIVE_COLORS.map((c) => <i style={{ background: `linear-gradient(135deg,${c.stops.join(",")})` }} />)}</div>
    <h4>Purity <b>82%</b></h4><div class="slide"><i style="width:82%" /><em style="left:82%" /></div>
    <div class="opt"><span class="cb" /><span><b>Can be traded</b><small>Off: it stays on this account.</small></span></div>
  </div>
);
const Sure = () => (
  <div class="sure"><h4>What will happen</h4>
    <ul><li><I d={IC.check} s={18} />MapleKnight gets 1 Santa Hat (Red, 82% pure).</li><li><I d={IC.check} s={18} />It's marked as a gift from you and can't be traded.</li><li><I d={IC.check} s={18} />You can undo it from their page.</li></ul>
    <h4>Why</h4><div class="field">Sold it by mistake, message 142</div>
    <button class="btn main xl"><I d={IC.face} s={22} />Give the Santa Hat</button><p class="mut">{pc ? "Your computer asks for your face or PIN first." : "Your phone asks for Face ID first."}<br />3 of 20 gifts used today</p>
  </div>
);
const Give = ({ s }: { s: number }) =>
  pc ? <><Top on="Give items" /><main class="give"><div><To /><Kinds /><Search v="christmas red" ph="" /><Filters /><Results pick="santa-hat" /></div><Card><Pick /></Card><Card><Sure /></Card></main></>
  : s === 1 ? <><Top title="Give" on="" /><main><To /><Kinds /><Search v="christmas red" ph="" /><Filters /><Results /></main></>
  : s === 2 ? <><Top title="Give" on="" /><main><To /><Card><Pick /></Card><button class="btn main xl">Next</button></main></>
  : s === 3 ? <><Top title="Give" on="" /><main><To /><Card c="mid"><span class="tile0 one" style={{ "--tier": tierInfo("rare").color }}><Art d="santa-hat" /></span><h3>Santa Hat <small>Red, 82% pure</small></h3></Card><Card><Sure /></Card></main></>
  : null;

/* ---- Change a page ---- */
const W = 390, H = 844;
const Stage = ({ k }: { k: number }) => (
  <div class="stage" style={{ width: `${W * k}px`, height: `${H * k}px` }}>
    <img src={`/crimg/words-${theme}.png`} width={W * k} height={H * k} />
    <svg viewBox={`0 0 ${W} ${H}`} width={W * k} height={H * k}>
      <g fill="none" stroke="#e5262b" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M164 172C163 156 196 152 224 154C262 156 268 166 262 176C254 190 200 190 176 184C166 181 160 172 170 163" />
        <path d="M262 246C300 236 322 214 326 190M314 198L327 187L336 201" />
      </g>
      <rect x="96" y="483" width="198" height="28" rx="6" fill="none" stroke="#2f7bff" stroke-width="3" stroke-dasharray="7 5" />
      <rect x="15" y="612" width="360" height="129" rx="16" fill="none" stroke="#2f7bff" stroke-width="3" />
      {[[15, 612], [375, 612], [15, 741], [375, 741]].map(([x, y]) => <circle cx={x} cy={y} r="8" fill="#fff" stroke="#2f7bff" stroke-width="3" />)}
      {[[96, 483, 1], [250, 250, 2], [195, 612, 3]].map(([x, y, n]) => <g><circle cx={x} cy={y} r="14" fill={n === 2 ? "#e5262b" : "#2f7bff"} stroke="#fff" stroke-width="2.5" /><text x={x} y={y! + 5.5} text-anchor="middle" font-size="16" font-weight="800" fill="#fff" font-family="Archivo">{n}</text></g>)}
    </svg>
  </div>
);
const TOOLS: [string, string][] = [["Tap", IC.hand], ["Pen", IC.pen], ["Arrow", IC.arrow], ["Box", IC.box], ["Note", IC.note], ["Words", IC.words], ["Photo", IC.photo]];
const Tools = () => <div class="tools">{TOOLS.map(([n, d], i) => <button class={i ? "" : "on"}><I d={d} s={pc ? 24 : 22} />{n}</button>)}</div>;
const Did = () => (
  <>{([["1", "New words", <>“Tap a game mode to get started” is now <b>“Pick a game to start”</b></>, ""], ["2", "Your note", <>“Move this up into the corner”</>, "red"], ["3", "Chess Town", <>Picked. Choose what to do with it.</>, ""]] as [string, string, Kids, string][]).map(([n, h, t, k]) => <div class="did"><b class={`pin ${k}`}>{n}</b><span><b>{h}</b><p>{t}</p></span><button class="sq sm" aria-label="Remove"><I d={IC.x} s={16} /></button></div>)}</>
);
const Thing = () => <div class="thing">{([["Bigger", IC.big], ["Smaller", "M10 4v6H4M14 20v-6h6M10 10L3 3M14 14l7 7"], ["Move", IC.move], ["Hide", IC.eye]] as [string, string][]).map(([n, d]) => <button><I d={d} s={20} />{n}</button>)}</div>;
const Draw = () =>
  pc ? (
    <><Top on="Change a page" /><main class="draw"><div><Card h="Pick a screen"><Search ph="Find a screen" />{["Home", "Shop", "Inventory", "Boss Battle: pick a boss", "Your profile", "1 v 1: opponent found", "The end: you won", "Handbook"].map((x, i) => <a class={`scr${i ? "" : " on"}`}>{x}</a>)}</Card><Card h="Show it on"><div class="chips wrap">{["Phone", "Big phone", "Tablet", "Computer"].map((x, i) => <a class={i ? "" : "on"}>{x}</a>)}</div><div class="chips wrap">{["Light", "Dark"].map((x) => <a class={x.toLowerCase() === theme ? "on" : ""}>{x}</a>)}</div></Card></div>
      <div class="cv"><div class="side"><Tools /><div class="tools u"><button><I d={IC.undo} s={24} />Undo</button><button disabled><I d={IC.redo} s={24} />Redo</button></div></div><Stage k={0.755} /></div>
      <div><Card h="Your changes"><Did /><Thing /></Card><Card h="Anything else?"><div class="field tall">The town picture is my favorite part of the page, so give it more room.</div><button class="btn main xl"><I d={IC.send} s={20} />Send</button><p class="mut">Only you see these changes until you put them live.</p></Card></div></main></>
  ) : (
    <><Top title="Change a page" on="" right={<button class="btn main snd"><I d={IC.send} s={17} />Send</button>} /><main class="draw"><div class="line"><div class="chips"><a class="on">Home<I d="M6 9l6 6 6-6" s={14} /></a><a>Phone<I d="M6 9l6 6 6-6" s={14} /></a><a>{theme === "light" ? "Light" : "Dark"}<I d="M6 9l6 6 6-6" s={14} /></a></div><button class="sq sm" aria-label="Undo"><I d={IC.undo} s={18} /></button><button class="sq sm" disabled aria-label="Redo"><I d={IC.redo} s={18} /></button></div>
      <Stage k={0.675} /><div class="sel"><b class="pin">3</b><b>Chess Town</b><Thing /></div><Tools /></main></>
  );

/* ---- My requests ---- */
const STEPS = ["Sent", "Being worked on", "Ready to look at", "Live"];
const Steps = ({ n }: { n: number }) => <ol class="steps">{STEPS.map((x, i) => <li class={i < n ? "done" : i === n ? "now" : ""}><i>{i < n || n === 3 ? <I d={IC.check} s={12} /> : null}</i>{x}</li>)}</ol>;
const Shot = ({ n, l }: { n: string; l: string }) => <figure><figcaption>{l}</figcaption><img src={`/crimg/${n}-${theme}.png`} /></figure>;
const Ready = () => (
  <Card c="req ready"><header><b>30</b><h3>Put the three small buttons above Chess Town<small>Home, sent yesterday</small></h3></header><Steps n={2} />
    <div class="ba"><Shot n="home" l="Before" /><Shot n="moved" l="After" />{pc && <div class="say"><p>The buttons moved up. Nothing else on Home changed, and every screen size was checked.</p><button class="btn main xl">Put it live</button><h4>Something still wrong?</h4><div class="field ph">Type what to fix</div><button class="btn" disabled>Send it back</button></div>}</div>
    {!pc && <><button class="btn main xl">Put it live</button><div class="line"><div class="field ph">Something still wrong?</div><button class="btn" disabled>Send back</button></div></>}
  </Card>
);
const Ask = () => <Card c="req ask"><header><b>31</b><h3>Make the Events button easier to see<small>Home, sent today</small></h3><span class="pill gold">Question for you</span></header><p>Should it glow all the time, or only while the Weekly Cup is open?</p><div class="acts two2"><button class="btn">All the time</button><button class="btn">Only during the Cup</button></div><div class="line"><div class="field ph">Or type your answer</div><button class="btn" disabled>Send</button></div></Card>;
const Row = ({ n, t, s, k }: { n: string; t: string; s: string; k: number }) => <Card c="req"><header><b>{n}</b><h3>{t}<small>{s}</small></h3></header><Steps n={k} /></Card>;
const Requests = () => {
  const rest = <><Row n="32" t="New words on the 1 v 1 search screen" s="1 v 1, sent 20 minutes ago" k={1} /><Row n="33" t="Bigger coins on the Shop page" s="Shop, sent just now" k={0} /><Row n="28" t="New words on the Shop page" s="Shop, live since yesterday" k={3} /></>;
  return <><Top title="My requests" on="My requests" right={<button class="btn main snd">New</button>} />{pc ? <main class="rq"><div><Ready /></div><div><Ask />{rest}</div></main> : <main><Ready /><Ask />{rest}</main>}</>;
};

const s = q.get("s") ?? "home";
render(<div class={`cr ${pc ? "pc" : "mob"}`}>{s === "home" ? <Home /> : s === "player" ? <Player /> : s.startsWith("give") ? <Give s={Number(s[4] ?? 1)} /> : s === "draw" ? <Draw /> : <Requests />}</div>, document.getElementById("app")!);
