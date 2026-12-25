import type {SoundPack} from './sound';
import {ANALYSIS_VERSION,endsByRepetition,labelPly,type Eval,type EvalCandidate,type Game,type Ply,type Wdl} from './model';
import {openingOf} from './openings';
import {Chess} from 'chess.js';
export type Settings={depth:number; mode:'depth'|'time'; time:number; threads:number; sound:boolean; volume:number; theme:string; pieces:string; username:string; lightSquare:string; darkSquare:string; soundsOff?:string[]; soundPack?:SoundPack; parallel?:number; batchDepth?:number};
export const defaults:Settings={depth:18,batchDepth:14,mode:'depth',time:700,threads:1,sound:true,volume:0.35,theme:'Sauge',pieces:'Classiques',username:'',lightSquare:'#dce4cb',darkSquare:'#789472'};
/** Plafond par position en mode profondeur : certaines positions n’atteignent pas la profondeur 18 en plusieurs minutes. */
export const MAX_POSITION_MS=20000;
export const goCommand=(s:Pick<Settings,'mode'|'depth'|'time'>)=>s.mode==='time'?'go movetime '+s.time:'go depth '+s.depth+' movetime '+MAX_POSITION_MS;
class Transport {
 onmessage:((event:{data:string})=>void)|null=null;
 onerror:(()=>void)|null=null;
 private web?:Worker;private id=crypto.randomUUID();private ready?:Promise<boolean>;private unsubscribe?:()=>void;private closed=false;
 constructor(){
  const api=window.chessDesktop;
  if(api){
   this.unsubscribe=api.onEngine((id,line)=>{if(id!==this.id||this.closed)return;if(line.startsWith('engine-error')||line==='engine-exit')this.onerror?.();else this.onmessage?.({data:line})});
   this.ready=api.engineStart(this.id);void this.ready.catch(()=>this.onerror?.());
  }else{
   const multi=globalThis.crossOriginIsolated && typeof SharedArrayBuffer!=='undefined';
   this.web=new Worker('/engine/'+(multi?'stockfish-19.js':'stockfish-19-lite-single.js'));
   this.web.onmessage=e=>this.onmessage?.({data:String(e.data)});this.web.onerror=()=>this.onerror?.();
  }
 }
 postMessage(cmd:string){if(this.web)this.web.postMessage(cmd);else if(this.ready)void this.ready.then(()=>{if(!this.closed)window.chessDesktop?.engineCommand(this.id,cmd)})}
 terminate(){this.closed=true;this.web?.terminate();this.unsubscribe?.();if(this.ready)void this.ready.then(()=>window.chessDesktop?.engineStop(this.id)).catch(()=>{})}
}
export class Engine {
 private worker:Transport; private pending?:{resolve:(s:string)=>void;reject:(e:Error)=>void; test:(s:string)=>boolean; timer:ReturnType<typeof setTimeout>};
 private infos=new Map<number,Eval>(); private sign=1; name='Stockfish';
 constructor(private settings:Settings){
  this.worker=new Transport();
  this.worker.onmessage=(event)=>{for(const line of String(event.data).split('\n')){
   if(line.startsWith('info depth ') && / score (cp|mate) /.test(line)){
    const depth=Number(line.match(/\bdepth (\d+)/)?.[1]||0);
    const multipv=Number(line.match(/\bmultipv (\d+)/)?.[1]||1);
    const score=line.match(/\bscore (cp|mate) (-?\d+)/),pv=line.match(/\bpv (.+)/)?.[1]?.trim().split(/\s+/)||[];
    const rawWdl=line.match(/\bwdl (\d+) (\d+) (\d+)/);
    if(score && pv.length && !/\b(lowerbound|upperbound)\b/.test(line)){
     const n=Number(score[2])*this.sign;
     const wdl:Wdl|undefined=rawWdl?this.sign===1?{white:Number(rawWdl[1]),draw:Number(rawWdl[2]),black:Number(rawWdl[3])}:{white:Number(rawWdl[3]),draw:Number(rawWdl[2]),black:Number(rawWdl[1])}:undefined;
     const candidate:Eval={cp:score[1]==='cp'?n:Math.sign(n||this.sign)*10000,mate:score[1]==='mate'?n:undefined,pv,depth,wdl};
     const old=this.infos.get(multipv);if(!old||depth>=old.depth)this.infos.set(multipv,candidate);
    }
   }
   if(line.startsWith('id name '))this.name=line.slice(8).trim();
   if(this.pending?.test(line)){const p=this.pending;this.pending=undefined;clearTimeout(p.timer);p.resolve(line)}
  }};
  this.worker.onerror=()=>this.fail(Error('Le moteur Stockfish ne peut pas démarrer. Vérifie que le fichier stockfish.exe est présent dans le dossier de l’application.'));
 }
 private fail(e:Error){if(this.pending){clearTimeout(this.pending.timer);this.pending.reject(e);this.pending=undefined}}
 private command(cmd:string,test:(s:string)=>boolean,timeout=180000):Promise<string>{
  if(this.pending)return Promise.reject(Error('Le moteur est déjà occupé.'));
  return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{this.pending=undefined;reject(Error('Délai du moteur dépassé.'))},timeout);this.pending={resolve,reject,test,timer};this.worker.postMessage(cmd)});
 }
 async init(){await this.command('uci',s=>s==='uciok',60000);
  this.worker.postMessage('setoption name UCI_ShowWDL value true');
  this.worker.postMessage('setoption name MultiPV value 2');
  this.worker.postMessage('setoption name Threads value '+Math.max(1,Math.min(8,this.settings.threads)));
  this.worker.postMessage('setoption name Hash value 64');
  await this.command('isready',s=>s==='readyok',60000);
 }
 /** Vide la mémoire de recherche entre deux parties : le résultat ne dépend pas de l’ordre du lot. */
 async newGame(){this.worker.postMessage('ucinewgame');await this.command('isready',s=>s==='readyok',60000)}
 async evaluate(fen:string,history?:{initial:string;moves:string[]}):Promise<Eval>{
  this.infos.clear();this.sign=fen.split(' ')[1]==='w'?1:-1;
  this.worker.postMessage(history?.moves.length?'position fen '+history.initial+' moves '+history.moves.join(' '):'position fen '+fen);
  const line=await this.command(goCommand(this.settings),s=>s.startsWith('bestmove'));
  const best=line.split(' ')[1];
  const cands=[...this.infos.entries()].sort((a,b)=>a[0]-b[0]).map(([_,e])=>({move:e.pv[0],cp:e.cp,mate:e.mate,wdl:e.wdl} satisfies EvalCandidate));
  const result=this.infos.get(1);
  if(!result){const c=new Chess(fen);if(c.isGameOver()){const wdl:Wdl=c.isCheckmate()?(c.turn()==='w'?{white:0,draw:0,black:1000}:{white:1000,draw:0,black:0}):{white:0,draw:1000,black:0};return {cp:0,mate:c.isCheckmate()?-this.sign:undefined,pv:[],depth:0,wdl}}throw Error('Évaluation absente du moteur.')}
  result.candidates=cands;
  if(best && best!=='(none)' && result.pv[0]!==best){result.pv=[best];if(result.candidates[0])result.candidates[0].move=best}
  return result;
 }
 close(){this.fail(Error('Analyse interrompue.'));this.worker.terminate()}
}
/** Analyse une partie. Un moteur fourni est réutilisé (lots) ; sinon il est créé puis fermé ici.
 * Aucune évaluation n’est reprise d’une autre partie : sauter une position changerait la mémoire de Stockfish pour les suivantes,
 * et le résultat dépendrait alors de l’ordre du lot et du nombre de moteurs. */
