// Rapport d’une partie : phrases construites uniquement à partir de faits mesurés dans la partie.
import {accuracyOrNull,gamePerformanceElo,humanPoints,phraseOf,type Game,type Ply} from './model';
import {openingOf} from './openings';
import {errorTag,isError,summarize,type ErrorTag,type GameSummary,type SideSummary} from './summary';
import {cadenceOf} from './insights';
import {durationText,gameTiming} from './timing';
export type Point={text:string;detail:string};
export type Moment={index:number;san:string;number:string;color:'w'|'b';category:Ply['category'];swing:number;tag?:ErrorTag;why:string};
export type Report={summary:GameSummary;headline:string;facts:string[];strengths:Point[];weaknesses:Point[];moments:Moment[];training:Moment[];decisive?:Moment};
const pct=(a:number,b:number)=>Math.round(100*a/b)+' %';
export const moveNumber=(g:Game,i:number)=>{const f=g.initial.split(' '),b=f[1]==='b'?1:0,n=Number(f[5]||1)+Math.floor((i+b)/2);return n+(g.plies[i].color==='w'?'.':'…')};
export const tagText:Record<ErrorTag,(reply:string,best:string)=>string>={
 'Mat subi':(r)=>'Ce coup permet un mat forcé'+(r?', qui commence par '+r:'')+'.',
 'Mat manqué':(_,b)=>'Un mat forcé était possible'+(b?' en commençant par '+b:'')+'.',
 'Fourchette subie':(r)=>'La réponse '+r+' attaque deux cibles à la fois.',
 'Matériel perdu':(r)=>'L’adversaire gagne du matériel'+(r?' avec '+r:'')+'.',
 'Gain manqué':(_,b)=>'Il y avait du matériel à gagner'+(b?' avec '+b:'')+'.',
 'Position affaiblie':(_,b)=>'Rien n’est perdu tout de suite, mais la position se dégrade'+(b?' ; '+b+' était plus solide':'')+'.'};
