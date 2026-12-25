import {describe,it,expect} from 'vitest';
import {buildReport,moveNumber,outcomeText} from './report';
import {labelPly,parsePgn,type Eval,type Game} from './model';
import {OPERA} from './test-engine';
const ev=(cp:number,x:Partial<Eval>={}):Eval=>({cp,pv:[],depth:14,...x}),an=(pgn:string,f:(i:number)=>Eval):Game=>{const g=parsePgn(pgn)[0],plies:Game['plies']=[];g.plies.forEach((p,i)=>plies.push(labelPly(p,i,f(i),f(i+1),plies.at(-1),{plies:0})));return {...g,plies,analyzed:true}};
describe('Rapport de partie',()=>{
 it('décrit l’issue du point de vue du joueur',()=>{const g=an(OPERA,()=>ev(0));expect(outcomeText(g,'w')).toBe('Victoire par mat');expect(outcomeText(g,'b')).toBe('Défaite par mat');expect(outcomeText({...g,result:'*'},'w')).toContain('sans résultat')});
 it('ne cite que des faits de la partie',()=>{const g=an(OPERA,i=>ev(i<16?20:i<20?700:900)),r=buildReport(g,'b');expect(r.decisive?.index).toBe(15);expect(r.headline).toContain(moveNumber(g,15));expect(r.training.every(m=>g.plies[m.index].color==='b')).toBe(true);expect(r.moments.every(m=>g.plies[m.index].san===m.san)).toBe(true)});
 it('ne désigne jamais un coup forcé comme tournant',()=>{const g=an('1. e4 e5 2. Nf3 f6 3. Nxe5 fxe5 4. Qh5+ Ke7 5. Qxe5+ Kf7 6. Bc4+ Kg6 7. Qf5+ Kh6',i=>ev(i<10?100:700)),r=buildReport(g,'w');expect(g.plies[9].san).toBe('Kf7');expect(g.plies[9].forced).toBe(true);expect(r.summary.decisive).toBe(9);expect(r.decisive?.san).toBe('Qxe5+');expect(r.headline).toContain('Qxe5+');
  const seul=an('[SetUp "1"]\n[FEN "7k/8/8/8/8/8/6q1/K7 w - - 0 1"]\n\n1. Kb1',i=>ev(i?-900:0)),f=buildReport({...seul,plies:seul.plies.map(p=>({...p,forced:true}))},'w');expect(f.decisive).toBeUndefined();expect(f.headline).not.toMatch(/bascule|Aucun camp/)});
 it('ne parle ni de forces ni de faiblesses sans données suffisantes',()=>{const r=buildReport(an('1. e4 e5',()=>ev(0)),'w');expect(r.strengths).toEqual([]);expect(r.weaknesses).toEqual([]);expect(r.moments).toEqual([])});
 it('signale un avantage non converti',()=>{const r=buildReport(an(OPERA.replace('1-0"','1/2-1/2"').replace(/17\. Rd8# 1-0/,'1/2-1/2'),i=>ev(i>10&&i<20?800:0)),'w');expect(r.weaknesses.map(x=>x.text)).toContain('Avantage non converti')});
});
