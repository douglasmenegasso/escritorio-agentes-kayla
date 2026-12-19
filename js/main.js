import * as THREE from 'three';
import { renderer, camera, controls, state, ledMats, keyGlowMats } from './core.js';
import { $, clamp, hideLoader, fail, toast, redrawFns, freezeStatic, TAU } from './utils.js';
import { EXEC_REFRESH_MS } from './config.js';
import { room, drawPanel, panelVisible, drawTV, tvVisible, clockHands,
         initVideo, updateVideo, resizeVideo, videoState } from './sala.js';
import { screenJobs, loadExecutions, updateExecutions } from './telas.js';
import { holoGroup } from './moveis.js';
import { robots, updateGroups, updateRobot, updateLabels, markLabelsDirty, bambino } from './robos.js';
import { renderFrame, QUALITY, applyQuality, initialQuality } from './postfx.js';
import { applyMode, syncAutoMode } from './luz.js';
import { frameScene, refit, orientFor, flyTo, updateCamera } from './camera.js';
import { renderExecs } from './ui.js';

try{
  state.quality=initialQuality;
  $('selQuality').value=state.quality;
  frameScene(true);
  controls.update();
  applyQuality(state.quality,true);
  camera.zoom=1.04; camera.updateProjectionMatrix();

  syncAutoMode(true);
  applyMode();
  setInterval(()=>syncAutoMode(false),30000);

  freezeStatic(room);
  initVideo();                 /* não cria iframe nem faz rede: TV desligada */
  resizeVideo();
  markLabelsDirty();

  loadExecutions().then(()=>{ renderExecs(); markLabelsDirty(); });
  setInterval(()=>{ loadExecutions().then(renderExecs); },EXEC_REFRESH_MS);
  addEventListener('visibilitychange',()=>{
    if(document.hidden) return;
    loadExecutions().then(renderExecs);
    syncAutoMode(false);
    markLabelsDirty();
  });

  function onResize(){
    const a=innerWidth/innerHeight, key=orientFor(a).key;
    if(key!==state.orientKey) frameScene(!state.selected); else refit();
    renderer.setSize(innerWidth,innerHeight);
    resizeVideo();
    markLabelsDirty();
  }
  addEventListener('resize',onResize);

  let wdN=0;
  const watchdog=setInterval(()=>{
    wdN++;
    const ok=Number.isFinite(renderer.toneMappingExposure)&&renderer.toneMappingExposure>=.8&&renderer.toneMappingExposure<=1.3
      &&state.modeT>=0&&state.modeT<=1;
    if(!ok){ state.modeT=clamp(state.modeT,0,1); console.warn('[JARVIS] watchdog corrigiu um valor fora de faixa.'); }
    if(wdN>=12){ console.info('[JARVIS] autoteste 60s: exposição estável ✔'); clearInterval(watchdog); }
  },5000);

  const clock=new THREE.Clock();
  let frames=0,fpsTime=0,firstFrame=false,lowFps=0;
  let ledHue=.52, ledAcc=0, clockAcc=0, panelAcc=0, tvAcc=0, execAcc=0, screenAcc=0;
  let lastModeT=-1, lastGlow=null, shadowTick=0;
  const NLED=ledMats.length, NKEY=keyGlowMats.length, NROB=robots.length;

  flyTo(controls.target.clone(),1,700);
  setTimeout(hideLoader,1500);
  setTimeout(()=>{ if(bambino) toast('👑 Bambino (J.A.R.V.I.S.) está na primeira estação, à esquerda'); },2600);

  function animate(){
    requestAnimationFrame(animate);
    const dt=Math.min(clock.getDelta(),.1), t=clock.elapsedTime;

    updateCamera(dt);

    /* blend dia/noite: interpola sempre, mas só reaplica luzes quando muda */
    state.modeT=clamp(state.modeT+(state.modeTarget-state.modeT)*Math.min(1,dt*2.6),0,1);
    if(Math.abs(state.modeT-lastModeT)>2e-4||state.glow!==lastGlow){
      lastModeT=state.modeT; lastGlow=state.glow; applyMode();
    }

    /* LEDs: ciclo de matiz lentíssimo → 8 Hz é imperceptível e 7× mais barato */
    ledHue=(ledHue+dt*.02)%1;
    ledAcc+=dt;
    if(ledAcc>=.125){
      ledAcc=0;
      for(let i=0;i<NLED;i++) ledMats[i].emissive.setHSL((ledHue+i*.17)%1,.85,.6);
      for(let i=0;i<NKEY;i++) keyGlowMats[i].emissive.setHSL((ledHue+.15+i*.11)%1,.85,.55);
    }

    holoGroup.rotation.y=t*.5;
    holoGroup.children[1].rotation.z=t*.7;
    holoGroup.children[2].rotation.z=-t*.5;
    holoGroup.position.y=1.55+Math.sin(t*1.2)*.04;

    updateExecutions(dt);
    updateGroups(dt,t);
    for(let i=0;i<NROB;i++) updateRobot(robots[i],dt,t);
    updateLabels(dt);                    /* portão interno: só recalcula se mudou */

    /* relógio de parede: 12 Hz basta para o ponteiro parecer contínuo */
    clockAcc+=dt;
    if(clockAcc>=.083){
      clockAcc=0;
      const now=new Date();
      const sec=now.getSeconds()+now.getMilliseconds()/1000, min=now.getMinutes()+sec/60, hr=(now.getHours()%12)+min/60;
      clockHands.s.rotation.z=-sec/60*TAU;
      clockHands.m.rotation.z=-min/60*TAU;
      clockHands.h.rotation.z=-hr/12*TAU;
    }

    /* monitores: cada job decide se o conteúdo mudou (assinatura) */
    const mul=QUALITY[state.quality].texMul*(camera.zoom<.8?1.8:1);
    screenAcc+=dt;
    if(screenAcc>=.2){
      const step=screenAcc; screenAcc=0;
      for(let i=0;i<screenJobs.length;i++){
        const j=screenJobs[i]; j.acc+=step;
        if(j.acc<j.interval*mul) continue;
        j.acc=0;
        if(j.sig){ const s=j.sig(); if(s===j.last) continue; j.last=s; }
        j.fn(t);
      }
    }
    /* telão e TV: só quando visíveis; drawPanel ainda filtra por assinatura */
    panelAcc+=dt;
    if(panelAcc>=.4*mul){ panelAcc=0; if(panelVisible()) drawPanel(t); }
    tvAcc+=dt;
    const tvEvery=videoState.on?.5:1.2;
    if(tvAcc>=tvEvery*mul){ tvAcc=0; if(tvVisible()) drawTV(t); }

    execAcc+=dt; if(execAcc>=1){ execAcc=0; renderExecs(); }

    /* sombras: só quando há movimento; parado, 2×/s */
    if(renderer.shadowMap.enabled){
      shadowTick++;
      let moving=false;
      for(let i=0;i<NROB;i++){ const r=robots[i]; if(r.mode!=='home'||r.poseT>.02&&r.poseT<.98){ moving=true; break; } }
      const every=moving?QUALITY[state.quality].shadowEvery:30;
      if(shadowTick%every===0) renderer.shadowMap.needsUpdate=true;
    }

    renderFrame();
    updateVideo();
    if(!firstFrame){ firstFrame=true; hideLoader(); }

    frames++; fpsTime+=dt;
    if(fpsTime>=.5){
      const fps=Math.round(frames/fpsTime); frames=0; fpsTime=0;
      const b=$('fpsChip').querySelector('b'); b.textContent=fps;
      b.className=fps>=48?'fps-ok':fps>=28?'fps-mid':'fps-bad';
      if(!state.userQuality){
        if(fps<30){ lowFps+=.5;
          if(lowFps>=2){
            const next=state.quality==='alta'?'media':'baixa';
            if(next!==state.quality){ applyQuality(next,true); $('selQuality').value=next;
              toast('Ajustei a qualidade para manter fluidez ⚡'); }
            lowFps=0;
          } }
        else lowFps=0;
      }
    }
  }
  animate();

  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>{ redrawFns.forEach(f=>f()); markLabelsDirty(); });
}catch(err){ fail(err); }