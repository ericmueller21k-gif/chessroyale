// Shared record format. A player is a salted hash only: no name is ever written.
use std::io::{Read,Write};
pub const MAXP:usize=32;
#[derive(Clone)]
pub struct G{pub w:u64,pub b:u64,pub we:u16,pub be:u16,pub base:u16,pub inc:u8,pub rapid:u8,pub t:u32,pub mv:Vec<u16>,pub ck:Vec<u16>}
pub fn put(o:&mut impl Write,g:&G){let mut v=Vec::with_capacity(160);
 v.extend(g.w.to_le_bytes());v.extend(g.b.to_le_bytes());v.extend(g.we.to_le_bytes());v.extend(g.be.to_le_bytes());v.extend(g.base.to_le_bytes());
 v.push(g.inc);v.push(g.rapid);v.extend(g.t.to_le_bytes());v.extend([0u8,0]);v.push(g.mv.len() as u8);
 for m in &g.mv{v.extend(m.to_le_bytes())} for c in &g.ck{v.extend(c.to_le_bytes())} o.write_all(&v).unwrap();}
pub fn load(path:&str)->Vec<G>{let mut d=vec![];std::fs::File::open(path).unwrap().read_to_end(&mut d).unwrap();let mut i=0;let mut r=vec![];
 let u16a=|i:usize|u16::from_le_bytes([d[i],d[i+1]]);
 while i+31<=d.len(){let n=d[i+30] as usize; if i+31+4*n>d.len(){break}
  r.push(G{w:u64::from_le_bytes(d[i..i+8].try_into().unwrap()),b:u64::from_le_bytes(d[i+8..i+16].try_into().unwrap()),we:u16a(i+16),be:u16a(i+18),base:u16a(i+20),inc:d[i+22],rapid:d[i+23],
   t:u32::from_le_bytes(d[i+24..i+28].try_into().unwrap()),mv:(0..n).map(|k|u16a(i+31+2*k)).collect(),ck:(0..n).map(|k|u16a(i+31+2*n+2*k)).collect()});
  i+=31+4*n;} r}
use shakmaty::{Chess,Position,Move,Square,Role,EnPassantMode,CastlingMode,zobrist::{Zobrist64},uci::UciMove,fen::Epd,san::SanPlus};
pub fn dec(pos:&Chess,m:u16)->Option<Move>{let f=Square::new((m&63)as u32);let t=Square::new((m>>6&63)as u32);
 let p=match m>>12{4=>Some(Role::Queen),3=>Some(Role::Rook),2=>Some(Role::Bishop),1=>Some(Role::Knight),_=>None};
 UciMove::Normal{from:f,to:t,promotion:p}.to_move(pos).ok()}
pub fn key(p:&Chess)->u64{p.zobrist_hash::<Zobrist64>(EnPassantMode::Legal).0}
pub fn epd(p:&Chess)->String{Epd::from_position(p,EnPassantMode::Legal).to_string()}
pub fn uci(m:&Move)->String{m.to_uci(CastlingMode::Standard).to_string()}
pub fn sans(p:&Chess,s:&str)->(Chess,Vec<Move>){let mut p=p.clone();let mut v=vec![];for t in s.split_whitespace(){let m=t.parse::<SanPlus>().unwrap().san.to_move(&p).unwrap();v.push(m);p.play_unchecked(m);}(p,v)}
pub fn mirror_enc(m:&Move)->u16{let f=m.from().map(|s|s as u16).unwrap_or(0);let t=m.to() as u16;let p=match m.promotion(){Some(Role::Queen)=>4,Some(Role::Rook)=>3,Some(Role::Bishop)=>2,Some(Role::Knight)=>1,_=>0};f|t<<6|p<<12}
pub fn files(dir:&str)->Vec<String>{let mut v:Vec<String>=std::fs::read_dir(dir).unwrap().map(|e|e.unwrap().path().to_string_lossy().to_string()).filter(|p|p.ends_with(".bin")).collect();v.sort();v}
