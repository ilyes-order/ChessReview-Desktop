import {lang,t,trMessage} from './i18n';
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
const pages:{id:Page;label:string;icon:typeof House}[]=[{id:'accueil',label:t('Accueil','Home'),icon:House},{id:'parties',label:t('Parties','Games'),icon:LayoutList},{id:'bilan',label:t('Bilan','Insights'),icon:ChartColumn},{id:'entrainement',label:t('Entraînement','Training'),icon:Dumbbell},{id:'parametres',label:t('Paramètres','Settings'),icon:Gear}];
class Guard extends React.Component<{children:React.ReactNode},{error?:Error}>{state:{error?:Error}={};static getDerivedStateFromError(error:Error){return {error}}render(){return this.state.error?<div className="empty"><h2>{t('Cet écran a rencontré un problème','This screen ran into a problem')}</h2><p>{frenchError(this.state.error)}</p><button className="btn primary" onClick={()=>this.setState({error:undefined})}>{t('Réessayer','Try again')}</button></div>:this.props.children}}
function ImportDialog({onClose,done}:{onClose:()=>void;done:(p:ImportProgress)=>void}){
 const [text,setText]=useState(''),[side,setSide]=useState<'w'|'b'>('w'),[p,setP]=useState<ImportProgress|null>(null),[error,setError]=useState(''),[over,setOver]=useState(false),[end,setEnd]=useState(false);
 const go=async(files:{name:string;text:string}[])=>{if(!files.some(f=>f.text.trim())){setError(t('Colle un PGN ou choisis un fichier.','Paste a PGN or choose a file.'));return}setError('');setP({file:files[0].name,seen:0,total:0,added:0,duplicates:0,issues:[]});try{const r=await importTexts(files,side,setP);setP({...r});setEnd(true);done(r)}catch(e){setP(null);setError(frenchError(e))}};
 const busy=!!p&&!end;
 return <Modal title={t('Importer des parties','Import games')} onClose={()=>{if(!busy)onClose()}}>{!p?<><button className={'drop'+(over?' over':'')} onDragOver={e=>{e.preventDefault();setOver(true)}} onDragLeave={()=>setOver(false)} onDrop={e=>{e.preventDefault();setOver(false);void Promise.all([...e.dataTransfer.files].map(async f=>({name:f.name,bytes:new Uint8Array(await f.arrayBuffer())}))).then(f=>{if(f.length)void go(readFiles(f))})}} onClick={()=>void unwrap(window.chessDesktop!.openPgn()).then(f=>{if(f.length)void go(readFiles(f))}).catch(e=>setError(frenchError(e)))}><FileUp size={26}/><strong>{t('Choisir des fichiers PGN','Choose PGN files')}</strong><span>{t('ou les déposer ici. Un fichier peut contenir des milliers de parties.','or drop them here. A file can contain thousands of games.')}</span></button>
   <label className="field"><span>{t('Ou coller un PGN','Or paste a PGN')}</span><textarea rows={6} value={text} onChange={e=>setText(e.target.value)} placeholder="1. e4 e5 2. Nf3 …"/></label><label className="field"><span>{t('Ta couleur','Your colour')}<small>{t('Utilisée seulement si ton pseudo n’est pas dans la partie.','Only used if your username is not in the game.')}</small></span><select value={side} onChange={e=>setSide(e.target.value as 'w'|'b')}><option value="w">{t('Blancs','White')}</option><option value="b">{t('Noirs','Black')}</option></select></label>{error&&<p className="bad">{error}</p>}<div className="row end"><button className="btn primary" onClick={()=>void go([{name:t('PGN collé','Pasted PGN'),text}])}><ClipboardPaste size={17}/>{t(' Importer le texte',' Import the text')}</button></div></>
  :<><p>{end?t('Import terminé.','Import complete.'):t(`Lecture de ${p.file}…`,`Reading ${p.file}…`)}</p><Progress value={p.total?p.seen/p.total:0} label="Import"/><dl className="tech"><dt>{t('Parties lues','Games read')}</dt><dd>{int(p.seen)}{p.total?t(' sur ',' of ')+int(p.total):''}</dd><dt>{t('Ajoutées','Added')}</dt><dd>{int(p.added)}</dd><dt>{t('Déjà présentes','Already present')}</dt><dd>{int(p.duplicates)}</dd><dt>{t('Illisibles','Unreadable')}</dt><dd>{int(p.issues.length)}</dd></dl>{p.issues.length>0&&<details className="data"><summary>{t('Voir les parties illisibles','Show the unreadable games')}</summary><ul className="issues">{p.issues.slice(0,200).map((i,k)=><li key={k}><strong>{trMessage(i.label)}</strong> {trMessage(i.message)}</li>)}</ul></details>}{end&&<div className="row end"><button className="btn primary" onClick={onClose}>{t('Terminé','Done')}</button></div>}</>}</Modal>;
}
function App(){
 const [ready,setReady]=useState(false),[fatal,setFatal]=useState<{problem:Problem;dir:string}|null>(null),[settings,setSettings]=useState<Settings>(defaults),[counts,setCounts]=useState<Counts>(empty),[guess,setGuess]=useState(''),[page,setPage]=useState<Page>('accueil'),[game,setGame]=useState<{id:string;at?:number;drill?:boolean}|null>(null),[revision,setRevision]=useState(0),[toast,setToast]=useState(''),[importing,setImporting]=useState(false),[upgrade,setUpgrade]=useState(0);
 const batch=useRef<Batch>(null as unknown as Batch);batch.current??=new Batch(storage);const [batchState,setBatch]=useState(batch.current.state),cfg=useRef(settings);cfg.current=settings;const main=useRef<HTMLElement>(null);
 const say=useCallback((s:string)=>setToast(s),[]);
 const refresh=useCallback(async()=>{const [c,p]=await Promise.all([storage.counts(),storage.players()]);setCounts(c);setGuess(p[0]&&p[0].n>=2&&p[0].n>(p[1]?.n??0)?p[0].name:'');setRevision(r=>r+1)},[]);
 useEffect(()=>{let gone=false;void(async()=>{
  const st=await library.status().catch(e=>({ok:false,dir:'',problem:{code:'INATTENDUE',message:frenchError(e),detail:''}}));if(!st.ok){setFatal({problem:st.problem!,dir:st.dir});return}
  // La bibliothèque est ouverte : aucune étape suivante ne doit pouvoir empêcher l’affichage.
  let note='';try{const m=await storage.init();if(m?.blocked)note=t('L’ancienne bibliothèque est inaccessible pour le moment. Elle sera relue au prochain lancement.','The old library is not accessible for now. It will be read again at the next start.');else if(m&&m.migrated)note=t(`${plural(m.migrated,'partie')} reprise${m.migrated>1?'s':''} de l’ancienne version${m.merged?`, ${plural(m.merged,'doublon')} fusionné${m.merged>1?'s':''}`:''}${m.isolated?`, ${plural(m.isolated,'élément mis','éléments mis')} de côté`:''}.`,`${plural(m.migrated,'game')} imported from the old version${m.merged?`, ${plural(m.merged,'duplicate')} merged`:''}${m.isolated?`, ${plural(m.isolated,'item')} set aside`:''}.`)}catch(e){note=frenchError(e)}
  try{const p=await storage.prefs();if(p)setSettings({...defaults,...p})}catch{/* réglages par défaut */}
  try{await refresh()}catch(e){note=frenchError(e)}setReady(true);if(note)say(note);
  try{const n=await storage.refreshSummaries(k=>{if(k%10===0)setUpgrade(k)},()=>gone);setUpgrade(0);const bad=await storage.inspect(false,undefined,()=>gone);if((n||bad)&&!gone)await refresh()}catch{setUpgrade(0)}
 })();return()=>{gone=true;batch.current.stop()}},[]);
 useEffect(()=>{let last=0,at=0,timer:ReturnType<typeof setTimeout>|undefined;const off=batch.current.subscribe(s=>{setBatch(s);const n=s.done+s.failed;if(!s.running||n>last&&(n<10||Date.now()-at>15000)){last=n;at=Date.now();clearTimeout(timer);timer=setTimeout(()=>void refresh().catch(()=>{}),s.running?300:0)}});return()=>{off();clearTimeout(timer)}},[]);
 useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(''),5000);return()=>clearTimeout(timer)},[toast]);
 const save=useCallback((s:Settings)=>{setSettings(s);void storage.savePrefs(s).catch(()=>say(t('Les réglages n’ont pas pu être enregistrés.','The settings could not be saved.')))},[]);
 const player=settings.username.trim()||guess,go=(p:Page)=>{setPage(p);if(main.current)main.current.scrollTop=0},openGame=(id:string,at?:number,drill?:boolean)=>{setGame({id,at,drill});go('analyse')};
 const startBatch=()=>void batch.current.start(cfg.current,undefined).then(s=>{if(s.lastError&&!s.done&&!s.failed)say(trMessage(s.lastError));else if(s.done||s.failed)say(plural(s.done,t('partie analysée','game analysed'),t('parties analysées','games analysed'))+(s.failed?', '+plural(s.failed,t('échec','failure')):'')+'.');if(s.done&&!s.failed)sound(cfg.current,'Fin du bilan')}).catch(e=>say(frenchError(e)));
 const state=useMemo(()=>({player,settings,save,counts,refresh,revision,say,go,openGame,openImport:()=>setImporting(true),batch:batch.current,batchState,startBatch}),[player,settings,counts,revision,batchState]);
 if(fatal)return <RecoveryScreen {...fatal}/>;
 if(!ready)return <div className="loading full">{t('Ouverture de ta bibliothèque…','Opening your library…')}</div>;
 const done=batchState.done+batchState.failed;
 return <AppContext.Provider value={state}><div className="shell"><nav className="rail" aria-label={t('Navigation principale','Main navigation')}><div className="brand"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 24V8h6v5h4V8h10v8h-5v8z"/></svg><span>ChessReview</span></div>
   {pages.map(({id,label,icon:I})=><button key={id} aria-current={page===id||id==='parties'&&page==='analyse'?'page':undefined} onClick={()=>go(id)}><I size={20}/><span>{label}</span></button>)}<span className="grow"/>
   {batchState.running&&<button className="rail-batch" onClick={()=>go('parties')} title={t('Voir l’analyse en cours','See the running analysis')}><Progress value={done/Math.max(1,batchState.total)}/><span>{int(done)} / {int(batchState.total)}</span></button>}
   {upgrade>0&&<p className="rail-note" role="status"><span>{t('Mise à jour des bilans : ','Updating reports: ')}{int(upgrade)}</span></p>}
   <button onClick={()=>save({...settings,sound:!settings.sound})}>{settings.sound?<Volume2 size={20}/>:<VolumeX size={20}/>}<span>{settings.sound?t('Sons activés','Sounds on'):t('Sons coupés','Sounds off')}</span></button></nav>
  <main ref={main} className={page==='analyse'?'full':''}><Guard key={page+(game?.id??'')}>{page==='accueil'?<HomePage/>:page==='parties'?<GamesPage/>:page==='bilan'?<InsightsPage/>:page==='entrainement'?<TrainingPage/>:page==='parametres'?<SettingsPage/>:game?<ReviewPage id={game.id} at={game.at} drill={game.drill}/>:<GamesPage/>}</Guard></main></div>
  {importing&&<ImportDialog onClose={()=>setImporting(false)} done={p=>{void refresh().then(()=>{if(p.seen===1&&p.firstId&&!p.issues.length){setImporting(false);openGame(p.firstId);if(p.duplicates)say(t('Cette partie était déjà dans ta bibliothèque.','This game was already in your library.'))}})}}/>}
  {toast&&<div className="toast" role="status">{toast}<button className="icon-btn" aria-label={t('Fermer','Close')} onClick={()=>setToast('')}><X size={16}/></button></div>}</AppContext.Provider>;
}
document.documentElement.lang=lang;window.chessDesktop?.setLang?.(lang);
createRoot(document.getElementById('root')!).render(<App/>);
