// Sauvegarde, vérification, restauration et récupération. Règle commune : on prépare à côté, on vérifie, puis on renomme. Aucun fichier de l'utilisateur n'est supprimé.
const {DatabaseSync}=require('node:sqlite');const fs=require('node:fs');const path=require('node:path');const zlib=require('node:zlib');const {createHash}=require('node:crypto');
const {coded}=require('./messages.cjs');const {openStore,SCHEMA}=require('./store.cjs');
const APP_ID=0x43525631,DB='chessreview.db',TABLES={games:'id',analyses:'game_id',summaries:'game_id',evals:'key',meta:'key',quarantine:'id'};
const breathe=()=>new Promise(r=>setImmediate(r)),stamp=()=>new Date().toISOString().slice(0,19).replace(/[:T]/g,'-');
const erase=f=>{for(const x of [f,f+'-journal',f+'-wal',f+'-shm'])fs.rmSync(x,{force:true})}; // uniquement nos fichiers temporaires
const flush=f=>{const h=fs.openSync(f,'r+');try{fs.fsyncSync(h)}finally{fs.closeSync(h)}};
async function digest(db){
 const out={};for(const [t,key] of Object.entries(TABLES)){const h=createHash('sha256');let n=0;
  for(const row of db.prepare(`SELECT * FROM ${t} ORDER BY ${key}`).iterate()){for(const v of Object.values(row)){const b=v===null?Buffer.alloc(0):v instanceof Uint8Array?v:Buffer.from(String(v));h.update((v===null?'n':v instanceof Uint8Array?'b':typeof v)+b.length+':');h.update(b)}if(++n%400===0)await breathe()}
  out[t]={rows:n,sha256:h.digest('hex')}}return out;
}
/** Sauvegarde complète en un seul fichier. Le nom définitif n'apparaît qu'après vérification. */
async function backupTo(store,dir,dest,{version,step=()=>{}}={}){
 dest=path.resolve(dest);if(path.dirname(dest).toLowerCase()===path.resolve(dir).toLowerCase()&&/^chessreview\.db/i.test(path.basename(dest)))throw coded('EMPLACEMENT','Choisis un autre nom : ce fichier est ta bibliothèque elle-même.');
 const tmp=dest+'.partiel';let db;
 try{
  erase(tmp);step('copie');store.snapshot(tmp);await breathe();
  db=new DatabaseSync(tmp);db.exec('CREATE TABLE backup_manifest(key TEXT PRIMARY KEY,value TEXT NOT NULL);CREATE TABLE backup_files(name TEXT PRIMARY KEY,data BLOB NOT NULL,sha256 TEXT NOT NULL);');
  const old=path.join(dir,'bibliotheque.json');if(fs.existsSync(old)){const b=fs.readFileSync(old);db.prepare('INSERT INTO backup_files VALUES(?,?,?)').run('bibliotheque.json',zlib.deflateRawSync(b),createHash('sha256').update(b).digest('hex'))}
  step('empreintes');const tables=await digest(db);
  db.prepare('INSERT INTO backup_manifest VALUES(?,?)').run('manifest',JSON.stringify({format:1,application:version,date:new Date().toISOString(),tables}));db.exec(`PRAGMA application_id=${APP_ID}`);db.close();db=undefined;flush(tmp);
  step('verification');const report=await verify(tmp);if(!report.ok)throw coded('SAUVEGARDE_INVALIDE','La sauvegarde n’a pas passé sa vérification. Aucun fichier existant n’a été remplacé.');
  step('finalisation');fs.renameSync(tmp,dest);return {...report,file:dest};
 }catch(e){try{db?.close()}catch{/* déjà fermée */}try{erase(tmp)}catch{/* dossier devenu inaccessible */}throw e}
}
/** Contrôle une sauvegarde sans la modifier : structure SQLite, nombre de lignes et empreinte de chaque table. */
async function verify(file){
 const bad=(m,x={})=>({ok:false,errors:[m],...x});if(!fs.existsSync(file))return bad('Ce fichier est introuvable.');const size=fs.statSync(file).size;let db;
 try{
  db=new DatabaseSync(file,{readOnly:true});if(Object.values(db.prepare('PRAGMA application_id').get())[0]!==APP_ID)return bad('Ce fichier n’est pas une sauvegarde ChessReview.',{size});
  const check=Object.values(db.prepare('PRAGMA integrity_check(1)').get())[0];if(check!=='ok')return bad('La sauvegarde est endommagée.',{size});
  const m=JSON.parse(db.prepare("SELECT value FROM backup_manifest WHERE key='manifest'").get().value),errors=[],now=await digest(db),names={games:'parties',analyses:'analyses',summaries:'bilans',evals:'positions en mémoire',meta:'paramètres',quarantine:'parties mises de côté'};
  for(const t of Object.keys(TABLES))if(now[t].rows!==m.tables[t]?.rows||now[t].sha256!==m.tables[t].sha256)errors.push(`Le contenu a changé depuis la sauvegarde : ${names[t]}.`);
  for(const f of db.prepare('SELECT * FROM backup_files').all()){let ok=false;try{ok=createHash('sha256').update(zlib.inflateRawSync(f.data)).digest('hex')===f.sha256}catch{/* illisible */}if(!ok)errors.push('Le fichier d’origine joint est abîmé : '+f.name+'.')}
  const n=q=>db.prepare(q).get().n;return {ok:!errors.length,errors,size,date:m.date,application:m.application,games:n('SELECT count(*) n FROM games'),analyses:n('SELECT count(*) n FROM analyses'),favorites:n('SELECT count(*) n FROM games WHERE favorite=1'),quarantine:n('SELECT count(*) n FROM quarantine'),settings:n("SELECT count(*) n FROM meta WHERE key='prefs'")>0};
 }catch(e){return bad('La sauvegarde est endommagée ou illisible.',{size,detail:String(e?.message??e)})}finally{try{db?.close()}catch{/* jamais ouverte */}}
}
const marker=dir=>path.join(dir,'remplacement.json');
/** Met « fresh » en place. L'ancienne base est rangée dans Fichiers-conserves, jamais effacée. */
function swapIn(dir,fresh,label,step=()=>{}){
 const keep=path.join(dir,'Fichiers-conserves',label+'-'+stamp()+'-'+process.pid);fs.mkdirSync(keep,{recursive:true});fs.writeFileSync(marker(dir),JSON.stringify({fresh:path.basename(fresh),keep}));step('marqueur');
 try{for(const s of ['-wal','-shm','']){const f=path.join(dir,DB+s);if(fs.existsSync(f))fs.renameSync(f,path.join(keep,DB+s))}step('rangee');fs.renameSync(fresh,path.join(dir,DB))}catch(e){if(!e.crash)finishSwap(dir,true);throw e}
 fs.rmSync(marker(dir),{force:true});return keep;
}
/** Termine ou annule un remplacement interrompu (coupure de courant, fermeture forcée). */
function finishSwap(dir,undo=false){
 let m;try{m=JSON.parse(fs.readFileSync(marker(dir),'utf8'))}catch(e){if(e.code==='ENOENT')return;fs.rmSync(marker(dir),{force:true});return}
 const db=path.join(dir,DB),fresh=path.join(dir,path.basename(String(m.fresh))),back=()=>{for(const s of ['','-wal','-shm']){const f=path.join(String(m.keep),DB+s);if(fs.existsSync(f)&&!fs.existsSync(db+s))fs.renameSync(f,db+s)}};
 if(!fs.existsSync(db)&&fs.existsSync(fresh)&&!undo)fs.renameSync(fresh,db);else if(!fs.existsSync(db)||fs.existsSync(fresh))back();
 fs.rmSync(marker(dir),{force:true});
}
/** Prépare la base restaurée à partir d'une sauvegarde vérifiée ; n'agit pas encore sur la bibliothèque. */
async function prepareRestore(file,dir){
 const report=await verify(file);if(!report.ok)throw coded('SAUVEGARDE_INVALIDE',report.errors[0]);fs.mkdirSync(dir,{recursive:true});
 const fresh=path.join(dir,'chessreview.restauration.db');erase(fresh);fs.copyFileSync(file,fresh);const db=new DatabaseSync(fresh);let files;
 try{files=db.prepare('SELECT name,data FROM backup_files').all();const wanted=JSON.parse(db.prepare("SELECT value FROM backup_manifest WHERE key='manifest'").get().value).tables;db.exec('DROP TABLE backup_files;DROP TABLE backup_manifest;PRAGMA application_id=0;');if(JSON.stringify(await digest(db))!==JSON.stringify(wanted))throw coded('SAUVEGARDE_INVALIDE','La copie de la sauvegarde ne correspond pas à l’original.')}finally{db.close()}
 flush(fresh);return {fresh,report,files};
}
function placeFiles(dir,files){for(const f of files){const p=path.join(dir,path.basename(f.name));if(!fs.existsSync(p))fs.writeFileSync(p,zlib.inflateRawSync(f.data))}}
/** Relit, ligne par ligne, tout ce qui est encore lisible dans une base endommagée. Travaille sur une copie. */
async function recover(dir){
 const copy=path.join(dir,'chessreview.lecture.db'),fresh=path.join(dir,'chessreview.recuperation.db');erase(copy);erase(fresh);const src=path.join(dir,DB);let from,to;const got={};let lost=0;
 try{
  for(const s of ['','-wal'])if(fs.existsSync(src+s))fs.copyFileSync(src+s,copy+s);
  to=new DatabaseSync(fresh);to.exec(SCHEMA);
  try{from=new DatabaseSync(copy);from.prepare('SELECT count(*) FROM sqlite_master').get()}catch{return {games:0,analyses:0,lost:null,fresh:null}}
  to.exec('PRAGMA foreign_keys=OFF;BEGIN');
  for(const t of Object.keys(TABLES)){
   got[t]=0;let cols,max;try{cols=from.prepare(`PRAGMA table_info(${t})`).all().map(c=>c.name);if(!cols.length)continue}catch{continue}
   try{max=from.prepare(`SELECT max(rowid) m FROM ${t}`).get().m??0}catch{max=200000}
   const known=new Set(to.prepare(`PRAGMA table_info(${t})`).all().map(c=>c.name)),use=cols.filter(c=>known.has(c)),one=from.prepare(`SELECT ${use.join(',')} FROM ${t} NOT INDEXED WHERE rowid=?`),put=to.prepare(`INSERT OR IGNORE INTO ${t}(${use.join(',')}) VALUES(${use.map(()=>'?').join(',')})`);
   for(let i=1;i<=max;i++){try{const r=one.get(i);if(r&&put.run(...use.map(c=>r[c])).changes)got[t]++}catch{if(t==='games')lost++}if(i%2000===0)await breathe()}
  }
  to.exec("DELETE FROM analyses WHERE game_id NOT IN(SELECT id FROM games);DELETE FROM summaries WHERE game_id NOT IN(SELECT id FROM games);COMMIT");got.analyses=to.prepare('SELECT count(*) n FROM analyses').get().n;to.close();to=undefined;flush(fresh);
  return {games:got.games,analyses:got.analyses,lost,fresh:got.games?fresh:null};
 }finally{try{from?.close()}catch{/* illisible */}try{to?.close()}catch{/* déjà fermée */}erase(copy);if(!got.games)erase(fresh)}
}
module.exports={backupTo,verify,prepareRestore,placeFiles,swapIn,finishSwap,recover,openStore,DB};
