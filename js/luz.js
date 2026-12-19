import * as THREE from 'three';
import {
  renderer, scene, state, hemi, sun, fill, ceilLights, lampLight,
  pendantMat, BG_DAY, BG_NIGHT
} from './core.js';
import { backdropMat, dustMat } from './sala.js';
import { bloom } from './postfx.js';
import { guard } from './robos.js';
import { clamp, lerp, $ } from './utils.js';

const cSunDay=new THREE.Color(0xfff0d6), cSunNight=new THREE.Color(0x7f97c8), tmpC=new THREE.Color();

export function applyMode(){
  const t=clamp(state.modeT,0,1);           /* nunca acumula, nunca estoura */
  hemi.intensity=lerp(.34,.16,t);
  sun.intensity=lerp(2.7,.5,t);
  sun.color.copy(tmpC.copy(cSunDay).lerp(cSunNight,t));
  fill.intensity=lerp(.34,.2,t);
  ceilLights.forEach(l=>l.intensity=lerp(3.5,12,t));
  lampLight.intensity=lerp(2,8,t);
  renderer.toneMappingExposure=clamp(lerp(1.0,1.04,t),.8,1.3);
  scene.environmentIntensity=lerp(.40,.26,t);
  scene.background.copy(tmpC.copy(BG_DAY).lerp(BG_NIGHT,t));
  scene.fog.color.copy(scene.background);
  backdropMat.color.copy(tmpC.copy(scene.background).multiplyScalar(.82));
  pendantMat.emissiveIntensity=lerp(1.0,2.4,t);
  bloom.strength=clamp(lerp(.22,.42,t)*clamp(state.neon,0,2),0,.95);
  dustMat.opacity=lerp(.18,.42,t);
  /* lanterna: só à noite na mão; de dia guardada no coldre e apagada */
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