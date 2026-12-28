import { NEW, OLD } from "/tmp/claude-0/s/881837694579/scratchpad/banter/new.mjs";
import { TOWER_BANTER } from "/home/user/chessroyale/packages/app/src/characters/tower-banter.ts";
const chars=15,maxRows=3;
const rowsOf=(t:string)=>{let r=1,at=0;for(const w of t.split(" ")){if(at&&at+1+w.length>chars)[r,at]=[r+1,w.length];else at+=(at?1:0)+w.length;}return r;};
const pagesOf=(l:string)=>{const p:string[]=[];for(const s of l.match(/[^.!?]+[.!?]+\)?/g)??[l]){const m=p.length?`${p.at(-1)} ${s.trim()}`:"";if(m&&rowsOf(m)<=maxRows)p[p.length-1]=m;else p.push(s.trim());}return p;};
const six=Object.keys(NEW),old=Object.keys(OLD),all=[...old,...six];let n=0,bad=0;
const seen=new Map<string,string>();
for(const t of Object.values(TOWER_BANTER))for(const ls of Object.values(t))for(const l of ls)seen.set(l,"old");
for(const a of all)for(const b of all){if(a===b||(old.includes(a)&&old.includes(b)))continue;const ls=((NEW as any)[a]??(OLD as any)[a])[b];if(!ls||ls.length<2){console.log("MISSING",a,b);bad++;continue;}
for(const l of ls){n++;const p=pagesOf(l);const why=[l.length>70&&"long",p.join(" ")!==l&&"join",p.length>2&&"pages",p.some(x=>rowsOf(x)>maxRows)&&"rows",l.split(" ").some(w=>w.length>15)&&"word",seen.has(l)&&"dup"].filter(Boolean);seen.set(l,a);if(why.length){bad++;console.log(why.join(),a,b,JSON.stringify(p));}}}
console.log(n,"lines",bad,"bad");
