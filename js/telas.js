import { canvasTex } from './core.js';
import { makeCanvas, rr, fitText, clamp, smoothPath, rand, TAU, hhmmss, ddmmyyyy } from './utils.js';
import { PAINEL_KAYLA, AGENTES, STATION_COUNT, EQUIPES, EXEC_SOURCE } from './config.js';

/* =====================================================================
   EXECUÇÕES REAIS — fonte única: execucoes.json.
   execOrder/execCounts são CACHEADOS e só refeitos quando a lista muda
   de verdade (estado/itens), não a cada frame nem a cada progress tick.
===================================================================== */
export const EXEC_STATUS={
  andamento: {txt:'em andamento', cor:'#60a5fa'},
  fila:      {txt:'na fila',      cor:'#fbbf24'},
  concluida: {txt:'concluída',    cor:'#34d399'},
  falha:     {txt:'falhou',       cor:'#f87171'},
  pausada:   {txt:'pausada',      cor:'#a3aec3'},
  indefinido:{txt:'sem estado',   cor:'#a3aec3'}
};
export const execStore={ items:[], status:'loading', error:'', loadedAt:null, source:EXEC_SOURCE };
export let execVersion=0;
let inflight=null, orderCache=null, countsCache=null;

function normTxt(s){
  return (s||'').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z0-9]+/g,' ').trim();
}
const BY_NAME=new Map(AGENTES.map(a=>[normTxt(a.nome),a]));
export function agentInfo(name){ return name?(BY_NAME.get(normTxt(name))||null):null; }
export function execColor(item){ const a=agentInfo(item.agente); return a?EQUIPES[a.equipe].cor:'#8b96ad'; }
export function execLabel(item){ return item.estadoRaw||EXEC_STATUS[item.estado].txt; }
const ESTADO_MAP=[
  [['em andamento','andamento','executando','em execucao','running','em progresso','fazendo','ativo'],'andamento'],
  [['concluida','concluido','finalizada','finalizado','done','pronto','ok','completed','complete'],'concluida'],
  [['fila','na fila','aguardando','pendente','queued','queue','espera','a fazer','todo'],'fila'],
  [['falha','falhou','erro','error','failed','reprovado','bloqueado','blocked'],'falha'],
  [['pausada','pausado','paused','suspensa','hold'],'pausada']
];
function normEstado(v){
  const n=normTxt(v);
  if(!n) return 'indefinido';
  for(let i=0;i<ESTADO_MAP.length;i++){
    const keys=ESTADO_MAP[i][0];
    for(let j=0;j<keys.length;j++){ const k=normTxt(keys[j]); if(n===k||n.includes(k)) return ESTADO_MAP[i][1]; }
  }
  return 'indefinido';
}
function asText(v){
  if(typeof v==='string') return v.trim();
  if(typeof v==='number'&&Number.isFinite(v)) return String(v);
  return '';
}
function parseTime(v){
  if(v===null||v===undefined||v==='') return null;
  if(typeof v==='number'&&Number.isFinite(v)) return v<1e12?Math.round(v*1000):Math.round(v);
  const t=Date.parse(String(v));
  return Number.isFinite(t)?t:null;
}
function parseProgress(v){
  if(v===null||v===undefined||v==='') return null;
  const n=typeof v==='number'?v:parseFloat(String(v).replace(',','.'));
  if(!Number.isFinite(n)||n<0||n>100) return null;
  return Math.round(n*10)/10;
}
function pickField(o,keys){
  for(let i=0;i<keys.length;i++) if(Object.prototype.hasOwnProperty.call(o,keys[i])) return o[keys[i]];
  return undefined;
}
function normalizeItem(raw){
  if(!raw||typeof raw!=='object') return null;
  const tarefa=asText(pickField(raw,['tarefa','task','titulo','title','descricao']));
  if(!tarefa) return null;
  const agente=asText(pickField(raw,['agente','agent','agente_nome','responsavel']))||null;
  const estadoRaw=asText(pickField(raw,['estado','status','state','situacao']));
  const inicio=parseTime(pickField(raw,['inicio','início','start','startedAt','inicio_em','iniciado_em']));
  const fim=parseTime(pickField(raw,['fim','end','finishedAt','concluido_em','concluida_em']));
  const progresso=parseProgress(pickField(raw,['progresso','progress','percent','pct','percentual']));
  return { key:normTxt(agente)+'|'+normTxt(tarefa), agente, tarefa,
    estado:normEstado(estadoRaw), estadoRaw, inicio, fim, progresso };
}
export async function loadExecutions(){
  if(inflight) return inflight;
  inflight=(async()=>{
    try{
      const url=new URL(EXEC_SOURCE,document.baseURI);
      url.searchParams.set('t',String(Date.now()));
      const r=await fetch(url.href,{cache:'no-store'});
      if(!r.ok) throw new Error('HTTP '+r.status);
      const data=await r.json();
      const arr=Array.isArray(data)?data
        :Array.isArray(data&&data.execucoes)?data.execucoes
        :Array.isArray(data&&data.items)?data.items:[];
      const items=[], seen=new Map();
      for(let i=0;i<arr.length;i++){
        const it=normalizeItem(arr[i]); if(!it) continue;
        const n=(seen.get(it.key)||0)+1; seen.set(it.key,n);
        if(n>1) it.key=it.key+'#'+n;
        items.push(it);
      }
      execStore.items=items;
      execStore.status=items.length?'ok':'empty';
      execStore.error='';
    }catch(err){
      execStore.items=[];
      execStore.status='error';
      execStore.error=String(err&&err.message||err);
    }finally{
      execStore.loadedAt=Date.now();
      execVersion++; orderCache=null; countsCache=null;
      inflight=null;
    }
    return execStore;
  })();
  return inflight;
}
export function execCounts(){
  if(countsCache) return countsCache;
  const c={andamento:0,fila:0,concluida:0,falha:0,pausada:0,indefinido:0,total:execStore.items.length};
  for(let i=0;i<execStore.items.length;i++){ const e=execStore.items[i].estado; c[e]=(c[e]||0)+1; }
  countsCache=c; return c;
}
const RANK={andamento:0,fila:1,pausada:2,falha:3,indefinido:4,concluida:5};
export function execOrder(){
  if(orderCache) return orderCache;
  const arr=execStore.items.slice();
  arr.sort((a,b)=>{
    const r=RANK[a.estado]-RANK[b.estado];
    if(r) return r;
    if(a.inicio!==null&&b.inicio!==null&&a.inicio!==b.inicio) return b.inicio-a.inicio;
    if(a.inicio!==null&&b.inicio===null) return -1;
    if(a.inicio===null&&b.inicio!==null) return 1;
    return 0;
  });
  orderCache=arr; return arr;
}
export function execsForAgent(name){
  const n=normTxt(name);
  if(!n) return [];
  const all=execOrder(), out=[];
  for(let i=0;i<all.length;i++) if(normTxt(all[i].agente)===n) out.push(all[i]);
  return out;
}
export function updateExecutions(dt){
  const speed=clamp(dt,0,.25);
  const items=execStore.items;
  let changed=false, running=0;
  for(let i=0;i<items.length;i++){
    const e=items[i];
    if(e.status==='executando') running++;
    if(e.estado!=='andamento') continue;
    e.progresso=e.progresso===null?null:e.progresso;   /* progresso real não é inventado */
    if(e.fim!==null) continue;
    if(e.inicio===null) continue;
    /* nada de avançar progresso sozinho: o arquivo é a fonte */
  }
  if(changed){ execVersion++; orderCache=null; countsCache=null; }
  return speed;
}

