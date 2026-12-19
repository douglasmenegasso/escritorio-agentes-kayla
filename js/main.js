import * as THREE from 'three';
import { renderer, camera, controls, state, stats, collapseStatic,
         ledMats, keyGlowMats } from './core.js';
import { $, clamp, hideLoader, fail, toast, redrawFns, freezeStatic, TAU } from './utils.js';
import { EXEC_REFRESH_MS } from './config.js';
import { room, drawPanel, panelVisible, drawTV, tvVisible, clockHands,
         initVideo, updateVideo, resizeVideo, videoState } from './sala.js';
import { screenJobs, loadExecutions, updateExecutions } from './telas.js';
import { holoGroup } from './moveis.js';
import { robots, updateGroups, updateRobot, updateLabels, markLabelsDirty, bambino } from './robos.js';
import { renderFrame, QUALITY, applyQuality, initialQuality,
         setVideoLoad, recoverRenderer } from './postfx.js';
import { applyMode, syncAutoMode } from './luz.js';
import { frameScene, refit, orientFor, flyTo, updateCamera, cameraBusy } from './camera.js';
import { renderExecs } from './ui.js';

try{
  state.quality=initialQuality;
  $('selQuality').value=initialQuality;
  frameScene(true);
  applyQuality(initialQuality,true);
  camera.zoom=1.04; camera.updateProjectionMatrix();

  syncAutoMode(true);
  applyMode();
  setInterval(()=>syncAutoMode(false),30000);

  collapseStatic(room);
  freezeStatic(room);
  initVideo();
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
    if(!ok){ state.modeT=clamp(state.modeT,0,1); }
    if(wdN>=12){ console.info('[JARVIS] 60s ok · draw calls:',renderer.info.render.calls); clearInterval(watchdog); }
  },5000);

  const clock=new THREE.Clock();
  let frames=0,fpsTime=0,firstFrame=false,lowFps=0;
  let ledHue=.52, ledAcc=0, clockAcc=0, panelAcc=0, tvAcc=0, execAcc=0, screenAcc=0;
  let lastModeT=-1, lastGlow=-1, shadowTick=0, holoAcc=0;
  let lastVideoOn=false, recoverAt=0;
  const NLED=ledMats.length, NKEY=keyGlowMats.length, NROB=robots.length;
  const holoR1=holoGroup.children[1], holoR2=holoGroup.children[2];
  const fpsChip=$('fpsChip'), fpsB=fpsChip.querySelector('b');

  flyTo(controls.target.clone(),1,650);
  setTimeout(hideLoader,1500);
  setTimeout(()=>{ if(bambino) toast('👑 Bambino (J.A.R.V.I.S.) está na primeira estação, à esquerda'); },2600);

  function animate(){
    requestAnimationFrame(animate);
    const dt=Math.min(clock.getDelta(),.1), t=clock.elapsedTime;

    updateCamera(dt);
    const busy=cameraBusy();
    const vl=!!videoState.on;

    /* borda de ligar/desligar o vídeo: alivia a cena e recupera o renderer */
    if(vl!==lastVideoOn){
      lastVideoOn=vl;
      setVideoLoad(vl);
      if(!vl){ recoverRenderer(); recoverAt=t+1.2; }
      markLabelsDirty();
    }
    if(recoverAt&&t>recoverAt){ recoverAt=0; recoverRenderer(); markLabelsDirty(); }

    state.modeT=clamp(state.modeT+(state.modeTarget-state.modeT)*Math.min(1,dt*2.6),0,1);
    const gnow=state.glow?state.glowScale:0;
    if(Math.abs(state.modeT-lastModeT)>2e-4||gnow!==lastGlow){
      lastModeT=state.modeT; lastGlow=gnow; applyMode();
    }

    ledHue=(ledHue+dt*.02)%1;
    ledAcc+=dt;
    if(ledAcc>=.2&&state.glow){
      ledAcc=0;
      for(let i=0;i<NLED;i++) ledMats[i].emissive.setHSL((ledHue+i*.17)%1,.85,.6);
      for(let i=0;i<NKEY;i++) keyGlowMats[i].emissive.setHSL((ledHue+.15+i*.11)%1,.85,.55);
    }

    holoAcc+=dt;
    if(holoAcc>=(busy?.06:.05)){
      holoAcc=0;
      holoGroup.rotation.y=t*.5;
      holoR1.rotation.z=t*.7;
      holoR2.rotation.z=-t*.5;
      holoGroup.position.y=1.55+Math.sin(t*1.2)*.04;
    }

    updateExecutions(dt);
    updateGroups(dt,t);
    /* idle: 20 Hz em Leve, 30 Hz nos outros; com vídeo, 15 Hz */
    const idleStep=vl?.0667:(state.quality==='baixa'?.05:.0333);
    for(let i=0;i<NROB;i++){
      const r=robots[i];
      r.animAcc+=dt;
      const idle=r.mode==='home'&&state.faceView!==r&&!(r.group&&r.group.state==='chat');
      if(idle&&r.animAcc<idleStep) continue;
      const use=r.animAcc; r.animAcc=0;
      updateRobot(r,use,t);
    }
    /* órbita/arrastar: recoleta das etiquetas mais espaçada */
    updateLabels(dt,busy?.28:(vl?.22:.15));

    clockAcc+=dt;
    if(clockAcc>=.125){
      clockAcc=0;
      const now=new Date();
      const sec=now.getSeconds()+now.getMilliseconds()/1000, min=now.getMinutes()+sec/60, hr=(now.getHours()%12)+min/60;
      clockHands.s.rotation.z=-sec/60*TAU;
      clockHands.m.rotation.z=-min/60*TAU;
      clockHands.h.rotation.z=-hr/12*TAU;
    }

    const mul=QUALITY[state.quality].texMul*(vl?2:1)*(busy?1.5:1);
    screenAcc+=dt;
    if(screenAcc>=.25){
      const step=screenAcc; screenAcc=0;
      for(let i=0;i<screenJobs.length;i++){
        const j=screenJobs[i]; j.acc+=step;
        if(j.acc<j.interval*mul) continue;
        j.acc=0;
        if(j.sig){ const s=j.sig(); if(s===j.last) continue; j.last=s; }
        j.fn(t);
      }
    }
    panelAcc+=dt;
    if(panelAcc>=.5*mul){ panelAcc=0; if(panelVisible()) drawPanel(t); }
    tvAcc+=dt;
    const tvEvery=vl?.5:2;
    if(tvAcc>=tvEvery*mul){ tvAcc=0; if(tvVisible()) drawTV(t); }

    execAcc+=dt; if(execAcc>=1){ execAcc=0; renderExecs(); }

    if(renderer.shadowMap.enabled){
      shadowTick++;
      let moving=false;
      for(let i=0;i<NROB;i++){ const r=robots[i];
        if(r.mode!=='home'||(r.poseT>.02&&r.poseT<.98)){ moving=true; break; } }
      const every=(moving?QUALITY[state.quality].shadowEvery:60)*(vl?2:1);
      if(shadowTick%every===0) renderer.shadowMap.needsUpdate=true;
    }

    renderFrame();
    updateVideo();
    if(!firstFrame){ firstFrame=true; hideLoader(); }

    frames++; fpsTime+=dt;
    if(fpsTime>=.5){
      const fps=Math.round(frames/fpsTime); frames=0; fpsTime=0;
      fpsB.textContent=fps;
      fpsB.className=fps>=48?'fps-ok':fps>=28?'fps-mid':'fps-bad';
      stats.draws=renderer.info.render.calls;
      fpsChip.title=`${stats.draws} draw calls · pixelRatio ${renderer.getPixelRatio().toFixed(2)} · qualidade ${state.quality}${vl?' · vídeo ligado':''}`;
      if(!state.userQuality&&!vl){
        if(fps<30){ lowFps+=.5;
          if(lowFps>=2){
            const next=state.quality==='alta'?'media':'baixa';
            if(next!==state.quality){ applyQuality(next,true); $('selQuality').value=next;
              toast('Ajustei a qualidade para manter fluidez ⚡'); }
            lowFps=0;
          } }
        else lowFps=0;
      } else lowFps=0;
    }
  }
  animate();

  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>{ redrawFns.forEach(f=>f()); markLabelsDirty(); });
}catch(err){ fail(err); }