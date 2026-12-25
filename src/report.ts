// Rapport d’une partie : phrases construites uniquement à partir de faits mesurés dans la partie.
import {t,trName,trOpening} from './i18n';
import {accuracyOrNull,gamePerformanceElo,humanPoints,phraseOf,type Game,type Ply} from './model';
import {openingOf} from './openings';
import {errorTag,isError,summarize,type ErrorTag,type GameSummary,type SideSummary} from './summary';
import {cadenceOf} from './insights';
import {durationText,gameTiming} from './timing';
export type Point={text:string;detail:string};
export type Moment={index:number;san:string;number:string;color:'w'|'b';category:Ply['category'];swing:number;tag?:ErrorTag;why:string};
export type Report={summary:GameSummary;headline:string;facts:string[];strengths:Point[];weaknesses:Point[];moments:Moment[];training:Moment[];decisive?:Moment};
const pct=(a:number,b:number)=>Math.round(100*a/b)+t(' %','%');
export const moveNumber=(g:Game,i:number)=>{const f=g.initial.split(' '),b=f[1]==='b'?1:0,n=Number(f[5]||1)+Math.floor((i+b)/2);return n+(g.plies[i].color==='w'?'.':'…')};
export const tagText:Record<ErrorTag,(reply:string,best:string)=>string>={
 'Mat subi':(r)=>t('Ce coup permet un mat forcé','This move allows a forced mate')+(r?t(', qui commence par ',', starting with ')+r:'')+'.',
 'Mat manqué':(_,b)=>t('Un mat forcé était possible','There was a forced mate')+(b?t(' en commençant par ',' starting with ')+b:'')+'.',
 'Fourchette subie':(r)=>t('La réponse ','The reply ')+r+t(' attaque deux cibles à la fois.',' attacks two targets at once.'),
 'Matériel perdu':(r)=>t('L’adversaire gagne du matériel','Your opponent wins material')+(r?t(' avec ',' with ')+r:'')+'.',
 'Gain manqué':(_,b)=>t('Il y avait du matériel à gagner','There was material to win')+(b?t(' avec ',' with ')+b:'')+'.',
 'Position affaiblie':(_,b)=>t('Rien n’est perdu tout de suite, mais la position se dégrade','Nothing is lost right away, but the position gets worse')+(b?t(' ; ','; ')+b+t(' était plus solide',' was more solid'):'')+'.'};
