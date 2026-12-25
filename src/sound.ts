import type {Settings} from './engine';
// Sons originaux synthétisés pour ChessReview : bois pour les pièces, notes pour les étiquettes. Aucun fichier audio externe.
export const soundNames=['Déplacement','Capture','Roque','Échec','Promotion','Mat','Coup illégal','Brillant','Superbe','Théorique','Imprécision','Erreur','Manqué','Gaffe','Début','Fin du bilan','Boutons'] as const;
export type SoundName=typeof soundNames[number];
/** n : bruit filtré (contact) ; t : note ou mode de résonance. f fréquence, a départ (s), d durée (s), g niveau, to glissement. */
type Layer={k:'n'|'t';f:number;a:number;d:number;g:number;q?:number;to?:number;w?:OscillatorType};
export const packs=['Net','Doux','Profond'] as const;
export type SoundPack=typeof packs[number];
/** Caractère du bois : hauteur du corps, longueur de résonance, brillance, force du contact. */
const wood:Record<SoundPack,{f:number;len:number;bright:number;click:number}>={Net:{f:310,len:1,bright:1,click:1},Doux:{f:235,len:1.05,bright:.45,click:.45},Profond:{f:165,len:1.45,bright:.6,click:.75}};
/** Pièce de bois posée : modes de résonance inharmoniques d’une petite plaque, plus le contact. */
function toc(p:SoundPack,a:number,pitch=1,g=1,hard=1):Layer[]{
 const m=wood[p],f=m.f*pitch,b=m.bright*hard;
 return [{k:'t',f:f*1.06,to:f,a,d:.13*m.len,g:.62*g},{k:'t',f:f*2.32,a,d:.075*m.len,g:.34*g*b},{k:'t',f:f*3.87,a,d:.045*m.len,g:.2*g*b},{k:'t',f:f*6.1,a,d:.024*m.len,g:.11*g*b},
  {k:'n',f:Math.min(5200,f*7.5),a,d:.012,g:.55*g*m.click*hard,q:.7},{k:'n',f:f*2.6,a:a+.001,d:.035,g:.4*g*m.click,q:1.1}];
}
const note=(f:number,a:number,d=.22,g=.3,w:OscillatorType='triangle'):Layer=>({k:'t',f,a,d,g:g*2.3,w});
export function recipe(name:SoundName,p:SoundPack='Net'):Layer[]{switch(name){
 case 'Déplacement':return toc(p,0);
 case 'Capture':return [...toc(p,0,1.35,.95,1.35),...toc(p,.028,.88,.85,.8)];
 case 'Roque':return [...toc(p,0,1.04,.9),...toc(p,.125,.93,1)];
 case 'Échec':return [...toc(p,0,1.22,1,1.2),...toc(p,.07,1.5,.55,1.1)];
 case 'Promotion':return [...toc(p,0,1,.8),note(523,.06,.14,.2),note(659,.13,.14,.2),note(880,.2,.3,.2)];
 case 'Mat':return [...toc(p,0,.85,1,1.2),note(392,.09,.6,.2),note(523,.09,.6,.18),note(659,.09,.7,.16)];
 case 'Coup illégal':return [{k:'t',f:150,to:120,a:0,d:.13,g:.4,w:'square'}];
 case 'Brillant':return [note(784,0,.18,.24),note(988,.07,.2,.24),note(1319,.14,.26,.24),note(1760,.22,.42,.2,'sine')];
 case 'Superbe':return [note(659,0,.16,.26),note(988,.09,.32,.26)];
 case 'Théorique':return [note(523,0,.14,.16,'sine'),note(587,.08,.18,.16,'sine')];
 case 'Imprécision':return [note(466,0,.13,.22),note(415,.1,.2,.22)];
 case 'Erreur':return [note(392,0,.15,.26),note(311,.12,.26,.26)];
 case 'Manqué':return [note(587,0,.12,.22),note(440,.1,.12,.22),note(349,.2,.26,.22)];
 case 'Gaffe':return [{k:'t',f:294,to:233,a:0,d:.2,g:.34,w:'sawtooth'},{k:'t',f:220,to:139,a:.18,d:.42,g:.34,w:'sawtooth'}];
 case 'Début':return [note(392,0,.14,.22),note(587,.1,.24,.22)];
 case 'Fin du bilan':return [note(523,0,.18,.22),note(659,.1,.18,.22),note(784,.2,.4,.22)];
 case 'Boutons':return [{k:'n',f:2300,a:0,d:.018,g:.16,q:2}];
}}
export function schedule(ctx:BaseAudioContext,name:SoundName,volume:number,at:number,pack:SoundPack='Net'){
 const out=ctx.createGain();out.gain.setValueAtTime(volume*.6,at);out.connect(ctx.destination);
 // Deux réflexions très courtes donnent l’impression d’un échiquier posé sur une table.
 for(const [t,g] of [[.017,.16],[.031,.09]]){const d=ctx.createDelay(.1),e=ctx.createGain();d.delayTime.setValueAtTime(t,at);e.gain.setValueAtTime(g,at);out.connect(d);d.connect(e);e.connect(ctx.destination)}
 for(const l of recipe(name,pack)){
  const t=at+l.a,g=ctx.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(l.g,t+(l.k==='n'?.001:l.w?.006:.002));g.gain.exponentialRampToValueAtTime(.0001,t+l.d);g.connect(out);
  if(l.k==='t'){const o=ctx.createOscillator();o.type=l.w||'sine';o.frequency.setValueAtTime(l.f,t);if(l.to)o.frequency.exponentialRampToValueAtTime(l.to,t+l.d);
   if(l.w==='sawtooth'||l.w==='square'){const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(900,t);o.connect(lp);lp.connect(g)}else o.connect(g);o.start(t);o.stop(t+l.d+.02)}
  else{const n=Math.ceil(ctx.sampleRate*(l.d+.02)),b=ctx.createBuffer(1,n,ctx.sampleRate),x=b.getChannelData(0);let s=20011;for(let i=0;i<n;i++){s=(s*48271)%2147483647;x[i]=s/1073741823.5-1}
   const src=ctx.createBufferSource();src.buffer=b;const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(l.f,t);f.Q.setValueAtTime(l.q||1,t);src.connect(f);f.connect(g);src.start(t)}
 }
}
let ctx:AudioContext|undefined;
export function sound(settings:Settings,name:SoundName,delay=0){
 if(!settings.sound||settings.volume<=0||settings.soundsOff?.includes(name))return;
 try{ctx??=new AudioContext();if(ctx.state==='suspended')void ctx.resume();schedule(ctx,name,settings.volume,ctx.currentTime+.004+delay,settings.soundPack)}catch{/* Le son reste facultatif. */}
}
/** Son de la pièce selon le coup joué. */
export function moveSound(san:string):SoundName{return san.includes('#')?'Mat':san.includes('+')?'Échec':san.includes('=')?'Promotion':san.startsWith('O-O')?'Roque':san.includes('x')?'Capture':'Déplacement'}
/** Son de l'étiquette, joué juste après celui de la pièce. Meilleur et Bon restent discrets. */
export function labelSound(category:string):SoundName|undefined{return (['Brillant','Superbe','Théorique','Imprécision','Erreur','Manqué','Gaffe'] as const).find(c=>c===category)}
