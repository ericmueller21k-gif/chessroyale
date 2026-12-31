import { botCommands, newBattle, newBotMemory, step } from "@chessroyale/chess/rush";
const mix=["pawn","hand","bishop","fork","pawn","knight","hand","jester","pawn","broker","hand","passer"] as any[];
const cheap=["pawn","hand","passer","bishop"] as any[];
for (const skill of ["easy","normal","hard"] as const) for (const mode of ["one","moves","spread"]) for (const [nm,seq] of [["mix",mix],["cheap",cheap]] as const) {
 const mins:number[]=[];let win=0;const N=100;
 for(let s=1;s<=N;s++){const b=newBattle(s,[[],[]]);const m=newBotMemory(s*2+2);let n=0;
  while(!b.over&&b.tick<12000){const cmds:any[]=[...botCommands(b,1,skill,m)];
   if(b.tick%24===(s%24)){ if((mode==="moves"&&n%4===0)||mode==="spread")cmds.push({do:"aim",side:0,file:(n*7+s)%8}); cmds.push({do:"send",side:0,piece:seq[n%seq.length]});n++;}
   step(b,cmds);}
  mins.push(b.tick/1200);if(b.over?.winner===0)win++;}
 mins.sort((a,b)=>a-b);console.log(skill,mode,nm,"win",win+"%","median",mins[N/2].toFixed(2),"under 1 min",mins.filter(x=>x<1).length+"%");}
