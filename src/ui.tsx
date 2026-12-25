import {en,locale,t} from './i18n';
import React,{useEffect,useRef} from 'react';
import {X} from 'lucide-react';
import type {Confidence,Interval} from './insights';
export const pct=(x:number)=>Number.isFinite(x)?Math.round(100*x)+t(' %','%'):'—';
export const num=(x:number,d=1)=>Number.isFinite(x)?x.toLocaleString(locale,{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
export const int=(x:number)=>x.toLocaleString(locale);
export const plural=(n:number,one:string,many=one+'s')=>int(n)+' '+((en?n!==1:n>1)?many:one);
export const dateText=(d:string)=>{const p=d.split('-');if(!p[0])return t('Date inconnue','Unknown date');const m=en?['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']:['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];return p.length===3?`${+p[2]} ${m[+p[1]-1]} ${p[0]}`:p.length===2?`${m[+p[1]-1]} ${p[0]}`:p[0]};
export function Card({title,hint,children,actions,className=''}:{title?:string;hint?:string;children:React.ReactNode;actions?:React.ReactNode;className?:string}){return <section className={'card '+className}>{title&&<header className="card-head"><div><h2>{title}</h2>{hint&&<p>{hint}</p>}</div>{actions}</header>}{children}</section>}
export function Stat({label,value,note,tone}:{label:string;value:React.ReactNode;note?:React.ReactNode;tone?:'good'|'bad'}){return <div className="stat"><span>{label}</span><strong className={tone||''}>{value}</strong>{note&&<small>{note}</small>}</div>}
export function Reliability({level,n}:{level:Confidence;n?:number}){return <span className={'reliability r-'+(level==='solide'?3:level==='indicatif'?2:1)} title={t('Taille de l’échantillon','Sample size')+(n===undefined?'':t(' : ',': ')+plural(n,t('partie','game')))}><i/><i/><i/>{level==='solide'?t('30 parties ou plus','30 games or more'):level==='indicatif'?t('échantillon limité','limited sample'):t('échantillon insuffisant','sample too small')}</span>}
export const range=(i:Interval,f:(x:number)=>string)=>i.n<2?'':t(`entre ${f(i.low)} et ${f(i.high)}`,`between ${f(i.low)} and ${f(i.high)}`);
export function Empty({title,children,action}:{title:string;children?:React.ReactNode;action?:React.ReactNode}){return <div className="empty"><h2>{title}</h2><p>{children}</p>{action}</div>}
export function Segmented<T extends string>({value,options,onChange,label}:{value:T;options:{value:T;label:string}[];onChange:(v:T)=>void;label:string}){return <div className="segmented" role="group" aria-label={label}>{options.map(o=><button key={o.value} aria-pressed={o.value===value} onClick={()=>onChange(o.value)}>{o.label}</button>)}</div>}
export function Modal({title,onClose,children,wide}:{title:string;onClose:()=>void;children:React.ReactNode;wide?:boolean}){
 const box=useRef<HTMLDivElement>(null);useEffect(()=>{const before=document.activeElement as HTMLElement|null;box.current?.focus();const k=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.stopPropagation();onClose()}};window.addEventListener('keydown',k,true);return()=>{window.removeEventListener('keydown',k,true);before?.focus?.()}},[]);
 return <div className="modal-back" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div className={'modal'+(wide?' wide':'')} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}><header><h2>{title}</h2><button className="icon-btn" aria-label={t('Fermer','Close')} onClick={onClose}><X size={20}/></button></header>{children}</div></div>}
export function Progress({value,label}:{value:number;label?:string}){return <div className="progress" role="progressbar" aria-valuenow={Math.round(value*100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}><i style={{width:Math.max(0,Math.min(1,value))*100+'%'}}/></div>}
