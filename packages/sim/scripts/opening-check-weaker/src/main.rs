// walk visits <set.json> <tsv...>  : each time a game reaches a set position, the next 6 half-moves, known or not, and the seconds
// walk tree <minElo> <maxPly> <minCount> <tsv...> : positions strong games reach, with move counts (to build a set)
use shakmaty::{Chess,Position,EnPassantMode,CastlingMode,san::San,fen::{Fen,Epd},zobrist::{Zobrist64,ZobristHash}};
use std::{collections::HashMap,io::{BufRead,BufReader,BufWriter,Write},fs::File};
use rayon::prelude::*;
fn z(p:&Chess)->u64{p.zobrist_hash::<Zobrist64>(EnPassantMode::Legal).0}
fn pos(f:&str)->Chess{let n=f.split(' ').count();let s=if n==4{format!("{} 0 1",f)}else{f.to_string()};let fen:Fen=s.parse().unwrap();fen.into_position(CastlingMode::Standard).unwrap()}
fn norm(s:&str)->&str{s.trim_end_matches(|c|c=='+'||c=='#')}
fn files<F:Fn(&str)->Option<String>+Sync>(fs:&[String],f:F){
 let o:Vec<String>=fs.par_iter().map(|p|{let mut out=String::new();for l in BufReader::with_capacity(1<<20,File::open(p).unwrap()).lines(){if let Some(s)=f(&l.unwrap()){out.push_str(&s)}}out}).collect();
 let mut w=BufWriter::new(std::io::stdout());for s in o{w.write_all(s.as_bytes()).unwrap()}}
