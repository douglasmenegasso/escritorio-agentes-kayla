import * as THREE from 'three';
import { renderer, camera, controls, state, stats, reduced,
         neonTargets, ledMats, keyGlowMats, screenMats } from './core.js';
import { $, toast, hhmmss, ddmmyyyy, desde } from './utils.js';
import { AGENTES, EQUIPES, STATION_COUNT, EXEC_SOURCE } from './config.js';
import { robots, robotsGroup, markLabelsDirty } from './robos.js';
import { frameScene, flyTo, setPanIntent, clearPanIntent } from './camera.js';
import { applyQuality, setShadows, setGlow, renderFrame, QUALITY, refreshEmissive } from './postfx.js';
import { setMode, setAutoMode, cycleMode } from './luz.js';
import { holoMat } from './moveis.js';
import { execOrder, execCounts, execStore, execsForAgent, execLabel, EXEC_STATUS, loadExecutions } from './telas.js';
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
bindRange('rngNeon','valNeon',v=>Math.round(v*100)+'%',v=>{ state.neon=v; refreshEmissive(); });
bindRange('rngScreens','valScreens',v=>Math.round(v*100)+'%',v=>{
  state.screens=v; screenMats.forEach(m=>m.color.setScalar(v)); });
bindRange('rngSpeed','valSpeed',v=>Math.round(v*100)+'%',v=>state.speed=v);
if(reduced){ $('rngSpeed').value=.6; $('rngSpeed').dispatchEvent(new Event('input')); }

/* ---------- D-pad: mesma direção das teclas e do arrastar ---------- */
['up','down','left','right'].forEach(dir=>{
  const b=$('pad-'+dir); if(!b) return;
  const on=e=>{ e.preventDefault(); setPanIntent(dir,true); b.classList.add('on'); };
  const off=()=>{ setPanIntent(dir,false); b.classList.remove('on'); };
  b.addEventListener('pointerdown',on);
  b.addEventListener('pointerup',off);
  b.addEventListener('pointerleave',off);
  b.addEventListener('pointercancel',off);
  b.addEventListener('contextmenu',e=>e.preventDefault());
});
addEventListener('pointerup',()=>{ clearPanIntent();
  ['up','down','left','right'].forEach(d=>{ const b=$('pad-'+d); if(b) b.classList.remove('on'); }); });

$('segAuto').onclick=()=>{ setAutoMode(); toast('Ciclo automático pelo relógio 🕒'); };
$('segDia').onclick=()=>{ setMode(false); toast('Dia forçado ☀ · clique Auto para voltar'); };
$('segNoite').onclick=()=>{ setMode(true); toast('Noite forçada 🌙 · clique Auto para voltar'); };
$('btnMode').onclick=()=>cycleMode();

/* ---------- qualidade: lembra a escolha e sincroniza os toggles ---------- */
function syncQualityUI(){
  const p=QUALITY[state.quality];
  $('selQuality').value=state.quality;
  const sh=$('tglShadows'), gl=$('tglGlow');
  sh.checked=p.shadows&&state.shadows; sh.disabled=!p.shadows;
  gl.checked=state.glow; gl.disabled=p.glow<=0;
  const note=$('qualityNote');
  if(note) note.textContent=state.quality==='baixa'
    ? 'Leve: sem sombras, sem brilho, resolução reduzida'
    : state.quality==='media'?'Média: sombras simples e brilho reduzido':'Alta: tudo ligado';
}
state.qualitySync=syncQualityUI;
$('selQuality').onchange=e=>{ state.userQuality=true; applyQuality(e.target.value); };
$('tglShadows').onchange=e=>setShadows(e.target.checked);
$('tglGlow').onchange=e=>setGlow(e.target.checked);
$('tglOrbit').onchange=e=>{ state.orbit=e.target.checked; };
$('tglLabels').onchange=e=>{ state.labels=e.target.checked; markLabelsDirty(); };
syncQualityUI();

