import {en,t,trOpening} from './i18n';
import {Chess, type Square} from 'chess.js';
import {parseGame,splitGames} from './importer';
import {openingOf} from './openings';
export type Category = 'Brillant'|'Superbe'|'Excellent'|'Délicat'|'Théorique'|'Meilleur'|'Très bien'|'Bon'|'Forcé'|'Imprécision'|'Erreur'|'Manqué'|'Gaffe';
export const colors:Record<Category,string>={'Brillant':'#a78bfa','Superbe':'#4ea1ff','Théorique':'#b99a74','Meilleur':'#35b37e','Excellent':'#6bbf8a','Très bien':'#86c29a','Bon':'#9ab5a3','Forcé':'#8a97a6','Délicat':'#c39be0','Imprécision':'#e3bd3f','Erreur':'#ee8a3a','Manqué':'#e26a9c','Gaffe':'#e5484d'};
/** Phrase affichée par le coach après la notation du coup. */
export const phrases:Record<Category,string>={'Brillant':t('est un coup brillant','is a brilliant move'),'Superbe':t('est un superbe coup','is a great move'),'Excellent':t('est un excellent coup','is an excellent move'),'Délicat':t('est un coup délicat','is a tricky move'),'Théorique':t('est un coup théorique','is a book move'),'Meilleur':t('est le meilleur coup','is the best move'),'Très bien':t('est un très bon coup','is a very good move'),'Bon':t('est un bon coup','is a good move'),'Forcé':t('est le seul coup légal','is the only legal move'),'Imprécision':t('est une imprécision','is an inaccuracy'),'Erreur':t('est une erreur','is a mistake'),'Manqué':t('est une occasion manquée','is a miss'),'Gaffe':t('est une gaffe','is a blunder')};
export const phraseOf=(p:{san:string;category:Category})=>p.san+' '+phrases[p.category]+'.';
export const keyCategories:Category[]=['Brillant','Superbe','Erreur','Manqué','Gaffe'];
// Délicat and Très bien remain renderable for old saved analyses; new classifications use V2 labels.
export const categories:Category[]=['Brillant','Superbe','Théorique','Meilleur','Excellent','Bon','Forcé','Imprécision','Erreur','Manqué','Gaffe'];
export type Wdl={white:number;draw:number;black:number};
export type MoveWdl={win:number;draw:number;loss:number};
export type EvalCandidate={move:string;cp:number;mate?:number;wdl?:Wdl};
export type Eval = {cp:number; mate?:number; pv:string[]; depth:number; wdl?:Wdl; candidates?:EvalCandidate[]};
export type GamePhase='Ouverture'|'Milieu de partie'|'Finale';
export type Ply = {san:string; uci:string; fen:string; before:string; color:'w'|'b'; from:Square; to:Square; category:Category; pre?:Eval; post?:Eval; lossCp?:number; expectedLoss?:number; humanLoss?:number; winLoss?:number; moveAccuracy?:number; phase?:GamePhase; best?:string; bestSan?:string; reply?:string; explanation?:string; theme?:string; playedRank?:number; rankedCandidates?:number; bestGapCp?:number; equivalentTopMoves?:number; wdlBefore?:MoveWdl; wdlAfter?:MoveWdl; wdlChange?:MoveWdl; materialDelta?:number; forced?:boolean; classificationBasis?:string};
export type Game = {id:string; pgn:string; white:string; black:string; date:string; result:string; side:'w'|'b'; initial:string; plies:Ply[]; analyzed:boolean; savedAt:number; whiteElo?:string; blackElo?:string; whiteCountry?:string; blackCountry?:string; clock?:string; clocks?:Record<number,string>; time?:string; eco?:string; warning?:string; favorite?:boolean; analysis?:{version:string;engine:string;mode:'depth'|'time';depth:number;time:number;threads:number}};
export function categoriesFor(plies:Ply[]):Category[]{return [...categories,...new Set(plies.map(p=>p.category).filter(c=>!categories.includes(c)))]}
export function categoryCounts(plies:Ply[]):Partial<Record<Category,{w:number;b:number}>>{
 const counts:Partial<Record<Category,{w:number;b:number}>>={};
 for(const p of plies){const row=counts[p.category]??{w:0,b:0};row[p.color]++;counts[p.category]=row}
 return counts;
}
export const demo='[Event "Exemple pédagogique"]\n[White "Alice"]\n[Black "Basile"]\n[WhiteElo "1200"]\n[BlackElo "1180"]\n[WhiteCountry "FRA"]\n[BlackCountry "BRA"]\n[TimeControl "600"]\n[Date "2025.04.12"]\n[Result "1-0"]\n\n1. e4 {[%clk 0:09:58]} e5 {[%clk 0:09:56]} 2. Nf3 {[%clk 0:09:54]} Nc6 {[%clk 0:09:52]} 3. Bc4 {[%clk 0:09:49]} d6 {[%clk 0:09:44]} 4. Nc3 {[%clk 0:09:42]} Bg4 {[%clk 0:09:35]} 5. h3 {[%clk 0:09:33]} Bh5 {[%clk 0:09:28]} 6. Nxe5 {[%clk 0:09:21]} Bxd1 {[%clk 0:09:13]} 7. Bxf7+ {[%clk 0:09:10]} Ke7 {[%clk 0:09:03]} 8. Nd5# {[%clk 0:08:59]} 1-0';
export function parsePgn(text:string,side:'w'|'b'='w'):Game[]{
 const chunks=splitGames(text);if(!chunks.length)throw Error('Le texte PGN est vide.');
 return chunks.map((chunk,i)=>{try{return parseGame(chunk,side)}catch(e){throw Error('Partie '+(i+1)+' : PGN invalide. '+(e instanceof Error?e.message:''))}});
}
const clamp=(value:number,min:number,max:number)=>Math.min(max,Math.max(min,value));
const evalWhiteCp=(e:Eval)=>e.mate!==undefined?Math.sign(e.mate||1)*10000:e.cp;
const materialWeight=(fen:string)=>new Chess(fen).board().flat().reduce((sum,p)=>sum+(p?({p:1,n:3,b:3,r:5,q:9,k:0}[p.type]):0),0);

