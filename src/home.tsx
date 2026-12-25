import React,{useMemo} from 'react';
import {ChevronRight,FileUp,Target} from 'lucide-react';
import {useEffect,useState} from 'react';
import {storage,type GameRow} from './storage';
import {useApp} from './app-state';
import {Recommendations,insightsOf,progressPoints,usePlayerGames} from './insights-page';
import {IsolatedNotice} from './library-panel';
import {LineChart} from './charts';
import {BatchPanel,resultFor} from './games';
import {Card,Stat,dateText,int,num,pct,range} from './ui';
export function HomePage(){
 const {player,go,openGame,openImport,counts,revision}=useApp(),games=usePlayerGames(),x=useMemo(()=>games&&games.length?insightsOf(games,player):null,[games,player]),[last,setLast]=useState<GameRow[]>([]);
 useEffect(()=>{void storage.list({limit:6}).then(r=>setLast(r.rows)).catch(()=>{})},[revision]);
 if(!counts.total)return <div className="welcome"><IsolatedNotice/><h1>Comprends tes parties, vois tes progrès.</h1><p>Importe tes parties au format PGN. Stockfish les analyse sur ton ordinateur, sans compte ni abonnement.</p><button className="btn primary big" onClick={openImport}><FileUp size={20}/> Importer mes parties</button><p className="fine">Sur Chess.com : ouvre une partie, choisis Partager, puis copie ou télécharge le PGN.</p></div>;
 return <><div className="page-head"><div><h1>{player?'Bonjour '+player:'Accueil'}</h1><p>{int(counts['analysée'])} parties analysées sur {int(counts.total)}</p></div><button className="btn primary" onClick={openImport}><FileUp size={18}/> Importer</button></div><IsolatedNotice/><BatchPanel/>
  {!player&&<Card title="Quel est ton pseudo ?"><p>Il permet de séparer tes coups de ceux de tes adversaires.</p><button className="btn primary" onClick={()=>go('parametres')}>Indiquer mon pseudo</button></Card>}
  {x&&<><div className="stats"><Stat label="Victoires" value={x.overall.winRate.n?pct(x.overall.winRate.value):'—'} note={`${int(x.overall.wins)} G, ${int(x.overall.draws)} N, ${int(x.overall.losses)} P`}/><Stat label="Précision moyenne" value={x.analyzed?num(x.overall.accuracy.value):'—'} note={range(x.overall.accuracy,num)}/><Stat label="Erreurs pour 40 coups" value={x.analyzed?num(x.overall.errorsPer40):'—'}/><Stat label="Avantages convertis" value={x.advantage.had?pct(x.advantage.rate.value):'—'} note={x.advantage.had?`${x.advantage.won} sur ${x.advantage.had}`:''}/></div></>}
  <div className="grid2 home"><div>{x&&<Card title="À travailler en ce moment" actions={<button className="link-btn" onClick={()=>go('bilan')}>Bilan complet <ChevronRight size={16}/></button>}>{x.recommendations.length?<Recommendations items={x.recommendations} limit={3}/>:<p className="muted">{x.analyzed<10?`Encore ${10-x.analyzed} parties analysées avant tes premiers conseils personnels.`:'Aucun écart notable avec les joueurs de ton niveau pour l’instant.'}</p>}<button className="btn gap" onClick={()=>go('entrainement')}><Target size={17}/> Rejouer mes erreurs</button></Card>}
   {x&&x.timeline.length>1&&<Card title="Précision" hint={'Moyenne par '+x.granularity}><LineChart name="Précision" points={progressPoints(x,'accuracy')} bounds={[0,100]} format={v=>num(v,0)} height={170}/></Card>}</div>
  <div><Card title="Dernières parties" actions={<button className="link-btn" onClick={()=>go('parties')}>Tout voir <ChevronRight size={16}/></button>}><ul className="recent">{last.map(r=>{const q=resultFor(r,player);return <li key={r.id}><button onClick={()=>openGame(r.id)}><span className={'pill '+q.tone}>{q.text}</span><span><strong>{r.white} — {r.black}</strong><small>{[r.opening,dateText(r.date),r.status==='analysée'?null:r.status==='erreur'?'échec de l’analyse':'à analyser'].filter(Boolean).join(' · ')}</small></span><ChevronRight size={17}/></button></li>})}</ul></Card></div></div></>;
}
