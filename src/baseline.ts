import data from './baseline.json';
import uncertainty from './baseline-se.json';
import type {ErrorTag,PhaseKey,SkillName} from './summary';
/** Repères par niveau, mesurés sur des parties réelles analysées avec les mêmes règles. */
export type Baseline={elo:number;games:number;accuracy:number;errors:number;skills:Partial<Record<SkillName,number>>;phases:Partial<Record<PhaseKey,number>>;tags:Partial<Record<ErrorTag,number>>};
export const baselines=data as Baseline[];
/** Erreur type de chaque repère, mesurée sur les mêmes parties. Les repères eux-mêmes sont inchangés. */
export type BaselineError=Pick<Baseline,'elo'|'skills'|'phases'|'tags'>;
export const baselineError=(elo:number)=>(uncertainty as BaselineError[]).find(x=>x.elo===elo);
export function baselineFor(elo:number):Baseline|undefined{return baselines.length?baselines.reduce((a,b)=>Math.abs(b.elo-elo)<Math.abs(a.elo-elo)?b:a):undefined}
