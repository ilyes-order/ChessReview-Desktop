// Bilan global : agrégation des résumés de parties, tendances et recommandations justifiées. Fonctions pures, sans accès disque.
import {en,t,trName,trOpening} from './i18n';
import type {Category} from './model';
import {errorTags,skillNames,type ErrorTag,type GameSummary,type PhaseKey,type SideSummary,type SkillName} from './summary';
import {baselineError,baselineFor,type Baseline} from './baseline';
export type Row={id:string;white:string;black:string;white_elo:number|null;black_elo:number|null;date:string;time?:string|null;result:string;clock?:string|null;opening?:string|null;plies:number;data?:string};
export type PlayerGame={id:string;date:string;color:'w'|'b';score:number|null;elo?:number;opponent:string;opponentElo?:number;opening:string;cadence:Cadence;plies:number;side?:SideSummary;other?:SideSummary};
export type Cadence='Bullet'|'Blitz'|'Rapide'|'Classique'|'Correspondance'|'Inconnue';
export type Interval={value:number;low:number;high:number;n:number};
export type Confidence='insuffisant'|'indicatif'|'solide';
export function cadenceOf(clock?:string|null):Cadence{
 if(!clock)return 'Inconnue';if(clock.includes('/')&&/^1\//.test(clock))return 'Correspondance';const m=clock.match(/^(\d+)(?:\+(\d+))?$/);if(!m)return 'Inconnue';
 const t=+m[1]+40*+(m[2]||0);return t<180?'Bullet':t<600?'Blitz':t<1800?'Rapide':'Classique';
}
/** Famille d’ouverture : le nom avant la première virgule. */
export const family=(name?:string|null)=>name?.split(',')[0].trim()||'Ouverture non reconnue';
export function toPlayerGame(r:Row,player:string):PlayerGame|null{
 const n=player.toLowerCase(),color=r.white.toLowerCase()===n?'w':r.black.toLowerCase()===n?'b':null;if(!color)return null;
 const score=r.result==='1/2-1/2'?.5:r.result==='1-0'?(color==='w'?1:0):r.result==='0-1'?(color==='b'?1:0):null;
 let s:GameSummary|undefined;try{s=r.data?JSON.parse(r.data):undefined}catch{/* bilan illisible : recalculé en arrière-plan */}
 return {id:r.id,date:r.date,color,score,elo:(color==='w'?r.white_elo:r.black_elo)??undefined,opponent:color==='w'?r.black:r.white,opponentElo:(color==='w'?r.black_elo:r.white_elo)??undefined,opening:family(r.opening),cadence:cadenceOf(r.clock),plies:r.plies,side:s?.[color],other:s?.[color==='w'?'b':'w']};
}
const sum=(x:number[])=>x.reduce((a,b)=>a+b,0),avg=(x:number[])=>x.length?sum(x)/x.length:0;
/** Moyenne et intervalle à 95 % (erreur type entre parties). min et max : bornes que la mesure ne peut pas dépasser, pour l’affichage ; « compare » garde l’intervalle brut. */
export function meanInterval(x:number[],min=-Infinity,max=Infinity):Interval{const n=x.length,m=avg(x);if(n<2)return {value:m,low:m,high:m,n};const e=1.96*Math.sqrt(sum(x.map(v=>(v-m)**2))/(n-1)/n);return {value:m,low:Math.max(min,m-e),high:Math.min(max,m+e),n}}
/** Proportion et intervalle de Wilson à 95 %. */
export function proportion(k:number,n:number):Interval{if(!n)return {value:0,low:0,high:0,n};const z=1.96,p=k/n,d=1+z*z/n,c=(p+z*z/2/n)/d,h=z*Math.sqrt(p*(1-p)/n+z*z/4/n/n)/d;return {value:p,low:Math.max(0,c-h),high:Math.min(1,c+h),n}}
/** Rapport de deux totaux par partie (ex. coups réussis / coups), intervalle robuste au regroupement par partie. */
export function ratioInterval(pairs:[number,number][]):Interval{
 const use=pairs.filter(p=>p[1]>0),n=sum(use.map(p=>p[1])),k=sum(use.map(p=>p[0]));if(!n)return {value:0,low:0,high:0,n:0};const r=k/n,g=use.length;
 if(g<2)return {...proportion(k,n)};const v=sum(use.map(([a,b])=>(a-r*b)**2))*g/(g-1)/(n*n),e=1.96*Math.sqrt(v),w=proportion(k,n);
 // Jamais plus étroit que Wilson : évite un intervalle nul quand tout est réussi.
 return {value:r,low:Math.max(0,Math.min(r-e,w.low)),high:Math.min(1,Math.max(r+e,w.high)),n};
}
/** Erreur type d’un rapport de totaux, robuste au regroupement par partie. */
export function ratioError(pairs:[number,number][]):number{const u=pairs.filter(p=>p[1]>0),n=sum(u.map(p=>p[1])),g=u.length;if(g<2)return Infinity;const r=sum(u.map(p=>p[0]))/n;return Math.sqrt(sum(u.map(([a,b])=>(a-r*b)**2))*g/(g-1))/n}
/** Nombre minimal de parties avant de pouvoir parler d’un écart confirmé. */
export const MIN_CONFIRMED=30;
/** Seuil bilatéral à 5 % partagé entre toutes les comparaisons faites ensemble (Bonferroni). */
export function zFor(tests:number):number{const p=.025/Math.max(1,tests);let a=0,b=10;const tail=(z:number)=>{let s=0;const h=(12-z)/600;for(let i=0;i<=600;i++){const x=z+i*h;s+=Math.exp(-x*x/2)*(i===0||i===600?1:i%2?4:2)}return s*h/3/Math.sqrt(2*Math.PI)};for(let i=0;i<50;i++){const m=(a+b)/2;if(tail(m)>p)a=m;else b=m}return (a+b)/2}
/** Un écart n’est confirmé que s’il dépasse l’incertitude du joueur ET celle du repère, avec assez de parties. */
export const isConfirmed=(gap:number,error:number,refError:number|undefined,games:number,tests:number)=>games>=MIN_CONFIRMED&&refError!==undefined&&Number.isFinite(error)&&Math.abs(gap)>=zFor(tests)*Math.hypot(error,refError);
export const confidence=(games:number):Confidence=>games<10?'insuffisant':games<30?'indicatif':'solide';
export type Block={games:number;analyzed:number;wins:number;draws:number;losses:number;unknown:number;winRate:Interval;points:Interval;accuracy:Interval;errorsPerGame:Interval;errorsPer40:number};
const measured=(v:number|null):v is number=>v!==null;
export function block(g:PlayerGame[]):Block{
 const known=g.filter(x=>x.score!==null),a=g.filter(x=>x.side&&x.side.n>0),wins=known.filter(x=>x.score===1).length,moves=sum(a.map(x=>x.side!.n)),err=sum(a.map(x=>x.side!.err));
 return {games:g.length,analyzed:a.length,wins,draws:known.filter(x=>x.score===.5).length,losses:known.filter(x=>x.score===0).length,unknown:g.length-known.length,winRate:proportion(wins,known.length),points:meanInterval(known.map(x=>x.score!),0,1),accuracy:meanInterval(a.map(x=>x.side!.acc).filter(measured),0,100),errorsPerGame:meanInterval(a.map(x=>x.side!.err),0),errorsPer40:moves?40*err/moves:0};
}
export type Trend={metric:string;before:Interval;after:Interval;delta:number;low:number;high:number;verdict:'progrès'|'régression'|'stable'|'tendance non confirmée'|'données insuffisantes'};
/** Compare deux périodes (Welch). Un progrès n’est annoncé qu’avec 30 parties par période et un écart net, compte tenu du nombre de mesures comparées ensemble. */
export function compare(metric:string,before:number[],after:number[],higherIsBetter=true,tests=1):Trend{
 const b=meanInterval(before),a=meanInterval(after),delta=a.value-b.value;if(before.length<10||after.length<10)return {metric,before:b,after:a,delta,low:NaN,high:NaN,verdict:'données insuffisantes'};
 const e=Math.hypot(b.high-b.value,a.high-a.value),low=delta-e,high=delta+e,up=low>0,down=high<0;return {metric,before:b,after:a,delta,low,high,verdict:!(up||down)?'stable':Math.min(before.length,after.length)<MIN_CONFIRMED||Math.abs(delta)<zFor(tests)*e/1.96?'tendance non confirmée':up===higherIsBetter?'progrès':'régression'};
}
export type SkillStat={name:string;rate:Interval;games:number;reference?:number;gap?:number;significant:boolean;confirmed:boolean;kind:'skill'|'phase'};
/** Compétences, phases et causes d’erreur comparées ensemble aux repères. */
const TESTS=skillNames.length+3+errorTags.length;
const phaseNames:Record<PhaseKey,string>={O:'Ouverture',M:'Milieu de partie',F:'Finale'};
export type OpeningStat={name:string;color:'w'|'b';block:Block;openingErrors:Interval;reliable:Confidence};
export type Evidence='écart confirmé'|'tendance non confirmée'|'simple constat';
export type Recommendation={kind:'faiblesse'|'ouverture'|'erreur';title:string;why:string;target:string;games:number;status:Evidence;examples:string[];score:number};
export type Insights={player:string;games:number;analyzed:number;overall:Block;byColor:Record<'w'|'b',Block>;byCadence:{name:Cadence;block:Block}[];byOutcome:{name:string;block:Block}[];
 categories:{name:Category;total:number;perGame:number;white:number;black:number}[];moves:number;movesByColor:{w:number;b:number};openings:OpeningStat[];phases:{key:PhaseKey;name:string;moves:number;accuracy:Interval;errorsPer40:number;ok:Interval}[];
 skills:SkillStat[];tags:{tag:ErrorTag;count:number;per40:number;reference?:number;confirmed:boolean;games:number}[];advantage:{had:number;won:number;rate:Interval};comeback:{had:number;saved:number;rate:Interval};
 time:{games:number;perMove:number;low:Interval;normal:Interval}|null;timeline:{label:string;games:number;accuracy:number;errors:number;winRate:number;elo?:number}[];granularity:string;trends:Trend[];periods?:{before:string;after:string};recommendations:Recommendation[];improving:string[];reference?:{elo:number;games:number}};
const catOrder:Category[]=['Brillant','Superbe','Théorique','Meilleur','Excellent','Bon','Forcé','Imprécision','Erreur','Manqué','Gaffe'];
const pct=(x:number)=>Math.round(100*x)+t(' %','%'),dec=(x:number)=>en?x.toFixed(1):x.toFixed(1).replace('.',',');
export function timelineOf(g:PlayerGame[]):{points:Insights['timeline'];granularity:string}{
 const d=g.filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&x.side);if(!d.length)return {points:[],granularity:'jour'};
 const days=(Date.parse(d.at(-1)!.date)-Date.parse(d[0].date))/864e5,mode=days<=45?'jour':days<=370?'semaine':'mois';
 const key=(s:string)=>{if(mode==='jour')return s;if(mode==='mois')return s.slice(0,7);const t=new Date(s+'T00:00:00Z');t.setUTCDate(t.getUTCDate()-(t.getUTCDay()+6)%7);return t.toISOString().slice(0,10)};
 const m=new Map<string,PlayerGame[]>();for(const x of d){const k=key(x.date);(m.get(k)??m.set(k,[]).get(k)!).push(x)}
 // Une période de moins de 5 parties est fondue dans la suivante : un point isolé ferait croire à une variation.
 const buckets:[string,PlayerGame[]][]=[];let hold:PlayerGame[]=[];for(const [k,x] of m){hold.push(...x);if(hold.length>=(d.length>=50?5:1)){buckets.push([k,hold]);hold=[]}}if(hold.length){if(buckets.length)buckets.at(-1)![1].push(...hold);else buckets.push([key(d[0].date),hold])}
 return {granularity:mode,points:buckets.map(([label,x])=>{const b=block(x),e=x.filter(y=>y.elo).at(-1)?.elo;return {label,games:x.length,accuracy:b.accuracy.value,errors:b.errorsPer40,winRate:b.winRate.value,elo:e}})};
}
export function buildInsights(all:PlayerGame[],player:string):Insights{
 const g=[...all].sort((a,b)=>a.date.localeCompare(b.date)),a=g.filter(x=>x.side&&x.side.n>0),overall=block(g),moves=sum(a.map(x=>x.side!.n));
 const elos=a.map(x=>x.elo).filter((x):x is number=>!!x),elo=elos.length?avg(elos.slice(-50)):undefined,ref:Baseline|undefined=elo===undefined?undefined:baselineFor(elo),err=ref&&baselineError(ref.elo);
 const mw=sum(a.filter(x=>x.color==='w').map(x=>x.side!.n)),catCount=(c:Category,f:(x:PlayerGame)=>boolean=()=>true)=>sum(a.filter(f).map(x=>x.side!.cats[c]??0));
 const skill=(name:string,kind:'skill'|'phase',pick:(s:SideSummary)=>[number,number]|undefined,reference?:number,refError?:number):SkillStat=>{
  const p=a.flatMap(x=>{const r=pick(x.side!);return r&&r[1]?[r]:[]}),rate=ratioInterval(p),gap=reference===undefined?undefined:rate.value-reference;
  return {name,kind,rate,games:p.length,reference,gap,significant:gap!==undefined&&p.length>=10&&(rate.high<reference!||rate.low>reference!),confirmed:gap!==undefined&&isConfirmed(gap,Math.max(ratioError(p),(rate.high-rate.low)/3.92),refError,p.length,TESTS)}};
 const skills=[...skillNames.map(n=>skill(n,'skill',s=>s.skills[n as SkillName]&&[s.skills[n as SkillName]![1],s.skills[n as SkillName]![0]],ref?.skills[n as SkillName],err?.skills[n as SkillName])),...(['O','M','F'] as const).map(k=>skill(phaseNames[k],'phase',s=>s.phases[k]&&[s.phases[k]!.ok,s.phases[k]!.n],ref?.phases[k],err?.phases[k]))];
 const groups=new Map<string,PlayerGame[]>();for(const x of g){const k=x.color+'|'+x.opening;(groups.get(k)??groups.set(k,[]).get(k)!).push(x)}
 const openings:OpeningStat[]=[...groups].map(([k,x])=>({name:k.slice(2),color:k[0] as 'w'|'b',block:block(x),openingErrors:meanInterval(x.filter(y=>y.side).map(y=>y.side!.phases.O?.err??0),0),reliable:confidence(x.length)})).sort((p,q)=>q.block.games-p.block.games);
 const tags=errorTags.map(tag=>{const count=sum(a.map(x=>x.side!.tags[tag]??0));const per40=moves?40*count/moves:0,reference=ref?.tags[tag];return {tag,count,per40,reference,confirmed:reference!==undefined&&isConfirmed(per40-reference,ratioError(a.map(x=>[40*(x.side!.tags[tag]??0),x.side!.n])),err?.tags[tag],a.length,TESTS),games:a.filter(x=>x.side!.tags[tag]).length}}).sort((p,q)=>q.count-p.count);
 const adv=a.filter(x=>x.score!==null&&x.side!.max>=.8),won=adv.filter(x=>x.score===1).length,bad=a.filter(x=>x.score!==null&&x.side!.min<=.2),saved=bad.filter(x=>x.score!>0).length;
 const timed=a.filter(x=>x.side!.time&&x.side!.time.moves>0),{points:timeline,granularity}=timelineOf(a);
 // Comparaison des périodes : moitié ancienne contre moitié récente, sur les parties datées.
 const dated=a.filter(x=>x.date),half=Math.floor(dated.length/2),old=dated.slice(0,half),recent=dated.slice(half),series=(x:PlayerGame[],f:(y:PlayerGame)=>number|undefined)=>x.map(f).filter((v):v is number=>v!==undefined);
 const metric=(name:string,f:(y:PlayerGame)=>number|undefined,up=true)=>compare(name,series(old,f),series(recent,f),up,10),rate=(n:SkillName)=>(x:PlayerGame)=>{const r=x.side!.skills[n];return r&&r[0]?r[1]/r[0]*100:undefined};
 const trends=dated.length<20?[]:[metric('Précision',x=>x.side!.acc??undefined),metric('Erreurs pour 40 coups',x=>40*x.side!.err/x.side!.n,false),metric('Points marqués',x=>x.score===null?undefined:x.score*100),...skillNames.map(n=>metric(n,rate(n))),...(['O','M','F'] as const).map(k=>metric(phaseNames[k],x=>x.side!.phases[k]?100*x.side!.phases[k]!.ok/x.side!.phases[k]!.n:undefined))];
 const result:Insights={player,games:g.length,analyzed:a.length,overall,byColor:{w:block(g.filter(x=>x.color==='w')),b:block(g.filter(x=>x.color==='b'))},
  byCadence:(['Bullet','Blitz','Rapide','Classique','Correspondance','Inconnue'] as const).map(name=>({name,block:block(g.filter(x=>x.cadence===name))})).filter(x=>x.block.games),
  byOutcome:([['Gagnées',1],['Nulles',.5],['Perdues',0]] as const).map(([name,v])=>({name,block:block(g.filter(x=>x.score===v))})),
  categories:catOrder.map(name=>({name,total:catCount(name),perGame:a.length?catCount(name)/a.length:0,white:catCount(name,x=>x.color==='w'),black:catCount(name,x=>x.color==='b')})),moves,movesByColor:{w:mw,b:moves-mw},openings,
  phases:(['O','M','F'] as const).map(k=>{const x=a.map(y=>y.side!.phases[k]).filter(y=>!!y&&y.n>0) as {n:number;ok:number;err:number;acc:number|null}[],n=sum(x.map(y=>y.n));return {key:k,name:phaseNames[k],moves:n,accuracy:meanInterval(x.map(y=>y.acc).filter(measured),0,100),errorsPer40:n?40*sum(x.map(y=>y.err))/n:0,ok:ratioInterval(x.map(y=>[y.ok,y.n]))}}),
  skills,tags,advantage:{had:adv.length,won,rate:proportion(won,adv.length)},comeback:{had:bad.length,saved,rate:proportion(saved,bad.length)},
  time:timed.length?{games:timed.length,perMove:sum(timed.map(x=>x.side!.time!.used))/sum(timed.map(x=>x.side!.time!.moves)),low:ratioInterval(timed.map(x=>[x.side!.time!.low[1],x.side!.time!.low[0]])),normal:ratioInterval(timed.map(x=>[x.side!.time!.normal[1],x.side!.time!.normal[0]]))}:null,
  timeline,granularity,trends,periods:trends.length?{before:`${old[0].date} → ${old.at(-1)!.date}`,after:`${recent[0].date} → ${recent.at(-1)!.date}`}:undefined,recommendations:[],improving:trends.filter(t=>t.verdict==='progrès').map(t=>t.metric),reference:ref&&{elo:ref.elo,games:ref.games}};
 result.recommendations=recommend(result,a);return result;
}
const FOLLOW=t('Revoir les exemples, puis vérifier sur tes prochaines parties.','Go over the examples, then check your next games.');
const advice:Record<string,string>={Tactique:t('repérer les gains de matériel et les mats disponibles','spot available mates and wins of material'),Conversion:t('garder l’avantage quand la position est gagnante','keep the advantage in winning positions'),Défense:t('limiter les dégâts dans les positions difficiles','limit the damage in difficult positions'),'Positions équilibrées':t('jouer juste quand rien n’est décidé','play accurately when nothing is decided'),Ouverture:t('les dix premiers coups','the first ten moves'),'Milieu de partie':t('les coups après l’ouverture','the moves after the opening'),Finale:t('les positions avec peu de pièces','positions with few pieces')};
const drill:Record<ErrorTag,string>={'Mat subi':t('avant chaque coup, chercher les échecs adverses','before each move, look for your opponent’s checks'),'Mat manqué':t('s’entraîner aux mats en 1 à 3 coups','practise mates in 1 to 3 moves'),'Fourchette subie':t('repérer les cases d’où une pièce adverse attaque deux cibles','spot squares from which an enemy piece attacks two targets'),'Matériel perdu':t('vérifier que chaque pièce est défendue avant de lâcher le coup','check that every piece is defended before you move'),'Gain manqué':t('passer en revue toutes les captures possibles','go through every possible capture'),'Position affaiblie':t('comparer deux coups candidats dans les positions calmes','compare two candidate moves in quiet positions')};
/** Chaque conseil cite ses chiffres et dit si l’écart est confirmé ; sous 10 parties analysées, aucun conseil n’est formulé. */
export function recommend(r:Insights,a:PlayerGame[]):Recommendation[]{
 if(r.analyzed<10)return [];const out:Recommendation[]=[];
 for(const s of r.skills){if(s.games<10||s.rate.n<30)continue;const has=s.reference!==undefined,gap=has?-s.gap!:0;if(!has||!s.significant||gap<.03)continue; // écart fiable et assez grand pour valoir un travail
  
  const goal=Math.min(s.reference!,s.rate.value+.05),ex=a.filter(x=>s.kind==='skill'?(x.side!.skills[s.name as SkillName]?.[0]??0)-(x.side!.skills[s.name as SkillName]?.[1]??0)>=2:(x.side!.phases[({Ouverture:'O','Milieu de partie':'M',Finale:'F'} as Record<string,PhaseKey>)[s.name]]?.err??0)>=2);
  const ok=s.confirmed;out.push({kind:'faiblesse',title:trName(s.name)+t(' : ',': ')+advice[s.name],status:ok?'écart confirmé':'tendance non confirmée',why:t(`${pct(s.rate.value)} de bons coups sur ${s.rate.n.toLocaleString('fr-FR')} situations dans ${s.games} parties. Joueurs de niveau proche : ${pct(s.reference!)}.`,`${pct(s.rate.value)} good moves in ${s.rate.n.toLocaleString('en-GB')} situations over ${s.games} games. Players of a similar level: ${pct(s.reference!)}.`)+(ok?'':t(' Il faut plus de parties pour savoir si cet écart est réel.',' More games are needed to know whether this gap is real.')),target:ok?t(`Passer de ${pct(s.rate.value)} à ${pct(goal)} sur les 20 prochaines parties.`,`Go from ${pct(s.rate.value)} to ${pct(goal)} over the next 20 games.`):FOLLOW,games:s.games,examples:ex.slice(-3).reverse().map(x=>x.id),score:gap*Math.sqrt(s.rate.n)})}
 const top=r.tags.filter(c=>c.count>=5&&c.tag!=='Position affaiblie');for(const c of top.slice(0,3)){const above=c.reference!==undefined&&c.per40>c.reference,ok=above&&c.confirmed;
  out.push({kind:'erreur',title:trName(c.tag)+t(' : ',': ')+drill[c.tag],status:ok?'écart confirmé':above?'tendance non confirmée':'simple constat',why:t(`${c.count} fois dans ${c.games} des ${r.analyzed} parties analysées, soit ${dec(c.per40)} pour 40 coups.`,`${c.count} times in ${c.games} of the ${r.analyzed} analysed games, or ${dec(c.per40)} per 40 moves.`)+(c.reference===undefined?'':t(` Joueurs de niveau proche : ${dec(c.reference)}.`,` Players of a similar level: ${dec(c.reference)}.`))+(ok?'':above?t(' L’écart est trop faible, ou les parties trop peu nombreuses, pour conclure.',' The gap is too small, or there are too few games, to conclude.'):t(' Ce n’est pas plus que les joueurs de ton niveau.',' This is no more than players of your level.')),target:ok?t(`Descendre à ${dec(Math.max(c.reference!,c.per40*.8))} pour 40 coups.`,`Get down to ${dec(Math.max(c.reference!,c.per40*.8))} per 40 moves.`):FOLLOW,games:r.analyzed,examples:a.filter(x=>x.side!.tags[c.tag]).slice(-3).reverse().map(x=>x.id),score:c.per40*(above&&c.per40/c.reference!>1.1?2:.6)})}
 const tested=r.openings.slice(0,30).filter(o=>o.block.analyzed>=8&&!/^Ouverture (non reconnue|du pion)|^Partie (ouverte|fermée)$/.test(o.name));
 for(const o of tested){const others=a.filter(x=>x.color===o.color&&x.opening!==o.name),mine=a.filter(x=>x.color===o.color&&x.opening===o.name);if(others.length<8)continue;
  const pts=compare('',others.map(x=>x.score??.5),mine.map(x=>x.score??.5)),u=compare('',others.map(x=>x.side!.phases.O?.err??0),mine.map(x=>x.side!.phases.O?.err??0),false),half=(v:Trend)=>v.high-v.delta,fewer=pts.high<0&&-pts.delta>1.35*half(pts)&&pts.delta<=-.07,more=u.low>0&&u.delta>1.35*half(u)&&u.delta>=.3;if(!fewer&&!more)continue;
  const v=fewer?pts:u,ok=Math.min(mine.length,others.length)>=MIN_CONFIRMED&&Math.abs(v.delta)>=zFor(2*tested.length)*half(v)/1.96;
  out.push({kind:'ouverture',title:trOpening(o.name)+(o.color==='w'?t(' (Blancs)',' (White)'):t(' (Noirs)',' (Black)'))+(ok?t(' : à approfondir',': study it'):t(' : à surveiller',': keep an eye on it')),status:ok?'écart confirmé':'tendance non confirmée',why:(fewer?t(`${pct(o.block.points.value)} des points en ${o.block.games} parties, contre ${pct(avg(others.map(x=>x.score??.5)))} dans tes autres ouvertures de la même couleur.`,`${pct(o.block.points.value)} of the points in ${o.block.games} games, against ${pct(avg(others.map(x=>x.score??.5)))} in your other openings with the same colour.`):t(`${dec(o.openingErrors.value)} erreur par partie dans les dix premiers coups, contre ${dec(avg(others.map(x=>x.side!.phases.O?.err??0)))} dans tes autres ouvertures de la même couleur.`,`${dec(o.openingErrors.value)} mistakes per game in the first ten moves, against ${dec(avg(others.map(x=>x.side!.phases.O?.err??0)))} in your other openings with the same colour.`))+(ok?'':t(' Il faut plus de parties pour conclure.',' More games are needed to conclude.')),target:ok?t('Revoir les trois dernières parties et retenir une suite sûre jusqu’au 8e coup.','Go over your last three games and learn a safe line up to move 8.'):FOLLOW,games:mine.length,examples:mine.slice(-3).reverse().map(x=>x.id),score:2})}
 const rank=(x:Recommendation)=>x.status==='écart confirmé'?0:x.status==='tendance non confirmée'?1:2;
 return out.sort((x,y)=>rank(x)-rank(y)||y.score-x.score).slice(0,6);
}
