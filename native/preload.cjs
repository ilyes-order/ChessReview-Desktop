const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('chessDesktop',{
 db:(action,payload)=>ipcRenderer.invoke('db',action,payload),
 library:action=>ipcRenderer.invoke('library',action),
 saveText:(name,text)=>ipcRenderer.invoke('save-text',name,text),
 engineStart:id=>ipcRenderer.invoke('engine-start',id),
 engineCommand:(id,cmd)=>ipcRenderer.send('engine-command',id,cmd),
 engineStop:id=>ipcRenderer.send('engine-stop',id),
 onEngine:fn=>{const handler=(_,id,line)=>fn(id,line);ipcRenderer.on('engine-line',handler);return ()=>ipcRenderer.removeListener('engine-line',handler)},
 copy:text=>ipcRenderer.invoke('copy-text',text),
 setLang:lang=>ipcRenderer.send('lang',lang),
 openPgn:()=>ipcRenderer.invoke('open-pgn')
});
