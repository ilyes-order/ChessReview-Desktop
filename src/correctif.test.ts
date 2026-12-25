import {describe,expect,it} from 'vitest';
import {buildInsights,compare,zFor,type PlayerGame} from './insights';
import {gameTiming,cadenceText,clockSeconds,durationText} from './timing';
import {gamePerformanceElo,parsePgn,type Game} from './model';
import {buildReport} from './report';
import {AppError,GENERIC,frenchError} from './errors';
import {parseMany} from './importer';
import type {SideSummary} from './summary';
const side=(lost:number,x:Partial<SideSummary>={}):SideSummary=>({n:40,acc:60,cats:{Meilleur:40-lost,Gaffe:lost},loss:1,err:lost,phases:{O:{n:10,ok:8,err:0,acc:80}},tags:{'Matériel perdu':lost},skills:{},max:.6,min:.4,errors:[],...x});
const list=(n:number,lost:(i:number)=>number,x:Partial<SideSummary>={}):PlayerGame[]=>Array.from({length:n},(_,i)=>({id:'g'+i,date:new Date(Date.UTC(2026,0,1)+i*864e5).toISOString().slice(0,10),color:'w',score:i%2,elo:300,opponent:'X',opening:'Partie italienne',cadence:'Rapide',plies:80,side:side(lost(i),x),other:side(1)}));
const lostMaterial=(g:PlayerGame[])=>buildInsights(g,'M').recommendations.find(r=>r.title.startsWith('Matériel perdu'))!;
describe('3.0.1 : conseils sur petit échantillon',()=>{
 it('2,4 contre 2,1 sur 13 parties reste une tendance non confirmée',()=>{const r=lostMaterial(list(13,i=>i<5?3:2));expect(r.status).toBe('tendance non confirmée');expect(r.why).toMatch(/13 parties/);expect(r.why).toMatch(/pour conclure/);expect(r.target).not.toMatch(/Descendre|Passer/);expect(r.games).toBe(13)});
 it('même un gros écart n’est pas confirmé sous 30 parties, mais l’est au-delà',()=>{expect(lostMaterial(list(20,i=>5+i%2)).status).toBe('tendance non confirmée');const r=lostMaterial(list(80,i=>5+i%2));expect(r.status).toBe('écart confirmé');expect(r.target).toMatch(/Descendre à \d/)});
 it('un petit écart n’est pas confirmé par le seul nombre de parties',()=>{expect(lostMaterial(list(400,i=>i%10<2?3:2)).status).toBe('tendance non confirmée')});
 it('ne présente pas comme une faiblesse ce qui est au niveau des joueurs proches',()=>{const r=lostMaterial(list(60,()=>1));expect(r.status).toBe('simple constat');expect(r.why).toMatch(/pas plus/)});
 it('les écarts confirmés passent avant les tendances',()=>{const s=buildInsights(list(80,i=>5+i%2,{skills:{Tactique:[10,7]}}),'M').recommendations.map(r=>r.status);expect(s[0]).toBe('écart confirmé');expect([...s].sort((a,b)=>['écart confirmé','tendance non confirmée','simple constat'].indexOf(a)-['écart confirmé','tendance non confirmée','simple constat'].indexOf(b))).toEqual(s)});
 it('n’annonce un progrès qu’avec 30 parties par période',()=>{const v=(m:number,n:number)=>Array.from({length:n},(_,i)=>m+i%5);expect(compare('x',v(50,15),v(60,15)).verdict).toBe('tendance non confirmée');expect(compare('x',v(50,30),v(60,30)).verdict).toBe('progrès');expect(compare('x',v(50,30),v(51.1,30)).verdict).toBe('progrès');expect(compare('x',v(50,30),v(51.1,30),true,10).verdict).not.toBe('régression')});
 it('le seuil se durcit avec le nombre de comparaisons',()=>{expect(zFor(1)).toBeCloseTo(1.96,2);expect(zFor(13)).toBeCloseTo(2.89,2)});
 it('au hasard, presque aucun écart n’est confirmé (moins de 5 % des bilans)',()=>{let s=11;const r=()=>(s=s*48271%2147483647)/2147483647;let n=0;const T=400,rate=2.149/40;for(let k=0;k<T;k++){const g=list(40,()=>{let c=0;for(let i=0;i<40;i++)if(r()<rate)c++;return c});if(lostMaterial(g)?.status==='écart confirmé')n++}expect(n/T).toBeLessThan(.05)},30000);
});
describe('3.0.1 : niveau estimé',()=>{
 const g=(elo:string,n:number)=>{const p=parsePgn((elo?`[WhiteElo "${elo}"]\n`:'')+'\n1. e4 e5')[0],e={cp:10,pv:['a2a3'],depth:14};return {...p,plies:Array.from({length:n},(_,i)=>({...p.plies[i%2],pre:e,post:e}))} as Game};
 it('ne donne aucune marge et annonce une seule partie',()=>{const e=gamePerformanceElo(g('300',40),'w')!;expect(e).toEqual({elo:expect.any(Number),games:1,fromAccount:true});expect(gamePerformanceElo(g('',40),'w')!.fromAccount).toBe(false)});
 it('se tait quand il y a trop peu de coups',()=>expect(gamePerformanceElo(g('300',18),'w')).toBeNull());
});
describe('3.0.1 : temps de la partie',()=>{
 const pgn=(tc:string,moves:string)=>parsePgn(`[TimeControl "${tc}"]\n\n${moves}`)[0],full='1. e4 {[%clk 0:09:58]} e5 {[%clk 0:09:50]} 2. Nf3 {[%clk 0:09:30]} Nc6 {[%clk 0:08:00]}';
 it('mesure la durée d’après les pendules',()=>{const t=gameTiming(pgn('600',full));expect(t.real).toBe(150);expect(t.sides!.w).toEqual({used:30,available:600,left:570,moves:2});expect(t.sides!.b.used).toBe(120);expect(t.cadence).toBe('10 min par joueur')});
 it('tient compte de l’incrément',()=>{const t=gameTiming(pgn('180+2','1. e4 {[%clk 0:03:01.5]} e5 {[%clk 0:03:02]} 2. Nf3 {[%clk 0:02:53.5]}'));expect(t.sides!.w).toMatchObject({used:10.5,available:184});expect(t.sides!.b.used).toBe(0);expect(t.cadence).toBe('3 min + 2 s par coup')});
 it('reste inconnue sans pendules, avec des trous, sans cadence ou si tout se contredit',()=>{for(const [a,why] of [[pgn('600','1. e4 e5 2. Nf3'),/pas les pendules/],[pgn('600','1. e4 {[%clk 0:09:58]} e5 2. Nf3 {[%clk 0:09:30]}'),/manque/],[pgn('-',full),/cadence/],[pgn('60',full),/incohérentes/],[pgn('1/86400',full),/départ/]] as [Game,RegExp][]){const t=gameTiming(a);expect(t.real).toBeNull();expect(t.sides).toBeNull();expect(t.why).toMatch(why)}});
 it('n’apparaît dans les faits du bilan que si elle est mesurée',()=>{expect(buildReport(pgn('600',full)).facts).toContain('2 min 30 s de jeu');expect(buildReport(pgn('600','1. e4 e5 2. Nf3')).facts.join()).not.toMatch(/de jeu/)});
 it('écrit durées et cadences lisiblement',()=>{expect([45,60,95,3700].map(durationText)).toEqual(['45 s','1 min','1 min 35 s','1 h 01 min']);expect(cadenceText('1/259200')).toBe('3 jours par coup');expect(cadenceText('40/7200')).toBe('40 coups en 2 h 00 min');expect(cadenceText('?')).toBeNull();expect(clockSeconds('abc')).toBeUndefined()});
});
describe('3.0.1 : messages en français',()=>{
 it('ne montre jamais un message technique anglais',()=>{let t:unknown;try{(undefined as any).map()}catch(e){t=e}expect(frenchError(t)).toBe(GENERIC);expect(frenchError(Error('Error invoking remote method'))).toBe(GENERIC);expect(frenchError(Error('Invalid move: {"from":"a1"}'))).toMatch(/illégal/);expect(frenchError(Error('Délai du moteur dépassé.'))).toBe('Délai du moteur dépassé.');expect(frenchError(new AppError('Le disque est plein.','DISQUE_PLEIN','ENOSPC'))).toBe('Le disque est plein.')});
 it('explique une position de départ invalide',()=>expect(parseMany('[SetUp "1"]\n[FEN "xxx"]\n\n1. e4').issues[0].message).toMatch(/position de départ/));
});