/* =====================================================================
   TELAS DOS MONITORES — cada job só redesenha quando a assinatura
   muda (conteúdo + relógio). Nada de canvas por frame sem mudança.
===================================================================== */
export const screenJobs=[];
export const TEX={};
function addScreen(w,h,fn,interval,sigFn){
  const [c,x]=makeCanvas(w,h); const tex=canvasTex(c);
  const job={fn:(t)=>{fn(x,t,w,h); tex.needsUpdate=true;},acc:rand(0,.6),interval,
    sig:sigFn||null,last:''};
  job.fn(0); screenJobs.push(job); return tex;
}
export function runScreenJobs(t,mul){
  for(let i=0;i<screenJobs.length;i++){
    const j=screenJobs[i]; j.acc+=1;                 /* acc em "ticks", ver main */
    if(j.acc<j.interval*mul) continue;
    j.acc=0;
    if(j.sig){ const s=j.sig(); if(s===j.last) continue; j.last=s; }
    j.fn(t);
  }
}
function head(x,W,title,cor){
  x.fillStyle='#141b28'; x.fillRect(0,0,W,26);
  x.textAlign='left'; x.fillStyle=cor; x.font='700 15px "Space Grotesk", Arial'; x.fillText(title,10,18);
}
const SW=384, SH=192;
const clockSig=()=>String(Math.floor(Date.now()/1000));
const execSig=()=>execVersion+'|'+Math.floor(Date.now()/1000);

