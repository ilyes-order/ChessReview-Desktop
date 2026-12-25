// Forme compacte d’une analyse : une évaluation par position (et non deux par coup). Les étiquettes sont toujours recalculées à la lecture.
import {Chess} from 'chess.js';
import {ANALYSIS_VERSION,labelPly,type Eval,type Game,type Ply} from './model';
import {openingOf} from './openings';
type Num=number|null;
/** [cp, mat, profondeur, wdl|0, variante, seconde ligne: coup, cp, mat, wdl|0] */
export type PackedEval=[number,Num,number,number[]|0,string,string?,number?,Num?,(number[]|0)?];
export type PackedAnalysis={v:1;meta:NonNullable<Game['analysis']>;evals:PackedEval[]};
const w=(x?:Eval['wdl'])=>x?[x.white,x.draw,x.black]:0 as const,uw=(x?:number[]|0)=>x?{white:x[0],draw:x[1],black:x[2]}:undefined;
export function packEval(e:Eval):PackedEval{
 const s=e.candidates?.find(c=>c.move!==e.pv[0]),mate=e.mate??null,pv=e.pv.join(' ');
 return s?[e.cp,mate,e.depth,w(e.wdl),pv,s.move,s.cp,s.mate??null,w(s.wdl)]:[e.cp,mate,e.depth,w(e.wdl),pv];
}
export function unpackEval(p:PackedEval):Eval{
 const pv=p[4]?p[4].split(' '):[],e:Eval={cp:p[0],mate:p[1]??undefined,depth:p[2],wdl:uw(p[3]),pv};
 if(pv.length)e.candidates=[{move:pv[0],cp:e.cp,mate:e.mate,wdl:e.wdl},...(p[5]?[{move:p[5],cp:p[6]!,mate:p[7]??undefined,wdl:uw(p[8])}]:[])];
 return e;
}
export function packAnalysis(g:Game):PackedAnalysis|null{
 if(!g.analyzed||!g.plies.length||g.plies.some(p=>!p.pre||!p.post))return null;
 const depth=Math.max(0,...g.plies.map(p=>p.pre!.depth));
 return {v:1,meta:g.analysis??{version:'ancienne',engine:'Stockfish 19',mode:'depth',depth,time:0,threads:0},evals:[packEval(g.plies[0].pre!),...g.plies.map(p=>packEval(p.post!))]};
}
/** Applique une analyse compacte à une partie non analysée, avec les règles d’étiquetage actuelles. */
export function applyAnalysis(g:Game,a:PackedAnalysis):Game{
 if(a.evals.length!==g.plies.length+1)throw Error('Analyse enregistrée incompatible avec la partie.');
 const e=a.evals.map(unpackEval),opening=openingOf(g),plies:Ply[]=[];
 g.plies.forEach((p,i)=>plies.push(labelPly(p,i,e[i],e[i+1],plies.at(-1),opening)));
 return {...g,plies,analyzed:true,analysis:{...a.meta,version:ANALYSIS_VERSION}};
}
/** Reconstruit les demi-coups depuis la liste UCI, sans relire le PGN. */
export function pliesFromUci(initial:string,uci:string):Ply[]{
 const c=new Chess(initial);return uci.split(' ').filter(Boolean).map(u=>{const m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});return {san:m.san,uci:u,fen:m.after,before:m.before,color:m.color,from:m.from,to:m.to,category:'Bon'}});
}