export function outcomeText(g:Game,side:'w'|'b'):string{
 const last=g.plies.at(-1),mate=last?.san.includes('#');if(g.result==='1/2-1/2')return t('Partie nulle','Draw');if(g.result==='*')return t('Partie sans résultat connu','Game with no known result');
 const won=(g.result==='1-0')===(side==='w');return (won?t('Victoire','Win'):t('Défaite','Loss'))+(mate?t(' par mat',' by checkmate'):'');
}
export function buildReport(g:Game,side:'w'|'b'=g.side):Report{
 const summary=summarize(g),me=summary[side],op=summary[side==='w'?'b':'w'],opening=openingOf(g),moves=Math.ceil(g.plies.length/2);
 const moment=(p:Ply,i:number):Moment=>{const tag=isError(p.category)?errorTag(p):undefined,b=humanPoints(p.pre!,'w'),a=humanPoints(p.post!,'w');return {index:i,san:p.san,number:moveNumber(g,i),color:p.color,category:p.category,swing:Math.abs(a-b),tag,why:tag?tagText[tag](p.reply??'',p.bestSan??''):phraseOf(p)}};
 const all=g.plies.map((p,i)=>({p,i})).filter(({p})=>p.pre&&p.post),shining=all.filter(({p})=>p.category==='Brillant'||p.category==='Superbe'),errors=all.filter(({p})=>isError(p.category)).sort((x,y)=>(y.p.humanLoss??0)-(x.p.humanLoss??0));
 const moments=[...errors.slice(0,6),...shining.slice(0,3)].sort((x,y)=>x.i-y.i).map(({p,i})=>moment(p,i)),training=errors.filter(({p})=>p.color===side).slice(0,5).map(({p,i})=>moment(p,i));
 const strengths:Point[]=[],weaknesses:Point[]=[],s=(text:string,detail:string)=>strengths.push({text,detail}),w=(text:string,detail:string)=>weaknesses.push({text,detail});
 const won=g.result==='1/2-1/2'?.5:g.result==='*'?null:(g.result==='1-0')===(side==='w')?1:0;
 const ph=(k:'O'|'M'|'F',name:string)=>{const x=me.phases[k];if(!x||x.n<6)return;if(x.ok/x.n>=.9&&!x.err)s(trName(name)+t(' solide',': solid'),t(`${x.ok} bons coups sur ${x.n}, aucune erreur.`,`${x.ok} good moves out of ${x.n}, no mistake.`));else if(x.err>=2&&x.err/x.n>=.15)w(trName(name)+t(' difficile',': difficult'),t(`${x.err} erreurs en ${x.n} coups.`,`${x.err} mistakes in ${x.n} moves.`))};
 ph('O','Ouverture');ph('M','Milieu de partie');ph('F','Finale');
 const tac=me.skills.Tactique,of=t(' sur ',' of ');if(tac&&tac[0]>=3){if(tac[1]/tac[0]>=.8)s(t('Occasions tactiques saisies','Tactical chances taken'),tac[1]+of+tac[0]+'.');else if(tac[1]/tac[0]<=.5)w(t('Occasions tactiques laissées passer','Tactical chances missed'),(tac[0]-tac[1])+of+tac[0]+'.')}
 const d=me.skills.Défense;if(d&&d[0]>=6&&d[1]/d[0]>=.85)s(t('Défense tenace','Tenacious defence'),t(`${d[1]} bons coups sur ${d[0]} en position difficile.`,`${d[1]} good moves out of ${d[0]} in difficult positions.`));
 if(me.max>=.8&&won===1)s(t('Avantage converti','Advantage converted'),t('Une position nettement gagnante a été menée jusqu’au bout.','A clearly winning position was brought home.'));if(me.max>=.8&&won!==null&&won<1)w(t('Avantage non converti','Advantage not converted'),t('La position a été nettement gagnante, sans que la partie soit gagnée.','The position was clearly winning, but the game was not won.'));
 if(me.min<=.2&&won!==null&&won>0)s(t('Partie sauvée','Game saved'),t('Des points ont été marqués malgré une position très mauvaise.','Points were scored despite a very bad position.'));
 const tags=(Object.entries(me.tags) as [ErrorTag,number][]).filter(([k])=>k!=='Position affaiblie').sort((a,b)=>b[1]-a[1]);if(tags[0]&&tags[0][1]>=2)w(trName(tags[0][0])+t(' à répétition',', repeatedly'),t(`${tags[0][1]} fois dans la partie.`,`${tags[0][1]} times in the game.`));
 const z=me.time;if(z&&z.low[0]>=5&&z.normal[0]>=5){const a=1-z.low[1]/z.low[0],b=1-z.normal[1]/z.normal[0];if(a>=2*b&&z.low[0]-z.low[1]>=2)w(t('Erreurs en manque de temps','Mistakes in time trouble'),t(`${z.low[0]-z.low[1]} erreurs sur ${z.low[0]} coups avec peu de temps, contre ${z.normal[0]-z.normal[1]} sur ${z.normal[0]} auparavant.`,`${z.low[0]-z.low[1]} mistakes in ${z.low[0]} moves with little time, against ${z.normal[0]-z.normal[1]} in ${z.normal[0]} before.`))}
 if(!me.err&&me.n>=10)s(t('Aucune erreur','No mistake'),t(`${me.n} coups joués sans erreur ni gaffe.`,`${me.n} moves without a mistake or a blunder.`));
 const cad=cadenceOf(g.clock),timing=gameTiming(g),facts=[outcomeText(g,side),moves+t(' coups',' moves'),timing.real===null?undefined:durationText(timing.real)+t(' de jeu',' of play'),opening.name&&trOpening(opening.name),cad==='Inconnue'?undefined:trName(cad),g.date||undefined].filter((x):x is string=>!!x);
 // Un coup forcé n’est pas un choix : le tournant revient au dernier coup où un joueur pouvait décider.
 let turn=summary.decisive??-1;while(turn>=0&&g.plies[turn].forced)turn--;
 const dec=turn>=0?moment(g.plies[turn],turn):undefined;
 const headline=headlineOf(g,side,me,op,summary,dec);
 return {summary,headline,facts,strengths:strengths.slice(0,4),weaknesses:weaknesses.slice(0,4),moments,training,decisive:dec};
}
function headlineOf(g:Game,side:'w'|'b',me:SideSummary,op:SideSummary,s:GameSummary,dec?:Moment):string{
 if(!me.n)return t('Aucun coup analysé pour ce joueur.','No analysed move for this player.');const mine=accuracyOrNull(g.plies,side)??0,other=accuracyOrNull(g.plies,side==='w'?'b':'w');
 const a=other===null||!op.n?t(`Précision de ${mine}.`,`Accuracy: ${mine}.`):Math.abs(mine-other)<=4?t(`Partie équilibrée en qualité : ${mine} contre ${other} de précision.`,`An evenly played game: ${mine} against ${other} accuracy.`):mine>other?t(`Tu as joué plus juste que ton adversaire : ${mine} contre ${other} de précision.`,`You played more accurately than your opponent: ${mine} against ${other}.`):t(`Ton adversaire a joué plus juste : ${other} contre ${mine} de précision.`,`Your opponent played more accurately: ${other} against ${mine}.`);
 const b=dec?t(` La partie bascule sur ${dec.number} ${dec.san}.`,` The game turns on ${dec.number} ${dec.san}.`):s.swings||s.decisive!==undefined?'':t(' Aucun camp n’a pris un avantage durable.',' Neither side gained a lasting advantage.');return a+b;
}
export {gamePerformanceElo,pct};