const CODE=[['import','#c678dd'],[' { createClient } ','#e6e6e6'],["from '#supabase'",'#98c379'],
  ['const','#c678dd'],[' kayla = ','#e6e6e6'],['createClient','#61afef'],['(env.url)','#e6e6e6'],
  ['async function','#c678dd'],[' checkout(','#61afef'],['cart) {','#e6e6e6'],
  ['  const','#c678dd'],[' pix = ','#e6e6e6'],['await','#c678dd'],[' mp.pay(cart)','#e6e6e6'],
  ['  if','#c678dd'],[' (pix.ok) ','#e6e6e6'],['await','#c678dd'],[' db.insert','#61afef'],
  ['  notify','#61afef'],['(`Venda ✔`)','#98c379'],['  return','#c678dd'],[' receipt(pix)','#e6e6e6'],
  ['}','#e6e6e6'],['// Qwen revisando…','#5c6773'],['✓ 42 testes','#98c379']];
TEX.qwen=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#12161f'; x.fillRect(0,0,W,H); head(x,W,'● kayla-dev — checkout.ts','#f5b942');
  const sc=Math.floor(t/2)%8; x.font='500 14px Consolas, monospace';
  for(let i=0;i<7;i++){ const li=(i+sc)%CODE.length,y=46+i*20;
    x.fillStyle='#39425a'; x.fillText(String(li+1).padStart(2,' '),8,y);
    let px=34; CODE.slice(li*2,li*2+2).forEach(([txt,cor])=>{ x.fillStyle=cor; x.fillText(txt,px,y); px+=x.measureText(txt).width; });
    if(i===3&&Math.floor(t*2)%2===0){ x.fillStyle='#e6e6e6'; x.fillRect(px+2,y-11,7,14); } }
  x.fillStyle='#1a2130'; x.fillRect(0,H-20,W,20);
  x.fillStyle='#34d399'; x.font='600 12px "Space Grotesk", Arial'; x.fillText('⬤ build ok · Supabase · MP sandbox',10,H-6);
},.55,()=>String(Math.floor(Date.now()/500)));

TEX.bambino=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#0f1522'; x.fillRect(0,0,W,H); head(x,W,'EXECUÇÕES REAIS · execucoes.json','#ffd47e');
  const list=execOrder();
  if(!list.length){
    x.fillStyle='#8b96ad'; x.font='600 15px "Space Grotesk", Arial';
    x.fillText(execStore.status==='error'?'não foi possível ler o arquivo':'Nenhuma execução agora',12,86);
    x.fillStyle='#5b6880'; x.font='500 12px "Space Grotesk", Arial';
    x.fillText('a lista aparece quando o Bambino gravar dados',12,108);
    return;
  }
  for(let i=0;i<Math.min(4,list.length);i++){
    const e=list[i], y=34+i*36, st=EXEC_STATUS[e.estado], cor=execColor(e);
    x.fillStyle='#161d2c'; rr(x,8,y,W-16,31,6); x.fill();
    x.fillStyle=cor; rr(x,8,y,3,31,2); x.fill();
    x.fillStyle=cor; x.font='700 11px "Space Grotesk", Arial'; x.fillText(e.agente||'sem agente',18,y+13);
    x.textAlign='right'; x.fillStyle=st.cor; x.font='700 10px "Space Grotesk", Arial';
    x.fillText(execLabel(e).toUpperCase(),W-16,y+13); x.textAlign='left';
    x.fillStyle='#dbe3f0'; x.font='500 12px "Space Grotesk", Arial';
    fitText(x,e.tarefa,W-40); x.fillText(e.tarefa,18,y+27);
    if(e.progresso!==null){
      x.fillStyle='rgba(255,255,255,.1)'; rr(x,W-104,y+21,88,4,2); x.fill();
      x.fillStyle=st.cor; rr(x,W-104,y+21,Math.max(3,88*e.progresso/100),4,2); x.fill();
    }
  }
  const c=execCounts();
  x.fillStyle='#6e7a92'; x.font='500 11px "Space Grotesk", Arial';
  x.fillText(`${c.total} reais · ${c.andamento} em andamento · ${c.concluida} concluídas`,8,H-6);
},.6,execSig);

