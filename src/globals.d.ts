import type {Reply} from './errors';
export {};
declare global {
 interface Window {
  chessDesktop?:{
   db:(action:string,payload?:unknown)=>Promise<Reply<any>>;library:(action:string)=>Promise<Reply<any>>;saveText:(name:string,text:string)=>Promise<Reply<boolean>>;
   engineStart:(id:string)=>Promise<boolean>;engineCommand:(id:string,cmd:string)=>void;engineStop:(id:string)=>void;
   onEngine:(fn:(id:string,line:string)=>void)=>()=>void;copy:(text:string)=>Promise<boolean>;setLang?:(lang:'fr'|'en')=>void;
   openPgn:()=>Promise<Reply<{name:string;bytes:Uint8Array}[]>>;
  };
 }
}
