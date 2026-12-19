import * as THREE from 'three';
import { renderer, camera, controls, state, stats, reduced,
         neonTargets, ledMats, keyGlowMats, screenMats } from './core.js';
import { $, rand, toast, hhmmss, ddmmyyyy, desde } from './utils.js';
import { AGENTES, EQUIPES, STATUS, STATION_COUNT } from './config.js';
import { robots, robotsGroup } from './robos.js';
import { frameScene, flyTo } from './camera.js';
import { applyQuality, setShadows, renderFrame } from './postfx.js';
import { setMode } from './luz.js';
import { holoMat } from './moveis.js';
import { execOrder, execCounts, EXEC_STATUS, executions } from './telas.js';
import { videoState, setVideoOn, shuffleVideo, toggleVideoSound, openVideoExternal } from './sala.js';

$('roomInfo').textContent=`${STATION_COUNT} estações · ${stats.monitors} monitores`;

function bindRange(id,valId,fmt,cb){
  const el=$(id);
  const paint=()=>{ const p=(el.value-el.min)/(el.max-el.min)*100;
    el.style.setProperty('--p',p+'%'); if(valId) $(valId).textContent=fmt(parseFloat(el.value)); };
  el.addEventListener('input',()=>{ paint(); cb(parseFloat(el.value)); });
  paint(); return {el,paint};
}
const zoomCtl=bindRange('rngZoom','valZoom',v=>v.toFixed(2)+'×',v=>{
  state.zoomHeld=true; camera.zoom=v; camera.updateProjectionMatrix(); state.tween=null; });
zoomCtl.el.addEventListener('change',()=>state.zoomHeld=false);
zoomCtl.el.addEventListener('pointerup',()=>state.zoomHeld=false);
zoomCtl.el.addEventListener('blur',()=>state.zoomHeld=false);
state.zoomSync=()=>{ zoomCtl.el.value=camera.zoom; zoomCtl.paint(); };
controls.addEventListener('change',()=>{ if(!state.zoomHeld) state.zoomSync(); });

bindRange('rngOrbitSpeed','valOrbit',v=>v.toFixed(2),v=>state.orbitSpeed=v);
bindRange('rngFly','valFly',v=>v.toFixed(2),v=>state.flySpeed=v);
bindRange('rngNeon','valNeon',v=>Math.round(v*100)+'%',v=>{ state.neon=v;
  neonTargets.forEach(n=>n.m.emissiveIntensity=n.base*v*(state.glow?1:.45));
  ledMats.forEach(m=>m.emissiveIntensity=2.6*v*(state.glow?1:.45));
  keyGlowMats.forEach(m=>m.emissiveIntensity=1.8*v*(state.glow?1:.45)); });
bindRange('rngScreens','valScreens',v=>Math.round(v*100)+'%',v=>{
  state.screens=v; screenMats.forEach(m=>m.color.setScalar(v)); });
bindRange('rngSpeed','valSpeed',v=>Math.round(v*100)+'%',v=>state.speed=v);
if(reduced){ $('rngSpeed').value=.6; $('rngSpeed').dispatchEvent(new Event('input')); }

$('segDia').onclick=()=>setMode(false);
$('segNoite').onclick=()=>setMode(true);
$('btnMode').onclick=()=>setMode(!state.night);
$('selQuality').onchange=e=>{ state.userQuality=true; applyQuality(e.target.value); };
$('tglShadows').onchange=e=>setShadows(e.target.checked);
$('tglGlow').onchange=e=>{ state.glow=e.target.checked;
  neonTargets.forEach(n=>n.m.emissiveIntensity=n.base*state.neon*(state.glow?1:.45));
  ledMats.forEach(m=>m.emissiveIntensity=2.6*state.neon*(state.glow?1:.45));
  keyGlowMats.forEach(m=>m.emissiveIntensity=1.8*state.neon*(state.glow?1:.45)); };
$('tglOrbit').onchange=e=>{ state.orbit=e.target.checked; };
$('tglLabels').onchange=e=>{ state.labels=e.target.checked; };

