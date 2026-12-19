import * as THREE from 'three';
import {
  renderer, scene, state, hemi, sun, fill, roomLights, pendantMat, BG_DAY, BG_NIGHT
} from './core.js';
import { backdropMat } from './sala.js';
import { clamp, lerp, $ } from './utils.js';

const cSunDay=new THREE.Color(0xfff0d6), cSunNight=new THREE.Color(0x86a0d4), tmpC=new THREE.Color();

const DAWN_START=6.0, DAWN_END=7.5, DUSK_START=17.5, DUSK_END=19.0;
const BOUNDS=[
  {h:DAWN_START, txt:'06:00 amanhecer'},
  {h:DAWN_END,   txt:'07:30 dia pleno'},
  {h:DUSK_START, txt:'17:30 entardecer'},
  {h:DUSK_END,   txt:'19:00 noite plena'}
];
function smoothstep(t){ t=clamp(t,0,1); return t*t*(3-2*t); }
function hoursOf(d){ return d.getHours()+d.getMinutes()/60+d.getSeconds()/3600; }

export function dayNightBlend(d=new Date()){
  const h=hoursOf(d);
  if(h<DAWN_START) return 1;
  if(h<DAWN_END) return 1-smoothstep((h-DAWN_START)/(DAWN_END-DAWN_START));
  if(h<DUSK_START) return 0;
  if(h<DUSK_END) return smoothstep((h-DUSK_START)/(DUSK_END-DUSK_START));
  return 1;
}
export function periodName(blend,d=new Date()){
  const h=hoursOf(d);
  if(h>=DAWN_START&&h<DAWN_END) return 'amanhecer';
  if(h>=DUSK_START&&h<DUSK_END) return 'entardecer';
  return blend>.5?'noite plena':'dia pleno';
}
function nextBoundary(d){
  const h=hoursOf(d);
  for(const b of BOUNDS) if(h<b.h) return b.txt;
  return BOUNDS[0].txt+' (amanhã)';
}
if(typeof state.modeAuto!=='boolean') state.modeAuto=true;
if(typeof state.modeTarget!=='number') state.modeTarget=dayNightBlend();

export function applyMode(){
  const t=clamp(state.modeT,0,1);
  hemi.intensity=lerp(.42,.20,t);
  sun.intensity=lerp(2.9,.55,t);
  sun.color.copy(tmpC.copy(cSunDay).lerp(cSunNight,t));
  fill.intensity=lerp(.36,.22,t);
  roomLights.forEach(l=>l.intensity=lerp(4,15,t));
  renderer.toneMappingExposure=clamp(lerp(1.0,1.05,t),.8,1.3);
  scene.environmentIntensity=lerp(.44,.30,t);
  scene.background.copy(tmpC.copy(BG_DAY).lerp(BG_NIGHT,t));
  scene.fog.color.copy(scene.background);
  backdropMat.color.copy(tmpC.copy(scene.background).multiplyScalar(.84));
  pendantMat.emissiveIntensity=lerp(1.1,2.6,t)*(state.glow?state.glowScale:0);
}
function refreshModeUI(){
  const auto=state.modeAuto, night=state.modeT>.5;
  const segD=$('segDia'), segN=$('segNoite'), segA=$('segAuto');
  if(segD) segD.classList.toggle('active',!auto&&!night);
  if(segN) segN.classList.toggle('active',!auto&&night);
  if(segA) segA.classList.toggle('active',auto);
  const ic=$('modeIcon'), lb=$('modeLabel');
  if(ic){ ic.textContent=auto?'🕒':(night?'🌙':'☀'); ic.style.transform=(!auto&&!night)?'rotate(180deg)':'rotate(0deg)'; }
  if(lb) lb.textContent=auto?'Auto':(night?'Noite':'Dia');
  const info=$('modeInfo');
  if(info){
    const now=new Date();
    info.textContent=auto
      ? `Auto · ${periodName(state.modeTarget,now)} · próximo: ${nextBoundary(now)}`
      : `Manual · ${night?'Noite':'Dia'} · clique Auto para seguir o relógio`;
  }
}
export function syncAutoMode(snap){
  if(state.modeAuto){
    state.modeTarget=dayNightBlend();
    if(snap) state.modeT=state.modeTarget;
  }
  state.night=state.modeT>.5;
  refreshModeUI();
}
export function setMode(night){
  state.modeAuto=false;
  state.modeTarget=night?1:0;
  state.modeT=state.modeTarget;
  state.night=night;
  applyMode(); refreshModeUI();
}
export function setAutoMode(){
  state.modeAuto=true;
  state.modeTarget=dayNightBlend();
  syncAutoMode(false);
}
export function cycleMode(){
  if(state.modeAuto) setMode(false);
  else if(!state.night) setMode(true);
  else setAutoMode();
}