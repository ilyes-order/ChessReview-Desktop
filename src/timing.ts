// Temps d’une partie, uniquement d’après les pendules du PGN. Jamais déduit du nombre de coups.
import {t} from './i18n';
import type {Game} from './model';
export type SideTime={used:number;available:number;left:number;moves:number};
export type GameTiming={cadence:string|null;real:number|null;why:string|null;sides:Record<'w'|'b',SideTime>|null};
export function clockSeconds(t?:string):number|undefined{if(!t||!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(t.trim()))return undefined;return t.trim().split(':').reduce((s,x)=>s*60+Number(x),0)}
export function durationText(s:number):string{const n=Math.round(s),h=Math.floor(n/3600),m=Math.floor(n%3600/60),x=n%60;return h?`${h} h ${String(m).padStart(2,'0')} min`:m?`${m} min${x?' '+String(x).padStart(2,'0')+' s':''}`:x+' s'}
export function cadenceText(tc?:string):string|null{
 const m=tc?.match(/^(\d+)(?:\+(\d+(?:\.\d+)?))?$/);if(m)return durationText(+m[1])+(Number(m[2])?t(` + ${m[2].replace('.',',')} s par coup`,` + ${m[2]} s per move`):t(' par joueur',' per player'));
 const d=tc?.match(/^1\/(\d+)$/);if(d){const n=+d[1]/86400;return n>=1?t(`${Math.round(n)} jour${n>=2?'s':''} par coup`,`${Math.round(n)} day${Math.round(n)===1?'':'s'} per move`):durationText(+d[1])+t(' par coup',' per move')}
 const p=tc?.match(/^(\d+)\/(\d+)/);return p?t(`${p[1]} coups en ${durationText(+p[2])}`,`${p[1]} moves in ${durationText(+p[2])}`):null;
}
/** Convention de Chess.com et de Lichess : la pendule notée après un coup inclut déjà l’incrément. */
export function gameTiming(g:Pick<Game,'clock'|'clocks'|'plies'>):GameTiming{
 const cadence=cadenceText(g.clock),m=g.clock?.match(/^(\d+)(?:\+(\d+(?:\.\d+)?))?$/),no=(why:string):GameTiming=>({cadence,real:null,why,sides:null});
 const seen=Object.keys(g.clocks??{}).length;if(!seen)return no(t('Le PGN ne contient pas les pendules.','The PGN has no clock times.'));if(!m)return no(t('La cadence du PGN ne donne pas de temps de départ.','The PGN time control gives no starting time.'));
 const base=+m[1],inc=Number(m[2]||0),sides={} as Record<'w'|'b',SideTime>;
 for(const s of ['w','b'] as const){let prev=base,moves=0,used=0;for(let i=0;i<g.plies.length;i++){if(g.plies[i].color!==s)continue;const now=clockSeconds(g.clocks?.[i+1]);if(now===undefined)return no(t('Il manque des pendules dans le PGN.','Some clock times are missing from the PGN.'));const d=prev+inc-now;if(d<-1)return no(t('Les pendules du PGN sont incohérentes avec la cadence.','The clock times in the PGN do not match the time control.'));used+=Math.max(0,d);prev=now;moves++}
  sides[s]={used,available:base+inc*moves,left:prev,moves}}
 return {cadence,real:sides.w.used+sides.b.used,why:null,sides};
}
