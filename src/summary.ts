// Résumé d’une partie analysée : tout ce que les bilans utilisent. Calculé une fois, stocké, puis agrégé sans rejouer la partie.
import {Chess,type Square} from 'chess.js';
import {ANALYSIS_VERSION,accuracyOrNull,humanPoints,phaseAccuracy,initialSeconds,type Category,type Game,type Ply} from './model';
export const SUMMARY_VERSION=ANALYSIS_VERSION+'/2';
export const errorTags=['Mat subi','Mat manqué','Fourchette subie','Matériel perdu','Gain manqué','Position affaiblie'] as const;
export type ErrorTag=typeof errorTags[number];
export const skillNames=['Tactique','Conversion','Défense','Positions équilibrées'] as const;
export type SkillName=typeof skillNames[number];
export type PhaseKey='O'|'M'|'F';
/** [coups, réussis] : réussi = perte ≤ 0,05 point attendu. */
export type Ratio=[number,number];
/** acc vaut null quand tous les coups étaient forcés : aucune précision n’est mesurable. */
export type SideSummary={n:number;acc:number|null;cats:Partial<Record<Category,number>>;loss:number;err:number;
 phases:Partial<Record<PhaseKey,{n:number;ok:number;err:number;acc:number|null}>>;tags:Partial<Record<ErrorTag,number>>;skills:Partial<Record<SkillName,Ratio>>;
 max:number;min:number;time?:{moves:number;used:number;low:Ratio;normal:Ratio};errors:[number,string,Category,ErrorTag,number][]};