/* ---------- TV da DJC / vídeo ---------- */
function refreshVideoInfo(){
  const el=$('videoInfo');
  if(el){
    if(!videoState.ready) el.textContent='preparando a TV…';
    else{
      const bits=[videoState.status];
      if(videoState.title) bits.push(videoState.title);
      if(videoState.warn) bits.push('⚠ '+videoState.warn);
      bits.push(videoState.muted?'mudo':'com som');
      el.textContent=bits.join(' · ');
    }
  }
  const b=$('btnSound');
  if(b) b.textContent=videoState.muted?'🔇 Som':'🔊 Som';
  const t=$('btnVideo');
  if(t){ t.disabled=videoState.busy; t.textContent=videoState.busy?'⏳ Sintonizando…':'🔀 Trocar vídeo'; }
}
videoState.onUpdate=refreshVideoInfo;
$('tglVideo').onchange=e=>{ setVideoOn(e.target.checked);
  toast(e.target.checked?'TV da DJC ligada 📺':'TV da DJC desligada'); };
$('btnVideo').onclick=()=>{ shuffleVideo(); toast('Trocando para outro canal da sua lista 🔀'); };
$('btnSound').onclick=()=>{ const muted=toggleVideoSound();
  toast(muted?'Som do vídeo desligado 🔇':'Som do vídeo ligado 🔊'); };
$('btnVideoOpen').onclick=()=>openVideoExternal();

function setPanel(open){
  document.body.classList.toggle('panel-open',open);
  $('btnPanel').setAttribute('aria-expanded',String(open));
}
function setExec(open){
  document.body.classList.toggle('exec-open',open);
  $('btnExec').setAttribute('aria-expanded',String(open));
}
function setClean(on){ document.body.classList.toggle('clean-view',on); }
$('btnPanel').onclick=()=>setPanel(!document.body.classList.contains('panel-open'));
$('btnCollapse').onclick=()=>setPanel(false);
$('btnExec').onclick=()=>setExec(!document.body.classList.contains('exec-open'));
$('btnExecCollapse').onclick=()=>setExec(false);
$('btnClean').onclick=()=>setClean(true);
$('btnRestore').onclick=()=>setClean(false);
const desk=matchMedia('(min-width:901px)').matches;
setPanel(desk); setExec(desk);

export function deselect(){
  state.selected=null; state.faceView=null; robots.forEach(o=>o.ring.visible=false);
  document.querySelectorAll('.roster-item').forEach(li=>li.classList.remove('active'));
  $('card').classList.remove('show'); $('cardProgFill').style.width='0'; $('legend').style.display='';
}
function resetCamera(){ deselect(); frameScene(true); flyTo(controls.target.clone(),1,700); }
$('btnReset').onclick=resetCamera;
$('btnOverview').onclick=resetCamera;
$('btnCardClose').onclick=deselect;

$('btnRandom').onclick=()=>{
  const h=Math.random();
  ledMats.forEach((m,i)=>m.emissive.setHSL((h+i*.17)%1,.85,.6));
  keyGlowMats.forEach((m,i)=>m.emissive.setHSL((h+.4+i*.11)%1,.85,.6));
  holoMat.emissive.setHSL((h+.55)%1,.9,.6);
  toast('Luzes re-sorteadas 🎲');
};
$('btnExport').onclick=()=>{
  renderFrame();
  const a=document.createElement('a');
  a.download='jarvis-office.png'; a.href=renderer.domElement.toDataURL('image/png'); a.click();
  toast('PNG exportado 📸');
};
function faceView(){
  const r=state.selected; if(!r) return;
  state.faceView=r;
  const p=new THREE.Vector3(); r.head.getWorldPosition(p); p.y+=.05;
  flyTo(p,6.5,850); toast('O agente virou para você — olhos piscando 👀');
}
$('btnFace').onclick=faceView;

