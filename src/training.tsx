import React,{useMemo,useState} from 'react';
import {Target} from 'lucide-react';
import {useApp} from './app-state';
import {usePlayerGames} from './insights-page';
import {errorTags,type ErrorTag} from './summary';
import {Card,Empty,dateText,plural} from './ui';
import {Mark} from './ReviewBoard';
export function TrainingPage(){
 const {openGame,go}=useApp(),games=usePlayerGames(),[tag,setTag]=useState<ErrorTag|''>(''),[shown,setShown]=useState(24);
 const all=useMemo(()=>(games??[]).slice().reverse().flatMap(g=>(g.side?.errors??[]).map(([i,san,category,t,loss])=>({g,i,san,category,t,loss}))),[games]),list=tag?all.filter(x=>x.t===tag):all;
 if(!games)return <div className="loading">Recherche des positions…</div>;
 if(!all.length)return <Empty title="Rien à rejouer pour l’instant" action={<button className="btn primary" onClick={()=>go('parties')}>Voir mes parties</button>}>Les positions où tu as commis une erreur apparaîtront ici après l’analyse de tes parties.</Empty>;
 return <><div className="page-head"><div><h1>Entraînement</h1><p>Retrouve le bon coup dans tes propres positions.</p></div></div>
  <div className="row wrap filters topbar"><button className="chip" aria-pressed={!tag} onClick={()=>setTag('')}>Toutes · {all.length}</button>{errorTags.map(t=>{const n=all.filter(x=>x.t===t).length;return n>0&&<button key={t} className="chip" aria-pressed={tag===t} onClick={()=>{setTag(t);setShown(24)}}>{t} · {n}</button>})}</div>
  <Card><ul className="drills">{list.slice(0,shown).map(x=><li key={x.g.id+x.i}><button onClick={()=>openGame(x.g.id,x.i,true)}><Mark category={x.category} size={24}/><span><strong>{x.t}</strong><small>Au lieu de {x.san}, contre {x.g.opponent}, {dateText(x.g.date)}</small></span><Target size={18}/></button></li>)}</ul>{list.length>shown&&<button className="btn" onClick={()=>setShown(shown+24)}>Afficher plus ({plural(list.length-shown,'position')})</button>}</Card></>;
}