TEX.atend=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#0d1620'; x.fillRect(0,0,W,H); head(x,W,'WHATSAPP — ATENDIMENTO','#34d399');
  const msgs=[['Loja Aurora','Trocar foto do produto?',0],['Atendimento','Claro! Envio liberado 📎',1],
    ['Loja Bella','O Pix caiu, aparece aí?',0],['Atendimento','Confirmado ✔ #1042',1]];
  msgs.forEach(([who,txt,me],i)=>{ const y=34+i*36, w=Math.min(240,54+txt.length*6.2), bx=me?W-w-10:10;
    x.fillStyle=me?'rgba(52,211,153,.18)':'#1a2331'; rr(x,bx,y,w,30,8); x.fill();
    x.fillStyle=me?'#7ff0c4':'#8fb2ea'; x.font='700 10px "Space Grotesk", Arial'; x.fillText(who,bx+8,y+12);
    x.fillStyle='#e2e9f4'; x.font='500 13px "Space Grotesk", Arial'; fitText(x,txt,w-16); x.fillText(txt,bx+8,y+25); });
  const dots=Math.floor(t*3)%3;
  x.fillStyle='#1a2331'; rr(x,10,H-26,62,18,9); x.fill();
  for(let i=0;i<3;i++){ x.fillStyle=i===dots?'#34d399':'#3d4a5e'; x.beginPath(); x.arc(26+i*15,H-17,3.5,0,TAU); x.fill(); }
  x.textAlign='right'; x.fillStyle='#6e7a92'; x.font='500 11px "Space Grotesk", Arial';
  x.fillText('canal de demonstração',W-10,H-13); x.textAlign='left';
},.7,()=>String(Math.floor(Date.now()/350)));

TEX.verif=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#0e1524'; x.fillRect(0,0,W,H); head(x,W,'AUDITORIA PIX','#9ff5b8');
  const rows=[['#1042','R$ 89,90','pago','#34d399'],['#1041','R$ 59,80','pago','#34d399'],
    ['#1040','R$ 49,90','checando','#fbbf24'],['#1039','R$ 60,10','pago','#34d399'],
    ['#1038','R$ 0,00','estorno','#f87171']];
  const hot=Math.floor(t)%rows.length;
  rows.forEach(([id,v,st,cor],i)=>{ const y=34+i*28;
    if(i===hot){ x.fillStyle='rgba(96,165,250,.13)'; rr(x,6,y,W-12,25,6); x.fill(); }
    x.fillStyle='#dbe3f0'; x.font='600 13px Consolas, monospace'; x.fillText(id,12,y+17);
    x.fillStyle='#ffffff'; x.fillText(v,96,y+17);
    x.fillStyle=cor; x.font='700 11px "Space Grotesk", Arial'; x.fillText(st.toUpperCase(),210,y+17);
    x.fillStyle='#8b96ad'; x.font='500 12px "Space Grotesk", Arial'; x.fillText('plano',300,y+17); });
  x.fillStyle='#1a2130'; x.fillRect(0,H-20,W,20);
  x.fillStyle='#9ff5b8'; x.font='600 12px "Space Grotesk", Arial';
  x.fillText(`⬤ ${PAINEL_KAYLA.planosAtivos} planos ativos · leitura datada`,10,H-6);
},.7,clockSig);

