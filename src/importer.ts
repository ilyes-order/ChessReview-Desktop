// Lecture de PGN tolérante et rapide. N’importe que des types depuis model.ts (pas de dépendance circulaire à l’exécution).
import {Chess,type Move} from 'chess.js';
import type {Game} from './model';
export type ImportIssue={index:number;label:string;message:string};
const HEADER=/^\s*\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/;
/** Découpe un fichier en parties : un en-tête qui suit des coups ouvre une nouvelle partie, avec ou sans ligne vide. */
export function splitGames(text:string):string[]{
 const out:string[]=[];let cur:string[]=[],moves=false,depth=0;
 for(const line of text.replace(/^\uFEFF/,'').split(/\r?\n/)){
  if(depth===0&&HEADER.test(line)){if(moves){out.push(cur.join('\n'));cur=[];moves=false}cur.push(line);continue}
  if(!line.startsWith('%'))for(const ch of line){if(ch==='{')depth=1;else if(ch==='}')depth=0;else if(ch===';'&&!depth)break}
  if(line.trim())moves=true;cur.push(line);
 }
 if(cur.some(l=>l.trim()))out.push(cur.join('\n'));
 // Des parties sans en-tête peuvent se suivre : un résultat suivi de « 1. » les sépare.
 return out.flatMap(g=>/^\s*\[/.test(g)?[g]:g.split(/(?<=(?:1-0|0-1|1\/2-1\/2|\*)\s*)\n\s*\n(?=\s*1\.)/)).map(g=>g.trim()).filter(Boolean);
}
export function readMovetext(body:string):{sans:string[];clocks:Record<number,string>;result?:string}{
 const sans:string[]=[],clocks:Record<number,string>={};let result:string|undefined,i=0,variation=0;
 while(i<body.length){
  const ch=body[i];
  if(ch==='{'){const e=body.indexOf('}',i);if(e<0)throw Error('Commentaire non fermé.');if(!variation){const t=body.slice(i,e).match(/\[%clk\s+([^\]]+)\]/)?.[1];if(t&&sans.length)clocks[sans.length]=t.trim()}i=e+1;continue}
  if(ch===';'){const e=body.indexOf('\n',i);i=e<0?body.length:e+1;continue}
  if(ch==='('){variation++;i++;continue}if(ch===')'){variation=Math.max(0,variation-1);i++;continue}
  if(/\s/.test(ch)){i++;continue}
  let e=i+1;while(e<body.length&&!/[\s{}();]/.test(body[e]))e++;
  let tok=body.slice(i,e);i=e;if(variation||tok[0]==='$')continue;
  if(/^(1-0|0-1|1\/2-1\/2|\*)$/.test(tok)){result=tok;continue}
  tok=tok.replace(/^\d+(?:\.+|$)/,'').replace(/^\.+/,'').replace(/[!?]+$/,'');if(tok)sans.push(tok.replace(/^0-0-0/,'O-O-O').replace(/^0-0/,'O-O'));
 }
 return {sans,clocks,result};
}
/** Empreinte stable d’une partie : mêmes joueurs, même date, mêmes coups. Sert à refuser les doublons. */
export function gameKey(g:Pick<Game,'white'|'black'|'date'|'initial'>,uci:string){
 const s=[g.white.toLowerCase(),g.black.toLowerCase(),g.date,g.initial,uci].join('|');let a=0x811c9dc5,b=0x1b873593;
 for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,0x5bd1e995);b^=b>>>13}
 return (a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')+'-'+s.length.toString(36);
}
export function parseGame(chunk:string,side:'w'|'b'='w'):Game{
 const h:Record<string,string>={},body:string[]=[];let inHeader=true;
 for(const line of chunk.split(/\r?\n/)){const m=inHeader?line.match(HEADER):null;if(m)h[m[1]]=m[2].replace(/\\(.)/g,'$1');else{if(line.trim())inHeader=false;body.push(line)}}
 const variant=(h.Variant||'').toLowerCase();if(variant&&!/^(standard|chess|from position|normal)$/.test(variant))throw Error('Variante « '+h.Variant+' » non prise en charge.');
 const {sans,clocks,result}=readMovetext(body.join('\n'));if(!sans.length)throw Error('Aucun coup valide.');
 let c:Chess;try{c=h.FEN?new Chess(h.FEN):new Chess()}catch{throw Error('La position de départ (FEN) est invalide.')}
 const moves:Move[]=[];
 for(const [n,s] of sans.entries()){try{moves.push(c.move(s))}catch{throw Error('Coup illégal ou illisible : '+s+' (demi-coup '+(n+1)+').')}}
 const known=(s?:string)=>s&&s!=='?'&&s!=='-'?s:undefined;
 // Une date partielle reste partielle : « 2025.??.?? » devient « 2025 », jamais une date inventée.
 const d=(h.Date||h.UTCDate||'').match(/^(\d{4})(?:\.(\d{2}))?(?:\.(\d{2}))?/),date=d?[d[1],d[2],d[2]&&d[3]].filter(Boolean).join('-'):'';
 const declared=['1-0','0-1','1/2-1/2'].find(r=>r===h.Result||r===result)||'*',mate=c.isCheckmate()?(c.turn()==='w'?'0-1':'1-0'):undefined;
 return {id:crypto.randomUUID(),pgn:chunk,white:known(h.White)||'Blancs',black:known(h.Black)||'Noirs',whiteElo:known(h.WhiteElo),blackElo:known(h.BlackElo),whiteCountry:known(h.WhiteCountry),blackCountry:known(h.BlackCountry),clock:known(h.TimeControl),clocks,date,time:known(h.UTCTime),eco:known(h.ECO),
  // Un mat sur l’échiquier l’emporte sur un en-tête contradictoire, et la contradiction est signalée.
  result:mate??declared,warning:mate&&declared!=='*'&&mate!==declared?'Le résultat indiqué ('+declared+') contredit le mat final.':undefined,side,initial:moves[0].before,analyzed:false,savedAt:Date.now(),
  plies:moves.map(m=>({san:m.san,uci:m.from+m.to+(m.promotion||''),fen:m.after,before:m.before,color:m.color,from:m.from,to:m.to,category:'Bon'}))};
}
/** Importe tout ce qui est lisible et signale le reste, au lieu de refuser le fichier entier. */
export function parseMany(text:string,side:'w'|'b'='w'):{games:Game[];issues:ImportIssue[]}{
 const games:Game[]=[],issues:ImportIssue[]=[];
 splitGames(text).forEach((chunk,i)=>{try{games.push(parseGame(chunk,side))}catch(e){const n=(t:string)=>chunk.match(new RegExp('\\['+t+'\\s+"([^"]*)"'))?.[1];
  issues.push({index:i+1,label:n('White')||n('Black')?(n('White')||'?')+' — '+(n('Black')||'?'):'Partie '+(i+1),message:e instanceof Error?e.message:'PGN illisible.'})}});
 return {games,issues};
}
/** Décode un fichier PGN : UTF-8 si valide, sinon Windows-1252, fréquent dans les anciens fichiers. */
export function decodePgn(bytes:Uint8Array){try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{return new TextDecoder('windows-1252').decode(bytes)}}
