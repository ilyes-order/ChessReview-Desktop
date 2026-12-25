const {app,BrowserWindow,ipcMain,dialog,clipboard,Menu,shell}=require('electron');
const path=require('node:path');
const fs=require('node:fs/promises');
const {spawn}=require('node:child_process');
const readline=require('node:readline');
app.setName('ChessReview');
Menu.setApplicationMenu(null);
const {createLibrary}=require('./library.cjs');
const {describe}=require('./messages.cjs');
let win;const engines=new Map();let library;
// Langue des boîtes de dialogue, indiquée par l'interface.
let english=false;const t=(fr,en)=>english?en:fr;ipcMain.on('lang',(_,l)=>{english=l==='en'});
const resource=(...p)=>path.join(app.isPackaged?process.resourcesPath:path.join(__dirname,'..'),...p);
const filter=()=>[{name:t('Sauvegarde ChessReview','ChessReview backup'),extensions:['chessreview']}];
const lib=()=>library??=createLibrary({dir:app.getPath('userData'),version:app.getVersion(),reveal:d=>void shell.openPath(d),dialog:{
 save:async name=>{const r=await dialog.showSaveDialog(win,{title:t('Sauvegarder la bibliothèque','Back up the library'),defaultPath:path.join(app.getPath('documents'),name),filters:filter()});return r.canceled?null:r.filePath},
 open:async()=>{const r=await dialog.showOpenDialog(win,{title:t('Choisir une sauvegarde','Choose a backup'),properties:['openFile'],filters:filter()});return r.canceled?null:r.filePaths[0]}}});
// Toute erreur traverse sous forme de message français ; jamais de texte technique brut.
const reply=f=>async(_,...a)=>{try{return {value:await f(...a)}}catch(e){console.error(e);return {error:describe(e)}}};
ipcMain.handle('db',reply((action,payload)=>lib().call(action,payload)));
ipcMain.handle('library',reply(action=>lib().admin(action)));
ipcMain.handle('engine-start',(_,id)=>{
 const child=spawn(resource('native-engine','stockfish.exe'),[],{windowsHide:true,stdio:['pipe','pipe','pipe'],cwd:resource('native-engine')});
 engines.set(id,child);
 const send=(line)=>{if(win&&!win.isDestroyed())win.webContents.send('engine-line',id,line)};
 child.stdin.on('error',()=>{});
 readline.createInterface({input:child.stdout}).on('line',send);
 child.on('error',e=>send('engine-error '+e.message));
 child.on('exit',()=>{engines.delete(id);send('engine-exit')});
 return true;
});
ipcMain.on('engine-command',(_,id,cmd)=>{const p=engines.get(id);if(p&&typeof cmd==='string'&&!/[\r\n]/.test(cmd))p.stdin.write(cmd+'\n')});
ipcMain.on('engine-stop',(_,id)=>{engines.get(id)?.kill();engines.delete(id)});
ipcMain.handle('copy-text',(_,text)=>{clipboard.writeText(String(text));return true});
ipcMain.handle('open-pgn',reply(async()=>{const r=await dialog.showOpenDialog(win,{properties:['openFile','multiSelections'],filters:[{name:t('Parties PGN','PGN games'),extensions:['pgn','txt']}]});if(r.canceled)return [];return Promise.all(r.filePaths.map(async f=>({name:path.basename(f),bytes:new Uint8Array(await fs.readFile(f))})))}));
ipcMain.handle('save-text',reply(async(name,text)=>{const r=await dialog.showSaveDialog(win,{defaultPath:String(name)});if(r.canceled||!r.filePath)return false;await fs.writeFile(r.filePath,String(text),'utf8');return true}));
function createWindow(){
 win=new BrowserWindow({width:1320,height:940,minWidth:850,minHeight:620,backgroundColor:"#15181d",title:'ChessReview',icon:resource('app-icon.png'),webPreferences:{preload:path.join(__dirname,'preload.cjs')}});
 if(process.env.CHESSREVIEW_DEV_URL)win.loadURL(process.env.CHESSREVIEW_DEV_URL);else win.loadFile(path.join(__dirname,'..','dist','index.html'));
 win.on('closed',()=>{win=null;for(const p of engines.values())p.kill();engines.clear()});
}
if(!app.requestSingleInstanceLock())app.quit();else{
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
 app.whenReady().then(createWindow);app.on('window-all-closed',()=>app.quit());app.on('will-quit',()=>{try{library?.close()}catch{}});
}