addEventListener('keydown',e=>{
  if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  const k=e.key.toLowerCase();
  if(k==='n') setMode(!state.night);
  if(k==='r') resetCamera();
  if(k==='e') $('btnExport').click();
  if(k==='f') faceView();
  if(k==='x') setExec(!document.body.classList.contains('exec-open'));
  if(k==='c') setPanel(!document.body.classList.contains('panel-open'));
  if(k==='h') setClean(!document.body.classList.contains('clean-view'));
  if(k==='l'){ $('tglLabels').checked=!$('tglLabels').checked; $('tglLabels').dispatchEvent(new Event('change')); }
  if(k==='o'){ $('tglOrbit').checked=!$('tglOrbit').checked; $('tglOrbit').dispatchEvent(new Event('change')); }
});

/* ---------- roster + legenda ---------- */
const rosterEl=$('roster');
AGENTES.forEach(a=>{
  const li=document.createElement('li');
  li.className='roster-item'+(a.lead?' lead':''); li.dataset.aid=a.id;
  li.innerHTML=`<span class="dot" style="color:${EQUIPES[a.equipe].cor};background:${EQUIPES[a.equipe].cor}"></span>
    <span><span class="nm">${a.lead?'👑 ':''}${a.nome}</span><br><span class="cg">${a.cargo}</span></span>
    <span class="st" style="background:${STATUS[a.status].cor};box-shadow:0 0 6px ${STATUS[a.status].cor}" title="${STATUS[a.status].txt}"></span>`;
  li.onclick=()=>selectRobot(a.id,true);
  rosterEl.appendChild(li);
});
$('agentCount').textContent=AGENTES.length;
Object.entries(EQUIPES).forEach(([k,e])=>{
  const n=AGENTES.filter(a=>a.equipe===k).length;
  const s=document.createElement('span'); s.className='chip';
  s.innerHTML=`<span class="dot" style="color:${e.cor};background:${e.cor}"></span>${e.nome} · ${n}`;
  $('legend').appendChild(s);
});

export function selectRobot(aid,fly){
  const r=robots.find(r=>r.a.id===aid); if(!r) return;
  state.selected=r; state.faceView=null;
  robots.forEach(o=>o.ring.visible=(o===r));
  document.querySelectorAll('.roster-item').forEach(li=>li.classList.toggle('active',li.dataset.aid===aid));
  const a=r.a,eq=EQUIPES[a.equipe],st=STATUS[a.status];
  $('cardName').textContent=(a.lead?'👑 ':'')+a.nome; $('cardRole').textContent=a.cargo;
  const te=$('cardTeam'); te.textContent=eq.nome; te.style.color=eq.cor; te.style.borderColor=eq.cor;
  $('cardStatusDot').style.color=st.cor; $('cardStatusDot').style.background=st.cor;
  $('cardStatusText').textContent=st.txt; $('cardStatusText').style.color=st.cor;
  $('cardTask').textContent=a.tarefa; $('cardProgVal').textContent=a.prog+'%';
  $('card').classList.add('show'); $('legend').style.display='none';
  requestAnimationFrame(()=>$('cardProgFill').style.width=a.prog+'%');
  if(fly){ const p=new THREE.Vector3(); r.root.getWorldPosition(p); p.y+=1.0; flyTo(p,3.2,750); }
}

/* =====================================================================
   LISTA DE EXECUÇÕES — atualização PONTUAL no DOM, sem piscar.
===================================================================== */
const execList=$('execList');
const execNodes=new Map();
const lastCounts={ex:-1,fi:-1,ok:-1};
let lastStamp='';