fn main(){let a:Vec<String>=std::env::args().collect();match a[1].as_str(){
"visits"=>{
 let j:serde_json::Value=serde_json::from_reader(File::open(&a[2]).unwrap()).unwrap();
 let mut start:HashMap<u64,usize>=HashMap::new();let mut plain:std::collections::HashSet<(usize,u64)>=Default::default();let mut known:HashMap<(usize,u64),Vec<String>>=HashMap::new();
 for (i,e) in j.as_array().unwrap().iter().enumerate(){start.insert(z(&pos(e["fen"].as_str().unwrap())),i);
  for (k,v) in e["known"].as_object().unwrap(){known.insert((i,z(&pos(k))),v.as_array().unwrap().iter().map(|m|norm(m.as_str().unwrap()).to_string()).collect());}
  if let Some(pl)=e["plain"].as_array(){for k in pl{plain.insert((i,z(&pos(k.as_str().unwrap()))));}}}
 files(&a[3..],|l|{let f:Vec<&str>=l.split('\t').collect();if f.len()<11{return None}
  let sans:Vec<&str>=f[9].split(' ').collect();let clk:Vec<i32>=f[10].split(' ').filter_map(|x|x.parse().ok()).collect();let inc:i32=f[3].parse().unwrap();let base:i32=f[2].parse().unwrap();
  let mut p=Chess::default();let mut ks=vec![z(&p)];let mut legal=vec![p.legal_moves().len()];
  for s in sans.iter().take(26){let m=s.parse::<San>().ok()?.to_move(&p).ok()?;p.play_unchecked(&m);ks.push(z(&p));legal.push(p.legal_moves().len())}
  let mut out=String::new();
  for (ply,k) in ks.iter().enumerate(){if let Some(&i)=start.get(k){
   // idx speed base inc wh bh we be startply then san:known:sec per half-move (known 0/1, x = position not in the set)
   out.push_str(&format!("{}\t{}\t{}\t{}\t{}\t{}\t{}\t{}\t{}",i,f[1],base,inc,f[4],f[5],f[6],f[7],ply));
   for d in 0..6{let q=ply+d;if q>=sans.len()||q>=ks.len(){break}
    let kn=match known.get(&(i,ks[q])){None=>'x',Some(v)=>if v.iter().any(|m|m==norm(sans[q])){if plain.contains(&(i,ks[q])){'p'}else{'1'}}else{if plain.contains(&(i,ks[q])){'q'}else{'0'}}};
    let sec=if clk.len()>q{let b=if q>=2{clk[q-2]}else{base};b-clk[q]+if q>=2{inc}else{0}}else{-1};
    out.push_str(&format!("\t{}:{}:{}",norm(sans[q]),kn,sec));}
   out.push('\n');}}
  if out.is_empty(){None}else{Some(out)}});}
"tree"=>{let me:i32=a[2].parse().unwrap();let mp:usize=a[3].parse().unwrap();let mc:u32=a[4].parse().unwrap();
 type T=HashMap<u64,(Chess,String,u32,HashMap<String,u32>)>;
 let m=a[5..].par_iter().map(|p|{let mut t:T=HashMap::new();
  for l in BufReader::with_capacity(1<<20,File::open(p).unwrap()).lines(){let l=l.unwrap();let f:Vec<&str>=l.split('\t').collect();if f.len()<11{continue}
   if f[6].parse::<i32>().unwrap()<me||f[7].parse::<i32>().unwrap()<me{continue}
   let mut b=Chess::default();let mut line=String::new();
   for (i,s) in f[9].split(' ').enumerate(){if i>mp{break}let mv=match s.parse::<San>().ok().and_then(|x|x.to_move(&b).ok()){Some(m)=>m,None=>break};
    let e=t.entry(z(&b)).or_insert_with(||(b.clone(),line.clone(),0,HashMap::new()));e.2+=1;*e.3.entry(norm(s).to_string()).or_insert(0)+=1;
    b.play_unchecked(&mv);if i>0{line.push(' ')}line.push_str(s);}}
  t}).reduce(HashMap::new,|mut x,y|{for(k,v)in y{match x.get_mut(&k){Some(e)=>{e.2+=v.2;for(m,c)in v.3{*e.3.entry(m).or_insert(0)+=c}},None=>{x.insert(k,v);}}}x});
 let mut w=BufWriter::new(std::io::stdout());
 for (_,(b,line,n,mv)) in m{if n<mc{continue}let mut v:Vec<_>=mv.into_iter().collect();v.sort_by(|a,b|b.1.cmp(&a.1));
  writeln!(w,"{}\t{}\t{}\t{}\t{}",n,Epd::from_position(b.clone(),EnPassantMode::Legal),line,b.legal_moves().len(),v.iter().map(|(m,c)|format!("{}:{}",m,c)).collect::<Vec<_>>().join(" ")).unwrap();}}
"own"=>{ // own <known.tsv> <files in order of time...> : each person's own positions
 let mut kn:HashMap<u64,(bool,Vec<u32>)>=HashMap::new();let hs=|s:&str|->u32{let mut x=2166136261u32;for b in norm(s).bytes(){x=(x^b as u32).wrapping_mul(16777619)}x};
 for l in BufReader::new(File::open(&a[2]).unwrap()).lines(){let l=l.unwrap();let f:Vec<&str>=l.split('\t').collect();kn.insert(z(&pos(f[0])),(f[1]=="1",f[2].split(' ').map(|m|hs(m)).collect()));}
 // who,pos,order,move,path,elo,day,ply,sec,known,speed
 type R=(u64,u64,u64,u32,u32,u16,u8,u8,i16,bool,bool);
 let mut v:Vec<R>=a[3..].par_iter().enumerate().flat_map_iter(|(fi,p)|{let mut o:Vec<R>=vec![];
  for (li,l) in BufReader::with_capacity(1<<20,File::open(p).unwrap()).lines().enumerate(){let l=l.unwrap();let f:Vec<&str>=l.split('\t').collect();if f.len()<11{continue}
   let el=[f[6].parse::<u16>().unwrap_or(0),f[7].parse::<u16>().unwrap_or(0)];
   let bd=|e:u16|e>=2000||(e>=950&&e%200>=150)||(e>=950&&e%200<=50);if !bd(el[0])&&!bd(el[1]){continue}
   let who=[u64::from_str_radix(f[4],16).unwrap(),u64::from_str_radix(f[5],16).unwrap()];let day:u8=f[0].parse().unwrap();
   let clk:Vec<i32>=f[10].split(' ').filter_map(|x|x.parse().ok()).collect();let inc:i32=f[3].parse().unwrap();
   let mut b=Chess::default();let mut path=7u32;
   for (i,s) in f[9].split(' ').enumerate(){if i>19{break}
    if i>=5&&bd(el[i%2]){if let Some((pl,ms))=kn.get(&z(&b)){if !*pl{let m=hs(s);let sec=if clk.len()>i{clk[i-2]-clk[i]+inc}else{-1};
     o.push((who[i%2],z(&b),((fi as u64)<<32)|li as u64,m,path,el[i%2],day,i as u8,sec as i16,ms.contains(&m),f[1]=="b"));}}}
    let mv=match s.parse::<San>().ok().and_then(|x|x.to_move(&b).ok()){Some(m)=>m,None=>break};path=(path^hs(s)).wrapping_mul(16777619);b.play_unchecked(&mv);}}
  o}).collect();
 eprintln!("{} records",v.len());v.par_sort_unstable();
 let mut w=BufWriter::new(std::io::stdout());let mut i=0;
 // last visit of each person to each position: band elo, who, ply, speed, seen before, right before, how many different known moves before, days since, new path?, own?, known?, sec ; and F rows: first visit
 while i<v.len(){let mut j=i;while j<v.len()&&v[j].0==v[i].0&&v[j].1==v[i].1{j+=1}
  let g=&v[i..j];let x=&g[j-i-1];let pr=&g[..j-i-1];
  let r=pr.iter().filter(|y|y.9).count();
  if pr.is_empty(){writeln!(w,"{}\t{:x}\t{}\t{}\t0\t0\t0\t0\t0\t{}\t{}\t{:x}",x.5,x.0>>16,x.7,if x.10{'b'}else{'r'},x.9 as u8,x.8,x.1>>32).unwrap();}
  else{let f=&g[0];writeln!(w,"{}\t{:x}\t{}\t{}\t{}\t{}\t{}\t{}\t{}\t{}\t{}\t{:x}",x.5,x.0>>16,x.7,if x.10{'b'}else{'r'},pr.len(),r,x.6-pr[pr.len()-1].6,!pr.iter().any(|y|y.4==x.4) as u8,
    (pr.iter().any(|y|y.9&&y.3==x.3) as u8)*2+(pr.iter().any(|y|y.3==x.3) as u8),x.9 as u8,x.8,x.1>>32).unwrap();
   writeln!(w,"{}\t{:x}\t{}\t{}\t0\t0\t0\t0\t0\t{}\t{}\t{:x}",f.5,f.0>>16,f.7,if f.10{'b'}else{'r'},f.9 as u8,f.8,f.1>>32).unwrap();}
  i=j;}}
_=>{}}}
