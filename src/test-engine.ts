// @ts-nocheck
// Outils de test : moteur réel relié comme dans l’application.
import {spawn} from 'node:child_process';
import readline from 'node:readline';
import path from 'node:path';
export const EXE=path.resolve('native-engine/stockfish.exe');
// Pont identique a native/main.cjs + preload.cjs
export function installBridge(){
 const eng=new Map<string,any>(),L=new Set<any>(),log:string[]=[];
 (globalThis as any).window={chessDesktop:{
  onEngine:(f:any)=>{L.add(f);return()=>L.delete(f)},
  engineStart:async(id:string)=>{const c=spawn(EXE,[],{cwd:path.dirname(EXE),windowsHide:true});eng.set(id,c);c.stdin.on('error',()=>{});
   readline.createInterface({input:c.stdout}).on('line',l=>{for(const f of L)f(id,l)});
   c.on('exit',()=>{eng.delete(id);for(const f of L)f(id,'engine-exit')});return true},
  engineCommand:(id:string,cmd:string)=>{log.push(cmd);eng.get(id)?.stdin.write(cmd+'\n')},
  engineStop:(id:string)=>{eng.get(id)?.kill()}}};
 return {eng,log};
}
export const OPERA='[White "Morphy"]\n[Black "Allies"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';
