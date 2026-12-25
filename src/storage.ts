import {openingsMatching} from './i18n';
import {ANALYSIS_VERSION,type Game} from './model';
import type {Settings} from './engine';
import {Chess} from 'chess.js';
import {AppError,unwrap} from './errors';
import {gameKey,parseGame} from './importer';
import {openingOf} from './openings';
import {applyAnalysis,packAnalysis,pliesFromUci,type PackedAnalysis} from './pack';
import {SUMMARY_VERSION,summarize} from './summary';
import type {Row} from './insights';
export type Call=(action:string,payload?:unknown)=>Promise<any>;
export type Filter={text?:string;/** Noms français d'ouvertures correspondant à une recherche en anglais. */openings?:string[];player?:string;status?:string;favorite?:boolean;from?:string;to?:string;color?:'w'|'b';outcome?:'gagnée'|'nulle'|'perdue'};
export type GameRow={id:string;white:string;black:string;white_elo:number|null;black_elo:number|null;date:string;time:string|null;result:string;clock:string|null;eco:string|null;opening:string|null;plies:number;side:'w'|'b';favorite:number;added:number;status:'attente'|'analysée'|'erreur';error:string|null;depth:number|null};
export type Counts={total:number;'attente':number;'analysée':number;'erreur':number;isolated:number};
export type Migration={migrated:number;merged:number;isolated:number;blocked?:boolean};
/** Élément mis de côté : partie masquée, analyse illisible, ou partie de l’ancienne bibliothèque non reprise. */
export type Isolated={id:number;game_id:string;kind:'partie'|'analyse'|'ancienne';label:string;reason:string;created:number;resolved:number|null;kept:number};
export type Original={kind:string;label:string;reason:string;data:string|null;row:(Partial<Record<'white'|'black'|'date'|'result'|'side'|'initial'|'uci'|'pgn',string|null>>&{favorite?:number;added?:number})|null};
export type Backup={ok:boolean;errors:string[];file:string;date?:string;application?:string;games?:number;analyses?:number;favorites?:number;quarantine?:number;settings?:boolean;size?:number;kept?:string};
export type Problem={code:string;message:string;detail:string};
const labelOf=(g:Partial<Game>|null|undefined,i:number)=>typeof g?.white==='string'&&typeof g?.black==='string'?g.white+' — '+g.black+(g.date?' ('+g.date+')':''):'Ancienne partie n° '+(i+1);
/** Nom d’ouverture : répertoire local, sinon lien ECO fourni par Chess.com dans le PGN. Jamais inventé. */
export function openingName(g:Game):string|undefined{
 const own=openingOf(g);if(own.name&&own.plies>=4)return own.name;const url=g.pgn.match(/\[ECOUrl "[^"]*\/openings\/([^"]+)"/)?.[1];
 return url?decodeURIComponent(url).replace(/-\d+\..*$/,'').replace(/-/g,' '):own.name;
}
export function toRecord(g:Game){
 const uci=g.plies.map(p=>p.uci).join(' ');
 return {id:g.id,key:gameKey(g,uci),white:g.white,black:g.black,whiteElo:g.whiteElo,blackElo:g.blackElo,date:g.date,time:g.time,result:g.result,clock:g.clock,eco:g.eco,opening:openingName(g),plies:g.plies.length,side:g.side,initial:g.initial,uci,clocks:g.clocks&&Object.keys(g.clocks).length?g.clocks:undefined,pgn:g.pgn,favorite:g.favorite,added:g.savedAt,extra:{whiteCountry:g.whiteCountry,blackCountry:g.blackCountry,warning:g.warning}};
}
export function createStorage(call:Call){
 const saveAnalyzed=(g:Game)=>{const data=packAnalysis(g);if(!data)return Promise.resolve(false);return call('saveAnalysis',{id:g.id,data,summary:summarize(g),version:SUMMARY_VERSION,depth:data.meta.mode==='depth'?data.meta.depth:null}) as Promise<boolean>};
 const s={
  call,
  /**
   * Reprend l’ancienne bibliothèque JSON. Le fichier d’origine n’est ni modifié ni supprimé.
   * Chaque partie est traitée séparément : une partie illisible est mise de côté avec son contenu d’origine, les autres sont reprises.
   * Relançable sans risque : une reprise interrompue complète ce qui manquait.
   */
  async init(force=false):Promise<Migration|null>{
   const old=await call('legacy',{force}) as {games:Game[];prefs:Settings|null;fragments:string[];blocked?:boolean}|null;if(!old)return null;
   // Fichier momentanément inaccessible : on ouvre quand même, et la reprise sera retentée au prochain lancement.
   if(old.blocked)return {migrated:0,merged:0,isolated:0,blocked:true};
   let migrated=0,merged=0,isolated=0;const set=async(id:string,label:string,reason:string,data:string)=>{isolated++;await call('isolate',{id,kind:'ancienne',label,reason,data})};
   const list=old.games.map((g,i)=>({g,i})).sort((a,b)=>(Number(b.g?.savedAt)||0)-(Number(a.g?.savedAt)||0));
   for(const {g,i} of list){
    let record:ReturnType<typeof toRecord>;
    try{if(typeof g.white!=='string'||typeof g.black!=='string'||typeof g.pgn!=='string'||!g.plies.length)throw Error();const plies=pliesFromUci(g.initial,g.plies.map(p=>p.uci).join(' '));record=toRecord({...g,id:g.id||crypto.randomUUID(),date:g.date||'',side:g.side==='b'?'b':'w',result:g.result||'*',savedAt:Number(g.savedAt)||Date.now(),plies})}
    catch{await set('ancienne:'+(g?.id??'n°'+(i+1)),labelOf(g,i),'Cette partie de l’ancienne bibliothèque est incomplète ou illisible.',JSON.stringify(g)??'null');continue}
    const {added,duplicates}=await call('add',[record]);migrated+=added;merged+=duplicates.length;const id=duplicates[0]?.existing??record.id;
    if(g.favorite)await call('update',{id,favorite:true});if(!g.analyzed||await call('hasAnalysis',id))continue;
    try{const packed=packAnalysis(g);if(!packed)throw Error();await saveAnalyzed(applyAnalysis({...g,id,plies:pliesFromUci(g.initial,record.uci),analyzed:false},packed))}
    catch{await set('analyse:'+id,labelOf(g,i),'La partie est reprise, mais son ancienne analyse est illisible. Tu peux la relancer.',JSON.stringify(g))}
   }
   for(const [i,f] of old.fragments.entries())await set('fragment:'+i+':'+f.length,(f.match(/"white"\s*:\s*"([^"]+)"/)?.[1]??'Fragment '+(i+1))+(f.match(/"black"\s*:\s*"([^"]+)"/)?' — '+f.match(/"black"\s*:\s*"([^"]+)"/)![1]:''),'Morceau illisible de l’ancienne bibliothèque.',f);
   if(old.prefs&&!await call('meta','prefs'))await call('setMeta',{key:'prefs',value:old.prefs});await call('setMeta',{key:'migration',value:{date:new Date().toISOString(),migrated,merged,isolated}});return {migrated,merged,isolated};
  },
  async open(id:string):Promise<Game|null>{
   const r=await call('get',id);if(!r)return null;let g:Game;
   try{const extra=r.extra?JSON.parse(r.extra):{};
    g={id:r.id,pgn:r.pgn,white:r.white,black:r.black,whiteElo:r.white_elo?String(r.white_elo):undefined,blackElo:r.black_elo?String(r.black_elo):undefined,...extra,clock:r.clock??undefined,clocks:r.clocks?JSON.parse(r.clocks):{},date:r.date,time:r.time??undefined,eco:r.eco??undefined,result:r.result,side:r.side,initial:r.initial,favorite:!!r.favorite,analyzed:false,savedAt:r.added,plies:pliesFromUci(r.initial,r.uci)};
   }catch{await call('isolate',{id,kind:'partie',reason:'La liste des coups contient un coup impossible.'});throw new AppError('Cette partie est illisible. Elle a été mise de côté, rien n’a été supprimé.','PARTIE_ISOLEE')}
   // Une analyse illisible ne bloque jamais la partie : elle redevient simplement à analyser.
   if(!r.analysis)return g;try{return applyAnalysis(g,r.analysis as PackedAnalysis)}catch{await call('flagAnalysis',{id,reason:'L’analyse enregistrée est illisible.'});return g}
  },
  quarantine:(resolved=false)=>call('quarantine',{resolved}) as Promise<Isolated[]>,
  original:(id:number)=>call('original',id) as Promise<Original|null>,
  /** Contrôle léger de toute la bibliothèque, en arrière-plan. Renvoie le nombre d’éléments mis de côté. */
  async inspect(full=false,onProgress?:(n:number)=>void,stop?:()=>boolean){let after=0,n=0,found=0;for(;;){if(stop?.())return found;const r=await call('inspect',{after,limit:60}) as {last:number|null;ids:string[];found:number};found+=r.found;
    if(full)for(const id of r.ids){const m=await call('moves',id) as {initial:string;uci:string}|null;if(m)try{pliesFromUci(m.initial,m.uci)}catch{found++;await call('isolate',{id,kind:'partie',reason:'La liste des coups contient un coup impossible.'})}}
    n+=r.ids.length;onProgress?.(n);if(r.last===null)return found;after=r.last;await new Promise(x=>setTimeout(x,full?0:25))}},
  /** Tente de rendre une partie lisible à partir de ce qui reste. Le contenu d’origine est toujours conservé. */
  async recover(item:Isolated):Promise<{ok:boolean;message:string}>{
   const o=await call('original',item.id) as Original|null;if(!o)return {ok:false,message:'Cet élément n’existe plus.'};
   if(item.kind==='analyse'){await call('release',item.id);return {ok:true,message:'La partie est de nouveau à analyser.'}}
   if(item.kind==='partie'){
    const r=o.row;if(!r)return {ok:false,message:'La ligne d’origine est introuvable.'};let legal=false;try{legal=typeof r.uci==='string'&&typeof r.initial==='string'&&pliesFromUci(r.initial,r.uci).length>0}catch{/* coups illisibles */}
    if(legal&&await call('release',item.id))return {ok:true,message:'La partie est de nouveau lisible.'};
    const base={id:item.game_id,favorite:!!r.favorite,savedAt:Number(r.added)||Date.now()},side=r.side==='b'?'b' as const:'w' as const;let g:Game|undefined;
    if(r.pgn)try{g={...parseGame(r.pgn,side),...base}}catch{/* on tente la liste des coups */}
    if(!g&&legal){const plies=pliesFromUci(r.initial!,r.uci!),text=(v:unknown,d:string)=>typeof v==='string'&&v?v:d,h={White:text(r.white,'Blancs'),Black:text(r.black,'Noirs'),Date:text(r.date,'').replaceAll('-','.')||'????.??.??',Result:text(r.result,'*')},std=r.initial===new Chess().fen();g={...parseGame(Object.entries(h).map(([k,v])=>`[${k} "${v.replace(/["\\]/g,'')}"]`).join('\n')+(std?'':`\n[SetUp "1"]\n[FEN "${r.initial}"]`)+'\n\n'+plies.map(p=>p.san).join(' ')+' '+h.Result,side),...base}}
    if(!g)return {ok:false,message:'Ni le PGN ni la liste des coups ne sont lisibles. Tu peux exporter les données d’origine.'};
    const res=await call('repair',{id:item.id,record:toRecord(g)}) as {ok:boolean;existing?:string};return res.ok?{ok:true,message:'La partie a été reconstruite à partir des données lisibles.'}:{ok:false,message:res.existing?'Cette partie existe déjà en bon état dans ta bibliothèque.':'La reconstruction a échoué. Rien n’a été modifié.'};
   }
   const text=o.data??'';let src:Partial<Game>|null=null;try{src=JSON.parse(text)}catch{const m=text.match(/"pgn"\s*:\s*"((?:[^"\\]|\\.)*)"/);if(m)try{src={pgn:JSON.parse('"'+m[1]+'"')}}catch{/* fragment sans PGN complet */}}
   if(item.game_id.startsWith('analyse:')){await call('resolve',item.id);return {ok:true,message:'La partie est déjà dans ta bibliothèque. Tu peux relancer son analyse.'}}
   try{const g=parseGame(String(src?.pgn??''),src?.side==='b'?'b':'w'),{added,duplicates}=await call('add',[toRecord({...g,favorite:!!src?.favorite,savedAt:Number(src?.savedAt)||Date.now()})]);await call('resolve',item.id);return {ok:true,message:added?'La partie a été reprise à partir de son PGN. Il reste à l’analyser.':duplicates.length?'Cette partie était déjà dans ta bibliothèque.':'Terminé.'}}
   catch{return {ok:false,message:'Le PGN de cette partie n’est pas récupérable. Tu peux exporter les données d’origine.'}}
  },
  add:(games:Game[])=>call('add',games.map(toRecord)) as Promise<{added:number;duplicates:{id:string;existing:string}[]}>,
  addRecords:(records:ReturnType<typeof toRecord>[])=>call('add',records) as Promise<{added:number;duplicates:{id:string;existing:string}[]}>,
  saveAnalyzed,
  list:(q:{filter?:Filter;sort?:string;offset?:number;limit?:number})=>call('list',q.filter?.text?{...q,filter:{...q.filter,openings:openingsMatching(q.filter.text)}}:q) as Promise<{total:number;rows:GameRow[]}>,
  counts:()=>call('counts') as Promise<Counts>,players:()=>call('players') as Promise<{name:string;n:number}[]>,
  remove:(id:string)=>call('remove',id),update:(u:{id:string;favorite?:boolean;side?:'w'|'b'})=>call('update',u),
  fail:(id:string,message:string)=>call('fail',{id,message}),retry:()=>call('retry') as Promise<number>,
  pending:(limit:number,exclude:string[],player?:string)=>call('pending',{limit,exclude,player}) as Promise<string[]>,pendingCount:(player?:string)=>call('pendingCount',{player}) as Promise<number>,
  /** Toutes les parties du filtre, avec leur résumé quand elles sont analysées. */
  rows:(filter:Filter)=>call('record',{filter,version:SUMMARY_VERSION}) as Promise<Row[]>,
  /** Recalcule les résumés produits par une ancienne version, depuis les évaluations enregistrées. */
  async refreshSummaries(onProgress?:(n:number)=>void,stop?:()=>boolean){let n=0;for(;;){const ids=await call('stale',{version:SUMMARY_VERSION,limit:50}) as string[];if(!ids.length||stop?.())return n;for(const id of ids){try{const g=await s.open(id);if(!g?.analyzed)throw Error('Analyse enregistrée illisible.');await call('saveSummary',{id,summary:summarize(g),version:SUMMARY_VERSION})}catch(e){await s.fail(id,e instanceof Error?e.message:'Résumé impossible.')}n++;onProgress?.(n);await new Promise(r=>setTimeout(r))}}},
  prefs:()=>call('meta','prefs') as Promise<Settings|null>,savePrefs:(p:Settings)=>call('setMeta',{key:'prefs',value:p}),
 };
 return s;
}
export type Storage=ReturnType<typeof createStorage>;
const bridge=()=>{const api=typeof window==='undefined'?undefined:window.chessDesktop;if(!api)throw new AppError('Cette page doit être ouverte dans l’application ChessReview.');return api};
export const storage=createStorage(async(a,p)=>unwrap(bridge().db(a,p)));
/** Opérations sur le fichier de la bibliothèque : état, sauvegarde, restauration, récupération. */
export const library={
 status:()=>unwrap<{ok:boolean;dir:string;version:string;last?:{date:string;file:string;games:number}|null;problem?:Problem}>(bridge().library('status')),
 backup:()=>unwrap<Backup|null>(bridge().library('backup')),choose:()=>unwrap<Backup|null>(bridge().library('choose')),restore:()=>unwrap<Backup>(bridge().library('restore')),
 recover:()=>unwrap<{games:number;analyses:number;lost:number|null}>(bridge().library('recover')),useRecovered:()=>unwrap<{kept:string}>(bridge().library('useRecovered')),fresh:()=>unwrap<{kept:string|null}>(bridge().library('fresh')),reveal:()=>unwrap<boolean>(bridge().library('reveal')),
};
export {ANALYSIS_VERSION};