/** Stockfish 19 WDL model fallback, used for saved/test evaluations without UCI WDL. */
export function stockfishWdlFromCp(cp:number,fen:string):Wdl{
 const material=clamp(materialWeight(fen),17,78),m=material/58;
 const a=((-142.72052667*m+372.35176398)*m-340.71073572)*m+415.23490212;
 const b=((5.93832785*m+15.61267078)*m-30.57816876)*m+69.63866711;
 const stm=fen.split(' ')[1]==='w'?1:-1,internal=cp*stm*a/100;
 const round=(n:number)=>Math.floor(1000/(1+Math.exp((a-n)/b))+0.5);
 const stmWin=round(internal),stmLoss=round(-internal),draw=clamp(1000-stmWin-stmLoss,0,1000);
 return stm===1?{white:stmWin,draw,black:stmLoss}:{white:stmLoss,draw,black:stmWin};
}

export function expectedPoints(e:Pick<Eval,'cp'|'mate'|'wdl'>,fen:string,side:'w'|'b'){
 if(e.mate!==undefined)return (e.mate>0)===(side==='w')?1:0;
 const wdl=e.wdl??stockfishWdlFromCp(e.cp,fen);
 return clamp(((side==='w'?wdl.white:wdl.black)+wdl.draw/2)/1000,0,1);
}

