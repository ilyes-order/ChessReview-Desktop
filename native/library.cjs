// Cycle de vie de la bibliothèque : ouverture, état de panne, sauvegarde, restauration, récupération.
const fs=require('node:fs');const path=require('node:path');const {coded,describe}=require('./messages.cjs');const B=require('./backup.cjs');
function createLibrary({dir,version,dialog,reveal=()=>{}}){
 let store,chosen,found,busy=false;const stateFile=path.join(dir,'etat-bibliotheque.json');let written='';
 const lastState=()=>{try{return JSON.parse(fs.readFileSync(stateFile,'utf8'))}catch{return null}};
 // Petit témoin : permet de remarquer que la base a disparu, au lieu d'ouvrir une bibliothèque vide sans rien dire.
 const remember=n=>{const s=JSON.stringify({parties:n});if(s!==written)try{fs.writeFileSync(stateFile,s);written=s}catch{/* simple témoin */}};
 function open(allowMissing=false){
  if(store)return store;B.finishSwap(dir);const n=lastState()?.parties??0;
  if(!allowMissing&&n>0&&!fs.existsSync(path.join(dir,B.DB)))throw coded('BASE_ABSENTE',`Le fichier de ta bibliothèque est introuvable. Il contenait ${n} partie${n>1?'s':''} à la dernière ouverture.`);
  store=B.openStore(dir);return store;
 }
 const close=()=>{const s=store;store=undefined;s?.close()};
 const admin={
  status:()=>{try{open();return {ok:true,dir,version,last:store.call('meta','derniereSauvegarde')}}catch(e){return {ok:false,dir,version,problem:describe(e)}}},
  backup:async()=>{open();const d=new Date(),name=`ChessReview-sauvegarde-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}.chessreview`;const file=await dialog.save(name);if(!file)return null;
   const r=await B.backupTo(open(),dir,file,{version});store.call('setMeta',{key:'derniereSauvegarde',value:{date:r.date,file:r.file,games:r.games}});return r},
  choose:async()=>{const file=await dialog.open();if(!file)return null;const report=await B.verify(file);chosen=report.ok?file:undefined;return {...report,file}},
  // La restauration n'accepte que le fichier choisi et vérifié juste avant : l'interface ne peut pas fournir un chemin.
  restore:async()=>{if(!chosen)throw coded('AUCUN_CHOIX','Choisis d’abord une sauvegarde valide.');const {fresh,report,files}=await B.prepareRestore(chosen,dir);close();let kept;try{kept=B.swapIn(dir,fresh,'avant-restauration')}finally{/* rouvert ci-dessous, même en cas d'échec */}B.placeFiles(dir,files);chosen=undefined;open(true);return {...report,kept}},
  recover:async()=>{close();found=await B.recover(dir);return {games:found.games,analyses:found.analyses,lost:found.lost}},
  useRecovered:()=>{if(!found?.fresh||!fs.existsSync(found.fresh))throw coded('AUCUN_CHOIX','Aucune partie récupérée à mettre en place.');close();const kept=B.swapIn(dir,found.fresh,'base-endommagee');found=undefined;open(true);return {kept}},
  fresh:()=>{close();const db=path.join(dir,B.DB);let kept=null;if(fs.existsSync(db)){kept=path.join(dir,'Fichiers-conserves','base-ecartee-'+Date.now());fs.mkdirSync(kept,{recursive:true});for(const s of ['-wal','-shm',''])if(fs.existsSync(db+s))fs.renameSync(db+s,path.join(kept,B.DB+s))}open(true);return {kept}},
  reveal:()=>{reveal(dir);return true},
 };
 return {
  call(action,payload){const r=open().call(action,payload);if(action==='counts')remember(r.total+r.isolated);return r},
  async admin(action){if(!Object.hasOwn(admin,action))throw Error('Action inconnue');if(action!=='status'&&action!=='reveal'){if(busy)throw coded('OCCUPE','Une opération sur la bibliothèque est déjà en cours.');busy=true;try{return await admin[action]()}finally{busy=false}}return admin[action]()},
  close,
 };
}
module.exports={createLibrary};
