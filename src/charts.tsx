import {t} from './i18n';
import React,{useId,useRef,useState} from 'react';
export type Pt={label:string;value:number;detail?:string};
/** bounds : limites naturelles de la mesure, que l’axe ne dépasse pas. */
/** Courbe à une seule série, avec repère au survol, navigation au clavier et tableau des données. */
export function LineChart({points,name,format,min,max,bounds=[-Infinity,Infinity],height=190}:{points:Pt[];name:string;format:(x:number)=>string;min?:number;max?:number;bounds?:[number,number];height?:number}){
 const [at,setAt]=useState<number|null>(null),box=useRef<SVGSVGElement>(null),id=useId();const W=640,H=height,L=46,R=16,T=14,B=26;
 if(points.length<2)return <p className="muted">{t('Il faut au moins deux périodes datées pour tracer une évolution.','At least two dated periods are needed to draw a trend.')}</p>;
 const v=points.map(p=>p.value),lo0=min??Math.min(...v),hi0=max??Math.max(...v),pad=(hi0-lo0||1)*.12,lo=min??Math.max(bounds[0],lo0-pad),hi=max??Math.min(bounds[1],hi0+pad);
 const x=(i:number)=>L+i*(W-L-R)/(points.length-1),y=(q:number)=>T+(hi-q)*(H-T-B)/(hi-lo||1),ticks=[0,.5,1].map(k=>lo+k*(hi-lo));
 const move=(e:React.PointerEvent)=>{const r=box.current!.getBoundingClientRect(),q=((e.clientX-r.left)/r.width*W-L)/(W-L-R);setAt(Math.max(0,Math.min(points.length-1,Math.round(q*(points.length-1)))))};
 const p=at===null?null:points[at],step=Math.max(1,Math.ceil(points.length/6));
 return <figure className="chart"><div className="plot"><svg ref={box} viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={id} tabIndex={0} onPointerMove={move} onPointerLeave={()=>setAt(null)} onBlur={()=>setAt(null)}
  onKeyDown={e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();e.stopPropagation();setAt(i=>Math.max(0,Math.min(points.length-1,(i??(e.key==='ArrowRight'?-1:points.length))+(e.key==='ArrowRight'?1:-1))))}}}>
  <title id={id}>{t(`${name} : de ${format(v[0])} à ${format(v.at(-1)!)}`,`${name}: from ${format(v[0])} to ${format(v.at(-1)!)}`)}</title>
  {ticks.map(k=><g key={k}><line x1={L} x2={W-R} y1={y(k)} y2={y(k)} className="grid"/><text x={L-8} y={y(k)+4} textAnchor="end">{format(k)}</text></g>)}
  {points.map((q,i)=>(i%step===0&&points.length-1-i>=step*.6||i===points.length-1)&&<text key={i} x={x(i)} y={H-6} textAnchor={i===0?'start':i===points.length-1?'end':'middle'}>{q.label}</text>)}
  <polyline className="line" points={points.map((q,i)=>x(i)+','+y(q.value)).join(' ')}/>
  {points.length<=30&&points.map((q,i)=><circle key={i} className="dot" cx={x(i)} cy={y(q.value)} r={4}/>)}
  {at!==null&&<><line className="cross" x1={x(at)} x2={x(at)} y1={T} y2={H-B}/><circle className="dot on" cx={x(at)} cy={y(v[at])} r={6}/></>}
 </svg>{p&&<div className="tip" style={{left:Math.min(82,Math.max(18,x(at!)/W*100))+'%',top:(y(p.value)/H*100)+'%'}}><strong>{format(p.value)}</strong><span>{p.label}</span>{p.detail&&<span>{p.detail}</span>}</div>}</div>
 <Data head={[t('Période','Period'),name,t('Détail','Detail')]} rows={points.map(q=>[q.label,format(q.value),q.detail??''])}/></figure>;
}
export type Bar={label:string;value:number;text:string;reference?:number;detail?:string;color?:string;onClick?:()=>void};
/** Barres horizontales ; un trait marque le repère des joueurs de niveau proche. */
export function Bars({rows,max=1,name,referenceName}:{rows:Bar[];max?:number;name:string;referenceName?:string}){
 return <figure className="chart bars" aria-label={name}>{referenceName&&rows.some(r=>r.reference!==undefined)&&<figcaption><span className="ref-key"/>{referenceName}</figcaption>}
  {rows.map(r=>{const body=<><span className="bar-label">{r.label}</span><span className="track"><i style={{width:Math.max(0,Math.min(1,r.value/max))*100+'%',background:r.color}}/>{r.reference!==undefined&&<b style={{left:Math.max(0,Math.min(1,r.reference/max))*100+'%'}}/>}</span><span className="bar-value">{r.text}</span>{r.detail&&<span className="bar-detail">{r.detail}</span>}</>;
   return r.onClick?<button key={r.label} className="bar" onClick={r.onClick} title={r.detail}>{body}</button>:<div key={r.label} className="bar" title={r.detail}>{body}</div>})}</figure>}
export function Data({head,rows}:{head:string[];rows:(string|number)[][]}){return <details className="data"><summary>{t('Voir les données','Show the data')}</summary><div className="table-wrap"><table><thead><tr>{head.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{c}</td>)}</tr>)}</tbody></table></div></details>}