/** Pente ajustée sur les résultats réels de parties humaines (étude du 24/12/2026, validée sur 299 parties neuves). */
export const HUMAN_K=0.002044;
/** Points attendus entre joueurs humains, du point de vue du joueur ; un mat vaut ±1000 cp. */
export function humanPoints(e:Pick<Eval,'cp'|'mate'>,side:'w'|'b'){
 const cp=clamp(e.mate!==undefined?Math.sign(e.mate||1)*1000:e.cp,-1000,1000)*(side==='w'?1:-1);
 return 1/(1+Math.exp(-HUMAN_K*cp));
}
/** Perte qui fonde l’étiquette ; les analyses antérieures à 2.2.0 n’ont que la perte WDL. */
export const labelLoss=(p:Pick<Ply,'humanLoss'|'expectedLoss'>)=>p.humanLoss??p.expectedLoss??0;
/** Un coup qui donne mat ne peut pas être amélioré, même si le moteur affichait un autre mat en premier. */
const givesMate=(p:{san?:string})=>!!p.san?.endsWith('#');
/** Premier choix du moteur ou mat : la perte est nulle par définition. Un écart entre les évaluations avant et après vient de la recherche, pas du joueur. */
const playedBest=(p:Pick<Ply,'uci'>&{san?:string},pre:Eval)=>givesMate(p)||pre.pv[0]===p.uci;
/** Un coup légal unique ne révèle rien du joueur : il est compté à part et n’entre pas dans la précision. Un mat forcé reste « Meilleur ». */
const isForcedMove=(p:Pick<Ply,'forced'>&{san?:string})=>!!p.forced&&!givesMate(p);
/** Un mat plus lointain n’est pas signalé : à ces distances, sa disparition vient souvent de l’horizon du moteur. */
const SHORT_MATE=5;
/** Mat court qu’un coup laisse échapper : nombre de coups annoncé, sinon undefined. Un mat simplement un peu plus long n’est pas signalé, sauf un mat en un. */
function missedShortMate(p:Ply,pre:Eval,post:Eval):number|undefined{
 const sign=p.color==='w'?1:-1,before=(pre.mate??0)*sign,after=(post.mate??0)*sign;
 return before>0&&before<=SHORT_MATE&&!playedBest(p,pre)&&(after<=0||before===1)?before:undefined;
}
/** lastCapture : case où l’adversaire vient de prendre ; y reprendre est évident et ne peut pas être « Superbe ». */
export type ClassificationContext={previousOpponentLoss?:number;lastCapture?:Square};
function wdlForPlayer(wdl:Wdl|undefined,side:'w'|'b'):MoveWdl|undefined{
 if(!wdl)return undefined;
 return side==='w'?{win:wdl.white,draw:wdl.draw,loss:wdl.black}:{win:wdl.black,draw:wdl.draw,loss:wdl.white};
}
function materialForPlayer(fen:string,side:'w'|'b'){
 const wanted=side==='w'?'w':'b';
 return new Chess(fen).board().flat().reduce((sum,p)=>sum+(p&&p.color===wanted?({p:1,n:3,b:3,r:5,q:9,k:0}[p.type]):0),0);
}
const worth:Record<string,number>={p:1,n:3,b:3,r:5,q:9,k:0};
/**
 * Sacrifice : l’adversaire peut prendre une pièce (pions exclus) sans que le joueur récupère l’équivalent.
 * Concession = pièce perdue − ce que le coup vient de prendre − ce que le joueur peut reprendre.
 * Compte à partir de 2 points, ou d’1 point si la compensation n’est faite que de pions (pièce contre deux pions).
 */
export function isSacrifice(p:Pick<Ply,'before'|'uci'>):boolean{
 const was=new Chess(p.before),c=new Chess(p.before),m=c.move({from:p.uci.slice(0,2),to:p.uci.slice(2,4),promotion:p.uci[4]}),taken=m.captured?worth[m.captured]:0;
 const them=c.turn(),me=them==='w'?'b':'w';
 // Parer un échec est une contrainte ; une pièce de promotion reprise ne coûte qu’un pion.
 if(was.inCheck()||m.promotion)return false;
 for(const x of c.board().flat()){
  if(!x||x.color!==me||x.type==='p'||x.type==='k')continue;const v=worth[x.type];if(v-taken<1||!c.attackers(x.square,them).length)continue;
  // Une autre pièce déjà attaquée avant le coup n’est pas un sacrifice : elle était simplement en prise.
  if(x.square!==m.to&&was.attackers(x.square,them).length)continue;
  for(const y of c.moves({verbose:true}).filter(y=>y.to===x.square&&y.captured)){
   const d=new Chess(y.after),back=d.attackers(x.square,me).length&&d.moves({verbose:true}).some(z=>z.to===x.square&&z.captured)?worth[y.promotion??y.piece]:0,net=v-taken-back;
   if(net>=2||net>=1&&taken<=1&&back<=1)return true}
 }
 return false;
}

