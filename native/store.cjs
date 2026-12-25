// Bibliothèque SQLite (node:sqlite, intégré à Electron). Aucune dépendance. Toutes les écritures groupées sont transactionnelles.
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const path=require('node:path');const zlib=require('node:zlib');
const {coded}=require('./messages.cjs');
const SCHEMA=`
CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,key TEXT NOT NULL UNIQUE,white TEXT NOT NULL,black TEXT NOT NULL,white_elo INTEGER,black_elo INTEGER,date TEXT NOT NULL DEFAULT '',time TEXT,result TEXT NOT NULL,clock TEXT,eco TEXT,opening TEXT,plies INTEGER NOT NULL,side TEXT NOT NULL,initial TEXT NOT NULL,uci TEXT NOT NULL,clocks TEXT,pgn BLOB NOT NULL,extra TEXT,favorite INTEGER NOT NULL DEFAULT 0,added INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'attente',error TEXT,depth INTEGER);
CREATE INDEX IF NOT EXISTS games_date ON games(date DESC,time DESC);
CREATE INDEX IF NOT EXISTS games_status ON games(status);
CREATE TABLE IF NOT EXISTS analyses(game_id TEXT PRIMARY KEY REFERENCES games(id) ON DELETE CASCADE,data BLOB NOT NULL,saved INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS summaries(game_id TEXT PRIMARY KEY REFERENCES games(id) ON DELETE CASCADE,version TEXT NOT NULL,data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS evals(key TEXT PRIMARY KEY,data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS quarantine(id INTEGER PRIMARY KEY AUTOINCREMENT,game_id TEXT NOT NULL,kind TEXT NOT NULL,label TEXT NOT NULL,reason TEXT NOT NULL,data BLOB,created INTEGER NOT NULL,resolved INTEGER,UNIQUE(game_id,kind));`;
// Mise de côté : la ligne d'origine reste dans « games », seulement masquée. Rien n'est supprimé.
const HIDDEN="SELECT game_id FROM quarantine WHERE kind='partie' AND resolved IS NULL";
const BAD=`CASE WHEN typeof(white)<>'text' OR typeof(black)<>'text' OR typeof(date)<>'text' OR typeof(result)<>'text' OR side NOT IN('w','b') THEN 'Les informations de la partie sont illisibles.'
 WHEN typeof(uci)<>'text' OR typeof(plies)<>'integer' OR plies<1 OR length(uci)-length(replace(uci,' ',''))+1<>plies OR typeof(initial)<>'text' THEN 'La liste des coups est incomplète ou illisible.'
 WHEN typeof(pgn)<>'blob' OR length(pgn)=0 THEN 'Le texte PGN est illisible.'
 WHEN (clocks IS NOT NULL AND (typeof(clocks)<>'text' OR NOT json_valid(clocks))) OR (extra IS NOT NULL AND (typeof(extra)<>'text' OR NOT json_valid(extra))) THEN 'Les données annexes de la partie sont illisibles.' END`;
