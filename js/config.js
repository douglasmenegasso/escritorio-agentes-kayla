/* =====================================================================
   ★ LEITURA DATADA DO KAYLA — NÃO é tempo real.
   Retrato congelado do dia/hora abaixo. O relógio, a data e as execuções
   usam dados reais (execucoes.json / horário do sistema do visitante).
===================================================================== */
export const PAINEL_KAYLA = {
  leituraEm    : '16/12/2026 21:12',
  leituraLabel : 'LEITURA DATADA · NÃO É TEMPO REAL',
  receita      : 'R$ 259,70',
  site         : { atual: 1, meta: 279 },
  app          : { atual: 6, meta: 626 },
  cadastros    : { atual: 0, meta: 7   },
  planosAtivos : 2,
  grafico      : [3, 6, 5, 9, 8, 13, 11, 17, 15, 21, 19, 26],
  periodo      : '05/12 → 16/12',
  eixoX        : ['05/12','10/12','16/12'],
  rodape       : 'kayla.app.br'
};

export const EQUIPES = {
  kayla:     { nome:'Kayla',        cor:'#f5b942' },
  djc:       { nome:'DJC Notícias', cor:'#4f8df9' },
  conselho:  { nome:'Conselho',     cor:'#9d7bff' }
};

/* =====================================================================
   AGENTES — identidade visual e posto de trabalho.
   Sem tarefa/estado/percentual aqui: o que cada um está fazendo vem
   exclusivamente de execucoes.json.
===================================================================== */
export const AGENTES = [
  { id:'bambino', nome:'Bambino', lead:true, cargo:'J.A.R.V.I.S. · Diretor de Operações', equipe:'kayla', cor:0xd0343f, reator:0xff2a1a, visor:0xffb27a, pose:'desk', pos:[-7.0,-5.15], rot:Math.PI },
  { id:'qwen',    nome:'Qwen',           cargo:'Engenheiro Principal',      equipe:'kayla', cor:0x7c5cff, visor:0xb9a6ff, pose:'desk', pos:[-4.2,-5.15], rot:Math.PI },
  { id:'atend',   nome:'Atendimento',    cargo:'Suporte ao Cliente',        equipe:'kayla', cor:0xff5c8a, visor:0xffa8c4, pose:'desk', pos:[-1.4,-5.15], rot:Math.PI },
  { id:'verif',   nome:'Verificação',    cargo:'Auditor de Qualidade',      equipe:'kayla', cor:0x4ade80, visor:0x9ff5b8, pose:'desk', pos:[ 1.4,-5.15], rot:Math.PI },
  { id:'editor',  nome:'Editor',         cargo:'Editor-Chefe',              equipe:'djc',   cor:0xfb923c, visor:0xffc38a, pose:'desk', pos:[ 5.65,-5.15],rot:Math.PI },
  { id:'design',  nome:'Designer',       cargo:'Diretor de Arte',           equipe:'djc',   cor:0x22d3ee, visor:0x8fe8f5, pose:'desk', pos:[ 7.55,-5.15],rot:Math.PI },
  { id:'nano',    nome:'Nano Banana',    cargo:'Diretor de Criação',        equipe:'kayla', cor:0xf2b705, visor:0xffd166, pose:'desk', pos:[-9.15,-0.2], rot:-Math.PI/2 },
  { id:'pesq',    nome:'Pesquisador',    cargo:'Analista de Pesquisa',      equipe:'kayla', cor:0x2dd4bf, visor:0x7ff0e0, pose:'desk', pos:[-9.15, 2.2], rot:-Math.PI/2 },
  { id:'pdjc',    nome:'Pesquisador DJC',cargo:'Repórter de Dados',         equipe:'djc',   cor:0x3f8ef7, visor:0x8fc4ff, pose:'point',pos:[ 7.4,-3.4],  rot:Math.PI },
  { id:'claude',  nome:'Claude',         cargo:'Conselheiro de Arquitetura',equipe:'conselho', cor:0xd97757, visor:0xffc0a3, pose:'meet' },
  { id:'chatgpt', nome:'ChatGPT',        cargo:'Conselheiro de Estratégia', equipe:'conselho', cor:0x10a37f, visor:0x7ff0c4, pose:'meet' },
  { id:'grok',    nome:'Grok',           cargo:'Conselheiro de Tendências', equipe:'conselho', cor:0xe6e9ef, visor:0xd8e6ff, pose:'meet' },
  { id:'gemini',  nome:'Gemini',         cargo:'Conselheiro Multimodal',    equipe:'conselho', cor:0x4285f4, visor:0x9dc0ff, pose:'meet' },
  { id:'deepseek',nome:'DeepSeek',       cargo:'Conselheiro de Custos',     equipe:'conselho', cor:0x5b6cff, visor:0xa8b4ff, pose:'meet' },
  { id:'kimi',    nome:'Kimi',           cargo:'Conselheiro de Documentos', equipe:'conselho', cor:0x9d7bff, visor:0xcdb6ff, pose:'meet' },
  { id:'manus',   nome:'Manus',          cargo:'Conselheiro de Execução',   equipe:'conselho', cor:0xff7847, visor:0xffb59a, pose:'meet' }
];

{
  const meets = AGENTES.filter(a=>a.pose==='meet');
  meets.forEach((a,i)=>{
    const ang = (90 + i*(360/7)) * Math.PI/180;
    const x = 5.6 + 3.45*Math.cos(ang), z = 1.6 + 2.1*Math.sin(ang);
    a.pos=[x,z]; a.rot=Math.atan2(5.6-x,1.6-z);
  });
}