export function outcomeText(g:Game,side:'w'|'b'):string{
 const last=g.plies.at(-1),mate=last?.san.includes('#');if(g.result==='1/2-1/2')return 'Partie nulle';if(g.result==='*')return 'Partie sans résultat connu';
 const won=(g.result==='1-0')===(side==='w');return (won?'Victoire':'Défaite')+(mate?' par mat':'');
}
export function buildReport(g:Game,side:'w'|'b'=g.side):Report{
 const summary=summarize(g),me=summary[side],op=summary[side==='w'?'b':'w'],opening=openingOf(g),moves=Math.ceil(g.plies.length/2);
 const moment=(p:Ply,i:number):Moment=>{const tag=isError(p.category)?errorTag(p):undefined,b=humanPoints(p.pre!,'w'),a=humanPoints(p.post!,'w');return {index:i,san:p.san,number:moveNumber(g,i),color:p.color,category:p.category,swing:Math.abs(a-b),tag,why:tag?tagText[tag](p.reply??'',p.bestSan??''):phraseOf(p)}};
 const all=g.plies.map((p,i)=>({p,i})).filter(({p})=>p.pre&&p.post),shining=all.filter(({p})=>p.category==='Brillant'||p.category==='Superbe'),errors=all.filter(({p})=>isError(p.category)).sort((x,y)=>(y.p.humanLoss??0)-(x.p.humanLoss??0));
 const moments=[...errors.slice(0,6),...shining.slice(0,3)].sort((x,y)=>x.i-y.i).map(({p,i})=>moment(p,i)),training=errors.filter(({p})=>p.color===side).slice(0,5).map(({p,i})=>moment(p,i));
 const strengths:Point[]=[],weaknesses:Point[]=[],s=(t:string,d:string)=>strengths.push({text:t,detail:d}),w=(t:string,d:string)=>weaknesses.push({text:t,detail:d});
 const won=g.result==='1/2-1/2'?.5:g.result==='*'?null:(g.result==='1-0')===(side==='w')?1:0;
 const ph=(k:'O'|'M'|'F',name:string)=>{const x=me.phases[k];if(!x||x.n<6)return;if(x.ok/x.n>=.9&&!x.err)s(name+' solide',`${x.ok} bons coups sur ${x.n}, aucune erreur.`);else if(x.err>=2&&x.err/x.n>=.15)w(name+' difficile',`${x.err} erreurs en ${x.n} coups.`)};
 ph('O','Ouverture');ph('M','Milieu de partie');ph('F','Finale');
 const t=me.skills.Tactique;if(t&&t[0]>=3){if(t[1]/t[0]>=.8)s('Occasions tactiques saisies',`${t[1]} sur ${t[0]}.`);else if(t[1]/t[0]<=.5)w('Occasions tactiques laissées passer',`${t[0]-t[1]} sur ${t[0]}.`)}
 const d=me.skills.Défense;if(d&&d[0]>=6&&d[1]/d[0]>=.85)s('Défense tenace',`${d[1]} bons coups sur ${d[0]} en position difficile.`);
 if(me.max>=.8&&won===1)s('Avantage converti','Une position nettement gagnante a été menée jusqu’au bout.');if(me.max>=.8&&won!==null&&won<1)w('Avantage non converti','La position a été nettement gagnante, sans que la partie soit gagnée.');
 if(me.min<=.2&&won!==null&&won>0)s('Partie sauvée','Des points ont été marqués malgré une position très mauvaise.');
 const tags=(Object.entries(me.tags) as [ErrorTag,number][]).filter(([k])=>k!=='Position affaiblie').sort((a,b)=>b[1]-a[1]);if(tags[0]&&tags[0][1]>=2)w(tags[0][0]+' à répétition',`${tags[0][1]} fois dans la partie.`);
 const z=me.time;if(z&&z.low[0]>=5&&z.normal[0]>=5){const a=1-z.low[1]/z.low[0],b=1-z.normal[1]/z.normal[0];if(a>=2*b&&z.low[0]-z.low[1]>=2)w('Erreurs en manque de temps',`${z.low[0]-z.low[1]} erreurs sur ${z.low[0]} coups avec peu de temps, contre ${z.normal[0]-z.normal[1]} sur ${z.normal[0]} auparavant.`)}
 if(!me.err&&me.n>=10)s('Aucune erreur',`${me.n} coups joués sans erreur ni gaffe.`);
 const cad=cadenceOf(g.clock),timing=gameTiming(g),facts=[outcomeText(g,side),moves+' coups',timing.real===null?undefined:durationText(timing.real)+' de jeu',opening.name,cad==='Inconnue'?undefined:cad,g.date||undefined].filter((x):x is string=>!!x);
 // Un coup forcé n’est pas un choix : le tournant revient au dernier coup où un joueur pouvait décider.
 let turn=summary.decisive??-1;while(turn>=0&&g.plies[turn].forced)turn--;
 const dec=turn>=0?moment(g.plies[turn],turn):undefined;
 const headline=headlineOf(g,side,me,op,summary,dec);
 return {summary,headline,facts,strengths:strengths.slice(0,4),weaknesses:weaknesses.slice(0,4),moments,training,decisive:dec};
}
function headlineOf(g:Game,side:'w'|'b',me:SideSummary,op:SideSummary,s:GameSummary,dec?:Moment):string{
 if(!me.n)return 'Aucun coup analysé pour ce joueur.';const mine=accuracyOrNull(g.plies,side)??0,other=accuracyOrNull(g.plies,side==='w'?'b':'w');
 const a=other===null||!op.n?`Précision de ${mine}.`:Math.abs(mine-other)<=4?`Partie équilibrée en qualité : ${mine} contre ${other} de précision.`:mine>other?`Tu as joué plus juste que ton adversaire : ${mine} contre ${other} de précision.`:`Ton adversaire a joué plus juste : ${other} contre ${mine} de précision.`;
 const b=dec?` La partie bascule sur ${dec.number} ${dec.san}.`:s.swings||s.decisive!==undefined?'':' Aucun camp n’a pris un avantage durable.';return a+b;
}
export {gamePerformanceElo,pct};