export function classify(p:Ply,pre:Eval,post:Eval,legal:number,context:ClassificationContext={}):Pick<Ply,'category'|'lossCp'|'expectedLoss'|'humanLoss'|'winLoss'|'best'|'bestSan'|'reply'|'explanation'|'theme'|'playedRank'|'rankedCandidates'|'bestGapCp'|'equivalentTopMoves'|'wdlBefore'|'wdlAfter'|'wdlChange'|'materialDelta'|'forced'|'classificationBasis'> {
 const sign=p.color==='w'?1:-1;
 const beforeWin=winPercent(evalWhiteCp(pre)*sign),afterWin=winPercent(evalWhiteCp(post)*sign);
 const winLoss=Math.max(0,beforeWin-afterWin);
 const lossCp=pre.mate===undefined&&post.mate===undefined?playedBest(p,pre)?0:Math.max(0,Math.round((pre.cp-post.cp)*sign)):undefined;
 const beforeEp=expectedPoints(pre,p.before,p.color),afterEp=expectedPoints(post,p.fen,p.color);
 // expectedLoss (WDL Stockfish) n’est plus qu’une mesure affichée ; toutes les étiquettes reposent sur la courbe humaine.
 const expectedLoss=clamp(beforeEp-afterEp,0,1),best=pre.pv[0],mates=givesMate(p),isBest=playedBest(p,pre);
 // rawLoss garde l’écart mesuré (utile à Brillant) ; humanLoss, qui fonde étiquettes et bilans, est nulle pour un premier choix.
 const rawLoss=clamp(humanPoints(pre,p.color)-humanPoints(post,p.color),0,1),humanLoss=isBest?0:rawLoss;
 const candidates=pre.candidates??[];
 const playedCandidate=candidates.find(candidate=>candidate.move===p.uci);
 const playedRank=best===p.uci?1:playedCandidate?candidates.indexOf(playedCandidate)+1:undefined;
 const rankedCandidates=candidates.length;
 const topCandidate=candidates.find(candidate=>candidate.move===best)??candidates[0];
 const bestGapCp=topCandidate&&playedCandidate&&topCandidate.mate===undefined&&playedCandidate.mate===undefined
  ?Math.max(0,Math.round((topCandidate.cp-playedCandidate.cp)*sign)):undefined;
 // “Equivalent” here means only that Stockfish's integer cp outputs are within 1 cp
 // among the evaluated MultiPV lines. It is not a claim about all legal moves.
 const equivalentTopMoves=topCandidate?candidates.filter(candidate=>candidate.mate===undefined&&topCandidate.mate===undefined&&Math.abs(candidate.cp-topCandidate.cp)<=1).length:undefined;
 const second=candidates.find(candidate=>candidate.move!==best);
 // Brillant : meilleur coup (ou presque) qui laisse prendre au moins 2 points de matériel, sans position perdante après
 // ni position déjà complètement gagnante avant. Ce sont les conditions publiées par Chess.com ; les seuils sont ceux de ChessReview.
 const humanBefore=humanPoints(pre,p.color),humanAfter=humanPoints(post,p.color);
 // Superbe : seul bon coup. Toute autre suite aurait été au moins une Erreur (0,10) et aurait changé le cours de la partie :
 // on ne félicite ni une position déjà perdue, ni un choix dont l’alternative restait nettement gagnante (seuils 0,30 et 0,70 des bilans).
 const secondHuman=second?humanPoints(second,p.color):undefined,recapture=p.san.includes('x')&&context.lastCapture===p.to;
 const greatMove=secondHuman!==undefined&&legal>1&&isBest&&!mates&&!recapture&&rawLoss<=0.05&&humanBefore>=0.30&&secondHuman<0.70&&humanBefore-secondHuman>=0.10-1e-12;
 const brilliant=legal>1&&(isBest||rawLoss<=0.01)&&rawLoss<=0.02&&humanBefore<0.85&&humanAfter>=0.45&&isSacrifice(p);
 const beforeWdl=wdlForPlayer(pre.wdl,p.color),afterWdl=wdlForPlayer(post.wdl,p.color);
 const wdlChange=beforeWdl&&afterWdl?{win:afterWdl.win-beforeWdl.win,draw:afterWdl.draw-beforeWdl.draw,loss:afterWdl.loss-beforeWdl.loss}:undefined;
 const materialDelta=materialForPlayer(p.fen,p.color)-materialForPlayer(p.before,p.color);
 const forced=legal===1;
 const beforeWinningMate=pre.mate!==undefined&&pre.mate*sign>0;
 const afterWinningMate=post.mate!==undefined&&post.mate*sign>0;
 const missedMate=beforeWinningMate&&!afterWinningMate;
 // Manqué (validé sur 120 parties) : l’adversaire vient d’offrir une occasion, ou un mat existait, et le joueur en perd autant qu’une Erreur.
 const missedChance=!forced&&!isBest&&humanLoss>=0.10-1e-12&&((context.previousOpponentLoss??0)>=0.10-1e-12||missedMate);
 const great=greatMove&&!brilliant,shortMate=missedShortMate(p,pre,post);
 let category:Category;
 let basis='points attendus humains';
 if(brilliant)category='Brillant';
 else if(great)category='Superbe';
 else if(missedChance){category='Manqué';basis=missedMate?'mat forcé manqué':'occasion offerte par l’adversaire non saisie'}
 else if(mates){category='Meilleur';basis='mat donné'}
 else if(forced){category='Forcé';basis='coup légal unique'}
 else if(isBest){category='Meilleur';basis='première PV Stockfish'}
 else if(humanLoss<=0.02+1e-12)category='Excellent';
 else if(humanLoss<=0.05+1e-12)category='Bon';
 else if(humanLoss<=0.10+1e-12)category='Imprécision';
 else if(humanLoss<=0.20+1e-12)category='Erreur';
 else category='Gaffe';
 let reply='',recommended='';
 try{
  const b=new Chess(p.fen),u=post.pv[0];if(u){const m=b.move({from:u.slice(0,2) as Square,to:u.slice(2,4) as Square,promotion:u[4]||'q'});reply=m.san}
  const a=new Chess(p.before);if(best)recommended=a.move({from:best.slice(0,2) as Square,to:best.slice(2,4) as Square,promotion:best[4]||'q'}).san;
 }catch{/* Une variante incomplète peut être ignorée. */}
 const theme=/[+#]/.test(p.san+reply)?'Roi et attaques':/x/.test(p.san)?'Calcul des échanges':/x/.test(reply)||expectedLoss>=0.10?'Vigilance tactique':'Placement des pièces';
 const epText=(humanLoss*100).toFixed(1).replace('.',en?'.':',');
 const explanation=category==='Brillant'?t('Tu laisses prendre du matériel, et pourtant la position reste bonne : c’est un vrai sacrifice.','You give up material, and yet the position stays good: a real sacrifice.'):category==='Superbe'?t('C’était le seul bon coup : toutes les autres suites étaient nettement moins bonnes.','This was the only good move: every other option was clearly worse.'):missedChance&&missedMate?t('Le moteur voyait un mat forcé avant ce coup; après '+p.san+', il n’en trouve plus à la profondeur '+post.depth+'. Un mat plus long peut subsister.','The engine saw a forced mate before this move; after '+p.san+' it no longer finds one at depth '+post.depth+'. A longer mate may still exist.'):missedChance?t('L’adversaire venait de commettre une erreur et ce coup n’en profite pas. Le meilleur coup était ','The opponent had just made a mistake and this move does not punish it. The best move was ')+recommended+'.':mates?t('Ce coup donne mat.','This move is checkmate.'):forced?t('Un seul coup légal était disponible.','There was only one legal move.'):isBest?t('C’est aussi le premier choix de Stockfish.','This is also Stockfish’s first choice.'):(recommended?(humanLoss<=0.05?t('Le moteur aime aussi ','The engine also likes ')+recommended+'.':t('Le meilleur coup était ','The best move was ')+recommended+'.'):'')+(humanLoss>0.05?t(' Ce coup coûte '+epText+' chances de marquer sur 100.',' This move costs '+epText+' expected points out of 100.'):'')+(humanLoss>0.05&&reply?t(' L’adversaire peut répondre ',' The opponent can reply ')+reply+'.':'');
 const mateNote=shortMate&&!(missedChance&&missedMate)?t(' Un mat en '+shortMate+' était possible',' There was a mate in '+shortMate)+(recommended?t(' avec ',' with ')+recommended:'')+'.':'';
 return {category,lossCp,expectedLoss,humanLoss,winLoss:Math.round(winLoss*100)/100,best,bestSan:recommended||undefined,reply:reply||undefined,explanation:explanation+mateNote,theme,playedRank,rankedCandidates,bestGapCp,equivalentTopMoves,wdlBefore:beforeWdl,wdlAfter:afterWdl,wdlChange,materialDelta,forced,classificationBasis:basis};
}
export function isOpening(plies:Ply[],i:number){return !!plies[0]&&i<openingOf({initial:plies[0].before,plies}).plies}
/** Étiquette un coup à partir de ses évaluations ; partagé par l’analyse et la relecture des anciennes parties. */
export function labelPly(p:Ply,i:number,pre:Eval,post:Eval,previous:Ply|undefined,opening:{plies:number;name?:string}):Ply{
 const c=classify(p,pre,post,new Chess(p.before).moves().length,{previousOpponentLoss:previous?.humanLoss,lastCapture:previous?.san.includes('x')?previous.to:undefined});
 if(i<opening.plies&&(c.category==='Meilleur'||c.category==='Excellent'||c.category==='Bon'||c.category==='Forcé'||c.category==='Superbe')){c.category='Théorique';c.classificationBasis='répertoire d’ouvertures';c.explanation=t('Ce coup suit la théorie des ouvertures','This move follows opening theory')+(opening.name?t(' : ',': ')+trOpening(opening.name):'')+'.'}
 return {...p,pre,post,...c,moveAccuracy:moveAccuracy(pre,post,p.color),phase:phaseFor(p.before,i)};
}
/** Recalcule les étiquettes d’une ancienne analyse depuis ses évaluations enregistrées, sans relancer Stockfish. */
export function relabel(game:Game):Game{
 if(!game.analyzed||isCurrentAnalysis(game)||game.plies.some(p=>!p.pre||!p.post))return game;
 const opening=openingOf(game),plies:Ply[]=[];game.plies.forEach((p,i)=>plies.push(labelPly(p,i,p.pre!,p.post!,plies.at(-1),opening)));
 const depth=Math.max(0,...game.plies.map(p=>p.pre?.depth??0));
 return {...game,plies,analysis:{...(game.analysis??{engine:'Stockfish 19',mode:'depth' as const,depth,time:0,threads:0}),version:ANALYSIS_VERSION}};
}
/** Joueur qui revient le plus souvent dans la bibliothèque (au moins 2 parties différentes, sans ex aequo). */
export function guessPlayer(games:Game[]):string|undefined{
 const seen=new Set<string>(),n=new Map<string,number>();
 for(const g of games){const k=g.plies.map(p=>p.uci).join('');if(seen.has(k))continue;seen.add(k);for(const x of [g.white,g.black])n.set(x,(n.get(x)??0)+1)}
 const top=[...n].sort((a,b)=>b[1]-a[1]);return top[0]&&top[0][1]>=2&&top[0][1]>(top[1]?.[1]??0)?top[0][0]:undefined;
}
export function sideOf(game:Game,player?:string):'w'|'b'{const n=player?.trim().toLowerCase();return n&&game.white.toLowerCase()===n?'w':n&&game.black.toLowerCase()===n?'b':game.side}
// Lichess plafonne l’évaluation à ±1000 cp (un mat vaut ±1000) avant la conversion.
export function winPercent(cp:number){return 50+50*(2/(1+Math.exp(-0.00368208*clamp(cp,-1000,1000)))-1)}
export function moveAccuracy(pre:Eval,post:Eval,side:'w'|'b'){
 const sign=side==='w'?1:-1,before=winPercent(evalWhiteCp(pre)*sign),after=winPercent(evalWhiteCp(post)*sign);
 const drop=before-after;
 if(drop<=0)return 100;
 // Public Lichess move-accuracy equation, including its documented +1 uncertainty bonus.
 return clamp(103.1668100711649*Math.exp(-0.04354415386753951*drop)-3.166924740191411+1,0,100);
}
function mean(values:number[]){return values.length?values.reduce((a,b)=>a+b,0)/values.length:0}
/** Précision publique de Lichess, conservée comme référence de comparaison ; elle n’est plus affichée. */
export function lichessAccuracy(plies:Ply[],side:'w'|'b',phase?:GamePhase){
 const source=plies.filter(p=>p.pre&&p.post);
 if(!source.length)return 0;
 const wins=[winPercent(evalWhiteCp(source[0].pre!)),...source.map(p=>winPercent(evalWhiteCp(p.post!)))];
 const windowSize=clamp(Math.floor(source.length/10),2,8),windows:number[][]=[];
 for(let i=0;i<Math.max(0,windowSize-2);i++)windows.push(wins.slice(0,windowSize));
 for(let i=0;i+windowSize<=wins.length;i++)windows.push(wins.slice(i,i+windowSize));
 const weights=windows.map(window=>{
  const avg=mean(window);return clamp(Math.sqrt(mean(window.map(x=>(x-avg)**2))||0),0.5,12);
 });
 const own=source.map((p,i)=>({accuracy:moveAccuracy(p.pre!,p.post!,p.color),weight:weights[i]??0.5,color:p.color,phase:p.phase})).filter(p=>p.color===side&&(!phase||p.phase===phase));
 if(!own.length)return 0;
 const harmonic=own.length/own.reduce((sum,x)=>sum+1/Math.max(1,x.accuracy),0);
 const totalWeight=own.reduce((sum,x)=>sum+x.weight,0);
 const weighted=totalWeight?own.reduce((sum,x)=>sum+x.weight*x.accuracy,0)/totalWeight:mean(own.map(x=>x.accuracy));
 return Math.round((weighted+harmonic)/2);
}
/**
 * Note d’un coup selon la tranche de points attendus perdus (tranches publiées par Chess.com : 2, 5, 10, 20).
 * Notes ajustées sur les précisions officielles de l’API publique de Chess.com, figées, puis validées sur 223 parties neuves :
 * écart moyen 4,6 points, corrélation 0,90. Une note négative traduit le poids d’une faute lourde dans la moyenne.
 * Le premier choix du moteur et le mat reçoivent toujours la meilleure note (voir playedBest).
 */
export const moveNotes={best:103,excellent:85,good:72,inaccuracy:12,mistake:-28,blunder:-71} as const;
export function moveNote(p:Pick<Ply,'uci'|'pre'|'post'|'color'>&{san?:string}):number{
 if(playedBest(p,p.pre!))return moveNotes.best;
 const loss=100*Math.max(0,humanPoints(p.pre!,p.color)-humanPoints(p.post!,p.color));
 return loss>20?moveNotes.blunder:loss>10?moveNotes.mistake:loss>5?moveNotes.inaccuracy:loss>2?moveNotes.good:moveNotes.excellent;
}
/** Coups qui comptent dans la précision : évalués et non forcés. */
const rated=(p:Ply)=>!!p.pre&&!!p.post&&!isForcedMove(p);
/** Précision d’un joueur, de 0 à 100 : moyenne des notes de ses coups, hors coups forcés. */
export function accuracy(plies:Ply[],side:'w'|'b',phase?:GamePhase){
 const own=plies.filter(p=>p.color===side&&rated(p)&&(!phase||p.phase===phase));
 return own.length?Math.round(clamp(mean(own.map(moveNote)),0,100)):0;
}
/** Précision affichable : null (et non 0 %) quand le joueur n’a aucun coup évalué où il avait le choix. */
export function accuracyOrNull(plies:Ply[],side:'w'|'b'){return plies.some(p=>p.color===side&&rated(p))?accuracy(plies,side):null}
/** Valeur du graphe : un mat, y compris le mat final sur l’échiquier, n’est jamais une égalité. */
export const graphCp=(e?:Eval)=>e?evalWhiteCp(e):0;
/** Temps initial en secondes ; undefined pour les cadences par correspondance (1/86400) ou par période (40/7200). */
export function initialSeconds(timeControl?:string){const m=timeControl?.match(/^(\d+)(?:\+\d+(?:\.\d+)?)?$/);return m?Number(m[1]):undefined}
/** Lignes de notation avec les vrais numéros de coup, y compris si les Noirs commencent. */
export function notationRows(game:Pick<Game,'initial'|'plies'>){
 const parts=game.initial.split(' '),offset=parts[1]==='b'?1:0,first=Number(parts[5]||'1');
 return Array.from({length:Math.ceil((game.plies.length+offset)/2)},(_,i)=>({number:first+i,cells:[i*2-offset,i*2+1-offset] as [number,number]}));
}
/** Version des règles d’étiquetage, distincte de celle de l’application : la changer fait recalculer les bilans enregistrés, sans relancer Stockfish. */
export const ANALYSIS_VERSION='3.0.1-regles3';
export const isCurrentAnalysis=(g:Game)=>g.analysis?.version===ANALYSIS_VERSION;
/** Troisième occurrence de la position finale : la partie peut être déclarée nulle. */
export function endsByRepetition(game:Pick<Game,'initial'|'plies'>){
 const key=(fen:string)=>fen.split(' ').slice(0,4).join(' ');const last=game.plies.at(-1);if(!last)return false;
 return [game.initial,...game.plies.map(p=>p.fen)].filter(f=>key(f)===key(last.fen)).length>=3;
}
export function phaseFor(before:string,plyIndex:number):GamePhase{
 const board=new Chess(before);const pieces=board.board().flat().filter(x=>x&&x.type!=='k');
 const nonPawnPieces=pieces.filter(x=>x?.type!=='p').length;
 const fullMove=Number(before.split(' ')[5]||'1');
 // Même critère que Lichess : la finale commence à 6 pièces ou moins, pions et rois exclus.
 if(nonPawnPieces<=6)return 'Finale';
 return fullMove<=10&&plyIndex<20?'Ouverture':'Milieu de partie';
}
export function phaseAccuracy(plies:Ply[],side:'w'|'b',phase:GamePhase){
 const entries=plies.some(p=>p.phase===phase&&p.color===side&&rated(p));
 return entries?accuracy(plies,side,phase):null;
}
/** « games » : nombre de parties utilisées. Aucune marge n’est donnée : aucune n’a été validée. */
export type LevelEstimate={elo:number;games:number;fromAccount:boolean};
/**
 * Niveau de jeu estimé pour une partie, sur l’échelle de Chess.com : Elo du compte, corrigé de l’écart entre la précision obtenue
 * et la précision attendue à ce niveau. Coefficients mesurés sur 8 558 joueurs-parties de l’API publique (au moins 10 coups).
 * Une partie renseigne peu sur le niveau (corrélation 0,32) : la correction est volontairement mesurée.
 */
export function gamePerformanceElo(game:Game,side:'w'|'b'):LevelEstimate|null{
 const own=game.plies.filter(p=>p.color===side&&rated(p)).length,quality=accuracyOrNull(game.plies,side);
 if(quality===null||own<10)return null;
 const account=Number(side==='w'?game.whiteElo:game.blackElo),known=Number.isFinite(account)&&account>0;
 const raw=known?account+9.19*(quality-(59.4+0.01109*account)):32+9.19*quality;
 return {elo:Math.round(clamp(raw,100,3200)/10)*10,games:1,fromAccount:known};
}
export function sanLine(fen:string,pv:string[],limit=6):string {const c=new Chess(fen); const out:string[]=[]; for(const u of pv.slice(0,limit)){try{const m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'});out.push(m.san)}catch{break}} return out.join(' ')}
