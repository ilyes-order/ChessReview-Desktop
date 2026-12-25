import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {parsePgn,demo,colors,categories,classify,type Eval} from './model';
import {soundNames} from './sound';
describe('Règles et catégories',()=>{
 it('effectue le roque légal',()=>{const c=new Chess();for(const m of ['e4','e5','Nf3','Nc6','Bc4','Nf6','O-O'])c.move(m);expect(c.get('g1')?.type).toBe('k');expect(c.get('f1')?.type).toBe('r')});
 it('gère la prise en passant',()=>{const c=new Chess();for(const m of ['e4','a6','e5','d5','exd6'])c.move(m);expect(c.get('d5')).toBeUndefined();expect(c.get('d6')?.color).toBe('w')});
 it('gère les promotions et refuse les coups illégaux',()=>{const c=new Chess('7k/P7/8/8/8/8/8/7K w - - 0 1');c.move({from:'a7',to:'a8',promotion:'n'});expect(c.get('a8')?.type).toBe('n');expect(()=>c.move({from:'h1',to:'h8'})).toThrow()});
 it('répertorie les catégories V2 affichées et garde les anciennes couleurs',()=>{expect(categories).toEqual(['Brillant','Superbe','Théorique','Meilleur','Excellent','Bon','Forcé','Imprécision','Erreur','Manqué','Gaffe']);expect(new Set(Object.values(colors)).size).toBe(Object.keys(colors).length);expect(new Set(soundNames).size).toBe(soundNames.length)});
 it('classe un échec à convertir après une gaffe adverse comme Manqué',()=>{const [g]=parsePgn('[SetUp "1"]\n[FEN "q3k3/8/8/8/8/8/8/R3K3 w - - 0 1"]\n\n1. Ra2 *');const p=g.plies[0];const pre:Eval={cp:300,wdl:{white:850,draw:0,black:150},pv:['a1a8','e8d7'],depth:15};const post:Eval={cp:-300,wdl:{white:150,draw:0,black:850},pv:[],depth:15};expect(classify(p,pre,post,20,{previousOpponentLoss:0.25}).category).toBe('Manqué')});
 it('conserve les métadonnées et les positions de navigation',()=>{const [g]=parsePgn(demo);for(let i=1;i<g.plies.length;i++)expect(g.plies[i].before).toBe(g.plies[i-1].fen)});
});
