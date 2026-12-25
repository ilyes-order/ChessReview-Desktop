import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ChartColumn,ClipboardPaste,Dumbbell,FileUp,House,LayoutList,Settings as Gear,Volume2,VolumeX,X} from 'lucide-react';
import {defaults,type Settings} from './engine';
import {library,storage,type Counts,type Problem} from './storage';
import {frenchError,unwrap} from './errors';
import {RecoveryScreen} from './library-panel';
import {Batch} from './batch';
import {AppContext,type Page} from './app-state';
import {importTexts,readFiles,type ImportProgress} from './importing';
import {sound} from './sound';
import {HomePage} from './home';
import {GamesPage} from './games';
import {ReviewPage} from './review';
import {InsightsPage} from './insights-page';
import {TrainingPage} from './training';
import {SettingsPage} from './settings';
import {Modal,Progress,int,plural} from './ui';
import './theme.css';
const empty:Counts={total:0,'attente':0,'analysée':0,'erreur':0,isolated:0};
const pages:{id:Page;label:string;icon:typeof House}[]=[{id:'accueil',label:'Accueil',icon:House},{id:'parties',label:'Parties',icon:LayoutList},{id:'bilan',label:'Bilan',icon:ChartColumn},{id:'entrainement',label:'Entraînement',icon:Dumbbell},{id:'parametres',label:'Paramètres',icon:Gear}];
class Guard extends React.Component<{children:React.ReactNode},{error?:Error}>{state:{error?:Error}={};static getDerivedStateFromError(error:Error){return {error}}render(){return this.state.error?<div className="empty"><h2>Cet écran a rencontré un problème</h2><p>{frenchError(this.state.error)}</p><button className="btn primary" onClick={()=>this.setState({error:undefined})}>Réessayer</button></div>:this.props.children}}
function ImportDialog({onClose,done}:{onClose:()=>void;done:(p:ImportProgress)=>void}){
 const [text,setText]=useState(''),[side,setSide]=useState<'w'|'b'>('w'),[p,setP]=useState<ImportProgress|null>(null),[error,setError]=useState(''),[over,setOver]=useState(false),[end,setEnd]=useState(false);
 const go=async(files:{name:string;text:string}[])=>{if(!files.some(f=>f.text.trim())){setError('Colle un PGN ou choisis un fichier.');return}setError('');setP({file:files[0].name,seen:0,total:0,added:0,duplicates:0,issues:[]});try{const r=await importTexts(files,side,setP);setP({...r});setEnd(true);done(r)}catch(e){setP(null);setError(frenchError(e))}};
 const busy=!!p&&!end;
 return <Modal title="Importer des parties" onClose={()=>{if(!busy)onClose()}}>{!p?<><button className={'drop'+(over?' over':'')} onDragOver={e=>{e.preventDefault();setOver(true)}} onDragLeave={()=>setOver(false)} onDrop={e=>{e.preventDefault();setOver(false);void Promise.all([...e.dataTransfer.files].map(async f=>({name:f.name,bytes:new Uint8Array(await f.arrayBuffer())}))).then(f=>{if(f.length)void go(readFiles(f))})}} onClick={()=>void unwrap(window.chessDesktop!.openPgn()).then(f=>{if(f.length)void go(readFiles(f))}).catch(e=>setError(frenchError(e)))}><FileUp size={26}/><strong>Choisir des fichiers PGN</strong><span>ou les déposer ici. Un fichier peut contenir des milliers de parties.</span></button>
   <label className="field"><span>Ou coller un PGN</span><textarea rows={6} value={text} onChange={e=>setText(e.target.value)} placeholder="1. e4 e5 2. Nf3 …"/></label><label className="field"><span>Ta couleur<small>Utilisée seulement si ton pseudo n’est pas dans la partie.</small></span><select value={side} onChange={e=>setSide(e.target.value as 'w'|'b')}><option value="w">Blancs</option><option value="b">Noirs</option></select></label>{error&&<p className="bad">{error}</p>}<div className="row end"><button className="btn primary" onClick={()=>void go([{name:'PGN collé',text}])}><ClipboardPaste size={17}/> Importer le texte</button></div></>
  :<><p>{end?'Import terminé.':`Lecture de ${p.file}…`}</p><Progress value={p.total?p.seen/p.total:0} label="Import"/><dl className="tech"><dt>Parties lues</dt><dd>{int(p.seen)}{p.total?' sur '+int(p.total):''}</dd><dt>Ajoutées</dt><dd>{int(p.added)}</dd><dt>Déjà présentes</dt><dd>{int(p.duplicates)}</dd><dt>Illisibles</dt><dd>{int(p.issues.length)}</dd></dl>{p.issues.length>0&&<details className="data"><summary>Voir les parties illisibles</summary><ul className="issues">{p.issues.slice(0,200).map((i,k)=><li key={k}><strong>{i.label}</strong> {i.message}</li>)}</ul></details>}{end&&<div className="row end"><button className="btn primary" onClick={onClose}>Terminé</button></div>}</>}</Modal>;
}
function App(){
 const [ready,setReady]=useState(false),[fatal,setFatal]=useState<{problem:Problem;dir:string}|null>(null),[settings,setSettings]=useState<Settings>(defaults),[counts,setCounts]=useState<Counts>(empty),[guess,setGuess]=useState(''),[page,setPage]=useState<Page>('accueil'),[game,setGame]=useState<{id:string;at?:number;drill?:boolean}|null>(null),[revision,setRevision]=useState(0),[toast,setToast]=useState(''),[importing,setImporting]=useState(false),[upgrade,setUpgrade]=useState(0);
 const batch=useRef<Batch>(null as unknown as Batch);batch.current??=new Batch(storage);const [batchState,setBatch]=useState(batch.current.state),cfg=useRef(settings);cfg.current=settings;const main=useRef<HTMLElement>(null);
 const say=useCallback((s:string)=>setToast(s),[]);
 const refresh=useCallback(async()=>{const [c,p]=await Promise.all([storage.counts(),storage.players()]);setCounts(c);setGuess(p[0]&&p[0].n>=2&&p[0].n>(p[1]?.n??0)?p[0].name:'');setRevision(r=>r+1)},[]);
 useEffect(()=>{let gone=false;void(async()=>{
  const st=await library.status().catch(e=>({ok:false,dir:'',problem:{code:'INATTENDUE',message:frenchError(e),detail:''}}));if(!st.ok){setFatal({problem:st.problem!,dir:st.dir});return}
  // La bibliothèque est ouverte : aucune étape suivante ne doit pouvoir empêcher l’affichage.
  let note='';try{const m=await storage.init();if(m?.blocked)note='L’ancienne bibliothèque est inaccessible pour le moment. Elle sera relue au prochain lancement.';else if(m&&m.migrated)note=`${plural(m.migrated,'partie')} reprise${m.migrated>1?'s':''} de l’ancienne version${m.merged?`, ${plural(m.merged,'doublon')} fusionné${m.merged>1?'s':''}`:''}${m.isolated?`, ${plural(m.isolated,'élément mis','éléments mis')} de côté`:''}.`}catch(e){note=frenchError(e)}
  try{const p=await storage.prefs();if(p)setSettings({...defaults,...p})}catch{/* réglages par défaut */}
  try{await refresh()}catch(e){note=frenchError(e)}setReady(true);if(note)say(note);
  try{const n=await storage.refreshSummaries(k=>{if(k%10===0)setUpgrade(k)},()=>gone);setUpgrade(0);const bad=await storage.inspect(false,undefined,()=>gone);if((n||bad)&&!gone)await refresh()}catch{setUpgrade(0)}
 })();return()=>{gone=true;batch.current.stop()}},[]);
 useEffect(()=>{let last=0,at=0,timer:ReturnType<typeof setTimeout>|undefined;const off=batch.current.subscribe(s=>{setBatch(s);const n=s.done+s.failed;if(!s.running||n>last&&(n<10||Date.now()-at>15000)){last=n;at=Date.now();clearTimeout(timer);timer=setTimeout(()=>void refresh().catch(()=>{}),s.running?300:0)}});return()=>{off();clearTimeout(timer)}},[]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),5000);return()=>clearTimeout(t)},[toast]);
 const save=useCallback((s:Settings)=>{setSettings(s);void storage.savePrefs(s).catch(()=>say('Les réglages n’ont pas pu être enregistrés.'))},[]);
 const player=settings.username.trim()||guess,go=(p:Page)=>{setPage(p);if(main.current)main.current.scrollTop=0},openGame=(id:string,at?:number,drill?:boolean)=>{setGame({id,at,drill});go('analyse')};
 const startBatch=()=>void batch.current.start(cfg.current,undefined).then(s=>{if(s.lastError&&!s.done&&!s.failed)say(s.lastError);else if(s.done||s.failed)say(`${plural(s.done,'partie analysée','parties analysées')}${s.failed?`, ${plural(s.failed,'échec')}`:''}.`);if(s.done&&!s.failed)sound(cfg.current,'Fin du bilan')}).catch(e=>say(frenchError(e)));
 const state=useMemo(()=>({player,settings,save,counts,refresh,revision,say,go,openGame,openImport:()=>setImporting(true),batch:batch.current,batchState,startBatch}),[player,settings,counts,revision,batchState]);
 if(fatal)return <RecoveryScreen {...fatal}/>;
 if(!ready)return <div className="loading full">Ouverture de ta bibliothèque…</div>;
 const done=batchState.done+batchState.failed;
 return <AppContext.Provider value={state}><div className="shell"><nav className="rail" aria-label="Navigation principale"><div className="brand"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 24V8h6v5h4V8h10v8h-5v8z"/></svg><span>ChessReview</span></div>
   {pages.map(({id,label,icon:I})=><button key={id} aria-current={page===id||id==='parties'&&page==='analyse'?'page':undefined} onClick={()=>go(id)}><I size={20}/><span>{label}</span></button>)}<span className="grow"/>
   {batchState.running&&<button className="rail-batch" onClick={()=>go('parties')} title="Voir l’analyse en cours"><Progress value={done/Math.max(1,batchState.total)}/><span>{int(done)} / {int(batchState.total)}</span></button>}
   {upgrade>0&&<p className="rail-note" role="status"><span>Mise à jour des bilans : {int(upgrade)}</span></p>}
   <button onClick={()=>save({...settings,sound:!settings.sound})}>{settings.sound?<Volume2 size={20}/>:<VolumeX size={20}/>}<span>{settings.sound?'Sons activés':'Sons coupés'}</span></button></nav>
  <main ref={main} className={page==='analyse'?'full':''}><Guard key={page+(game?.id??'')}>{page==='accueil'?<HomePage/>:page==='parties'?<GamesPage/>:page==='bilan'?<InsightsPage/>:page==='entrainement'?<TrainingPage/>:page==='parametres'?<SettingsPage/>:game?<ReviewPage id={game.id} at={game.at} drill={game.drill}/>:<GamesPage/>}</Guard></main></div>
  {importing&&<ImportDialog onClose={()=>setImporting(false)} done={p=>{void refresh().then(()=>{if(p.seen===1&&p.firstId&&!p.issues.length){setImporting(false);openGame(p.firstId);if(p.duplicates)say('Cette partie était déjà dans ta bibliothèque.')}})}}/>}
  {toast&&<div className="toast" role="status">{toast}<button className="icon-btn" aria-label="Fermer" onClick={()=>setToast('')}><X size={16}/></button></div>}</AppContext.Provider>;
}
createRoot(document.getElementById('root')!).render(<App/>);
