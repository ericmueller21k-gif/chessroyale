import { gunzipSync } from "node:zlib"; import { readFileSync } from "node:fs";
import { duelSkip } from "/home/user/chessroyale/packages/anticheat/src/index.ts"; import { FAIRPLAY } from "/home/user/chessroyale/packages/core/src/index.ts";
const g=JSON.parse(gunzipSync(readFileSync("/home/user/chessroyale/packages/sim/data/fairplay-bank.json.gz")).toString()); let own=[0,0,0],c=[0,0,0];
for(const x of g)for(const p of x.positions){ if(p.ply<8)continue; const b=Math.min(2,Math.floor((p.ply-8)/8)); const top=p.top; const exp=top.map((t:any)=>t[1]); const be=Math.max(...exp); const L=exp.map((e:number)=>(be-e)*100).sort((a:number,b:number)=>a-b);
 own[b]++; if(duelSkip({ply:p.ply,move:top[0][0],best:top[0][0],loss:0,rank:1,bestExp:be,gap:L[1]??null,near:L.filter((l:number)=>l<=FAIRPLAY.deep.nearBestLoss).length,legal:p.legal,...(p.lastCap&&top[0][0].slice(2,4)===p.last?.slice(2,4)?{recapture:true}:{})} as any)===null)c[b]++; }
console.log("counted share by own moves 1-4, 5-8, 9+ past the book:",c.map((x,i)=>(x/own[i]).toFixed(2)));