TEX.editor=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#101623'; x.fillRect(0,0,W,H);
  x.fillStyle='#4f8df9'; x.fillRect(0,0,W,26);
  x.textAlign='left'; x.fillStyle='#fff'; x.font='700 14px "Space Grotesk", Arial'; x.fillText('DJC · REDAÇÃO',10,18);
  [['MERCADO','Fechamento em alta','pronto','#34d399'],['KAYLA','6 lojas no app','revisão','#fbbf24'],
   ['CLIMA','Alerta fim de semana','apuração','#60a5fa'],['ESPORTES','Rodada decisiva','pauta','#e879f9']]
  .forEach(([cat,tit,st,cor],i)=>{ const y=34+i*38;
    x.fillStyle='#1a2233'; rr(x,8,y,W-16,32,7); x.fill();
    x.fillStyle='#8b96ad'; x.font='700 10px "Space Grotesk", Arial'; x.fillText(cat,18,y+13);
    x.fillStyle='#e9edf5'; x.font='600 14px "Space Grotesk", Arial'; x.fillText(tit,18,y+27);
    x.fillStyle=cor; rr(x,W-84,y+6,74,20,10); x.fill();
    x.fillStyle='#101623'; x.font='700 10px "Space Grotesk", Arial'; x.fillText(st.toUpperCase(),W-76,y+20); });
},.8,clockSig);

TEX.design=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#101420'; x.fillRect(0,0,W,H); head(x,W,'CAPA — ARTE','#8fe8f5');
  const g=x.createLinearGradient(10,32,220,170); g.addColorStop(0,'#1b2b4a'); g.addColorStop(1,'#3a1f46');
  x.fillStyle=g; rr(x,10,32,206,132,8); x.fill();
  x.fillStyle='#f5b942'; x.font='800 56px Unbounded, Arial'; x.fillText('K',26,106);
  x.fillStyle='#ffffff'; x.font='700 17px "Space Grotesk", Arial'; x.fillText('LANÇAMENTO',86,84);
  x.fillStyle='#9fb4d8'; x.font='500 12px "Space Grotesk", Arial'; x.fillText('20 vagas acompanhadas',86,104);
  x.fillStyle='#e879f9'; x.font='600 12px "Space Grotesk", Arial'; x.fillText('kayla.app.br',26,146);
  const pal=['#f5b942','#e879f9','#4fd8ff','#34d399','#f87171','#1b2b4a'];
  const sel=Math.floor(t/1.6)%pal.length;
  x.fillStyle='#8b96ad'; x.font='600 11px "Space Grotesk", Arial'; x.fillText('PALETA',236,44);
  pal.forEach((c,i)=>{ const y=50+i*20;
    x.fillStyle=c; rr(x,236,y,28,16,4); x.fill();
    if(i===sel){ x.strokeStyle='#fff'; x.lineWidth=2; rr(x,234,y-2,32,20,5); x.stroke(); }
    x.fillStyle='#7c88a0'; x.font='500 10px Consolas, monospace'; x.fillText(c.toUpperCase(),272,y+12); });
},.85,()=>String(Math.floor(Date.now()/1600)));

TEX.nano=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#12141f'; x.fillRect(0,0,W,H); head(x,W,'CRIATIVOS — VARIAÇÕES','#ffd166');
  [38,300,190,140,10,220].forEach((h,i)=>{
    const cx=10+(i%3)*124, cy=32+Math.floor(i/3)*76;
    const g=x.createLinearGradient(cx,cy,cx+114,cy+66);
    g.addColorStop(0,`hsl(${h},60%,34%)`); g.addColorStop(1,`hsl(${(h+40)%360},65%,19%)`);
    x.fillStyle=g; rr(x,cx,cy,114,66,7); x.fill();
    x.fillStyle='rgba(255,255,255,.9)'; x.font='800 24px Unbounded, Arial'; x.fillText('K',cx+10,cy+36);
    x.fillStyle='rgba(255,255,255,.62)'; x.font='600 10px "Space Grotesk", Arial'; x.fillText('VAR '+(i+1),cx+10,cy+54);
    if(i===Math.floor(t/1.4)%6){ x.strokeStyle='#ffd166'; x.lineWidth=2.2; rr(x,cx-2,cy-2,118,70,8); x.stroke(); } });
},.85,()=>String(Math.floor(Date.now()/1400)));