/* ---------- TV: interruptor sempre reflete o estado real ---------- */
function refreshVideoInfo(){
  const tg=$('tglVideo'); if(tg) tg.checked=!!videoState.on;
  const el=$('videoInfo');
  if(el){
    if(!videoState.on) el.textContent='TV desligada · ligue para sintonizar um dos seus 16 canais';
    else{
      const bits=[videoState.status||'—'];
      if(videoState.handle) bits.push(videoState.handle);
      if(videoState.warn) bits.push('⚠ '+videoState.warn);
      bits.push(videoState.muted?'mudo':'com som');
      el.textContent=bits.filter(Boolean).join(' · ');
    }
  }
  const b=$('btnSound');
  if(b){ b.textContent=videoState.muted?'🔇 Som':'🔊 Som'; b.disabled=!videoState.on; }
  const t=$('btnVideo');
  if(t){ t.disabled=videoState.busy; t.textContent=videoState.busy?'⏳ Sintonizando…':(videoState.on?'🔀 Trocar vídeo':'📺 Ligar e sortear'); }
}
videoState.onUpdate=refreshVideoInfo;
$('tglVideo').checked=false;
$('tglVideo').onchange=e=>{ setVideoOn(e.target.checked);
  toast(e.target.checked?'TV da DJC ligada 📺':'TV da DJC desligada'); };
$('btnVideo').onclick=()=>{ shuffleVideo(); toast(videoState.on?'Trocando para outro canal da sua lista 🔀':'Ligando a TV da DJC 📺'); };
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
  $('card').classList.remove('show');
  $('cardProg').style.display='none'; $('cardProgFill').style.width='0';
  $('legend').style.display='';
  markLabelsDirty();
}
/* Enquadrar / R: zera zoom E pan (frameScene limpa o resíduo do damping) */
function resetCamera(){
  deselect(); clearPanIntent();
  frameScene(true);
  flyTo(controls.target.clone(),1,600);
}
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
  state.faceView=r; markLabelsDirty();
  const p=new THREE.Vector3(); r.head.getWorldPosition(p); p.y+=.05;
  flyTo(p,6.5,850); toast('O agente virou para você — olhos piscando 👀');
}
$('btnFace').onclick=faceView;

addEventListener('keydown',e=>{
  if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  const k=e.key.toLowerCase();
  if(k==='n') cycleMode();
  if(k==='r') resetCamera();
  if(k==='e') $('btnExport').click();
  if(k==='f') faceView();
  if(k==='x') setExec(!document.body.classList.contains('exec-open'));
  if(k==='c') setPanel(!document.body.classList.contains('panel-open'));
  if(k==='h') setClean(!document.body.classList.contains('clean-view'));
  if(k==='l'){ $('tglLabels').checked=!$('tglLabels').checked; $('tglLabels').dispatchEvent(new Event('change')); }
  if(k==='o'){ $('tglOrbit').checked=!$('tglOrbit').checked; $('tglOrbit').dispatchEvent(new Event('change')); }
});

/* ---------- roster ---------- */
const rosterEl=$('roster');
const rosterDots=new Map();
AGENTES.forEach(a=>{
  const li=document.createElement('li');
  li.className='roster-item'+(a.lead?' lead':''); li.dataset.aid=a.id;
  li.innerHTML=`<span class="dot" style="color:${EQUIPES[a.equipe].cor};background:${EQUIPES[a.equipe].cor}"></span>
    <span><span class="nm">${a.lead?'👑 ':''}${a.nome}</span><br><span class="cg">${a.cargo}</span></span>
    <span class="st"></span>`;
  li.onclick=()=>selectRobot(a.id,true);
  rosterEl.appendChild(li);
  rosterDots.set(a.id,li.querySelector('.st'));
});
$('agentCount').textContent=AGENTES.length;
Object.entries(EQUIPES).forEach(([k,e])=>{
  const n=AGENTES.filter(a=>a.equipe===k).length;
  const s=document.createElement('span'); s.className='chip';
  s.innerHTML=`<span class="dot" style="color:${e.cor};background:${e.cor}"></span>${e.nome} · ${n}`;
  $('legend').appendChild(s);
});
function agentState(name){ const list=execsForAgent(name); return list.length?list[0]:null; }
function paintRoster(){
  rosterDots.forEach((dot,id)=>{
    const a=AGENTES.find(x=>x.id===id);
    const e=agentState(a&&a.nome);
    const cor=e?EXEC_STATUS[e.estado].cor:'#4b5568';
    const title=e?`${execLabel(e)}: ${e.tarefa}`:'nenhuma execução registrada agora';
    if(dot.dataset.cor!==cor){ dot.style.background=cor; dot.style.boxShadow=e?`0 0 6px ${cor}`:'none'; dot.dataset.cor=cor; }
    if(dot.title!==title) dot.title=title;
  });
}
export function selectRobot(aid,fly){
  const r=robots.find(r=>r.a.id===aid); if(!r) return;
  state.selected=r; state.faceView=null; markLabelsDirty();
  robots.forEach(o=>o.ring.visible=(o===r));
  document.querySelectorAll('.roster-item').forEach(li=>li.classList.toggle('active',li.dataset.aid===aid));
  const a=r.a,eq=EQUIPES[a.equipe];
  $('cardName').textContent=(a.lead?'👑 ':'')+a.nome; $('cardRole').textContent=a.cargo;
  const te=$('cardTeam'); te.textContent=eq.nome; te.style.color=eq.cor; te.style.borderColor=eq.cor;
  $('card').classList.add('show'); $('legend').style.display='none';
  paintCardTask(a);
  if(fly){ const p=new THREE.Vector3(); r.root.getWorldPosition(p); p.y+=1.0; flyTo(p,3.2,750); }
}
function paintCardTask(a){
  const e=agentState(a&&a.nome);
  const dot=$('cardStatusDot'), txt=$('cardStatusText'), prog=$('cardProg');
  if(!e){
    dot.style.color='#4b5568'; dot.style.background='#4b5568';
    txt.textContent='sem execução registrada'; txt.style.color='#a3aec3';
    $('cardTask').textContent='Nenhuma execução deste agente em execucoes.json agora.';
    prog.style.display='none'; $('cardProgFill').style.width='0';
    return;
  }
  const st=EXEC_STATUS[e.estado];
  dot.style.color=st.cor; dot.style.background=st.cor;
  txt.textContent=execLabel(e); txt.style.color=st.cor;
  const bits=[e.tarefa];
  if(e.inicio!==null) bits.push(`início ${hhmmss(new Date(e.inicio))} · ${desde(e.inicio)}`);
  $('cardTask').textContent=bits.join(' — ');
  if(e.progresso!==null){
    prog.style.display='';
    $('cardProgVal').textContent=e.progresso+'%';
    $('cardProgFill').style.width=e.progresso+'%';
  } else { prog.style.display='none'; $('cardProgFill').style.width='0'; }
}