export async function analyze(game:Game,settings:Settings,onProgress:(n:number)=>void,signal:AbortSignal,shared?:{engine?:Engine}):Promise<Game>{
 const engine=shared?.engine??new Engine(settings);const abort=()=>engine.close();signal.addEventListener('abort',abort,{once:true});
 try{
  if(signal.aborted)throw Error('Analyse interrompue.');
  if(shared?.engine)await engine.newGame();else await engine.init();
  let pre=await engine.evaluate(game.initial);
  const plies:Ply[]=[];const moves:string[]=[];const opening=openingOf(game);
  const drawnByRepetition=game.result==='1/2-1/2'&&endsByRepetition(game);
  for(let i=0;i<game.plies.length;i++){
   if(signal.aborted)throw Error('Analyse interrompue.');
   const p=game.plies[i];moves.push(p.uci);
   const post:Eval=drawnByRepetition&&i===game.plies.length-1?{cp:0,pv:[],depth:0,wdl:{white:0,draw:1000,black:0}}:await engine.evaluate(p.fen,{initial:game.initial,moves});
   plies.push(labelPly(p,i,pre,post,plies.at(-1),opening));pre=post;onProgress(i+1);
  }
  return {...game,plies,analyzed:true,savedAt:Date.now(),analysis:{version:ANALYSIS_VERSION,engine:engine.name,mode:settings.mode,depth:settings.depth,time:settings.time,threads:settings.threads}};
 }finally{signal.removeEventListener('abort',abort);if(!shared?.engine)engine.close()}
}