/* =====================================================================
   ESTAÇÕES — declaradas ANTES das telas (evita uso antes de inicializar)
===================================================================== */
export const WORKSTATIONS=[
  {x:-7.0,z:-6.2,w:2.6,d:1.25,accent:0xff5a4e,led:0x22d3ee,texKeyL:'bambino',texKeyR:'core',prop:'headset',plate:{txt:'BAMBINO · J.A.R.V.I.S.',cor:'#f5b942'},lead:true},
  {x:-4.2,z:-6.2,w:2.6,d:1.25,accent:0x7c5cff,led:0xe879f9,texKeyL:'qwen',texKeyR:'term',prop:'mug',plate:{txt:'QWEN',cor:'#f5b942'}},
  {x:-1.4,z:-6.2,w:2.6,d:1.25,accent:0xff5c8a,led:0x34d399,texKeyL:'atend',texKeyR:'metrics',prop:'mug',plate:{txt:'ATENDIMENTO',cor:'#f5b942'}},
  {x:1.4,z:-6.2,w:2.6,d:1.25,accent:0x4ade80,led:0x60a5fa,texKeyL:'verif',texKeyR:'chart',prop:'papers',plate:{txt:'VERIFICAÇÃO',cor:'#f5b942'}},
  {x:6.6,z:-6.2,w:3.8,d:1.25,accent:0x4f8df9,led:0x4f8df9,texKeyL:'editor',texKeyR:'design',seats:2,flat:true,prop:'papers',plate:{txt:'DJC · REDAÇÃO',cor:'#4f8df9'}},
  {x:-10.15,z:-0.2,ry:Math.PI/2,w:2.4,d:1.2,accent:0xf2b705,led:0xf5b942,texKeyL:'nano',texKeyR:'chart',prop:'mug',plate:{txt:'NANO BANANA',cor:'#f5b942'}},
  {x:-10.15,z:2.2,ry:Math.PI/2,w:2.4,d:1.2,accent:0x2dd4bf,led:0x22d3ee,texKeyL:'pesq',texKeyR:'core',prop:'plant',plate:{txt:'PESQUISADOR',cor:'#f5b942'}},
];
export const STATION_COUNT=WORKSTATIONS.reduce((s,w)=>s+(w.seats||1),0);

/* =====================================================================
   EXECUÇÕES REAIS — arquivo na raiz, editado pelo Bambino.
   A página só lê; nunca cria, nunca avança progresso sozinha.
===================================================================== */
export const EXEC_SOURCE='execucoes.json';
export const EXEC_REFRESH_MS=20000;

/* =====================================================================
   ★ CANAIS DA TV DA DJC — exatamente as inscrições do Douglas.
   nome + handle são a fonte da verdade. NENHUM ID foi inventado.
   channelId null -> resolvido em runtime pelo próprio YouTube e
   validado pelo feed oficial de uploads antes de tocar.
===================================================================== */
export const TECH_CHANNELS=[
  { nome:'Reset',               handle:'@Reset-hub',         channelId:null }, // 1  Reset
  { nome:'TecMundo',            handle:'@tecmundo',          channelId:null }, // 2  TecMundo
  { nome:'Loop Infinito',       handle:'@oloopinfinito',     channelId:null }, // 3  Loop Infinito
  { nome:'Lock Gamer Hardware', handle:'@LockGamer_',        channelId:null }, // 4  Lock Gamer Hardware
  { nome:'MW Informática',      handle:'@MWinformática',     channelId:null }, // 5  MW Informática (handle com acento — conferir)
  { nome:'Diolinux',            handle:'@Diolinux',          channelId:'UCEf5U1dB5a2e2S-XUlnhxSA' }, // 6  Diolinux ✔ conferido
  { nome:'BPV',                 handle:'@BPV',               channelId:null }, // 7  BPV
  { nome:'Canaltech',           handle:'@canaltech',         channelId:null }, // 8  Canaltech
  { nome:'Nuno Agonia',         handle:'@nunoagonia',        channelId:null }, // 9  Nuno Agonia
  { nome:'Bóson Treinamentos',  handle:'@bosontreinamentos', channelId:'UCzOGJclZQvPVgYZIwERsf5g' }, // 10 Bóson Treinamentos ✔ conferido
  { nome:'Breno Masi',          handle:'@MacMasi',           channelId:null }, // 11 Breno Masi
  { nome:'macOS & iOS',         handle:'@macOSeiOS',         channelId:null }, // 12 macOS & iOS
  { nome:'Coisa de Nerd',       handle:'@coisadenerd',       channelId:null }, // 13 Coisa de Nerd
  { nome:'Tech Alerta',         handle:'@TechAlerta',        channelId:null }, // 14 Tech Alerta
  { nome:'Luan Pires',          handle:'@luan',              channelId:null }, // 15 Luan Pires
  { nome:'Gabriel Pato',        handle:'@GabrielPato',       channelId:null }  // 16 Gabriel Pato
];
export const RECENT_POOL=6;

/* manchetes genéricas de tecnologia usadas só na vinheta da TV quando
   não há vídeo no ar — não são tarefas nem execuções */
export const TECH_NEWS=[
  'IA generativa acelera pipelines de desenvolvimento',
  'Novos modelos multimodais chegam aos navegadores',
  'WebGPU amplia o alcance de 3D em tempo real',
  'Agentes autônomos assumem rotinas de operação 24/7',
  'Edge computing reduz latência de aplicações críticas',
  'Startups brasileiras de IA batem recorde de investimento',
  'Chips dedicados a inferência ficam mais acessíveis',
  'Automação de e-mails e atendimento ganha novos agentes'
];