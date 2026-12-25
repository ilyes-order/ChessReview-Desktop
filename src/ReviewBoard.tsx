import {t,trName} from './i18n';
import {useRef,useState} from 'react';
import {Chess,type Square,type PieceSymbol} from 'chess.js';
import {ArrowRight,BookOpen,Check,ChevronsUp,CircleSlash,Gem,ThumbsUp} from 'lucide-react';
import {colors,type Category} from './model';
const pieces=import.meta.glob('/assets/pieces/*.svg',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
const labels:Partial<Record<Category,string>>={'Brillant':'!!','Superbe':'!','Délicat':'!?','Imprécision':'?!','Erreur':'?','Gaffe':'??'};
export function Mark({category,size=23}:{category:Category;size?:number}){
 const Icon=category==='Théorique'?BookOpen:category==='Meilleur'?Gem:category==='Excellent'?ChevronsUp:category==='Très bien'?ThumbsUp:category==='Bon'?Check:category==='Forcé'?ArrowRight:category==='Manqué'?CircleSlash:null;
 return <span className="mark" style={{background:colors[category],width:size,height:size,fontSize:size*.55}} role="img" aria-label={trName(category)}>{Icon?<Icon size={size*.64} strokeWidth={2.6}/>:labels[category]}</span>
}
export function ReviewBoard({fen,flipped,onMove,highlight,arrow,category,theme,light,dark}:{fen:string;flipped:boolean;onMove:(a:Square,b:Square)=>void;highlight?:[Square,Square];arrow?:string;category?:Category;theme:string;light:string;dark:string}){
 const [selected,select]=useState<Square>();const drag=useRef<{from:Square;id:number}|null>(null);
 const [ghost,setGhost]=useState<{square:Square;x:number;y:number}|null>(null);
 const board=new Chess(fen);const files='abcdefgh';
 const square=(r:number,c:number)=>(files[flipped?7-c:c]+String(flipped?r+1:8-r)) as Square;
 const legal=selected?board.moves({square:selected,verbose:true}).map(m=>m.to):[];
 const pos=(s:string)=>{const f=files.indexOf(s[0]),r=Number(s[1]);return flipped?[7-f+.5,r-.5]:[f+.5,8-r+.5]};
 const a=arrow?pos(arrow.slice(0,2)):null,b=arrow?pos(arrow.slice(2,4)):null;
 const click=(s:Square)=>{if(selected&&legal.includes(s)){onMove(selected,s);select(undefined)}else select(board.get(s)?.color===board.turn()?s:undefined)};
 const at=(el:HTMLElement,x:number,y:number):Square|undefined=>{
  const r=el.getBoundingClientRect(),c=Math.floor((x-r.left)*8/r.width),row=Math.floor((y-r.top)*8/r.height);
  return c>=0&&c<8&&row>=0&&row<8?square(row,c):undefined;
 };
 const palette=theme==='Personnalisé'?[light,dark]:theme==='Sable'?['#eadbc2','#a47a54']:theme==='Sauge'?['#e6e8d0','#789259']:['#dfe5ec','#6f87a3'];
 return <div className="review-board" role="group" aria-label={t('Échiquier','Chessboard')}
 onPointerDown={e=>{if(e.button!==0)return;const s=at(e.currentTarget,e.clientX,e.clientY);if(!s)return;
  if(selected&&legal.includes(s)){onMove(selected,s);select(undefined);return}
  if(board.get(s)?.color===board.turn()){e.preventDefault();drag.current={from:s,id:e.pointerId};select(s);e.currentTarget.setPointerCapture(e.pointerId)}else select(undefined);
 }}
 onPointerMove={e=>{if(!drag.current||drag.current.id!==e.pointerId)return;const r=e.currentTarget.getBoundingClientRect();setGhost({square:drag.current.from,x:e.clientX-r.left,y:e.clientY-r.top})}}
 onPointerUp={e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;const to=at(e.currentTarget,e.clientX,e.clientY);drag.current=null;setGhost(null);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
  if(to&&to!==d.from&&board.moves({square:d.from,verbose:true}).some(m=>m.to===to)){select(undefined);onMove(d.from,to)}
 }}
 onPointerCancel={()=>{drag.current=null;setGhost(null);select(undefined)}}>
 {Array.from({length:64},(_,i)=>{const r=Math.floor(i/8),c=i%8,s=square(r,c),p=board.get(s),last=highlight?.includes(s);
 return <button key={s} className={'cell '+((r+c)%2?'cell-dark':'cell-light')+(last?' played':'')+(selected===s?' chosen':'')} style={{backgroundColor:palette[(r+c)%2]}} aria-label={s+(p?' '+p.color+p.type:'')} onClick={e=>{if(e.detail===0)click(s)}}>
 {c===0&&<small className="cell-rank">{s[1]}</small>}{r===7&&<small className="cell-file">{s[0]}</small>}
 {p&&<img draggable={false} src={pieces['/assets/pieces/'+p.color+p.type.toUpperCase()+'.svg']} alt="" className="svg-piece"/>}
 {legal.includes(s)&&<span className={'legal-target '+(p?'occupied':'')}/>}
 {category&&highlight?.[1]===s&&<span className="cell-mark"><Mark category={category} size={27}/></span>}
 </button>})}
 {ghost&&(()=>{const p=board.get(ghost.square);return p?<img className="drag-piece" draggable={false} style={{left:ghost.x,top:ghost.y}} src={pieces['/assets/pieces/'+p.color+p.type.toUpperCase()+'.svg']} alt=""/>:null})()}
 {a&&b&&<svg className="review-arrow" viewBox="0 0 8 8"><defs><marker id="best-arrow" markerWidth="3" markerHeight="3" refX="2.1" refY="1.5" orient="auto" markerUnits="strokeWidth"><path d="M0 0L3 1.5L0 3Z" fill="#f0a63a"/></marker></defs><line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#f0a63a" strokeWidth=".18" opacity=".85" markerEnd="url(#best-arrow)"/></svg>}
 </div>
}