/* ---------- execuções: patch pontual ---------- */
const execList=$('execList');
const execEmpty=$('execEmpty');
const execNodes=new Map();
const lastCounts={andamento:-1,fila:-1,concluida:-1};
let lastStamp='', lastEmpty='', lastVer=-1, lastSec=-1;
function createExecNode(e){
  const li=document.createElement('li');
  li.className='exe enter '+e.estado;
  const l1=document.createElement('div'); l1.className='l1';
  const ag=document.createElement('span'); ag.className='ag';
  const st=document.createElement('span'); st.className='st';
  l1.append(ag,st);
  const tt=document.createElement('div'); tt.className='tt';
  const bar=document.createElement('div'); bar.className='bar';
  const fill=document.createElement('i'); bar.appendChild(fill);
  const l2=document.createElement('div'); l2.className='l2';
  const time=document.createElement('span'); const pct=document.createElement('span');
  l2.append(time,pct);
  li.append(l1,tt,l2);
  const refs={li,ag,st,tt,bar,fill,l2,time,pct,
    estado:'',label:'',agente:'',tarefa:'',pctVal:null,timeTxt:'',hasBar:null,hasL2:null};
  setTimeout(()=>li.classList.remove('enter'),400);
  return refs;
}
function patchExecNode(n,e){
  if(n.estado!==e.estado){
    n.li.classList.remove('andamento','fila','concluida','falha','pausada','indefinido');
    n.li.classList.add(e.estado);
    n.st.style.color=EXEC_STATUS[e.estado].cor;
    n.estado=e.estado;
  }
  const label=execLabel(e);
  if(n.label!==label){ n.st.textContent=label; n.label=label; }
  const agente=e.agente||'sem agente informado';
  if(n.agente!==agente){ n.ag.textContent=agente; n.agente=agente; }
  const cor=e.agente?EXEC_STATUS[e.estado].cor:'#8b96ad';
  if(n.ag.dataset.cor!==cor){ n.ag.style.color=cor; n.ag.dataset.cor=cor; }
  if(n.tarefa!==e.tarefa){ n.tt.textContent=e.tarefa; n.tarefa=e.tarefa; }
  const hasBar=e.progresso!==null;
  if(n.hasBar!==hasBar){
    if(hasBar){ if(!n.bar.parentNode) n.li.insertBefore(n.bar,n.l2); }
    else if(n.bar.parentNode) n.bar.remove();
    n.hasBar=hasBar;
  }
  if(hasBar&&n.pctVal!==e.progresso){ n.fill.style.width=e.progresso+'%'; n.pctVal=e.progresso; }
  const timeTxt=e.inicio!==null?`início ${hhmmss(new Date(e.inicio))} · ${desde(e.inicio)}`:'';
  if(n.timeTxt!==timeTxt){ n.time.textContent=timeTxt; n.timeTxt=timeTxt; }
  const pctTxt=hasBar?e.progresso+'%':'';
  if(n.pct.textContent!==pctTxt) n.pct.textContent=pctTxt;
  const hasL2=!!timeTxt||!!pctTxt;
  if(n.hasL2!==hasL2){
    if(hasL2){ if(!n.l2.parentNode) n.li.appendChild(n.l2); }
    else if(n.l2.parentNode) n.l2.remove();
    n.hasL2=hasL2;
  }
}
function paintEmpty(){
  const s=execStore.status;
  let html='';
  if(s==='loading') html='<h3>Lendo execucoes.json…</h3><p>Buscando as execuções reais gravadas pelo Bambino.</p>';
  else if(s==='error') html=`<h3>Nenhuma execução agora</h3><p>Não foi possível ler <code>${EXEC_SOURCE}</code>.<br>${execStore.error||'falha de leitura'}</p>`;
  else html=`<h3>Nenhuma execução agora</h3><p><code>${EXEC_SOURCE}</code> não tem itens no momento.<br>A lista aparece quando houver tarefa real.</p>`;
  if(html!==lastEmpty){ execEmpty.innerHTML=html; lastEmpty=html; }
}
export function renderExecs(){
  const sec=Math.floor(Date.now()/1000);
  const ver=execStore.loadedAt||0;
  if(ver===lastVer&&sec===lastSec) return;
  lastVer=ver; lastSec=sec;
  const c=execCounts();
  if(c.andamento!==lastCounts.andamento){ $('stExec').textContent=c.andamento; lastCounts.andamento=c.andamento; }
  if(c.fila!==lastCounts.fila){ $('stFila').textContent=c.fila; lastCounts.fila=c.fila; }
  if(c.concluida!==lastCounts.concluida){ $('stOk').textContent=c.concluida; lastCounts.concluida=c.concluida; }
  const items=execOrder();
  const has=items.length>0;
  execEmpty.style.display=has?'none':'';
  execList.style.display=has?'':'none';
  if(!has) paintEmpty();
  const alive=new Set();
  for(let i=0;i<items.length;i++){
    const e=items[i]; alive.add(e.key);
    let n=execNodes.get(e.key);
    if(!n){ n=createExecNode(e); execNodes.set(e.key,n); execList.appendChild(n.li); }
    patchExecNode(n,e);
  }
  execNodes.forEach((n,key)=>{ if(!alive.has(key)){ n.li.remove(); execNodes.delete(key); } });
  for(let i=0;i<items.length;i++){
    const n=execNodes.get(items[i].key);
    if(n&&execList.children[i]!==n.li) execList.insertBefore(n.li,execList.children[i]||null);
  }
  const stamp=execStore.loadedAt?hhmmss(new Date(execStore.loadedAt)):'--:--:--';
  if(stamp!==lastStamp){ $('execStamp').textContent=stamp; lastStamp=stamp; }
  const src=`fonte ${EXEC_SOURCE} · ${c.total} ${c.total===1?'item real':'itens reais'}`;
  const srcEl=$('execSource');
  if(srcEl&&srcEl.textContent!==src) srcEl.textContent=src;
  paintRoster();
  if(state.selected) paintCardTask(state.selected.a);
}
$('btnExecRefresh').onclick=()=>{
  loadExecutions().then(()=>{ lastVer=-1; renderExecs(); markLabelsDirty();
    toast(execStore.status==='error'?'Não foi possível ler execucoes.json':'Execuções reais atualizadas 🔄'); });
};
renderExecs();
refreshVideoInfo();

/* ---------- clique / hover ---------- */
const raycaster=new THREE.Raycaster(), ndc=new THREE.Vector2();
let downInfo=null, hoverThrottle=0, lastHover=null;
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
  const now=performance.now(); if(now-hoverThrottle<160) return; hoverThrottle=now;
  const aid=pick(e.clientX,e.clientY);
  const h=aid?robots.find(r=>r.a.id===aid):null;
  if(h!==lastHover){ lastHover=h; state.hovered=h; markLabelsDirty(); }
  renderer.domElement.style.cursor=aid?'pointer':'grab';
});

export function tickHudClock(){
  const n=new Date();
  $('clockDate').textContent=ddmmyyyy(n);
  $('clockTime').textContent=hhmmss(n);
}
tickHudClock(); setInterval(tickHudClock,1000);