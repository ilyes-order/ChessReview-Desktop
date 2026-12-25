import ImportWorker from './import.worker?worker&inline';
import {decodePgn,type ImportIssue} from './importer';
import {storage} from './storage';
export type ImportProgress={file:string;seen:number;total:number;added:number;duplicates:number;issues:ImportIssue[];firstId?:string};
/** Importe des textes PGN dans des fils séparés ; l’interface reste fluide et chaque lot est enregistré aussitôt. */
export async function importTexts(files:{name:string;text:string}[],side:'w'|'b',onProgress:(p:ImportProgress)=>void):Promise<ImportProgress>{
 const p:ImportProgress={file:'',seen:0,total:0,added:0,duplicates:0,issues:[]};let base=0;
 for(const f of files){
  const n=f.text.length>400000?Math.max(1,Math.min(4,Math.floor((navigator.hardwareConcurrency||2)/2))):1;let total=0;p.file=f.name;
  await Promise.all(Array.from({length:n},(_,index)=>new Promise<void>((ok,ko)=>{
   const w=new ImportWorker();let gate=Promise.resolve();
   w.onerror=e=>{w.terminate();ko(Error('L’import a été interrompu. Les parties déjà lues sont enregistrées.'))};
   w.onmessage=e=>{const m=e.data;gate=gate.then(async()=>{
    if(!total){total=m.total;p.total=base+total}
    if(m.records.length){const r=await storage.addRecords(m.records);p.added+=r.added;p.duplicates+=r.duplicates.length;p.firstId??=r.duplicates.find((d:{id:string})=>d.id===m.records[0].id)?.existing??m.records[0].id}
    p.issues.push(...m.issues.map((i:ImportIssue)=>files.length>1?{...i,label:f.name+' · '+i.label}:i));p.seen+=m.seen;onProgress({...p});if(m.done){w.terminate();ok()}});gate.catch(x=>{w.terminate();ko(x)})};
   w.postMessage({text:f.text,side,index,of:n});
  })));base+=total;
 }
 return p;
}
export const readFiles=(files:{name:string;bytes:Uint8Array}[])=>files.map(f=>({name:f.name,text:decodePgn(f.bytes)}));
