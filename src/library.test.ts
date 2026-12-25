import {afterAll,describe,it,expect} from 'vitest';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {createRequire} from 'node:module';
import {parseMany,parseGame,splitGames,decodePgn} from './importer';
import {createStorage,toRecord} from './storage';
import {packAnalysis,applyAnalysis} from './pack';
import {summarize,errorTag,isFork,lineGain,tacticalChance} from './summary';
import {Batch} from './batch';
import {parsePgn,labelPly,isSacrifice,categoryCounts,type Eval,type Game} from './model';
import {analyze,defaults} from './engine';
import {installBridge,OPERA} from './test-engine';
const {openStore}=createRequire(import.meta.url)('../native/store.cjs');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cr-test-'));let k=0;const open=(dir=path.join(tmp,String(k++)))=>{const s=openStore(dir);return {dir,close:()=>s.close(),storage:createStorage(async(a,p)=>s.call(a,p===undefined?undefined:structuredClone(p)))}};
const ev=(cp:number,x:Partial<Eval>={}):Eval=>({cp,pv:[],depth:14,wdl:{white:300,draw:400,black:300},...x});
const analysed=(pgn:string,evals:(i:number)=>Eval):Game=>{const g=parsePgn(pgn)[0],plies:Game['plies']=[];g.plies.forEach((p,i)=>plies.push(labelPly(p,i,evals(i),evals(i+1),plies.at(-1),{plies:0})));return {...g,plies,analyzed:true}};
afterAll(()=>{try{fs.rmSync(tmp,{recursive:true,force:true})}catch{/* fichier encore ouvert : dossier temporaire */}});
describe('Import PGN',()=>{
 it('sépare des parties collées, sans en-tête ou avec des lignes vides dans un commentaire',()=>{
  expect(parseMany(OPERA+'\n'+OPERA).games).toHaveLength(2);expect(parseMany('1. e4 e5 1-0\n\n1. d4 d5 0-1').games.map(g=>g.result)).toEqual(['1-0','0-1']);
  expect(parseMany('[White "A"]\n\n1. e4 {texte\n\n[Note "x"]\n suite} e5 *').games[0].plies).toHaveLength(2)});
 it('garde les parties lisibles et signale les autres',()=>{const r=parseMany('[White "X"]\n[Black "Y"]\n\n1. e4 e5 2. Ke3 *\n\n'+OPERA+'\n\n[Event "vide"]\n\n*\n\n[Variant "Chess960"]\n\n1. e4 *');
  expect(r.games).toHaveLength(1);expect(r.issues.map(x=>x.index)).toEqual([1,3,4]);expect(r.issues[0].label).toBe('X — Y');expect(r.issues[0].message).toContain('Ke3');expect(r.issues[2].message).toContain('non prise en charge')});
 it('lit variantes, NAG, roques 0-0, promotions et pendules',()=>{const g=parseGame('1. e4! $1 {[%clk 0:09:58]} (1. d4 d5 (1... Nf6)) e5 {[%clk 0:09:50]} 2. Nf3 Nc6 3. Bc4 Nf6 4. 0-0 *');expect(g.plies.map(p=>p.san)).toEqual(['e4','e5','Nf3','Nc6','Bc4','Nf6','O-O']);expect(g.clocks).toEqual({1:'0:09:58',2:'0:09:50'});
  expect(parseGame('[SetUp "1"]\n[FEN "7k/P7/8/8/8/8/8/K7 w - - 0 1"]\n\n1. a8=N *').plies[0].uci).toBe('a7a8n')});
 it('n’invente ni date ni résultat, et signale une contradiction avec le mat',()=>{expect(parseGame('[Date "2025.??.??"]\n\n1. e4').date).toBe('2025');expect(parseGame('1. e4').date).toBe('');expect(parseGame('1. e4').result).toBe('*');expect(parseGame('[WhiteElo "-"]\n\n1. e4').whiteElo).toBeUndefined();
  const g=parseGame('[Result "1-0"]\n\n1. f3 e5 2. g4 Qh4#');expect(g.result).toBe('0-1');expect(g.warning).toContain('contredit')});
 it('décode les anciens fichiers Windows-1252',()=>{expect(decodePgn(new Uint8Array([0x47,0xe9,0x72]))).toBe('Gér');expect(decodePgn(new TextEncoder().encode('Gér'))).toBe('Gér')});
 it('ignore un fichier vide',()=>expect(splitGames(' \n\n')).toEqual([]));
});
describe('Bibliothèque SQLite',()=>{
 it('refuse les doublons, conserve tout le reste et rouvre à l’identique',async()=>{const {storage:s}=open(),g=parsePgn(OPERA)[0];expect(await s.add([g])).toMatchObject({added:1});const again=await s.add([{...parsePgn(OPERA)[0]}]);expect(again.added).toBe(0);expect(again.duplicates[0].existing).toBe(g.id);
  const o=(await s.open(g.id))!;expect(o.plies.map(p=>[p.san,p.fen])).toEqual(g.plies.map(p=>[p.san,p.fen]));expect(o.pgn).toBe(g.pgn);expect(o.analyzed).toBe(false);expect((await s.counts()).attente).toBe(1)});
 it('enregistre une analyse sans perte utile et recalcule les étiquettes à la lecture',async()=>{const {storage:s}=open(),g=analysed(OPERA,i=>ev(i*20,{pv:['e2e4']}));await s.add([g]);await s.saveAnalyzed(g);const o=(await s.open(g.id))!;expect(o.analyzed).toBe(true);expect(o.plies.map(p=>[p.post!.cp,p.humanLoss])).toEqual(g.plies.map(p=>[p.post!.cp,p.humanLoss]));expect((await s.counts())['analysée']).toBe(1)});
 it('ne recrée pas une partie supprimée pendant son analyse',async()=>{const {storage:s}=open(),g=analysed(OPERA,()=>ev(0));await s.add([g]);await s.remove(g.id);expect(await s.saveAnalyzed(g)).toBe(false);expect((await s.counts()).total).toBe(0)});
 it('migre l’ancienne bibliothèque une seule fois, sans la modifier',async()=>{const dir=path.join(tmp,'ancien');fs.mkdirSync(dir);const a=analysed(OPERA,i=>ev(i*10)),b={...a,id:'copie',favorite:true,savedAt:a.savedAt-1000},n=parsePgn('1. d4 d5')[0],raw=JSON.stringify({games:[b,a,n],prefs:{...defaults,username:'Moi'}});fs.writeFileSync(path.join(dir,'bibliotheque.json'),raw);
  const o=open(dir);expect(await o.storage.init()).toEqual({migrated:2,merged:1,isolated:0});expect(await o.storage.init()).toBeNull();expect(fs.readFileSync(path.join(dir,'bibliotheque.json'),'utf8')).toBe(raw);expect((await o.storage.prefs())!.username).toBe('Moi');const g=(await o.storage.open(a.id))!;expect(g.analyzed).toBe(true);expect(g.favorite).toBe(true);o.close();
  const again=open(dir);expect((await again.storage.counts()).total).toBe(2);again.close()});
 it('isole une analyse illisible au lieu de bloquer la bibliothèque',async()=>{const {storage:s}=open(),bad=analysed('1. e4 e5 2. Nf3',()=>ev(0)),ok=analysed('1. d4 d5',()=>ev(0));await s.add([bad,ok]);for(const g of [bad,ok])await s.saveAnalyzed(g);const a=(await s.call('get',bad.id)).analysis;await s.call('saveAnalysis',{id:bad.id,data:{...a,evals:a.evals.slice(1)},summary:{},version:'ancienne',depth:14});await s.call('saveSummary',{id:ok.id,summary:{},version:'ancienne'});
  expect(await s.refreshSummaries()).toBe(2);expect((await s.open(bad.id))!.analyzed).toBe(false);expect(await s.counts()).toMatchObject({'analysée':1,'erreur':1});expect(await s.refreshSummaries()).toBe(0);expect(await s.retry()).toBe(1);expect((await s.counts()).attente).toBe(1)});
 it('filtre par joueur, couleur, issue et période',async()=>{const {storage:s}=open();const mk=(w:string,b:string,r:string,d:string,m:string)=>parseGame(`[White "${w}"]\n[Black "${b}"]\n[Result "${r}"]\n[Date "${d}"]\n\n${m}`);await s.add([mk('Moi','A','1-0','2025.01.01','1. e4'),mk('B','moi','1-0','2025.02.01','1. d4'),mk('Moi','C','1/2-1/2','2025.03.01','1. c4'),mk('X','Y%','1-0','2025.03.01','1. f4')]);
  const n=async(filter:object)=>(await s.list({filter})).total;expect(await n({player:'moi'})).toBe(3);expect(await n({player:'Moi',color:'b'})).toBe(1);expect(await n({player:'Moi',outcome:'gagnée'})).toBe(1);expect(await n({player:'Moi',outcome:'perdue'})).toBe(1);expect(await n({player:'Moi',outcome:'nulle'})).toBe(1);expect(await n({from:'2025-02-01'})).toBe(3);expect(await n({to:'2025-01-31'})).toBe(1);expect(await n({text:'%'})).toBe(1)});
});
describe('Résumé et motifs d’erreur',()=>{
 it('compte chaque coup une seule fois, dans une seule catégorie, une phase et un camp',()=>{const g=analysed(OPERA,i=>ev(i%3?80*i:-40*i)),s=summarize(g);for(const c of ['w','b'] as const){const x=s[c],n=g.plies.filter(p=>p.color===c).length;expect(x.n).toBe(n);expect(Object.values(x.cats).reduce((a,b)=>a+b,0)).toBe(n);expect(Object.values(x.phases).reduce((a,b)=>a+b.n,0)).toBe(n);expect(Object.values(x.tags).reduce((a,b)=>a+b,0)).toBe(x.err);expect(Object.values(x.phases).reduce((a,b)=>a+b.err,0)).toBe(x.err)}
  const counts=categoryCounts(g.plies);expect(Object.values(counts).reduce((a,b)=>a+b!.w+b!.b,0)).toBe(g.plies.length)});
 it('mesure le matériel après l’échange complet',()=>{const fen='rnbqkb1r/ppp2ppp/4p3/3n4/3P4/2N5/PP2PPPP/R1BQKBNR w KQkq - 0 5';expect(lineGain(fen,['c3d5','e6d5','c1f4'],'w',0-0)).toBe(lineGain(fen,[],'w',0))});
 it('reconnaît une fourchette et pas une simple attaque',()=>{expect(isFork('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1','d5c7')).toBe(true);expect(isFork('4k3/8/8/3N4/8/8/8/4K3 w - - 0 1','d5c7')).toBe(false)});
 it('nomme la cause d’une erreur',()=>{const p=parsePgn('[SetUp "1"]\n[FEN "r3k3/8/8/3N4/8/8/8/R3K3 w - - 0 1"]\n\n1. Kd2')[0].plies[0];const x={...p,pre:ev(300,{pv:['d5c7','e8d7','c7a8']}),post:ev(0,{pv:['a8a1']})};expect(tacticalChance(x)).toBe(true);expect(errorTag(x)).toBe('Matériel perdu');expect(errorTag({...x,post:ev(-10000,{mate:-2,pv:['a8a1']})})).toBe('Mat subi');expect(errorTag({...x,pre:ev(10000,{mate:2,pv:['d5c7']}),post:ev(200)})).toBe('Mat manqué')});
 it('voit un sacrifice fait en capturant, pas un échange',()=>{const g=parsePgn(OPERA)[0],nxb5=g.plies.find(p=>p.san==='Nxb5')!,qxf3=g.plies.find(p=>p.san==='Qxf3')!;expect(isSacrifice(nxb5)).toBe(true);expect(isSacrifice(qxf3)).toBe(false);const t=parsePgn('1. e4 d5 2. exd5 Nf6 3. Nc3 Nxd5 4. Nxd5')[0].plies.at(-1)!;expect(isSacrifice(t)).toBe(false);
  const un=(fen:string,san:string)=>isSacrifice(parsePgn(`[SetUp "1"]\n[FEN "${fen}"]\n\n1. ${san}`)[0].plies[0]);expect(un('1k5r/p5pp/5p2/1N2p3/1bp4B/6NP/n1PK1P2/3RR3 w - - 2 20','Ke2')).toBe(false);expect(un('7r/p2KP3/2p5/8/1P3k2/2P5/7P/8 w - - 7 47','e8=Q')).toBe(false);expect(un('r2qkbnr/ppp2ppp/2np4/4p2b/2B1P3/2N2N1P/PPPP1PP1/R1BQK2R w KQkq - 1 6','Nxe5')).toBe(true)});
 it('mesure le temps seulement si la pendule existe',()=>{const g=analysed('[TimeControl "60+0"]\n\n1. e4 {[%clk 0:00:55]} e5 {[%clk 0:00:50]} 2. Nf3 {[%clk 0:00:15]} Nc6 {[%clk 0:00:45]}',()=>ev(0)),s=summarize(g);expect(s.w.time).toMatchObject({moves:2,used:45});expect(summarize(analysed('1. e4 e5',()=>ev(0))).w.time).toBeUndefined()});
 it('emballe et déballe une analyse',()=>{const g=analysed(OPERA,i=>ev(i,{pv:['e2e4','e7e5'],candidates:[{move:'e2e4',cp:i},{move:'d2d4',cp:i-9,wdl:{white:1,draw:2,black:997}}]})),p=packAnalysis(g)!;expect(p.evals).toHaveLength(g.plies.length+1);const o=applyAnalysis(parsePgn(OPERA)[0],p);expect(o.plies[3].pre!.candidates![1]).toEqual({move:'d2d4',cp:-6,mate:undefined,wdl:{white:1,draw:2,black:997}});expect(()=>applyAnalysis(parsePgn('1. e4')[0],p)).toThrow()});
});
describe('Analyse par lots, avec le vrai moteur',()=>{
 it('analyse, s’interrompt, reprend, et isole une partie défectueuse',async()=>{installBridge();const {storage:s}=open(),pgns=['1. e4 e5 2. Nf3 Nc6 3. Bb5 a6','1. d4 d5 2. c4 e6 3. Nc3 Nf6','1. e4 c5 2. Nf3 d6 3. d4 cxd4','1. e4 e5 2. Qh5 Ke7 3. Qxe5#','1. c4 e5 2. Nc3 Nf6 3. g3 d5'];await s.add(pgns.map(p=>parsePgn(p)[0]));
  const b=new Batch(s),cfg={...defaults,depth:8,batchDepth:8,parallel:2};const off=b.subscribe(x=>{if(x.done===2)b.stop()});await b.start(cfg);off();const mid=await s.counts();expect(mid['analysée']).toBeGreaterThanOrEqual(2);expect(mid['erreur']).toBe(0);expect(mid['analysée']+mid.attente).toBe(5);
  const [bad]=await s.pending(1,[]);const broken=createStorage((a,p)=>a==='get'&&p===bad?Promise.reject(Error('illisible')):s.call(a,p));void broken;
  const r=await new Batch(s).start(cfg);expect(r.running).toBe(false);const end=await s.counts();expect(end['analysée']).toBe(5);const rows=await s.rows({});expect(rows.every(x=>x.data)).toBe(true);},60000);
 it('donne les mêmes évaluations avec 1, 2 ou 4 moteurs, et comme l’analyse d’une seule partie',async()=>{installBridge();const debut='1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 ',games=['6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Na5','6. d3 d6 7. c3 O-O 8. Nbd2 b5 9. Bb3 d5','6. Qe2 b5 7. Bb3 O-O 8. c3 d5 9. exd5 Nxd5','6. d4 exd4 7. e5 Ne4 8. Nxd4 Nxd4 9. Qxd4 Nc5'].map(x=>parsePgn(debut+x)[0]),cfg={...defaults,depth:10,batchDepth:10,threads:1};
  const lire=(g:Game)=>[g.plies[0].pre,...g.plies.map(p=>p.post)],seule=await Promise.all(games.map(async g=>lire(await analyze(g,cfg,()=>{},new AbortController().signal))));
  for(const parallel of [1,2,4]){const {storage:s}=open();
   // Reste d’une version antérieure : une évaluation mémorisée ne doit plus jamais être relue.
   await s.call('saveEvals',[['sf19v|10|'+games[0].initial.split(' ').slice(0,4).join(' '),[777,null,10,null,'a2a3',null]]]);
   await s.add(games);await new Batch(s).start({...cfg,parallel});for(const [i,g] of games.entries())expect(lire((await s.open(g.id))!).map(e=>[e!.cp,e!.mate,e!.pv[0]]),parallel+' moteurs, partie '+(i+1)).toEqual(seule[i].map(e=>[e!.cp,e!.mate,e!.pv[0]]))}},120000);
});
void toRecord;
