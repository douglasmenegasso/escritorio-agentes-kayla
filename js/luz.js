import * as THREE from 'three';
import {
  renderer, scene, state, hemi, sun, fill, roomLights, pendantMat, BG_DAY, BG_NIGHT
} from './core.js';
import { backdropMat } from './sala.js';
import { guard } from './robos.js';
import { clamp, lerp, $ } from './utils.js';

const cSunDay=new THREE.Color(0xfff0d6), cSunNight=new THREE.Color(0x86a0d4), tmpC=new THREE.Color();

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
  pendantMat.emissiveIntensity=lerp(1.1,2.6,t)*(state.glow?1:.5);
  const night=t>.5;
  if(guard&&guard.flash){
    guard.flash.visible=night; guard.flashCone.visible=night;
    guard.flashHand.visible=night; guard.flashBelt.visible=!night;
    guard.flashLensMat.emissiveIntensity=night?3.5:0;
  }
}

export function setMode(night){
  state.night=night;
  $('segDia').classList.toggle('active',!night);
  $('segNoite').classList.toggle('active',night);
  $('modeIcon').textContent=night?'🌙':'☀';
  $('modeLabel').textContent=night?'Noite':'Dia';
  $('modeIcon').style.transform=night?'rotate(0deg)':'rotate(180deg)';
}