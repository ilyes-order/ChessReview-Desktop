import {parseGame,splitGames,type ImportIssue} from './importer';
import {toRecord} from './storage';
type Job={text:string;side:'w'|'b';index:number;of:number};
self.onmessage=(e:MessageEvent<Job>)=>{
 const {text,side,index,of}=e.data,chunks=splitGames(text);let records:ReturnType<typeof toRecord>[]=[],issues:ImportIssue[]=[],seen=0;
 const flush=(done:boolean)=>{self.postMessage({records,issues,seen,total:chunks.length,done});records=[];issues=[];seen=0};
 chunks.forEach((c,i)=>{if(i%of!==index)return;seen++;try{records.push(toRecord(parseGame(c,side)))}catch(x){const n=(t:string)=>c.match(new RegExp('\\['+t+'\\s+"([^"]*)"'))?.[1];issues.push({index:i+1,label:n('White')||n('Black')?(n('White')||'?')+' — '+(n('Black')||'?'):'Partie '+(i+1),message:x instanceof Error?x.message:'PGN illisible.'})}
  if(seen>=60)flush(false)});
 flush(true);
};
