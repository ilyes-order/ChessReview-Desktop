import {createContext,useContext} from 'react';
import type {Settings} from './engine';
import type {Batch,BatchState} from './batch';
import type {Counts} from './storage';
export type Page='accueil'|'parties'|'analyse'|'bilan'|'entrainement'|'parametres';
export type AppState={player:string;settings:Settings;save:(s:Settings)=>void;counts:Counts;refresh:()=>Promise<void>;revision:number;say:(s:string)=>void;go:(p:Page)=>void;openGame:(id:string,at?:number,drill?:boolean)=>void;openImport:()=>void;batch:Batch;batchState:BatchState;startBatch:()=>void};
export const AppContext=createContext<AppState>(null as unknown as AppState);
export const useApp=()=>useContext(AppContext);
