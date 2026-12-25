import {describe,it,expect,vi} from 'vitest';
import {labelSound,moveSound,packs,recipe,sound,soundNames} from './sound';
import {defaults} from './engine';
describe('Sons locaux',()=>{
 it('choisit le son selon le coup',()=>{expect(['e4','Nxe5','O-O','O-O-O+','Bb5+','e8=Q','e8=Q+','Qh4#'].map(moveSound)).toEqual(['Déplacement','Capture','Roque','Échec','Échec','Promotion','Échec','Mat'])});
 it('ajoute un son aux étiquettes marquantes seulement',()=>{expect(labelSound('Gaffe')).toBe('Gaffe');expect(labelSound('Théorique')).toBe('Théorique');expect(labelSound('Bon')).toBeUndefined();expect(labelSound('Meilleur')).toBeUndefined()});
 it('programme chaque son et respecte les réglages',()=>{
  const starts=vi.fn(),param=()=>({setValueAtTime:()=>{},exponentialRampToValueAtTime:()=>{}}),node=(x={})=>({connect:()=>{},frequency:param(),gain:param(),Q:param(),start:starts,stop:()=>{},...x});
  class AudioMock{state='running';currentTime=1;destination={};sampleRate=8000;createOscillator(){return node()}createGain(){return node()}createBiquadFilter(){return node()}createBufferSource(){return node()}createDelay(){return node({delayTime:param()})}createBuffer(_:number,n:number){return {getChannelData:()=>new Float32Array(n)}}}
  vi.stubGlobal('AudioContext',AudioMock);const s={...defaults,volume:.5};
  for(const soundPack of packs)for(const name of soundNames){const n=starts.mock.calls.length;sound({...s,soundPack},name);expect(starts.mock.calls.length-n).toBe(recipe(name,soundPack).length)}
  expect(JSON.stringify(recipe('Déplacement','Net'))).not.toBe(JSON.stringify(recipe('Déplacement','Profond')));
  const n=starts.mock.calls.length;sound({...s,sound:false},'Capture');sound({...s,volume:0},'Gaffe');sound({...s,soundsOff:['Roque']},'Roque');expect(starts).toHaveBeenCalledTimes(n);vi.unstubAllGlobals();
 });
});