export type GameSummary={w:SideSummary;b:SideSummary;swings:number;decisive?:number};
export const isError=(c:Category)=>c==='Erreur'||c==='Gaffe'||c==='Manqué';
const worth:Record<string,number>={p:1,n:3,b:3,r:5,q:9,k:0};
const material=(c:Chess,color:'w'|'b')=>c.board().flat().reduce((s,x)=>s+(x?(x.color===color?1:-1)*worth[x.type]:0),0);
/** Bilan matériel d’une variante pour un joueur, mesuré quand l’échange est terminé (le coup suivant ne capture pas). */
export function lineGain(fen:string,moves:string[],color:'w'|'b',from:number,limit=6):number{
 const c=new Chess(fen);let settled=material(c,color)-from;
 for(let i=0;i<Math.min(limit,moves.length);i++){let m;try{const u=moves[i];m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})}catch{break}
  const next=moves[i+1];let quiet=true;if(next&&i+1<limit){quiet=!c.get(next.slice(2,4) as Square)&&!next[4]}
  if(quiet||i===Math.min(limit,moves.length)-1)settled=material(c,color)-from;void m}
 return settled;
}
/** La réponse attaque-t-elle au moins deux cibles sérieuses (roi, pièce mieux cotée ou non défendue) ? */
export function isFork(fen:string,reply:string):boolean{
 try{const c=new Chess(fen),m=c.move({from:reply.slice(0,2),to:reply.slice(2,4),promotion:reply[4]}),me=m.color,you=me==='w'?'b':'w',v=worth[m.promotion??m.piece];let n=0;
  for(const x of c.board().flat())if(x&&x.color===you&&x.type!=='p'&&c.attackers(x.square,me).includes(m.to)&&(x.type==='k'||worth[x.type]>v||!c.attackers(x.square,you).length))n++;
  return n>=2}catch{return false}
}
const forMover=(e:{mate?:number}|undefined,c:'w'|'b')=>e?.mate===undefined?0:(e.mate>0)===(c==='w')?1:-1;
export function errorTag(p:Ply):ErrorTag{
 const pre=p.pre!,post=p.post!;
 if(forMover(post,p.color)<0&&forMover(pre,p.color)>=0)return 'Mat subi';
 if(forMover(pre,p.color)>0&&forMover(post,p.color)<=0)return 'Mat manqué';
 const base=material(new Chess(p.before),p.color),played=lineGain(p.before,[p.uci,...post.pv],p.color,base),best=lineGain(p.before,pre.pv,p.color,base);
 if(best-played>=2){if(played<=-2)return post.pv[0]&&isFork(p.fen,post.pv[0])?'Fourchette subie':'Matériel perdu';if(best>=2)return 'Gain manqué'}
 return 'Position affaiblie';
}
/** Une occasion tactique existe avant le coup : mat forcé ou gain d’au moins 2 points dans la meilleure variante. */
export function tacticalChance(p:Ply):boolean{return forMover(p.pre,p.color)>0||lineGain(p.before,p.pre!.pv,p.color,material(new Chess(p.before),p.color))>=2}
const seconds=(t?:string)=>{if(!t)return undefined;const a=t.split(':').map(Number);return a.some(Number.isNaN)?undefined:a.reduce((s,x)=>s*60+x,0)};
export function summarize(g:Game):GameSummary{
 const base=initialSeconds(g.clock),inc=Number(g.clock?.match(/\+(\d+)/)?.[1]||0),out={} as Record<'w'|'b',SideSummary>;
 for(const s of ['w','b'] as const){
  const own=g.plies.map((p,i)=>({p,i})).filter(({p})=>p.color===s&&p.pre&&p.post),r:SideSummary={n:own.length,acc:accuracyOrNull(g.plies,s),cats:{},loss:0,err:0,phases:{},tags:{},skills:{},max:0,min:1,errors:[]};
  const add=(k:SkillName,ok:boolean)=>{const x=r.skills[k]??=[0,0];x[0]++;if(ok)x[1]++};
  let left=base,clocked=0,used=0;const low:Ratio=[0,0],normal:Ratio=[0,0];
  for(const {p,i} of own){
   const loss=p.humanLoss??0,ok=loss<=.05,bad=isError(p.category),before=humanPoints(p.pre!,s),after=humanPoints(p.post!,s);
   r.cats[p.category]=(r.cats[p.category]??0)+1;r.loss+=loss;r.max=Math.max(r.max,before,after);r.min=Math.min(r.min,before,after);
   const k:PhaseKey=p.phase==='Ouverture'?'O':p.phase==='Finale'?'F':'M',ph=r.phases[k]??={n:0,ok:0,err:0,acc:0};ph.n++;if(ok)ph.ok++;if(bad)ph.err++;
   // Les compétences ne dépendent que de la situation avant le coup ; les coups forcés et théoriques ne prouvent rien.
   if(!p.forced&&p.category!=='Théorique'){if(tacticalChance(p))add('Tactique',ok);if(before>=.7)add('Conversion',ok);else if(before<=.35)add('Défense',ok);else if(before>=.42&&before<=.58)add('Positions équilibrées',ok)}
   if(bad){r.err++;const t=errorTag(p);r.tags[t]=(r.tags[t]??0)+1;r.errors.push([i,p.san,p.category,t,Math.round(loss*1000)/1000])}
   const now=seconds(g.clocks?.[i+1]);if(base!==undefined&&now!==undefined){const start=left??now,limit=Math.max(20,base*.1);if(left!==undefined){clocked++;used+=Math.max(0,start+inc-now);const z=start<=limit?low:normal;z[0]++;if(!bad)z[1]++}left=now}else left=undefined;
  }
  for(const [k,name] of [['O','Ouverture'],['M','Milieu de partie'],['F','Finale']] as const)if(r.phases[k])r.phases[k]!.acc=phaseAccuracy(g.plies,s,name);
  if(clocked)r.time={moves:clocked,used:Math.round(used),low,normal};
  r.errors=r.errors.sort((a,b)=>b[4]-a[4]).slice(0,8);r.loss=Math.round(r.loss*1000)/1000;r.max=Math.round(r.max*1000)/1000;r.min=Math.round(r.min*1000)/1000;out[s]=r;
 }
 // Moment décisif : dernier coup qui fait passer la partie d’un camp à l’autre (ou de l’équilibre à l’avantage) sans retour.
 let decisive:number|undefined,state=0,swings=0;g.plies.forEach((p,i)=>{if(!p.post)return;const x=humanPoints(p.post,'w'),n=x>=.7?1:x<=.3?-1:0;if(n!==state){if(n&&state&&n!==state)swings++;if(n){decisive=i}state=n}});
 return {...out,swings,decisive:state?decisive:undefined};
}
