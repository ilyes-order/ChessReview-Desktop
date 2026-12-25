// Analyse par lots : plusieurs moteurs, chaque partie enregistrée dès qu’elle est finie. Une interruption ne perd que la partie en cours.
import {Engine,analyze,type Settings} from './engine';
import type {Storage} from './storage';
import {frenchError} from './errors';
export type BatchState={running:boolean;done:number;failed:number;total:number;startedAt:number;current:{id:string;label:string;progress:number}[];lastError?:string};
export const defaultParallel=()=>Math.max(1,Math.min(6,Math.floor((globalThis.navigator?.hardwareConcurrency||4)/2)));
export class Batch{
 state:BatchState={running:false,done:0,failed:0,total:0,startedAt:0,current:[]};
 private control?:AbortController;private listeners=new Set<(s:BatchState)=>void>();
 constructor(private storage:Storage){}
 subscribe(f:(s:BatchState)=>void){this.listeners.add(f);f(this.state);return()=>{this.listeners.delete(f)}}
 private set(p:Partial<BatchState>){this.state={...this.state,...p};for(const f of this.listeners)f(this.state)}
 stop(){this.control?.abort()}
 async start(settings:Settings,player?:string):Promise<BatchState>{
  if(this.state.running)return this.state;const control=this.control=new AbortController(),signal=control.signal,taken:string[]=[],failed:string[]=[];
  this.set({running:true,done:0,failed:0,total:await this.storage.pendingCount(player),startedAt:Date.now(),current:[],lastError:undefined});
  const s:Settings={...settings,threads:1,mode:'depth',depth:settings.batchDepth??settings.depth},lanes=Math.min(settings.parallel||defaultParallel(),Math.max(1,this.state.total));
  let gate=Promise.resolve();
  // L’attribution est sérialisée : deux moteurs ne prennent jamais la même partie.
  const next=()=>{const r=gate.then(async()=>{const [id]=await this.storage.pending(1,[...taken,...failed],player);if(id)taken.push(id);return id});gate=r.then(()=>{},()=>{});return r};
  const lane=async()=>{
   let engine:Engine|undefined;
   try{while(!signal.aborted){
    const id=await next();if(!id)return;
    const drop=()=>{taken.splice(taken.indexOf(id),1);this.set({current:this.state.current.filter(c=>c.id!==id)})};
    let game;try{game=await this.storage.open(id)}catch(e){failed.push(id);drop();this.set({failed:this.state.failed+1,lastError:frenchError(e)});continue}
    if(!game){drop();continue}
    if(!engine){engine=new Engine(s);try{await engine.init()}catch(e){engine.close();engine=undefined;drop();if(!signal.aborted){this.set({lastError:frenchError(e)});control.abort()}return}}
    this.set({current:[...this.state.current,{id,label:game.white+' — '+game.black,progress:0}]});
    try{
     const r=await analyze(game,s,n=>{if(n%8===0||n===game.plies.length)this.set({current:this.state.current.map(c=>c.id===id?{...c,progress:n/game.plies.length}:c)})},signal,{engine:engine!});
     await this.storage.saveAnalyzed(r);this.set({done:this.state.done+1});
    }catch(e){
     if(!signal.aborted){const message=frenchError(e);failed.push(id);engine?.close();engine=undefined;await this.storage.fail(id,message).catch(()=>{});this.set({failed:this.state.failed+1,lastError:message})}
    }finally{drop()}
   }}finally{engine?.close()}
  };
  try{await Promise.all(Array.from({length:lanes},lane))}finally{this.control=undefined;this.set({running:false,current:[]})}
  return this.state;
 }
}
