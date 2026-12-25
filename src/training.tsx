import {t,trName} from './i18n';
import React,{useMemo,useState} from 'react';
import {Target} from 'lucide-react';
import {useApp} from './app-state';
import {usePlayerGames} from './insights-page';
import {errorTags,type ErrorTag} from './summary';
import {Card,Empty,dateText,plural} from './ui';
import {Mark} from './ReviewBoard';
export function TrainingPage(){
 const {openGame,go}=useApp(),games=usePlayerGames(),[tag,setTag]=useState<ErrorTag|''>(''),[shown,setShown]=useState(24);
 const all=useMemo(()=>(games??[]).slice().reverse().flatMap(g=>(g.side?.errors??[]).map(([i,san,category,cause,loss])=>({g,i,san,category,cause,loss}))),[games]),list=tag?all.filter(x=>x.cause===tag):all;
 if(!games)return <div className="loading">{t('Recherche des positions…','Looking for positions…')}</div>;
 if(!all.length)return <Empty title={t('Rien à rejouer pour l’instant','Nothing to replay yet')} action={<button className="btn primary" onClick={()=>go('parties')}>{t('Voir mes parties','See my games')}</button>}>{t('Les positions où tu as commis une erreur apparaîtront ici après l’analyse de tes parties.','Positions where you made a mistake will appear here once your games are analysed.')}</Empty>;
 return <><div className="page-head"><div><h1>{t('Entraînement','Training')}</h1><p>{t('Retrouve le bon coup dans tes propres positions.','Find the right move in your own positions.')}</p></div></div>
  <div className="row wrap filters topbar"><button className="chip" aria-pressed={!tag} onClick={()=>setTag('')}>{t('Toutes · ','All · ')}{all.length}</button>{errorTags.map(k=>{const n=all.filter(x=>x.cause===k).length;return n>0&&<button key={k} className="chip" aria-pressed={tag===k} onClick={()=>{setTag(k);setShown(24)}}>{trName(k)} · {n}</button>})}</div>
  <Card><ul className="drills">{list.slice(0,shown).map(x=><li key={x.g.id+x.i}><button onClick={()=>openGame(x.g.id,x.i,true)}><Mark category={x.category} size={24}/><span><strong>{trName(x.cause)}</strong><small>{t('Au lieu de ','Instead of ')}{x.san}{t(', contre ',', against ')}{x.g.opponent}, {dateText(x.g.date)}</small></span><Target size={18}/></button></li>)}</ul>{list.length>shown&&<button className="btn" onClick={()=>setShown(shown+24)}>{t('Afficher plus (','Show more (')}{plural(list.length-shown,'position')})</button>}</Card></>;
}
