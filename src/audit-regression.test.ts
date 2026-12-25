// Tests de non-régression de l'audit indépendant du 24/12/2026.
// Chaque test échoue sur le code d'origine et passe sur le code corrigé.
import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import * as M from './model';
import type {Eval,Ply} from './model';
import {MAX_POSITION_MS,goCommand} from './engine';
import {openingLines,openingOf} from './openings';
const start=new Chess().fen();
const ev=(cp:number,x:Partial<Eval>={}):Eval=>({cp,pv:[],depth:14,...x});
const first=(san:string)=>M.parsePgn('1. '+san)[0].plies[0];
const wdl=(white:number,draw:number,black:number)=>({white,draw,black});
const game=(evals:Eval[]):Ply[]=>{const [w,b]=M.parsePgn('1. e4 e5')[0].plies;return evals.map((post,i)=>({...(i%2?b:w),pre:i?evals[i-1]:ev(15),post}))};
// Référence écrite indépendamment d'après lila AccuracyPercent.scala, scalachess eval.scala et scalalib Maths.scala.
function lichess(pl:Ply[],side:'w'|'b'){
 const wp=(e:Eval)=>{const c=e.mate!==undefined?(e.mate>0?1000:-1000):Math.max(-1000,Math.min(1000,e.cp));return 50+50*(2/(1+Math.exp(-0.00368208*c))-1)};
 const W=[wp(pl[0].pre!),...pl.map(p=>wp(p.post!))],ws=Math.min(8,Math.max(2,Math.floor(pl.length/10))),win:number[][]=[];
 for(let i=0;i<ws-2;i++)win.push(W.slice(0,ws));for(let i=0;i+ws<=W.length;i++)win.push(W.slice(i,i+ws));
 let sw=0,swa=0,inv=0,n=0;
 pl.forEach((p,i)=>{if(p.color!==side)return;const a=side==='w'?W[i]:100-W[i],b=side==='w'?W[i+1]:100-W[i+1];
  const acc=b>=a?100:Math.max(0,Math.min(100,103.1668100711649*Math.exp(-0.04354415386753951*(a-b))-2.166924740191411));
  const m=win[i].reduce((x,y)=>x+y)/ws,q=Math.min(12,Math.max(.5,Math.sqrt(win[i].reduce((s,v)=>s+(v-m)**2,0)/ws)));sw+=q;swa+=q*acc;inv+=1/Math.max(1,acc);n++});
 return (swa/sw+n/inv)/2;
}
describe('Audit : classification',()=>{
 const p=first('Nf3'),pre=(second:object)=>ev(0,{pv:['g1f3'],wdl:wdl(0,1000,0),candidates:[{move:'g1f3',cp:0,wdl:wdl(0,1000,0)},{move:'e2e4',cp:-900,...second}]});
 it('Superbe : reconnaît le seul bon coup quand la 2e ligne vaut exactement 0 point',()=>{
  expect(M.classify(p,pre({wdl:wdl(0,0,1000)}),ev(0,{wdl:wdl(0,1000,0)}),20).category).toBe('Superbe');
  expect(M.classify(p,pre({cp:-10000,mate:-2}),ev(0,{wdl:wdl(0,1000,0)}),20).category).toBe('Superbe')});
 it('ne prétend pas qu’un mat a disparu : précise la profondeur',()=>{
  const r=M.classify(p,ev(10000,{mate:1,pv:['e2e4']}),ev(300),20);expect(r.explanation).toContain('profondeur 14');expect(r.explanation).not.toContain('laisse échapper')});
 it('Théorique : exige la position initiale standard',()=>{
  const g=M.parsePgn('[SetUp "1"]\n[FEN "4k3/4p3/8/8/8/8/4P3/4K3 w - - 0 1"]\n\n1. e4 e5')[0];expect(M.isOpening(g.plies,0)).toBe(false);
  expect(M.isOpening(M.parsePgn('1. e4 e5')[0].plies,1)).toBe(true)});
});
describe('2.2.0 : courbe humaine',()=>{
 const p=first('Nf3');
 // Formule réécrite ici indépendamment du code testé.
 const ref=(e:Eval)=>1/(1+Math.exp(-0.002044*(e.mate!==undefined?(e.mate>0?1000:-1000):Math.max(-1000,Math.min(1000,e.cp)))));
 const bande=(l:number)=>l<=.02?'Excellent':l<=.05?'Bon':l<=.1?'Imprécision':l<=.2?'Erreur':'Gaffe';
 it('suit la formule validée sur toute la plage, que le coup soit ou non dans les deux lignes du moteur',()=>{
  for(let a=-1200;a<=1200;a+=75)for(let d=-100;d<=900;d+=35)for(const joue of ['g1f3','d2d4']){const x=ev(a,{pv:['e2e4'],candidates:[{move:'e2e4',cp:a},{move:joue,cp:a-10}]}),y=ev(a-d);
   expect(M.classify(p,x,y,20).category).toBe(bande(Math.max(0,ref(x)-ref(y))))}});
 it('est symétrique entre Blancs et Noirs',()=>{const n=M.parsePgn('1. e4 Nf6')[0].plies[1];
  for(let a=-900;a<=900;a+=90)for(let d=0;d<=800;d+=50)expect(M.classify(n,ev(-a,{pv:['e7e5']}),ev(d-a),20).category).toBe(M.classify(p,ev(a,{pv:['e2e4']}),ev(a-d),20).category)});
 it('fonde Superbe sur la courbe humaine, pas sur le WDL de Stockfish',()=>{
  // Le WDL annonce un gouffre pour 24 centipions : ce n’est pas un « seul bon coup ».
  const s=(b:number,w=0)=>ev(0,{pv:['g1f3'],wdl:wdl(500,0,500),candidates:[{move:'g1f3',cp:0,wdl:wdl(500,0,500)},{move:'e2e4',cp:b,wdl:wdl(w,0,1000-w)}]});
  expect(M.classify(p,s(-24),ev(0),20).category).toBe('Meilleur');expect(M.classify(p,s(-190,500),ev(0),20).category).toBe('Meilleur');expect(M.classify(p,s(-205,500),ev(0),20).category).toBe('Superbe')});
 it('relit les anciennes analyses sans perte humaine',()=>{expect(M.labelLoss({expectedLoss:.3})).toBe(.3);expect(M.labelLoss({expectedLoss:.3,humanLoss:.1})).toBe(.1);expect(M.labelLoss({})).toBe(0)});
});
describe('Audit : précision',()=>{
 it('égale la formule publique de Lichess à l’arrondi près sur 300 parties, mats compris',()=>{
  let s=99;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let k=0;k<300;k++){let cp=15;const list=[...Array(20+Math.floor(r()*80))].map(()=>{cp+=(r()<.15?(r()-.5)*1600:(r()-.5)*60);return Math.abs(cp)>1200?ev(Math.sign(cp)*10000,{mate:Math.sign(cp)*3}):ev(Math.round(cp))});
   for(const side of ['w','b'] as const)expect(Math.abs(M.lichessAccuracy(game(list),side)-lichess(game(list),side))).toBeLessThanOrEqual(.5+1e-9)}});
 it('une seule catastrophe n’annule pas toute la moyenne harmonique',()=>{
  const l=[...Array(40)].map((_,i)=>i<24?ev(1200):ev(-10000,{mate:-1}));expect(M.lichessAccuracy(game(l),'w')).toBe(Math.round(lichess(game(l),'w')))});
 it('un joueur sans coup évalué n’a pas 0 %',()=>{expect(M.accuracyOrNull(game([ev(20)]),'b')).toBeNull();expect(M.accuracyOrNull(game([ev(20)]),'w')).toBe(85)});
});
describe('2.3.0 : Manqué',()=>{
 const p=first('Nf3'),c=(avant:number|Eval,apres:number,prev:number,best='e2e4')=>M.classify(p,{...(typeof avant==='number'?ev(avant):avant),pv:[best]},ev(apres),20,{previousOpponentLoss:prev}).category;
 it('exige une erreur adverse et une perte équivalente',()=>{expect(c(500,100,.15)).toBe('Manqué');expect(c(500,100,.05)).toBe('Erreur');expect(c(500,430,.3)).toBe('Bon');expect(c(500,100,.3,'g1f3')).toBe('Meilleur')});
 it('ne signale pas un mat perdu quand la position reste écrasante',()=>{expect(c(ev(10000,{mate:3}),1340,0)).toBe('Excellent');expect(c(ev(10000,{mate:3}),200,0)).toBe('Manqué')});
});
describe('2.3.0 : ouvertures',()=>{
 it('ne contient que des lignes légales et sans doublon',()=>{const l=openingLines();expect(l.length).toBeGreaterThan(200);expect(new Set(l.map(x=>x.moves.join(' '))).size).toBe(l.length);for(const x of l){const c=new Chess();for(const m of x.moves)c.move(m)}});
 it('reconnaît une ouverture, y compris par transposition',()=>{expect(openingOf(M.parsePgn('1. e4 e5 2. Nf3 Nc6 3. Bc4 a5')[0])).toEqual({plies:5,name:'Partie italienne'});
  const t=openingOf(M.parsePgn('1. Nf3 c5 2. e3 Nc6 3. d4 d5 4. dxc5')[0]);expect(t).toEqual({plies:6,name:'Partie du pion dame, variante Krause'})});
 it('étiquette Théorique un bon coup du répertoire, jamais une gaffe',()=>{const g=M.parsePgn('1. e4 e5 2. Nf3')[0],o=openingOf(g);expect(M.labelPly(g.plies[0],0,ev(30,{pv:['d2d4']}),ev(20),undefined,o).category).toBe('Théorique');expect(M.labelPly(g.plies[0],0,ev(30,{pv:['d2d4']}),ev(-600),undefined,o).category).toBe('Gaffe')});
});
describe('2.3.0 : niveau estimé et anciennes analyses',()=>{
 const mk=(white:string,evals:Eval[])=>{const g=M.parsePgn((white?'[WhiteElo "'+white+'"]\n':'')+'\n1. e4 e5')[0];return {...g,analyzed:true,plies:game(evals)}};
 const parfait=[...Array(40)].map(()=>ev(20)),faible=[...Array(40)].map((_,i)=>ev(i%4<2?300:-300));
 it('monte avec la qualité du jeu et reste dans les bornes',()=>{const a=M.gamePerformanceElo(mk('300',parfait),'w')!,b=M.gamePerformanceElo(mk('300',faible),'w')!;expect(a.elo).toBeGreaterThan(b.elo);expect(a.fromAccount).toBe(true);expect(b.elo).toBeGreaterThanOrEqual(100);expect(a.elo%10).toBe(0)});
 it('signale l’absence d’Elo de compte, n’annonce aucune marge et se tait si la partie est trop courte',()=>{expect(M.gamePerformanceElo(mk('',parfait),'w')).toEqual({elo:expect.any(Number),fromAccount:false,games:1});expect(M.gamePerformanceElo(mk('300',parfait.slice(0,8)),'w')).toBeNull()});
 it('recalcule une ancienne analyse sans toucher à ses évaluations',()=>{const old=mk('300',parfait),r=M.relabel(old);expect(M.isCurrentAnalysis(r)).toBe(true);expect(r.plies.map(p=>[p.pre,p.post])).toEqual(old.plies.map(p=>[p.pre,p.post]));expect(M.isCurrentAnalysis(old)).toBe(false);expect(M.relabel(r)).toBe(r)});
 it('devine le joueur principal, sans compter les doublons',()=>{const g=(w:string,b:string,m:string)=>M.parsePgn('[White "'+w+'"]\n[Black "'+b+'"]\n\n1. '+m)[0];expect(M.guessPlayer([g('Moi','A','e4'),g('B','Moi','d4')])).toBe('Moi');expect(M.guessPlayer([g('Moi','A','e4'),g('Moi','A','e4')])).toBeUndefined();expect(M.sideOf(g('B','Moi','d4'),'moi')).toBe('b')});
});
describe('2.2.1 : délai du moteur',()=>{
 it('plafonne chaque position bien avant l’abandon à 180 s',()=>{expect(goCommand({mode:'depth',depth:18,time:700})).toBe('go depth 18 movetime 20000');expect(goCommand({mode:'time',depth:18,time:700})).toBe('go movetime 700');expect(MAX_POSITION_MS).toBeLessThan(180000/2)});
});
describe('3.0.0 : précision validée sur les chiffres officiels',()=>{
 const coup=(avant:number,perte:number,best=false)=>({...first('e4'),pre:ev(avant,{pv:[best?'e2e4':'d2d4']}),post:ev(avant-perte)});
 it('note chaque tranche, sans jamais récompenser une perte plus lourde',()=>{const n=[0,40,90,150,350,700].map(d=>M.moveNote(coup(0,d)));expect(n).toEqual([85,72,72,12,-28,-71]);expect(M.moveNote(coup(0,0,true))).toBe(103);let last=200;for(let d=0;d<1200;d+=5){const v=M.moveNote(coup(200,d));expect(v).toBeLessThanOrEqual(last);last=v}});
 it('reste entre 0 et 100',()=>{expect(M.accuracy([coup(0,0,true)],'w')).toBe(100);expect(M.accuracy([coup(0,900)],'w')).toBe(0);expect(M.accuracy([],'w')).toBe(0)});
 it('est la moyenne des phases pondérée par leurs coups',()=>{const g=game([...Array(60)].map((_,i)=>ev((i*37)%400-200))).map((p,i)=>({...p,phase:(['Ouverture','Milieu de partie','Finale'] as const)[Math.floor(i/20)]}));const t=M.accuracy(g,'w'),m=(['Ouverture','Milieu de partie','Finale'] as const).reduce((s,f)=>s+M.accuracy(g,'w',f),0)/3;expect(Math.abs(t-m)).toBeLessThanOrEqual(1)});
});
describe('Audit : affichage et données',()=>{
 it('le mat final n’est pas tracé comme une égalité',()=>{expect(M.graphCp(ev(0,{mate:1}))).toBe(10000);expect(M.graphCp(ev(0,{mate:-1}))).toBe(-10000);expect(M.graphCp(ev(35))).toBe(35)});
 it('n’invente pas de pendule pour les parties par correspondance',()=>{expect(M.initialSeconds('1/86400')).toBeUndefined();expect(M.initialSeconds('40/7200:3600')).toBeUndefined();expect(M.initialSeconds('600')).toBe(600);expect(M.initialSeconds('180+2')).toBe(180)});
 it('numérote correctement quand les Noirs commencent',()=>{
  const g=M.parsePgn('[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 b - - 0 30"]\n\n30... Kd7 31. e4 Kd6')[0];expect(M.notationRows(g)).toEqual([{number:30,cells:[-1,0]},{number:31,cells:[1,2]}]);
  expect(M.notationRows(M.parsePgn('1. e4 e5 2. Nf3')[0])).toEqual([{number:1,cells:[0,1]},{number:2,cells:[2,3]}])});
 it('détecte la triple répétition',()=>{
  expect(M.endsByRepetition(M.parsePgn('1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8')[0])).toBe(true);expect(M.endsByRepetition(M.parsePgn('1. Nf3 Nf6 2. Ng1 Ng8')[0])).toBe(false)});
 it('signale une analyse issue d’une ancienne méthode',()=>{const g=M.parsePgn('1. e4')[0];expect(M.isCurrentAnalysis({...g,analyzed:true})).toBe(false)});
 it('conserve la position initiale standard',()=>expect(M.parsePgn('1. e4')[0].initial).toBe(start));
});