function createExecNode(e){
  const li=document.createElement('li');
  li.className='exe enter '+e.status;
  const l1=document.createElement('div'); l1.className='l1';
  const ag=document.createElement('span'); ag.className='ag';
  const st=document.createElement('span'); st.className='st';
  l1.append(ag,st);
  const tt=document.createElement('div'); tt.className='tt';
  const bar=document.createElement('div'); bar.className='bar';
  const fill=document.createElement('i'); bar.appendChild(fill);
  const l2=document.createElement('div'); l2.className='l2';
  const id=document.createElement('span'); const meta=document.createElement('span');
  l2.append(id,meta);
  li.append(l1,tt,bar,l2);
  const cor=EQUIPES[e.equipe].cor;
  ag.textContent=e.nome; ag.style.color=cor;
  tt.textContent=e.titulo;
  id.textContent=e.id;
  const refs={li,ag,st,tt,fill,meta,status:'',pct:-1,metaTxt:''};
  setTimeout(()=>li.classList.remove('enter'),400);
  return refs;
}
function patchExecNode(n,e){
  if(n.status!==e.status){
    n.li.classList.remove('executando','fila','concluido','falha');
    n.li.classList.add(e.status);
    n.st.textContent=EXEC_STATUS[e.status].txt;
    n.st.style.color=EXEC_STATUS[e.status].cor;
    n.status=e.status;
  }
  const pct=Math.round(e.prog*100);
  if(n.pct!==pct){ n.fill.style.width=pct+'%'; n.pct=pct; }
  const tempo=(e.status==='concluido'||e.status==='falha')
    ? `concluído ${desde(e.fim||Date.now())}`
    : e.status==='fila' ? `criado ${desde(e.inicio)}` : `em curso ${desde(e.inicio)}`;
  const metaTxt=`${tempo} · ${pct}%`;
  if(n.metaTxt!==metaTxt){ n.meta.textContent=metaTxt; n.metaTxt=metaTxt; }
}
export function renderExecs(){
  const c=execCounts();
  if(c.ex!==lastCounts.ex){ $('stExec').textContent=c.ex; lastCounts.ex=c.ex; }
  if(c.fi!==lastCounts.fi){ $('stFila').textContent=c.fi; lastCounts.fi=c.fi; }
  if(c.ok!==lastCounts.ok){ $('stOk').textContent=c.ok; lastCounts.ok=c.ok; }
  const stamp=hhmmss();
  if(stamp!==lastStamp){ $('execStamp').textContent=stamp; lastStamp=stamp; }

  const alive=new Set();
  const ordered=executions.slice().sort((a,b)=>b.inicio-a.inicio).slice(0,12);
  ordered.forEach(e=>{
    alive.add(e.id);
    let n=execNodes.get(e.id);
    if(!n){
      n=createExecNode(e);
      execNodes.set(e.id,n);
      execList.insertBefore(n.li,execList.firstChild);
    }
    patchExecNode(n,e);
  });
  execNodes.forEach((n,id)=>{
    if(!alive.has(id)){ n.li.remove(); execNodes.delete(id); }
  });
}
renderExecs();
refreshVideoInfo();

/* ---------- clique / hover ---------- */
const raycaster=new THREE.Raycaster(), ndc=new THREE.Vector2();
let downInfo=null, hoverThrottle=0;
function pick(cx,cy){
  ndc.set(cx/innerWidth*2-1,-(cy/innerHeight)*2+1);
  raycaster.setFromCamera(ndc,camera);
  const hits=raycaster.intersectObjects(robotsGroup.children,true);
  for(const h of hits){ let o=h.object; while(o){ if(o.userData.aid) return o.userData.aid; o=o.parent; } }
  return null;
}
renderer.domElement.addEventListener('pointerdown',e=>{ downInfo={x:e.clientX,y:e.clientY,t:performance.now(),b:e.button}; });
renderer.domElement.addEventListener('pointerup',e=>{
  if(!downInfo||downInfo.b!==0) return;
  if(Math.hypot(e.clientX-downInfo.x,e.clientY-downInfo.y)<7&&performance.now()-downInfo.t<500){
    const aid=pick(e.clientX,e.clientY); if(aid) selectRobot(aid,true); }
  downInfo=null;
});
renderer.domElement.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch') return;
  const now=performance.now(); if(now-hoverThrottle<110) return; hoverThrottle=now;
  const aid=pick(e.clientX,e.clientY);
  state.hovered=aid?robots.find(r=>r.a.id===aid):null;
  renderer.domElement.style.cursor=aid?'pointer':'grab';
});

export function tickHudClock(){
  const n=new Date();
  $('clockDate').textContent=ddmmyyyy(n);
  $('clockTime').textContent=hhmmss(n);
}
tickHudClock(); setInterval(tickHudClock,1000);