const LABEL="CASE WHEN typeof(white)='text' THEN white ELSE '?' END||' — '||CASE WHEN typeof(black)='text' THEN black ELSE '?' END||CASE WHEN typeof(date)='text' AND date<>'' THEN ' ('||date||')' ELSE '' END";
const inflate=b=>zlib.inflateRawSync(b).toString('utf8');
const readAnalysis=(b,plies)=>{const a=JSON.parse(inflate(b));if(a?.v!==1||!Array.isArray(a.evals)||a.evals.length!==plies+1||a.evals.some(e=>!Array.isArray(e)||typeof e[0]!=='number'||typeof e[4]!=='string'))throw Error('format');return a};
const pack=o=>zlib.deflateRawSync(JSON.stringify(o,(_,v)=>v instanceof Uint8Array||v?.type==='Buffer'?{base64:Buffer.from(v.data??v).toString('base64')}:v));
const COLS='id,white,black,white_elo,black_elo,date,time,result,clock,eco,opening,plies,side,favorite,added,status,error,depth';
const SORTS={recent:'date DESC,time DESC,added DESC',ancien:'date ASC,time ASC,added ASC',ajout:'added DESC',longueur:'plies DESC'};
function openStore(dir){
 fs.mkdirSync(dir,{recursive:true});const db=new DatabaseSync(path.join(dir,'chessreview.db'));
 try{
  db.exec('PRAGMA busy_timeout=1500;');const state=db.prepare('PRAGMA quick_check(1)').get();
  // Écrire dans une base dont la structure est abîmée aggraverait les dégâts : on s'arrête avant toute écriture.
  if(Object.values(state)[0]!=='ok')throw Object.assign(coded('BASE_ENDOMMAGEE','Le fichier de ta bibliothèque est endommagé.'),{detail:String(Object.values(state)[0])});
  db.exec('PRAGMA journal_mode=WAL;PRAGMA synchronous=NORMAL;PRAGMA foreign_keys=ON;');db.exec(SCHEMA);
 }catch(e){db.close();throw e}
 const q={};const sql=s=>q[s]??=db.prepare(s);
 const tx=f=>{db.exec('BEGIN IMMEDIATE');try{const r=f();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}};
 // Un réglage illisible revient à sa valeur par défaut au lieu de bloquer le démarrage.
 const meta=k=>{const r=sql('SELECT value FROM meta WHERE key=?').get(k);if(!r)return null;try{return JSON.parse(r.value)}catch{return null}};
 const setMeta=(k,v)=>{sql('INSERT INTO meta VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k,JSON.stringify(v));return true};
 const like=s=>'%'+String(s).replace(/[\\%_]/g,c=>'\\'+c)+'%';
 function where(f={}){const c=[`id NOT IN(${HIDDEN})`],a=[];
  if(f.text){const o=(f.openings??[]).slice(0,60);c.push("(white LIKE ? ESCAPE '\\' OR black LIKE ? ESCAPE '\\' OR opening LIKE ? ESCAPE '\\'"+" OR opening LIKE ? ESCAPE '\\'".repeat(o.length)+')');a.push(like(f.text),like(f.text),like(f.text),...o.map(like))}
  if(f.player){c.push('(white=? COLLATE NOCASE OR black=? COLLATE NOCASE)');a.push(f.player,f.player)}
  if(f.status){c.push('status=?');a.push(f.status)}if(f.favorite)c.push('favorite=1');
  if(f.from){c.push('date>=?');a.push(f.from)}if(f.to){c.push("date<>'' AND date<=?");a.push(f.to)}
  if(f.color&&f.player){c.push((f.color==='w'?'white':'black')+'=? COLLATE NOCASE');a.push(f.player)}
  if(f.outcome&&f.player){const win="((white=? COLLATE NOCASE AND result='1-0') OR (black=? COLLATE NOCASE AND result='0-1'))";if(f.outcome==='nulle')c.push("result='1/2-1/2'");else if(f.outcome==='gagnée'){c.push(win);a.push(f.player,f.player)}else{c.push("result IN('1-0','0-1') AND NOT "+win);a.push(f.player,f.player)}}
  return {sql:c.length?' WHERE '+c.join(' AND '):'',args:a}}
 const hidden=id=>!!sql(`SELECT 1 FROM quarantine WHERE game_id=? AND kind='partie' AND resolved IS NULL`).get(id);
 const isolate=(id,kind,label,reason,data)=>{sql(`INSERT INTO quarantine(game_id,kind,label,reason,data,created) VALUES(?,?,?,?,?,?) ON CONFLICT(game_id,kind) DO UPDATE SET reason=excluded.reason,data=COALESCE(quarantine.data,excluded.data),resolved=NULL`).run(id,kind,label,reason,data??null,Date.now());return true};
 const labelOf=id=>sql(`SELECT ${LABEL} l FROM games WHERE id=?`).get(id)?.l??'Partie inconnue';
 const snapshot=id=>pack({game:sql('SELECT * FROM games WHERE id=?').get(id),analysis:sql('SELECT data FROM analyses WHERE game_id=?').get(id)?.data??null});
 const requeue=id=>sql("UPDATE games SET status='attente',error=NULL,depth=NULL WHERE id=?").run(id);
 function repairRow(id,g){
  sql("UPDATE quarantine SET data=? WHERE game_id=? AND kind='partie' AND data IS NULL").run(snapshot(id),id);
  sql('UPDATE games SET key=?,white=?,black=?,white_elo=?,black_elo=?,date=?,time=?,result=?,clock=?,eco=?,opening=?,plies=?,initial=?,uci=?,clocks=?,pgn=?,extra=?,side=? WHERE id=?').run(g.key,g.white,g.black,Number(g.whiteElo)||null,Number(g.blackElo)||null,g.date||'',g.time??null,g.result,g.clock??null,g.eco??null,g.opening??null,g.plies,g.initial,g.uci,g.clocks?JSON.stringify(g.clocks):null,zlib.deflateRawSync(g.pgn),g.extra?JSON.stringify(g.extra):null,g.side,id);
  const a=sql('SELECT data FROM analyses WHERE game_id=?').get(id);let ok=false;try{ok=!!a&&!!readAnalysis(a.data,g.plies)}catch{/* analyse à refaire ; l'original est dans la quarantaine */}
  if(!ok)requeue(id);sql("UPDATE quarantine SET resolved=? WHERE game_id=? AND kind='partie'").run(Date.now(),id);
 }
 /** Contrôle du contenu d'une partie. Isole ce qui est illisible ; ne modifie ni la partie ni son analyse. */
 function inspect(id){
  let g;try{g=sql('SELECT plies,pgn,status FROM games WHERE id=?').get(id);if(!g)return null;inflate(g.pgn)}catch(e){isolate(id,'partie',labelOf(id),'Le texte PGN est illisible.');return 'partie'}
  const a=sql('SELECT data FROM analyses WHERE game_id=?').get(id);if(!a||g.status==='erreur')return null;
  try{readAnalysis(a.data,g.plies)}catch{flagAnalysis(id,'L’analyse enregistrée est illisible.');return 'analyse'}return null;
 }
 function flagAnalysis(id,reason){const a=sql('SELECT data FROM analyses WHERE game_id=?').get(id);isolate(id,'analyse',labelOf(id),reason,a?.data);sql("UPDATE games SET status='erreur',error=? WHERE id=?").run(reason+' Relance l’analyse de cette partie.',id);return true}
 function startupCheck(){tx(()=>{
  db.exec(`INSERT INTO quarantine(game_id,kind,label,reason,created) SELECT id,'partie',${LABEL},${BAD},${Date.now()} FROM games WHERE ${BAD} IS NOT NULL AND id NOT IN(${HIDDEN}) ON CONFLICT(game_id,kind) DO UPDATE SET reason=excluded.reason,resolved=NULL;
   UPDATE games SET status='attente' WHERE status='analysée' AND id NOT IN(SELECT game_id FROM analyses);
   UPDATE summaries SET version='illisible' WHERE typeof(data)<>'text' OR NOT json_valid(data);`)})}
 function add(list){return tx(()=>{let added=0;const duplicates=[];for(const g of list){
  const r=sql('INSERT INTO games(id,key,white,black,white_elo,black_elo,date,time,result,clock,eco,opening,plies,side,initial,uci,clocks,pgn,extra,favorite,added) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(key) DO NOTHING').run(g.id,g.key,g.white,g.black,Number(g.whiteElo)||null,Number(g.blackElo)||null,g.date||'',g.time??null,g.result,g.clock??null,g.eco??null,g.opening??null,g.plies,g.side,g.initial,g.uci,g.clocks?JSON.stringify(g.clocks):null,zlib.deflateRawSync(g.pgn),g.extra?JSON.stringify(g.extra):null,g.favorite?1:0,g.added||Date.now());
  if(r.changes)added++;else{const existing=sql('SELECT id FROM games WHERE key=?').get(g.key).id;
  // Réimporter une partie mise de côté la répare : son contenu d'origine est d'abord conservé.
  if(hidden(existing)){repairRow(existing,g);added++}else duplicates.push({id:g.id,existing})}}return {added,duplicates}})}
 function saveAnalysis(id,data,summary,version,depth){return tx(()=>{
  if(!sql('SELECT 1 FROM games WHERE id=?').get(id))return false; // supprimée pendant l'analyse : on ne la recrée pas
  sql('INSERT INTO analyses VALUES(?,?,?) ON CONFLICT(game_id) DO UPDATE SET data=excluded.data,saved=excluded.saved').run(id,zlib.deflateRawSync(JSON.stringify(data)),Date.now());
  sql('INSERT INTO summaries VALUES(?,?,?) ON CONFLICT(game_id) DO UPDATE SET version=excluded.version,data=excluded.data').run(id,version,JSON.stringify(summary));
  sql("UPDATE games SET status='analysée',error=NULL,depth=? WHERE id=?").run(depth??null,id);sql("UPDATE quarantine SET resolved=? WHERE game_id=? AND kind='analyse' AND resolved IS NULL").run(Date.now(),id);return true})}
 const api={
  get:id=>{const g=sql('SELECT * FROM games WHERE id=?').get(id);if(!g)return null;let pgn;try{pgn=inflate(g.pgn)}catch{isolate(id,'partie',labelOf(id),'Le texte PGN est illisible.');throw coded('PARTIE_ISOLEE','Cette partie est illisible. Elle a été mise de côté, rien n’a été supprimé.')}
   const a=sql('SELECT data FROM analyses WHERE game_id=?').get(id);let analysis=null;if(a)try{analysis=readAnalysis(a.data,g.plies)}catch{if(g.status!=='erreur')flagAnalysis(id,'L’analyse enregistrée est illisible.')}
   return {...g,pgn,analysis}},
  list:({filter,sort='recent',offset=0,limit=50})=>{const w=where(filter);return {total:db.prepare('SELECT count(*) n FROM games'+w.sql).get(...w.args).n,rows:db.prepare(`SELECT ${COLS} FROM games${w.sql} ORDER BY ${SORTS[sort]||SORTS.recent} LIMIT ? OFFSET ?`).all(...w.args,limit,offset)}},
  counts:()=>{const o={total:0,'attente':0,'analysée':0,'erreur':0};for(const r of sql(`SELECT status,count(*) n FROM games WHERE id NOT IN(${HIDDEN}) GROUP BY status`).all()){o[r.status]=r.n;o.total+=r.n}o.isolated=sql("SELECT count(*) n FROM quarantine WHERE resolved IS NULL AND kind<>'analyse' AND game_id NOT LIKE 'analyse:%'").get().n;return o},
  players:()=>sql(`SELECT name,count(*) n FROM (SELECT white name FROM games WHERE id NOT IN(${HIDDEN}) UNION ALL SELECT black FROM games WHERE id NOT IN(${HIDDEN})) GROUP BY name COLLATE NOCASE ORDER BY n DESC LIMIT 20`).all(),
  add,
  saveAnalysis:({id,data,summary,version,depth})=>saveAnalysis(id,data,summary,version,depth),
  fail:({id,message})=>{sql("UPDATE games SET status='erreur',error=? WHERE id=?").run(String(message).slice(0,300),id);return true},
  retry:()=>sql("UPDATE games SET status='attente',error=NULL WHERE status='erreur'").run().changes,
  // Les plus récentes d'abord : le bilan devient utile avant la fin du lot.
  pending:({limit=1,exclude=[],player})=>db.prepare(`SELECT id FROM games WHERE status='attente' AND id NOT IN(${HIDDEN})${player?' AND (white=? COLLATE NOCASE OR black=? COLLATE NOCASE)':''}${exclude.length?' AND id NOT IN('+exclude.map(()=>'?').join(',')+')':''} ORDER BY date DESC,time DESC LIMIT ?`).all(...(player?[player,player]:[]),...exclude,limit).map(r=>r.id),
  pendingCount:({player})=>db.prepare(`SELECT count(*) n FROM games WHERE status='attente' AND id NOT IN(${HIDDEN})${player?' AND (white=? COLLATE NOCASE OR black=? COLLATE NOCASE)':''}`).get(...(player?[player,player]:[])).n,
  // Parties du filtre et leur résumé à jour s’il existe, en une seule lecture.
  record:({filter,version})=>{const w=where(filter);return db.prepare(`SELECT g.id,g.white,g.black,g.white_elo,g.black_elo,g.date,g.time,g.result,g.clock,g.opening,g.plies,s.data FROM games g LEFT JOIN summaries s ON s.game_id=g.id AND s.version=?${w.sql} ORDER BY g.date,g.time`).all(version,...w.args)},
  stale:({version,limit=200})=>sql(`SELECT a.game_id id FROM analyses a JOIN games g ON g.id=a.game_id AND g.status='analysée' AND g.id NOT IN(${HIDDEN}) LEFT JOIN summaries s ON s.game_id=a.game_id WHERE s.version IS NULL OR s.version<>? LIMIT ?`).all(version,limit).map(r=>r.id),
  saveSummary:({id,summary,version})=>{sql('INSERT INTO summaries VALUES(?,?,?) ON CONFLICT(game_id) DO UPDATE SET version=excluded.version,data=excluded.data').run(id,version,JSON.stringify(summary));return true},
  remove:id=>sql('DELETE FROM games WHERE id=?').run(id).changes>0,
  update:({id,favorite,side})=>{if(favorite!==undefined)sql('UPDATE games SET favorite=? WHERE id=?').run(favorite?1:0,id);if(side==='w'||side==='b')sql('UPDATE games SET side=? WHERE id=?').run(side,id);return true},
  evals:keys=>Object.fromEntries(keys.flatMap(k=>{const r=sql('SELECT data FROM evals WHERE key=?').get(k);return r?[[k,JSON.parse(r.data)]]:[]})),
  saveEvals:list=>tx(()=>{for(const [k,d] of list)sql('INSERT OR IGNORE INTO evals VALUES(?,?)').run(k,JSON.stringify(d));return true}),
  meta,setMeta:({key,value})=>setMeta(key,value),
  // Ancienne bibliothèque JSON : jamais modifiée ni supprimée. Un fichier abîmé est lu partie par partie.
  legacy:({force=false}={})=>{if(!force&&meta('migration'))return null;const f=path.join(dir,'bibliotheque.json');let text;
   try{text=fs.readFileSync(f,'utf8')}catch(e){if(e.code==='ENOENT')return {games:[],prefs:null,fragments:[]};return {games:[],prefs:null,fragments:[],blocked:true}}
   try{const d=JSON.parse(text);if(Array.isArray(d?.games))return {games:d.games,prefs:d.prefs??null,fragments:[]}}catch{/* lecture partie par partie */}
   return salvageLegacy(text)},
  quarantine:({resolved=false}={})=>sql(`SELECT id,game_id,kind,label,reason,created,resolved,data IS NOT NULL kept FROM quarantine WHERE (resolved IS NOT NULL)=? ORDER BY created DESC,id DESC`).all(resolved?1:0),
  isolate:({id,kind,label,reason,data})=>{if(!['partie','ancienne'].includes(kind))throw Error('Type inconnu');return isolate(id,kind,label??labelOf(id),reason,data===undefined?null:zlib.deflateRawSync(String(data)))},
  original:id=>{const q=sql('SELECT * FROM quarantine WHERE id=?').get(id);if(!q)return null;const row=q.kind==='partie'?sql('SELECT * FROM games WHERE id=?').get(q.game_id):null;let text=null,pgn=null;
   if(q.data)try{text=inflate(q.data)}catch{text=JSON.stringify({base64:Buffer.from(q.data).toString('base64')})}if(row)try{pgn=inflate(row.pgn)}catch{/* irrécupérable depuis le PGN */}
   return {kind:q.kind,label:q.label,reason:q.reason,data:text,row:row?{...row,pgn,pgn_base64:row.pgn instanceof Uint8Array?Buffer.from(row.pgn).toString('base64'):null}:null}},
  /** Remet une partie en service si elle est redevenue lisible. */
  release:id=>tx(()=>{const q=sql('SELECT * FROM quarantine WHERE id=? AND resolved IS NULL').get(id);if(!q)return false;if(q.kind==='analyse'){requeue(q.game_id);sql('UPDATE quarantine SET resolved=? WHERE id=?').run(Date.now(),id);return true}
   if(q.kind!=='partie'||sql(`SELECT ${BAD} b FROM games WHERE id=?`).get(q.game_id)?.b!==null)return false;if(inspect(q.game_id)==='partie')return false;sql('UPDATE quarantine SET resolved=? WHERE id=?').run(Date.now(),id);return true}),
  repair:({id,record})=>tx(()=>{const q=sql("SELECT * FROM quarantine WHERE id=? AND kind='partie' AND resolved IS NULL").get(id);if(!q)return {ok:false};const other=sql('SELECT id FROM games WHERE key=? AND id<>?').get(record.key,q.game_id);if(other)return {ok:false,existing:other.id};repairRow(q.game_id,record);return {ok:true}}),
  resolve:id=>sql('UPDATE quarantine SET resolved=? WHERE id=?').run(Date.now(),id).changes>0,
  flagAnalysis:({id,reason})=>flagAnalysis(id,reason),
  hasAnalysis:id=>!!sql('SELECT 1 FROM analyses WHERE game_id=?').get(id),
  /** Contrôle de fond, par petites tranches. */
  inspect:({after=0,limit=60})=>{const rows=sql(`SELECT rowid r,id FROM games WHERE rowid>? AND id NOT IN(${HIDDEN}) ORDER BY rowid LIMIT ?`).all(after,limit);let found=0;for(const x of rows)if(inspect(x.id))found++;return {last:rows.at(-1)?.r??null,ids:rows.map(x=>x.id),found}},
  moves:id=>sql('SELECT initial,uci FROM games WHERE id=?').get(id),
 };
 startupCheck();
 return {snapshot:file=>{db.prepare('VACUUM INTO ?').run(file)},call:(action,payload)=>{if(!Object.hasOwn(api,action))throw Error('Action inconnue : '+action);return api[action](payload)},close:()=>db.close()};
}
/** Récupère les parties entières d'un ancien fichier JSON tronqué ou abîmé ; le reste est rendu tel quel, comme fragment. */
function salvageLegacy(text){
 const games=[],fragments=[];let prefs=null;const m=text.match(/"prefs"\s*:\s*(\{[^{}]*\})\s*\}\s*$/);if(m)try{prefs=JSON.parse(m[1])}catch{/* réglages par défaut */}
 const start=text.search(/"games"\s*:\s*\[/);if(start<0)return {games,prefs,fragments:text.trim()?[text]:[]};
 const body=text.slice(text.indexOf('[',start)+1),at=[...body.matchAll(/\{\s*"id"\s*:\s*"/g)].map(x=>x.index);
 const whole=s=>{let depth=0,str=false;for(let i=0;i<s.length;i++){const c=s[i];if(str){if(c==='\\')i++;else if(c==='"')str=false}else if(c==='"')str=true;else if(c==='{')depth++;else if(c==='}'&&!--depth)return s.slice(0,i+1)}return null};
 at.forEach((a,i)=>{const chunk=body.slice(a,at[i+1]??body.length),w=whole(chunk);try{if(!w)throw 0;games.push(JSON.parse(w))}catch{fragments.push(chunk.replace(/,\s*$/,''))}});
 return {games,prefs,fragments};
}
module.exports={openStore,salvageLegacy,SCHEMA};
