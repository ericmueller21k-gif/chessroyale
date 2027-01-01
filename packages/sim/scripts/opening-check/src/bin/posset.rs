// posset <lines.txt> <dir of the earlier month> <out.json> <how many>: the moves 2200+ play, tree of 6 half-moves, known = 10% or more
use ob::*;use shakmaty::*;use std::collections::{HashMap,HashSet,BTreeMap};use shakmaty::san::SanPlus;
struct N{pos:Chess,d:u32}
fn main(){let a:Vec<String>=std::env::args().collect();let gs:Vec<G>=files(&a[2]).iter().flat_map(|f|load(f)).collect();
 let mut cnt:HashMap<u64,HashMap<u16,u32>>=HashMap::new();
 for g in &gs{let mut p=Chess::default();for(i,m)in g.mv.iter().enumerate().take(24){if (if i%2==0{g.we}else{g.be})>=2200{*cnt.entry(key(&p)).or_default().entry(*m).or_default()+=1;}let Some(mm)=dec(&p,*m)else{break};p.play_unchecked(mm);}}
 eprintln!("games {} positions {}",gs.len(),cnt.len());
 let mut out=vec![];
 for l in std::fs::read_to_string(&a[1]).unwrap().lines(){let(name,line)=l.split_once('|').unwrap();let(start,mvs)=sans(&Chess::default(),line);
  let mut nodes:BTreeMap<(u32,String),String>=BTreeMap::new();let mut seen=HashSet::new();let mut q=std::collections::VecDeque::from([N{pos:start.clone(),d:0}]);let mut first=(0,0.0,0);let mut thin=0;let mut full=0;
  let mut last:HashMap<u64,Option<Square>>=HashMap::new();last.insert(key(&start),None);
  while let Some(n)=q.pop_front(){if n.d>=6||!seen.insert(key(&n.pos)){continue}
   let e=HashMap::new();let c=cnt.get(&key(&n.pos)).unwrap_or(&e);let t:u32=c.values().sum();
   if t<50{thin+=1;continue} if n.d==5{full+=1}
   let mut v:Vec<(u16,u32)>=c.iter().map(|(a,b)|(*a,*b)).collect();v.sort_by_key(|x|(std::cmp::Reverse(x.1),x.0));
   let k:Vec<_>=v.iter().filter(|x|x.1 as f64>=0.0995*t as f64).collect();
   let cap=last[&key(&n.pos)];let top=dec(&n.pos,v[0].0).unwrap();let share=v[0].1 as f64/t as f64;
   let plain=if n.pos.is_check(){"check"}else if cap.is_some()&&top.is_capture()&&cap==Some(top.to()){"recapture"}else if share>=0.9{"one move"}else{""};
   if n.d==0{first=(t,share,k.len())}
   let ks:Vec<String>=k.iter().map(|x|{let m=dec(&n.pos,x.0).unwrap();let mut s=n.pos.clone();let san=SanPlus::from_move_and_play_unchecked(&mut s,m);last.insert(key(&s),if m.is_capture(){Some(m.to())}else{None});
     q.push_back(N{pos:s,d:n.d+1});format!("{{\"uci\":\"{}\",\"san\":\"{}\",\"share\":{:.2}}}",uci(&m),san,x.1 as f64/t as f64)}).collect();
   nodes.insert((n.d,epd(&n.pos)),format!("{{\"ply\":{},\"games\":{},\"plain\":\"{}\",\"known\":[{}]}}",n.d,t,plain,ks.join(",")));}
  let pl=nodes.values().filter(|s|!s.contains("\"plain\":\"\"")).count();
  eprintln!("{:38} n {:6} top {:.2} known {} nodes {} plain {} thin {} depth6 {}",name,first.0,first.1,first.2,nodes.len(),pl,thin,full);
  if first.0<50||nodes.iter().next().map(|x|!x.1.contains("\"plain\":\"\"")).unwrap_or(true){continue}
  out.push((first.0,format!("  {{\"name\":\"{}\",\"line\":\"{}\",\"epd\":\"{}\",\"startMoves\":[{}],\"nodes\":{{\n{}\n  }}}}",name,line,epd(&start),mvs.iter().map(|m|format!("\"{}\"",uci(m))).collect::<Vec<_>>().join(","),
   nodes.iter().map(|(k,v)|format!("    \"{}\":{}",k.1,v)).collect::<Vec<_>>().join(",\n"))));}
 let keep:usize=a[4].parse().unwrap();out.sort_by_key(|x|std::cmp::Reverse(x.0));out.truncate(keep);
 std::fs::write(&a[3],format!("[\n{}\n]\n",out.iter().map(|x|x.1.clone()).collect::<Vec<_>>().join(",\n"))).unwrap();eprintln!("kept {}",out.len());}
