// Règles 3.0.1-regles3 : mats, premier choix du moteur, coups forcés, « Superbe » et répertoire.
import {describe,it,expect} from 'vitest';
import {accuracy,accuracyOrNull,categoryCounts,classify,gamePerformanceElo,labelPly,moveNote,moveNotes,parsePgn,phaseAccuracy,type Eval,type Game,type Ply} from './model';
import {applyAnalysis,packAnalysis} from './pack';
import {openingOf} from './openings';
import {summarize,type SideSummary} from './summary';
import {block,type PlayerGame} from './insights';
const ev=(cp:number,x:Partial<Eval>={}):Eval=>({cp,pv:[],depth:18,...x});
const mate=(n:number,pv:string[]=[]):Eval=>({cp:Math.sign(n)*10000,mate:n,pv,depth:18});
const from=(fen:string,moves:string):Game=>parsePgn('[SetUp "1"]\n[FEN "'+fen+'"]\n\n'+moves+' *')[0];
const label=(g:Game,evals:Eval[]):Ply[]=>{const out:Ply[]=[];g.plies.forEach((p,i)=>out.push(labelPly(p,i,evals[i],evals[i+1],out.at(-1),{plies:0})));return out};
/** Trois coups blancs forcés, puis deux mats en un possibles pour les Noirs. */
const END='8/8/8/8/8/5rk1/8/4n1K1 w - - 31 68';
describe('Mat donné',()=>{
 const g=from('7k/5Q2/6K1/8/8/8/8/8 w - - 0 1','1. Qg7#'),p=g.plies[0];
 it('est « Meilleur » même si le moteur proposait un autre mat',()=>{
  const pre={...mate(1,['f7f8']),candidates:[{move:'f7f8',cp:10000,mate:1},{move:'f7g7',cp:10000,mate:1}]},r=classify(p,pre,mate(1),20);
  expect(r).toMatchObject({category:'Meilleur',humanLoss:0,playedRank:2,classificationBasis:'mat donné',explanation:'Ce coup donne mat.'});expect(moveNote({...p,pre,post:mate(1)})).toBe(moveNotes.best)});
 it('n’est ni « Superbe » ni « Forcé »',()=>{
  const pre={...mate(1,['f7g7']),candidates:[{move:'f7g7',cp:10000,mate:1},{move:'f7a7',cp:0}]};expect(classify(p,pre,mate(1),20).category).toBe('Meilleur');
  const r=label(g,[pre,mate(1)])[0];expect(classify(p,pre,mate(1),1).category).toBe('Meilleur');expect(accuracyOrNull([{...r,forced:true}],'w')).toBe(100)});
});
describe('Premier choix du moteur',()=>{
 const p=parsePgn('1. e4 a6')[0].plies;
 it('garde la meilleure note et une perte nulle quand l’évaluation suivante chute',()=>{for(const after of [-30,-120,-250,-900]){
  const pre=ev(0,{pv:['e2e4']}),post=ev(after,{pv:['e7e5']}),r=classify(p[0],pre,post,20);expect(r).toMatchObject({category:'Meilleur',humanLoss:0,lossCp:0});expect(moveNote({...p[0],pre,post})).toBe(moveNotes.best)}});
 it('ne pénalise pas un premier choix dans une position perdue',()=>{
  for(const [fen,san,a,b] of [['7r/3k4/2n5/6b1/1p5p/1K3P1P/2P5/8 w - - 2 34','c3',ev(-856,{pv:['c2c3']}),ev(-1055)],['8/n7/8/4krK1/8/8/8/8 w - - 11 58','Kg4',ev(-491,{pv:['g5g4']}),mate(-11)]] as [string,string,Eval,Eval][]){
   const q=from(fen,'1. '+san).plies[0];expect(moveNote({...q,pre:a,post:b})).toBe(103);expect(classify(q,a,b,5).category).toBe('Meilleur')}});
 it('ne crée plus de faux « Manqué » au coup suivant',()=>{
  const r=label(parsePgn('1. e4 a6')[0],[ev(0,{pv:['e2e4']}),ev(-260,{pv:['e7e5']}),ev(-20)]);expect(r.map(x=>x.category)).toEqual(['Meilleur','Erreur'])});
 it('continue de pénaliser un autre coup',()=>{const pre=ev(0,{pv:['d2d4']});expect([-120,-250,-900].map(c=>moveNote({...p[0],pre,post:ev(c)}))).toEqual([12,-28,-71]);expect(classify(p[0],pre,ev(-900),20).category).toBe('Gaffe')});
 it('ne rend pas « Brillant » plus facile : la chute mesurée compte toujours',()=>{
  const q=from('4k3/5r2/8/8/8/8/8/3BK2R w - - 0 1','1. Bf3').plies[0],pre=ev(0,{pv:['d1f3']});expect(classify(q,pre,ev(0),10).category).toBe('Brillant');expect(classify(q,pre,ev(-90),10).category).toBe('Meilleur')});
});
describe('Coups forcés',()=>{
 const g=from(END,'68. Kh1 Rf2 69. Kg1 Nf3+ 70. Kh1 Rf1#'),r=label(g,[mate(-1,['g1h1']),mate(-1,['f3f1']),mate(-2,['h1g1']),mate(-2,['e1c2']),mate(-1,['g1h1']),mate(-1,['f2h2']),mate(-1)]);
 it('sont comptés à part et exclus de la précision',()=>{
  expect(r.map(p=>p.category)).toEqual(['Forcé','Excellent','Forcé','Excellent','Forcé','Meilleur']);expect(Object.values(categoryCounts(r)).reduce((n,c)=>n+c!.w+c!.b,0)).toBe(6);
  const q=parsePgn('1. e4')[0].plies[0],bad:Ply={...q,phase:'Finale',pre:ev(0,{pv:['d2d4']}),post:ev(-120)};expect(accuracy([bad,{...bad,post:ev(0),pre:ev(0,{pv:['e2e4']}),forced:true}],'w')).toBe(accuracy([bad],'w'))});
 it('ne donnent aucune précision s’il n’y a qu’eux, plutôt que 0 ou 100',()=>{
  const only=r.filter(p=>p.color==='w').map(p=>({...p,forced:true,category:'Forcé' as const}));expect(accuracyOrNull(only,'w')).toBeNull();expect(phaseAccuracy(only,'w','Finale')).toBeNull();expect(gamePerformanceElo({...g,plies:only},'w')).toBeNull();
  const s=summarize({...g,plies:only});expect(s.w.acc).toBeNull();expect(s.w.phases.F!.acc).toBeNull();expect(s.w.n).toBe(only.length)});
 it('n’entraînent pas la moyenne du bilan vers 0',()=>{const x=(acc:number|null)=>({score:1,side:{n:10,acc,err:0} as SideSummary}) as PlayerGame;expect(block([x(80),x(null)]).accuracy.value).toBe(80)});
 it('restent « Théorique » dans le répertoire',()=>{expect(labelPly(g.plies[0],0,r[0].pre!,r[0].post!,undefined,{plies:4}).category).toBe('Théorique')});
 it('sont recalculés à la relecture d’une analyse enregistrée',()=>{const full={...g,plies:r,analyzed:true},back=applyAnalysis(g,JSON.parse(JSON.stringify(packAnalysis(full))));expect(back.plies.map(p=>p.category)).toEqual(r.map(p=>p.category))});
});
describe('Mat court manqué',()=>{
 const p=parsePgn('1. e4 e5')[0].plies,seen=(pre:Eval,post:Eval,i=0)=>classify(p[i],pre,post,20);
 it('est signalé sans être puni quand la position reste écrasante',()=>{const r=seen(mate(5,['d2d4']),ev(1691));expect(r.category).toBe('Excellent');expect(r.explanation).toContain('Un mat en 5 était possible avec d4.')});
 it('vaut aussi pour les Noirs',()=>{expect(seen(mate(-5,['d7d5']),ev(-1691),1).explanation).toContain('Un mat en 5 était possible avec d5.')});
 it('signale tout mat en un non joué, même si un mat reste',()=>{expect(seen(mate(1,['d2d4']),mate(2)).explanation).toContain('mat en 1')});
 it('ignore un mat un peu plus long, un mat lointain, le premier choix et le mat adverse',()=>{
  for(const [a,b] of [[mate(3,['d2d4']),mate(4)],[mate(9,['d2d4']),ev(1500)],[mate(3,['e2e4']),ev(1500)],[mate(-3,['d2d4']),ev(-1500)]] as [Eval,Eval][])expect(seen(a,b).explanation).not.toContain('Un mat en')});
 it('ne répète pas l’explication d’un « Manqué »',()=>{const r=seen(mate(3,['d2d4']),ev(200));expect(r.category).toBe('Manqué');expect(r.explanation).not.toContain('Un mat en')});
});
describe('« Superbe »',()=>{
 const two=(a:number,b:number,x:string,y='a2a3'):Eval=>ev(a,{pv:[x],candidates:[{move:x,cp:a},{move:y,cp:b}]});
 it('accepte une capture qui était le seul bon coup',()=>{
  const g=from('4k3/8/8/8/1b6/8/8/R3K1N1 b - - 0 1','1... Bc3+ 2. Kf1 Bxa1');const x=g.plies[2],pre:Eval=ev(-20,{pv:['c3a1'],candidates:[{move:'c3a1',cp:-20},{move:'c3b2',cp:300}]});expect(classify(x,pre,ev(-20),10).category).toBe('Superbe')});
 it('refuse une reprise évidente, mais pas une prise ailleurs',()=>{
  const g=parsePgn('1. e4 d5 2. exd5 Qxd5')[0],x=g.plies[3],pre=ev(20,{pv:['d8d5'],candidates:[{move:'d8d5',cp:20},{move:'a7a6',cp:300}]});
  expect(labelPly(x,3,pre,ev(20),g.plies[2],{plies:0}).category).toBe('Meilleur');expect(classify(x,pre,ev(20),30,{lastCapture:'e4'}).category).toBe('Superbe')});
 it('refuse une position déjà perdue ou une alternative encore gagnante',()=>{const p=parsePgn('1. e4')[0].plies[0];
  expect(classify(p,two(-500,-900,'e2e4'),ev(-500),20).category).toBe('Meilleur');expect(classify(p,two(900,450,'e2e4'),ev(900),20).category).toBe('Meilleur');expect(classify(p,two(500,100,'e2e4'),ev(500),20).category).toBe('Superbe')});
 it('refuse un coup dont l’évaluation s’effondre ensuite',()=>{const p=parsePgn('1. e4')[0].plies[0];expect(classify(p,two(0,-300,'e2e4'),ev(-300),20).category).toBe('Meilleur')});
 it('laisse la priorité au répertoire',()=>{const p=parsePgn('1. e4')[0].plies[0];expect(labelPly(p,0,two(40,-300,'e2e4'),ev(40),undefined,{plies:4}).category).toBe('Théorique')});
});
describe('Répertoire',()=>{it('connaît l’écossaise avec 3…d6',()=>{const o=openingOf(parsePgn('1. e4 e5 2. Nf3 Nc6 3. d4 d6 4. Be3 a5')[0]);expect(o).toEqual({plies:6,name:'Partie écossaise'})})});
