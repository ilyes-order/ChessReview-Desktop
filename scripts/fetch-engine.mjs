// Télécharge le Stockfish 19 officiel pour Windows, vérifie son empreinte, puis le range dans native-engine/ avec sa licence et ses sources.
// Downloads the official Stockfish 19 for Windows, checks its SHA-256 and unpacks it (requires "tar", included in Windows 10+).
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
const URL_='https://github.com/official-stockfish/Stockfish/releases/download/sf_19/stockfish-windows-x86-64-universal.zip';
const ZIP='3c8bf1f9ea66a09350a40df4f632288285ac206d99f33ab5842c408fc30b48a7',EXE='45bc8e4969147db9c2eb533810637994619bff0eacc81ccfd9854394901bcbd0';
const root=path.resolve(import.meta.dirname,'..'),target=path.join(root,'native-engine','stockfish.exe'),sha=b=>createHash('sha256').update(b).digest('hex');
const run=(cmd,args,cwd)=>{const r=spawnSync(cmd,args,{cwd,stdio:'inherit'});if(r.status!==0)throw Error(cmd+' : '+(r.error?.message??'code '+r.status))};
if(existsSync(target)&&sha(readFileSync(target))===EXE){console.log('Stockfish 19 est déjà en place.');process.exit(0)}
const r=await fetch(URL_);if(!r.ok)throw Error('Téléchargement impossible : HTTP '+r.status);
const zip=Buffer.from(await r.arrayBuffer());if(sha(zip)!==ZIP)throw Error('Empreinte inattendue : le fichier téléchargé n’est pas utilisé.');
const tmp=mkdtempSync(path.join(tmpdir(),'chessreview-'));
try{
 writeFileSync(path.join(tmp,'sf.zip'),zip);
 // Le tar de Windows (bsdtar) lit les ZIP ; celui de Git Bash ne le fait pas, d'où le chemin complet.
 const tar=process.platform==='win32'?path.join(process.env.SystemRoot??'C:\\Windows','System32','tar.exe'):'bsdtar';
 run(tar,['-xf','sf.zip'],tmp);const src=path.join(tmp,'stockfish'),exe=path.join(src,'stockfish-windows-x86-64-universal.exe');
 if(sha(readFileSync(exe))!==EXE)throw Error('Empreinte inattendue pour stockfish.exe.');
 mkdirSync(path.dirname(target),{recursive:true});copyFileSync(exe,target);
 for(const f of ['Copying.txt','AUTHORS'])copyFileSync(path.join(src,f),path.join(root,'vendor',f));
 // La GPL demande de fournir les sources avec le programme : elles sont jointes à l'application empaquetée.
 run(tar,['-a','-cf',path.join(root,'vendor','stockfish-sf_19-source.zip'),'stockfish/src','stockfish/Copying.txt','stockfish/AUTHORS','stockfish/README.md'],tmp);
}finally{rmSync(tmp,{recursive:true,force:true})}
console.log('Stockfish 19 installé dans native-engine/.');