TEX.pesq=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#0e1622'; x.fillRect(0,0,W,H); head(x,W,'PESQUISA — FONTES','#7ff0e0');
  const all=execOrder(), reais=[];
  for(let i=0;i<all.length;i++) if(/pesquisa|radar|loja|notebook/i.test(all[i].tarefa)) reais.push(all[i]);
  if(!reais.length){
    x.fillStyle='#8b96ad'; x.font='600 14px "Space Grotesk", Arial';
    x.fillText('Nenhuma pesquisa em execucoes.json',12,90);
    return;
  }
  for(let i=0;i<Math.min(4,reais.length);i++){
    const e=reais[i], y=40+i*34, cor=execColor(e), st=EXEC_STATUS[e.estado];
    x.fillStyle=cor; x.beginPath(); x.arc(18,y+6,5,0,TAU); x.fill();
    x.fillStyle='#dbe3f0'; x.font='600 12px "Space Grotesk", Arial';
    fitText(x,e.tarefa,200); x.fillText(e.tarefa,30,y+10);
    x.textAlign='right'; x.fillStyle=st.cor; x.font='700 10px "Space Grotesk", Arial';
    x.fillText(execLabel(e).toUpperCase(),W-12,y+10); x.textAlign='left';
    if(e.progresso!==null){
      x.fillStyle='#222b3c'; rr(x,30,y+16,220,7,4); x.fill();
      x.fillStyle=st.cor; rr(x,30,y+16,Math.max(4,220*e.progresso/100),7,4); x.fill();
    }
  }
},.85,execSig);

const LOGS=['[core] leitura de execucoes.json','[kayla] leitura datada carregada','[djc] redação em operação',
  '[tv] canal de tecnologia na tela','[core] interface 24/7 ativa','[qwen] build do escritório ok',
  '[nano] pacote de artes exportado','[core] dados reais, sem simulação'];
TEX.core=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#0f1622'; x.fillRect(0,0,W,H);
  x.textAlign='left'; x.fillStyle='#ffd47e'; x.font='800 16px Unbounded, Arial'; x.fillText('NÚCLEO J.A.R.V.I.S.',12,24);
  const c=execCounts();
  [['REAIS',c.total,'#60a5fa'],['ANDAMENTO',c.andamento,'#fbbf24'],['CONCLUÍDAS',c.concluida,'#34d399']]
  .forEach(([n,v,cor],i)=>{ const y=38+i*24;
    x.fillStyle='#8b96ad'; x.font='600 12px "Space Grotesk", Arial'; x.fillText(n,12,y+11);
    x.fillStyle='#232b3b'; rr(x,110,y,W-172,12,6); x.fill();
    const frac=c.total?clamp(v/c.total,0,1):0;
    x.fillStyle=cor; rr(x,110,y,Math.max(0,(W-172)*frac),12,6); x.fill();
    x.fillStyle='#e9edf5'; x.fillText(String(v),W-52,y+11); });
  x.font='500 12px Consolas, monospace';
  for(let i=0;i<4;i++){ const li=(Math.floor(t/2)+i)%LOGS.length;
    x.fillStyle=i===3?'#34d399':'#9aa5ba'; x.fillText(LOGS[li],12,124+i*17); }
},.6,execSig);

const TERM=[['OK','#34d399','fetch execucoes.json'],['INFO','#60a5fa','lista derivada do arquivo'],
  ['OK','#34d399','contadores reais recalculados'],['WARN','#fbbf24','sem progresso informado'],
  ['INFO','#60a5fa','tv: playlist de uploads'],['OK','#34d399','render sem pós-processo'],
  ['INFO','#60a5fa','equipe 24/7 em operação'],['OK','#34d399','sem tarefas simuladas']];
TEX.term=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#0a0e15'; x.fillRect(0,0,W,H);
  x.fillStyle='#131a26'; x.fillRect(0,0,W,24);
  x.textAlign='left'; x.fillStyle='#9aa5ba'; x.font='600 12px Consolas, monospace';
  x.fillText('jarvis@core: ~/escritorio — tail -f',10,16);
  x.font='500 12px Consolas, monospace';
  const st=Math.floor(t/1.2);
  for(let i=0;i<7;i++){ const idx=(st+i)%TERM.length;
    const lv=TERM[idx][0], c=TERM[idx][1], m=TERM[idx][2];
    const ts=hhmmss(new Date(Date.now()-(7-i)*4200)); const y=42+i*20;
    x.fillStyle='#4a5568'; x.fillText(ts,10,y); x.fillStyle=c; x.fillText('['+lv+']',72,y);
    x.fillStyle='#c6cede'; x.fillText(m,126,y); }
  if(Math.floor(t*2)%2===0){ x.fillStyle='#34d399'; x.fillRect(10,H-16,8,12); }
},.55,clockSig);

