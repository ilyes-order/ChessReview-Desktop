// Interface anglaise : aucun texte français ne doit rester, et tout message stocké en français doit avoir sa traduction.
import {beforeAll,describe,expect,it,vi} from 'vitest';
import fs from 'node:fs';
const read=(f:string)=>fs.readFileSync(f,'utf8');
const FRENCH=/[àâçéèêëîïôûùœ’«»]|\b(le|la|les|un|une|des|du|est|pas|partie|parties|coup|coups|avec|pour|dans|sur|aucune?)\b/i;
let i18n:typeof import('./i18n');
beforeAll(async()=>{vi.resetModules();vi.stubGlobal('window',{localStorage:{getItem:()=>'en',setItem:()=>{}}});i18n=await import('./i18n')});
describe('Interface anglaise',()=>{
 it('suit le choix enregistré',()=>{expect(i18n.lang).toBe('en');expect(i18n.t('Parties','Games')).toBe('Games')});
 it('traduit toutes les ouvertures du répertoire',async()=>{const {openingLines}=await import('./openings');const missing=openingLines().map(x=>x.name).filter(n=>!i18n.knowsOpening(n));expect(missing).toEqual([]);expect(i18n.trOpening("Partie espagnole, variante d'échange")).toBe('Ruy Lopez, Exchange Variation');expect(i18n.trOpening('Kings Pawn Opening')).toBe('Kings Pawn Opening')});
 it('retrouve une ouverture cherchée en anglais',()=>{expect(i18n.openingsMatching('sicilian')).toContain('Défense sicilienne');expect(i18n.openingsMatching('x')).toEqual([])});
 it('traduit les étiquettes, causes, compétences et cadences',async()=>{const {categories}=await import('./model'),{errorTags,skillNames}=await import('./summary'),{soundNames,packs}=await import('./sound');for(const n of [...categories,...errorTags,...skillNames,...soundNames,...packs,'Ouverture','Milieu de partie','Finale','Rapide','Classique','Inconnue'])if(!['Excellent','Conversion','Capture','Promotion'].includes(n))expect(i18n.trName(n),n).not.toBe(n)});
 it('connaît tous les messages du stockage, de l’import et du moteur',()=>{
  const missing:string[]=[];
  for(const f of ['native/messages.cjs','native/store.cjs','native/backup.cjs','native/library.cjs','src/storage.ts','src/importer.ts','src/importing.ts','src/engine.ts','src/errors.ts']){const s=read(f);
   for(const m of s.matchAll(/(?:Error\(|coded\('\w+',|reason:|message:|bad\(|THEN |,|:|=|\?)\s*'((?:[^'\\\n]|\\.){12,})'/g)){const x=m[1];if(/^[A-ZÀ-Ý].*[.]$/.test(x)&&FRENCH.test(x)&&!i18n.knowsMessage(x))missing.push(f+' : '+x)}}
  expect(missing).toEqual([]);
  expect(i18n.trMessage('Coup illégal ou illisible : Kd4 (demi-coup 3).')).toBe('Illegal or unreadable move: Kd4 (half-move 3).');
  expect(i18n.trMessage('L’analyse enregistrée est illisible. Relance l’analyse de cette partie.')).toBe('The saved analysis is unreadable. Run the analysis of this game again.');
 });
 it('ne laisse aucun texte français hors de t() dans les écrans',()=>{
  const left:string[]=[];
  for(const f of fs.readdirSync('src').filter(f=>f.endsWith('.tsx'))){
   // Retire commentaires et appels t('fr','en') ou t(`fr`,`en`), puis examine ce qui reste d'affichable.
   const s=read('src/'+f).replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'').replace(/\bt\('(?:[^'\\]|\\.)*','(?:[^'\\]|\\.)*'\)/g,'0').replace(/\bt\(`[\s\S]*?`,`[\s\S]*?`\)/g,'0');
   for(const m of s.matchAll(/>([^<>{}=;()]*[A-Za-zÀ-ÿ]{3}[^<>{}=;()]*)</g))if(FRENCH.test(m[1]))left.push(f+' : '+m[1]);
   for(const m of s.matchAll(/(?:label|title|placeholder|hint|name|note|aria-label|text|detail)[=:]\{?["'`]([^"'`]+)["'`]/g))if(FRENCH.test(m[1]))left.push(f+' : '+m[1]);
  }
  expect(left.filter(x=>!/Langue \/ Language|Français/.test(x))).toEqual([]);
 });
 it('rédige rapport, conseils et explications en anglais',async()=>{
  const {labelPly,parsePgn}=await import('./model'),{buildReport}=await import('./report'),{buildInsights,toPlayerGame}=await import('./insights'),{summarize}=await import('./summary'),{OPERA}=await import('./test-engine');
  const vals=[20,30,-250,40,300,-40,500,60,900,-300],out:string[]=[];
  const make=(pgn:string,shift:number)=>{const g=parsePgn(pgn)[0],ev=(i:number)=>({cp:vals[(i+shift)%vals.length],pv:g.plies[i]?[g.plies[i].uci]:[],depth:14,candidates:[]}),plies:typeof g.plies=[];g.plies.forEach((p,i)=>plies.push(labelPly(p,i,i%3?ev(i):{...ev(i),pv:['a2a3']},ev(i+1),plies.at(-1),{plies:i<2?2:0,name:'Partie espagnole'})));return {...g,plies,analyzed:true}};
  const games=Array.from({length:14},(_,k)=>make(OPERA.replace('"1-0"',k%2?'"1-0"':'"0-1"').replace(/1-0$/,k%2?'1-0':'0-1').replace('17. Rd8# ',''),k));
  for(const g of games.slice(0,4)){for(const p of g.plies)out.push(p.explanation??'');const r=buildReport(g,'w');out.push(r.headline,...r.facts,...r.strengths.flatMap(x=>[x.text,x.detail]),...r.weaknesses.flatMap(x=>[x.text,x.detail]),...r.moments.map(m=>m.why))}
  const rows=games.map((g,k)=>toPlayerGame({id:String(k),white:'Morphy',black:'Allies',white_elo:1200,black_elo:1200,date:'2026-01-'+String(k+1).padStart(2,'0'),result:g.result,opening:'Partie espagnole',plies:g.plies.length,data:JSON.stringify(summarize(g))},'Morphy')!);
  const x=buildInsights(rows,'Morphy');expect(x.recommendations.length).toBeGreaterThan(0);out.push(...x.recommendations.flatMap(r=>[r.title,r.why,r.target]));
  const bad=out.filter(s=>FRENCH.test(s.replace(/’s|s’|’t/g,'')));expect(bad).toEqual([]);expect(out.join(' ')).toMatch(/accuracy|accurately/);
 },30000);
});
