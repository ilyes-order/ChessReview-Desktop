import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Chess,type Square} from 'chess.js';
import {ArrowLeft,ChevronLeft,ChevronRight,ChevronsLeft,ChevronsRight,Clock,Copy,Cpu,FlipVertical2,Heart,Lightbulb,LoaderCircle,Pause,Play,Target} from 'lucide-react';
import {ReviewBoard,Mark} from './ReviewBoard';
import {CoachAvatar} from './Coach';
import {accuracyOrNull,categoriesFor,categoryCounts,colors,gamePerformanceElo,graphCp,humanPoints,initialSeconds,keyCategories,labelLoss,notationRows,phaseAccuracy,phrases,sanLine,type Category,type Eval,type Game,type GamePhase} from './model';
import {Engine,analyze} from './engine';
import {storage} from './storage';
import {labelSound,moveSound,sound} from './sound';
import {openingOf} from './openings';
import {buildReport,moveNumber,outcomeText,tagText,type Moment} from './report';
import {errorTag,isError} from './summary';
import {useApp} from './app-state';
import {frenchError} from './errors';
import {durationText,gameTiming} from './timing';
import {Card,Modal,Progress,Segmented,dateText,plural} from './ui';
export const score=(e?:Eval)=>!e?'—':e.mate!==undefined?(e.mate>0?'+':'−')+'M'+Math.abs(e.mate):(e.cp>=0?'+':'−')+Math.abs(e.cp/100).toFixed(1).replace('.',',');
const clockText=(t?:string)=>{if(!t)return '—';const a=t.split(':').map(Number),n=a.length===3?a[0]*3600+a[1]*60+a[2]:a[0]*60+(a[1]||0);return Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')};
function Player({game,side,index}:{game:Game;side:'w'|'b';index:number}){
 const name=side==='w'?game.white:game.black,elo=side==='w'?game.whiteElo:game.blackElo;let t:string|undefined;for(let i=index;i>0;i--)if(game.plies[i-1]?.color===side&&game.clocks?.[i]){t=game.clocks[i];break}
 // Sans pendules dans le PGN, aucun temps n’est affiché : le temps de départ passerait pour une mesure.
 const init=Object.keys(game.clocks??{}).length?initialSeconds(game.clock):undefined;t??=init===undefined?undefined:Math.floor(init/60)+':'+String(init%60).padStart(2,'0');
 return <div className="player"><i className={'pc big '+side}/><strong>{name}</strong>{elo&&<span>{elo}</span>}{t&&<time><Clock size={15}/>{clockText(t)}</time>}</div>;
}
function EvalGraph({game,index,select,moments}:{game:Game;index:number;select:(i:number)=>void;moments:Moment[]}){
 const n=game.plies.length,[at,setAt]=useState<number|null>(null),y=(cp:number)=>50-46*Math.tanh(cp/420),x=(i:number)=>i*600/Math.max(1,n),v=[game.plies[0]?.pre,...game.plies.map(p=>p.post)],pts=v.map((e,i)=>x(i)+','+y(graphCp(e))).join(' ');
 const pos=(e:React.PointerEvent|React.MouseEvent)=>{const r=e.currentTarget.getBoundingClientRect();return Math.max(0,Math.min(n,Math.round((e.clientX-r.left)/r.width*n)))},cuts=game.plies.flatMap((p,i)=>i&&p.phase!==game.plies[i-1].phase?[i]:[]),p=at?game.plies[at-1]:undefined;
 return <div className="eval-graph"><svg viewBox="0 0 600 100" preserveAspectRatio="none" role="img" aria-label="Évaluation au fil de la partie" onPointerMove={e=>setAt(pos(e))} onPointerLeave={()=>setAt(null)} onClick={e=>select(pos(e))}>
  <rect className="black-area" width="600" height="100"/><polygon className="white-area" points={`0,100 ${pts} 600,100`}/><line className="mid" x2="600" y1="50" y2="50"/>{cuts.map(c=><line key={c} className="phase" x1={x(c)} x2={x(c)} y2="100"/>)}{at!==null&&<line className="hover" x1={x(at)} x2={x(at)} y2="100"/>}<line className="now" x1={x(index)} x2={x(index)} y2="100"/></svg>
  {moments.map(m=><button key={m.index} className="moment-dot" aria-label={m.number+' '+m.san+' '+phrases[m.category]} style={{left:x(m.index+1)/6+'%',top:y(graphCp(game.plies[m.index].post))+'%',background:colors[m.category]}} onClick={()=>select(m.index+1)}/>)}
  {p&&<div className="tip" style={{left:Math.max(14,Math.min(86,x(at!)/6))+'%',top:0}}><strong>{moveNumber(game,at!-1)} {p.san}</strong><span>{score(p.post)}{game.analyzed?' · '+p.category:''}</span></div>}</div>;
}
/** Évalue à la demande la position explorée, avec un seul moteur gardé ouvert. */
function useLive(fen:string,on:boolean){
 const {settings}=useApp(),[r,setR]=useState<{fen:string;e:Eval}|null>(null),eng=useRef<Engine|null>(null),want=useRef(fen),busy=useRef(false);want.current=fen;
 useEffect(()=>{if(!on){eng.current?.close();eng.current=null;setR(null);return}let dead=false;
  const pump=async()=>{if(busy.current)return;busy.current=true;try{if(!eng.current){const e=new Engine({...settings,mode:'depth',depth:16,threads:1});await e.init();if(dead){e.close();return}eng.current=e}for(let f='';!dead&&f!==want.current;){f=want.current;const e=await eng.current.evaluate(f);if(!dead&&f===want.current)setR({fen:f,e})}}catch{eng.current?.close();eng.current=null}finally{busy.current=false}};
  void pump();return()=>{dead=true}},[fen,on]);
 useEffect(()=>()=>{eng.current?.close();eng.current=null},[]);return on&&r?.fen===fen?r.e:undefined;
}
/** Variante du moteur : la ligne entière est conservée ; seuls les premiers coups sont montrés avant de développer. */
export function Variation({fen,pv,show}:{fen:string;pv:string[];show:(pv:string[])=>void}){
 const [open,setOpen]=useState(false),sans=useMemo(()=>sanLine(fen,pv,pv.length).split(' ').filter(Boolean),[fen,pv]),n=open?sans.length:Math.min(8,sans.length);
 return <div className="pv">{sans.slice(0,n).map((s,i)=><button key={i} title="Voir cette position" onClick={()=>show(pv.slice(0,i+1))}>{s}</button>)}{sans.length>8&&<button className="link-btn" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Réduire':`Toute la variante (${sans.length} demi-coups)`}</button>}</div>;
}
export function ReviewPage({id,at,drill:startDrill}:{id:string;at?:number;drill?:boolean}){
 const {settings,player,say,refresh,go,batchState}=useApp();const [game,setGame]=useState<Game|null>(null),[missing,setMissing]=useState(''),[index,setIndex]=useState(0),[tab,setTab]=useState<'bilan'|'coups'>('bilan'),[who,setWho]=useState<'all'|'w'|'b'>('all');
 const [flipped,setFlipped]=useState(false),[before,setBefore]=useState(false),[line,setLine]=useState<string[]>([]),[live,setLive]=useState(false),[playing,setPlaying]=useState(false),[progress,setProgress]=useState<number|null>(null),[promo,setPromo]=useState<{a:Square;b:Square}|null>(null),[drill,setDrill]=useState<{i:number;state:'cherche'|'trouvé'|'solution';tries:number}|null>(null);
 const control=useRef<AbortController|null>(null),list=useRef<HTMLDivElement>(null),cfg=useRef(settings);cfg.current=settings;
 const sideOf=(g:Game)=>{const n=player.toLowerCase();return n&&g.white.toLowerCase()===n?'w' as const:n&&g.black.toLowerCase()===n?'b' as const:g.side};
 useEffect(()=>{let ok=true;setGame(null);setMissing('');control.current?.abort();storage.open(id).then(g=>{if(!ok)return;if(!g){setMissing('Elle a peut-être été supprimée.');return}const s=sideOf(g),ready={...g,side:s};setGame(ready);setFlipped(s==='b');setBefore(false);setLine([]);setLive(false);setPlaying(false);setWho('all');
   if(startDrill&&at!==undefined&&g.analyzed){setIndex(at+1);setBefore(true);setTab('coups');setDrill({i:at,state:'cherche',tries:0})}else{setDrill(null);setIndex(at===undefined?0:at+1);setTab(at===undefined?'bilan':'coups')}}).catch(e=>{if(ok)setMissing(frenchError(e))});return()=>{ok=false;control.current?.abort()}},[id,at,startDrill]);
 const report=useMemo(()=>game?.analyzed?buildReport(game):null,[game]);
 const n=game?.plies.length??0;
 const select=(i:number,quiet=false)=>{if(!game)return;const k=Math.max(0,Math.min(n,i));setDrill(null);setBefore(false);setLine([]);setLive(false);if(k!==index&&k>0&&!quiet){const m=game.plies[k-1];sound(cfg.current,moveSound(m.san));const l=game.analyzed&&k>index?labelSound(m.category):undefined;if(l)sound(cfg.current,l,.16)}setIndex(k);if(k)setTab('coups')};
 useEffect(()=>{if(!playing)return;const t=setTimeout(()=>{if(index>=n)setPlaying(false);else select(index+1)},950);return()=>clearTimeout(t)},[playing,index,n]);
 useEffect(()=>{const k=(e:KeyboardEvent)=>{if(promo||document.querySelector('.modal-back')||/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName))return;const m:Record<string,number>={ArrowRight:index+1,ArrowLeft:index-1,Home:0,End:n};if(e.key in m){e.preventDefault();setPlaying(false);select(m[e.key])}else if(e.key==='f')setFlipped(x=>!x)};window.addEventListener('keydown',k);return()=>window.removeEventListener('keydown',k)},[index,n,promo,game]);
 useEffect(()=>{const b=list.current,c=b?.querySelector('.current');if(!b||!c)return;const x=c.getBoundingClientRect(),y=b.getBoundingClientRect();if(x.top<y.top+24||x.bottom>y.bottom-24)b.scrollTop+=x.top-y.top-y.height/2},[index,tab,who,game]);
 const p=index&&game?game.plies[index-1]:undefined,fen=line.at(-1)||(before?p?.before:p?.fen)||game?.initial||new Chess().fen(),free=useLive(fen,live&&line.length>0);
 if(missing)return <Card title="Cette partie ne peut pas être ouverte"><p>{missing}</p><button className="btn" onClick={()=>go('parties')}>Voir les parties</button></Card>;
 if(!game)return <div className="loading"><LoaderCircle className="spin"/> Ouverture de la partie…</div>;
 const run=async()=>{if(control.current)return;if(batchState.running){say('Mets d’abord l’analyse par lots en pause.');return}const c=control.current=new AbortController();setProgress(0);setIndex(0);setTab('bilan');setDrill(null);
  try{const r=await analyze(game,settings,k=>setProgress(k),c.signal);if(!await storage.saveAnalyzed(r)){say('Cette partie a été supprimée pendant l’analyse.');return}if(!c.signal.aborted)setGame(g=>g&&g.id===r.id?{...r,favorite:g.favorite}:g);sound(cfg.current,'Fin du bilan');await refresh()}catch(e){if(!c.signal.aborted)say(frenchError(e))}finally{control.current=null;setProgress(null)}};
 const current=line.length?free:before?p?.pre:p?.post??game.plies[0]?.pre,side=game.side,name=(s:'w'|'b')=>s==='w'?game.white:game.black,opening=openingOf(game);
 const play=(a:Square,b:Square,prom?:string)=>{setPlaying(false);const c=new Chess(fen);if(!prom&&c.get(a)?.type==='p'&&/[18]$/.test(b)&&c.moves({square:a,verbose:true}).some(m=>m.to===b)){setPromo({a,b});return}setPromo(null);
  let m;try{m=c.move({from:a,to:b,promotion:prom})}catch{sound(cfg.current,'Coup illégal');return}const u=a+b+(m.promotion??'');sound(cfg.current,moveSound(m.san));
  if(drill&&drill.state==='cherche'){const t=game.plies[drill.i],second=t.pre?.candidates?.find(x=>x.move!==t.best),ok=u===t.best||!!second&&u===second.move&&humanPoints(t.pre!,t.color)-humanPoints(second,t.color)<=.02;if(!ok){setDrill({...drill,tries:drill.tries+1});sound(cfg.current,'Erreur',.15);return}setDrill({...drill,state:'trouvé'});sound(cfg.current,'Superbe',.15)}
  setLine(l=>[...l,c.fen()]);if(!drill)setLive(true)};
 const show=(pv:string[])=>{const c=new Chess(p?.before||game.initial),out:string[]=[];for(const u of pv){try{c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});out.push(c.fen())}catch{break}}if(out.length){setBefore(false);setLine(out)}};
 const counts=categoryCounts(game.plies),jump=(c:Category,s:'w'|'b')=>{const all=game.plies.flatMap((m,i)=>m.color===s&&m.category===c?[i]:[]);if(all.length)select((all.find(i=>i>=index)??all[0])+1)};
 const nextKey=()=>{const i=game.plies.findIndex((m,k)=>k>=index&&keyCategories.includes(m.category));if(i<0)say('Plus de moment clé après ce coup.');else select(i+1)};
 const ev=humanPoints(current??{cp:0},'w'),bar=current?.mate!==undefined?(current.mate>0?100:0):Math.max(3,Math.min(97,ev*100+((current?.cp??0)/60)));
 const err=p&&game.analyzed&&isError(p.category)?errorTag(p):undefined;
 const coach=drill?drill.state==='cherche'?<><b>À toi de jouer.</b> Trouve un meilleur coup que {game.plies[drill.i].san}. {drill.tries>0&&`Ce n’est pas ça (${plural(drill.tries,'essai')}).`}</>:drill.state==='trouvé'?<><b>Bien vu !</b> C’est le coup qu’il fallait trouver{drill.tries?` après ${plural(drill.tries,'essai')}`:''}.</>:<><b>La solution était {game.plies[drill.i].bestSan}.</b> {err&&tagText[err](game.plies[drill.i].reply??'',game.plies[drill.i].bestSan??'')}</>
  :line.length?<><b>Position explorée.</b> {live?free?`Évaluation : ${score(free)}.${free.pv[0]?' Meilleure suite : '+sanLine(fen,free.pv,4)+'.':''}`:'Stockfish réfléchit…':'Joue un coup pour l’évaluer.'}</>
  :!game.analyzed?'Lance l’analyse pour obtenir le bilan de cette partie.':tab==='bilan'||!p?report!.headline:err?<>{tagText[err](p.reply??'',p.bestSan??'')} {p.bestSan&&!/Un mat forcé|gagner|plus solide/.test(tagText[err]('x',p.bestSan))&&`Le meilleur coup était ${p.bestSan}.`}</>:p.explanation;
 const timing=gameTiming(game),phases:GamePhase[]=['Ouverture','Milieu de partie','Finale'],elo=(s:'w'|'b')=>gamePerformanceElo(game,s);
 const top=flipped?'w':'b',bottom=flipped?'b':'w';
 return <div className="review"><div className="board-col">
  <Player game={game} side={top} index={index}/><div className="board-row"><div className={'evalbar'+(flipped?' flip':'')} aria-label={'Évaluation '+score(current)}><i style={{height:(current?bar:50)+'%'}}/><span className={bar>=50?'on-white':'on-black'}>{score(current)}</span></div>
  <ReviewBoard key={fen} fen={fen} flipped={flipped} onMove={play} highlight={!before&&!line.length&&p?[p.from,p.to]:undefined} category={game.analyzed&&!drill&&!line.length?p?.category:undefined} arrow={drill?.state==='cherche'?undefined:line.length?free?.pv[0]:before?p?.best:p?.post?.pv[0]} theme={settings.theme} light={settings.lightSquare} dark={settings.darkSquare}/></div>
  <Player game={game} side={bottom} index={index}/>
  <div className="nav-bar"><button className="icon-btn" aria-label="Début" onClick={()=>{setPlaying(false);select(0)}}><ChevronsLeft/></button><button className="icon-btn" aria-label="Coup précédent" onClick={()=>{setPlaying(false);select(index-1)}}><ChevronLeft/></button><button className="icon-btn" aria-label={playing?'Pause':'Lecture automatique'} onClick={()=>{if(index===n)select(0);setPlaying(!playing)}}>{playing?<Pause/>:<Play/>}</button><button className="icon-btn" aria-label="Coup suivant" onClick={()=>{setPlaying(false);select(index+1)}}><ChevronRight/></button><button className="icon-btn" aria-label="Fin" onClick={()=>{setPlaying(false);select(n)}}><ChevronsRight/></button><span className="grow"/>
   {(line.length>0||drill)&&<button className="btn small" onClick={()=>{setLine([]);setBefore(false);setDrill(null);setLive(false)}}><ArrowLeft size={15}/> Revenir à la partie</button>}
   <button className="icon-btn" aria-label="Retourner l’échiquier" title="Retourner l’échiquier (F)" onClick={()=>setFlipped(!flipped)}><FlipVertical2/></button><button className="icon-btn" aria-label="Copier la position FEN" title="Copier la position FEN" onClick={()=>void window.chessDesktop?.copy(fen).then(()=>say('Position FEN copiée.')).catch(e=>say(frenchError(e)))}><Copy/></button><button className="icon-btn" aria-label={game.favorite?'Retirer des favoris':'Ajouter aux favoris'} aria-pressed={!!game.favorite} onClick={()=>{const favorite=!game.favorite;setGame({...game,favorite});void storage.update({id:game.id,favorite}).then(refresh)}}><Heart fill={game.favorite?'currentColor':'none'}/></button></div></div>
 <aside className="side-col"><div className="side-scroll">
  <div className="coach"><CoachAvatar/><div className="speech">{p&&game.analyzed&&!drill&&!line.length&&tab==='coups'&&<header><Mark category={p.category} size={26}/><strong>{p.san} {phrases[p.category]}</strong><b>{score(p.post)}</b></header>}<div>{coach}</div></div></div>
  {drill&&drill.state==='cherche'&&<div className="row drill-row"><button className="btn" onClick={()=>setDrill({...drill,state:'solution'})}><Lightbulb size={16}/> Voir la solution</button></div>}
  {game.warning&&<p className="notice-inline">{game.warning} Le mat a été retenu.</p>}
  {progress!==null?<Card title="Analyse en cours"><p>{progress} coups sur {n}, profondeur {settings.depth}.</p><Progress value={progress/n} label="Analyse de la partie"/><button className="btn" onClick={()=>control.current?.abort()}>Arrêter</button></Card>
  :!game.analyzed?<Card title={outcomeText(game,side)}><p>{Math.ceil(n/2)} coups{opening.name?' · '+opening.name:''}{game.date?' · '+dateText(game.date):''}</p><button className="btn primary big" onClick={()=>void run()}><Cpu size={19}/> Analyser la partie</button></Card>
  :drill?.state==='cherche'?<p className="muted">Déplace une pièce sur l’échiquier. Les coups et les variantes réapparaîtront ensuite.</p>
  :<><Segmented label="Vue" value={tab} options={[{value:'bilan',label:'Bilan'},{value:'coups',label:'Coups'}]} onChange={v=>{if(v==='coups'&&!index)select(1);else setTab(v)}}/>
  {tab==='bilan'?<><EvalGraph game={game} index={index} select={select} moments={report!.moments}/><p className="facts">{report!.facts.map(f=>/^\d{4}/.test(f)?dateText(f):f).join(' · ')}</p>
   <button className="btn primary big" onClick={()=>select(1)}><Play size={18} fill="currentColor"/> Voir les coups un par un</button>
   <table className="duel"><thead><tr><th/>{(['w','b'] as const).map(s=><th key={s}><i className={'pc '+s}/>{name(s)}{s===side?' (toi)':''}</th>)}</tr></thead><tbody>
    <tr className="hero"><th>Précision</th>{(['w','b'] as const).map(s=><td key={s}>{accuracyOrNull(game.plies,s)??'—'}</td>)}</tr>
        {phases.map(f=><tr key={f}><th>{f}</th>{(['w','b'] as const).map(s=><td key={s}>{phaseAccuracy(game.plies,s,f)??'—'}</td>)}</tr>)}
    <tr className="sep"><th colSpan={3}>Qualité des coups</th></tr>
    {categoriesFor(game.plies).map(c=><tr key={c} className="cat"><th><Mark category={c} size={20}/>{c}</th>{(['w','b'] as const).map(s=>{const k=counts[c]?.[s]??0;return <td key={s}>{k?<button title={'Voir : '+c+', '+name(s)} onClick={()=>jump(c,s)}>{k}</button>:<span className="muted">0</span>}</td>})}</tr>)}</tbody></table>
 <section className="block"><h3>Niveaux</h3><table className="duel levels"><tbody><tr><th>Niveau du compte<small>Elo inscrit dans le PGN</small></th>{(['w','b'] as const).map(s=><td key={s}>{(s==='w'?game.whiteElo:game.blackElo)??'Inconnu'}</td>)}</tr><tr><th>Estimation ChessReview<small>Non officielle, d’après 1 partie</small></th>{(['w','b'] as const).map(s=>{const e=elo(s);return <td key={s}>{e?<>≈ {e.elo}{!e.fromAccount&&<small>sans Elo de compte</small>}</>:'Trop peu de coups'}</td>})}</tr><tr><th>Game Rating Chess.com<small>Absent des fichiers PGN</small></th><td colSpan={2}>Non fourni</td></tr></tbody></table><p className="fine">Échantillon insuffisant : une seule partie ne permet pas de mesurer un niveau.</p></section>
   <section className="block"><h3>Temps</h3><dl className="tech"><dt>Cadence prévue</dt><dd>{timing.cadence??'Inconnue'}</dd><dt>Durée réelle</dt><dd>{timing.real===null?<>Inconnue. {timing.why}</>:<>{durationText(timing.real)} jusqu’au dernier coup</>}</dd>{timing.sides&&(['w','b'] as const).map(s=><React.Fragment key={s}><dt>{name(s)}</dt><dd>{durationText(timing.sides![s].used)} utilisées sur {durationText(timing.sides![s].available)} disponibles, {durationText(timing.sides![s].left)} restantes</dd></React.Fragment>)}</dl></section>
   {report!.moments.length>0&&<section className="block"><h3>Moments clés</h3><ul className="moments">{report!.moments.map(m=><li key={m.index}><button onClick={()=>select(m.index+1)}><Mark category={m.category} size={22}/><span><strong>{m.number} {m.san}</strong><small>{m.why}</small></span></button></li>)}</ul></section>}
   {(report!.strengths.length>0||report!.weaknesses.length>0)&&<section className="block two">{report!.strengths.length>0&&<div><h3>Points forts</h3><ul>{report!.strengths.map(x=><li key={x.text}><strong>{x.text}</strong><small>{x.detail}</small></li>)}</ul></div>}{report!.weaknesses.length>0&&<div><h3>À travailler</h3><ul>{report!.weaknesses.map(x=><li key={x.text}><strong>{x.text}</strong><small>{x.detail}</small></li>)}</ul></div>}</section>}
   {report!.training.length>0&&<section className="block"><h3>Rejouer tes erreurs</h3><div className="row wrap">{report!.training.map(m=><button key={m.index} className="chip" onClick={()=>{setIndex(m.index+1);setBefore(true);setLine([]);setDrill({i:m.index,state:'cherche',tries:0})}}><Target size={14}/>{m.number} {m.san}</button>)}</div></section>}
   <p className="fine">Analyse Stockfish 19, profondeur {game.analysis?.depth||'inconnue'}. <button className="link-btn" onClick={()=>void run()}>Réanalyser à profondeur {settings.depth}</button></p></>
  :<><div className="row tools"><button className="btn small" aria-pressed={before} onClick={()=>{setLine([]);setBefore(!before)}}><Lightbulb size={16}/> Meilleur coup</button><button className="btn small" onClick={nextKey}><Target size={16}/> Moment clé</button></div>
   {p?.pre&&p.pre.pv.length>0&&<Variation key={game.id+index} fen={p.before} pv={p.pre.pv} show={show}/>}
   <Segmented label="Coups affichés" value={who} options={[{value:'all',label:'Tous'},...(['w','b'] as const).map(s=>({value:s,label:s===side?'Mes coups':name(s)}))]} onChange={setWho}/>
   <div className="moves" ref={list}>{who==='all'?notationRows(game).map(({number,cells})=><div className="mrow" key={number}><span>{number}.</span>{cells.map(k=>{const m=game.plies[k];return m?<button key={k} className={index===k+1?'current':''} title={m.category} onClick={()=>{setPlaying(false);select(k+1)}}><Mark category={m.category} size={18}/>{m.san}</button>:<span key={k}/>})}</div>):game.plies.map((m,k)=>m.color===who&&<button key={k} className={'mline'+(index===k+1?' current':'')} onClick={()=>{setPlaying(false);select(k+1)}}><span>{moveNumber(game,k)}</span><Mark category={m.category} size={20}/><strong>{m.san}</strong><em>{m.category}</em></button>)}</div>
   <EvalGraph game={game} index={index} select={select} moments={report!.moments}/>
   {p&&<details className="data"><summary>Détails techniques</summary><dl className="tech"><dt>Avant</dt><dd>{score(p.pre)}</dd><dt>Après</dt><dd>{score(p.post)}</dd><dt>Perte</dt><dd>{p.lossCp===undefined?'mat en jeu':(p.lossCp/100).toFixed(2).replace('.',',')+' pion'}</dd><dt>Points attendus perdus</dt><dd>{(labelLoss(p)*100).toFixed(1).replace('.',',')} sur 100</dd><dt>Profondeur</dt><dd>{p.pre?.depth||'—'} puis {p.post?.depth||'—'}</dd><dt>Règle</dt><dd>{p.classificationBasis}</dd></dl></details>}</>}</>}
 </div></aside>
 {promo&&<Modal title="Choisir la pièce" onClose={()=>setPromo(null)}><div className="row wrap">{([['q','Dame'],['r','Tour'],['b','Fou'],['n','Cavalier']] as const).map(([v,t])=><button className="btn" key={v} onClick={()=>play(promo.a,promo.b,v)}>{t}</button>)}</div></Modal>}</div>;
}