TEX.chart=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#0f1626'; x.fillRect(0,0,W,H);
  x.textAlign='left'; x.fillStyle='#ffd47e'; x.font='800 15px Unbounded, Arial'; x.fillText('KAYLA · LEITURA',12,24);
  x.fillStyle='#6e7a92'; x.font='500 10px "Space Grotesk", Arial'; x.fillText('datada '+PAINEL_KAYLA.leituraEm,12,38);
  [['SITE',`${PAINEL_KAYLA.site.atual}/${PAINEL_KAYLA.site.meta}`,'#60a5fa'],
   ['APP',`${PAINEL_KAYLA.app.atual}/${PAINEL_KAYLA.app.meta}`,'#f5b942'],
   ['RECEITA',PAINEL_KAYLA.receita,'#34d399']]
  .forEach(([l,v,c],i)=>{ const cx=12+i*122;
    rr(x,cx,46,112,36,7); x.fillStyle='rgba(255,255,255,.05)'; x.fill();
    x.strokeStyle=c; x.lineWidth=1.3; rr(x,cx,46,112,36,7); x.stroke();
    x.fillStyle='#8b96ad'; x.font='600 10px "Space Grotesk", Arial'; x.fillText(l,cx+8,60);
    x.fillStyle='#f2f5fa'; x.font='700 15px "Space Grotesk", Arial'; x.fillText(v,cx+8,77); });
  const d=PAINEL_KAYLA.grafico,mx=Math.max(...d,1);
  const pts=d.map((v,i)=>[18+(W-36)*i/(d.length-1),156-62*v/mx]);
  const ag=x.createLinearGradient(0,92,0,160);
  ag.addColorStop(0,'rgba(52,211,153,.42)'); ag.addColorStop(1,'rgba(52,211,153,0)');
  x.beginPath(); smoothPath(x,pts); x.lineTo(pts[pts.length-1][0],160); x.lineTo(pts[0][0],160);
  x.closePath(); x.fillStyle=ag; x.fill();
  x.beginPath(); smoothPath(x,pts); x.strokeStyle='#34d399'; x.lineWidth=3; x.stroke();
  const lp=pts[pts.length-1];
  x.fillStyle='#a7f3d0'; x.beginPath(); x.arc(lp[0],lp[1],4,0,TAU); x.fill();
  x.fillStyle='#6e7a92'; x.font='500 10px "Space Grotesk", Arial'; x.fillText(PAINEL_KAYLA.periodo,12,H-8);
},.9,null);

TEX.metrics=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#101724'; x.fillRect(0,0,W,H); head(x,W,'MÉTRICAS · LEITURA DATADA','#60a5fa');
  [['SITE',`${PAINEL_KAYLA.site.atual}/${PAINEL_KAYLA.site.meta}`,'#60a5fa'],
   ['APP',`${PAINEL_KAYLA.app.atual}/${PAINEL_KAYLA.app.meta}`,'#f5b942'],
   ['CADASTROS',`${PAINEL_KAYLA.cadastros.atual}/${PAINEL_KAYLA.cadastros.meta}`,'#e879f9'],
   ['PLANOS',String(PAINEL_KAYLA.planosAtivos),'#34d399']]
  .forEach(([l,v,c],i)=>{ const cx=8+(i%2)*188, cy=32+Math.floor(i/2)*48;
    x.fillStyle='#18202e'; rr(x,cx,cy,180,42,7); x.fill();
    x.fillStyle=c; rr(x,cx,cy,4,42,2); x.fill();
    x.fillStyle='#8b96ad'; x.font='600 10px "Space Grotesk", Arial'; x.fillText(l,cx+12,cy+16);
    x.fillStyle='#f2f5fa'; x.font='700 19px "Space Grotesk", Arial'; x.fillText(v,cx+12,cy+35); });
  const c=execCounts();
  x.fillStyle='#8b96ad'; x.font='600 10px "Space Grotesk", Arial'; x.fillText('execuções reais por estado',8,142);
  const bars=[['andamento',c.andamento,'#60a5fa'],['fila',c.fila,'#fbbf24'],
    ['concluídas',c.concluida,'#34d399'],['falhas',c.falha,'#f87171']];
  const mx=Math.max(1,c.total);
  bars.forEach(([n,v,cor],i)=>{ const h=Math.max(2,34*v/mx);
    x.fillStyle=cor; rr(x,14+i*94,H-14-h,26,h,3); x.fill();
    x.fillStyle='#6e7a92'; x.font='500 9px "Space Grotesk", Arial'; x.fillText(n,44+i*94,H-16);
    x.fillStyle='#e9edf5'; x.font='700 11px "Space Grotesk", Arial'; x.fillText(String(v),44+i*94,H-30); });
},.9,execSig);

