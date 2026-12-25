import {trMessage} from './i18n';
/** Erreur dont le message, en français, peut être montré tel quel. Le détail technique reste à part. */
export class AppError extends Error{constructor(message:string,public code='INATTENDUE',public detail=''){super(message);this.name='AppError'}}
export type Reply<T>={value?:T;error?:{code:string;message:string;detail:string}};
export async function unwrap<T>(p:Promise<Reply<T>>):Promise<T>{const r=await p;if(r.error)throw new AppError(trMessage(r.error.message),r.error.code,r.error.detail);return r.value as T}
const KNOWN:[RegExp,string][]=[[/^Invalid FEN/i,'La position de départ (FEN) est invalide.'],[/^Invalid move/i,'Un coup de la partie est illégal ou illisible.'],[/^Invalid PGN|^Expected /i,'Le texte PGN est invalide.'],[/out of memory|allocation/i,'La mémoire disponible est insuffisante pour cette opération.'],[/could not be cloned|worker|script error/i,'L’opération a été interrompue. Réessaie.']];
export const GENERIC='Une erreur inattendue s’est produite. Tes données n’ont pas été supprimées.';
/** Message affichable : nos propres messages passent, les messages techniques en anglais sont traduits ou remplacés. */
export function frenchError(e:unknown):string{
 if(e instanceof AppError)return trMessage(e.message);const m=e instanceof Error?e.message:String(e??''),k=KNOWN.find(([r])=>r.test(m));if(k)return trMessage(k[1]);
 if(!m||e instanceof TypeError||e instanceof RangeError||e instanceof SyntaxError||e instanceof ReferenceError||(typeof DOMException!=='undefined'&&e instanceof DOMException))return trMessage(GENERIC);
 // Nos messages sont des phrases françaises ; un message anglais ou un code technique ne l’est pas.
 return /[àâçéèêëîïôûùœ’]|\b(le|la|les|un|une|des|du|de|est|pas|ne|partie|coup)\b/i.test(m)&&!/\b(the|is not|cannot|failed|undefined|error invoking|unexpected)\b/i.test(m)?trMessage(m):trMessage(GENERIC);
}
export const errorDetail=(e:unknown)=>e instanceof AppError?e.detail:e instanceof Error?e.message:String(e??'');