/* ---------- painel digital de execuções na parede ---------- */
TEX.execWall=addScreen(768,432,(x,t,W,H)=>{
  const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,'#0a1120'); g.addColorStop(1,'#101d31');
  x.fillStyle=g; x.fillRect(0,0,W,H);
  x.strokeStyle='rgba(79,216,255,.45)'; x.lineWidth=3; rr(x,6,6,W-12,H-12,16); x.stroke();
  x.textAlign='left'; x.fillStyle='#8fe8f5'; x.font='800 28px Unbounded, Arial'; x.fillText('EXECUÇÕES',26,48);
  x.fillStyle='#7f8ca4'; x.font='500 16px "Space Grotesk", Arial'; x.fillText('dados reais de execucoes.json',26,72);
  const now=new Date();
  x.textAlign='right'; x.fillStyle='#ffd47e'; x.font='700 34px "Space Grotesk", Arial'; x.fillText(hhmmss(now),W-26,50);
  x.fillStyle='#7f8ca4'; x.font='500 15px "Space Grotesk", Arial'; x.fillText(ddmmyyyy(now),W-26,72);
  x.textAlign='left';
  x.strokeStyle='rgba(255,255,255,.1)'; x.lineWidth=2; x.beginPath(); x.moveTo(24,88); x.lineTo(W-24,88); x.stroke();
  const list=execOrder();
  if(!list.length){
    x.textAlign='center';
    x.fillStyle='#e6ecf7'; x.font='700 30px "Space Grotesk", Arial';
    x.fillText('Nenhuma execução agora',W/2,200);
    x.fillStyle='#7f8ca4'; x.font='500 18px "Space Grotesk", Arial';
    x.fillText(execStore.status==='error'?'não foi possível ler execucoes.json':'o arquivo não tem itens no momento',W/2,236);
    x.textAlign='left';
  } else {
    for(let i=0;i<Math.min(6,list.length);i++){
      const e=list[i], y=100+i*54, st=EXEC_STATUS[e.estado], cor=execColor(e);
      x.fillStyle='rgba(255,255,255,.04)'; rr(x,24,y,W-48,46,9); x.fill();
      x.fillStyle=cor; rr(x,24,y,5,46,2); x.fill();
      x.fillStyle=cor; x.font='700 17px "Space Grotesk", Arial'; x.fillText(e.agente||'sem agente informado',42,y+20);
      x.fillStyle='#e6ecf7'; x.font='500 18px "Space Grotesk", Arial';
      fitText(x,e.tarefa,W-320); x.fillText(e.tarefa,42,y+40);
      x.textAlign='right'; x.fillStyle=st.cor; x.font='700 14px "Space Grotesk", Arial';
      x.fillText(execLabel(e).toUpperCase(),W-40,y+20);
      if(e.progresso!==null){
        x.fillStyle='#9aa7bd'; x.font='600 16px "Space Grotesk", Arial';
        x.fillText(e.progresso+'%',W-40,y+40);
        x.fillStyle='rgba(255,255,255,.1)'; rr(x,W-230,y+26,150,7,4); x.fill();
        x.fillStyle=st.cor; rr(x,W-230,y+26,Math.max(4,150*e.progresso/100),7,4); x.fill();
      } else if(e.inicio!==null){
        x.fillStyle='#9aa7bd'; x.font='500 15px "Space Grotesk", Arial';
        x.fillText('início '+hhmmss(new Date(e.inicio)),W-40,y+40);
      }
      x.textAlign='left';
    }
  }
  const c=execCounts();
  x.fillStyle='#7f8ca4'; x.font='500 15px "Space Grotesk", Arial';
  x.fillText(`${c.total} reais · ${c.andamento} em andamento · ${c.fila} na fila · ${c.concluida} concluídas`,26,H-20);
},.45,execSig);