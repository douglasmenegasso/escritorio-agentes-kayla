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
   O que cada um está fazendo vem exclusivamente de execucoes.json.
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
===================================================================== */
export const EXEC_SOURCE='execucoes.json';
export const EXEC_REFRESH_MS=20000;

/* =====================================================================
   ★ OS 16 CANAIS INSCRITOS DO DOUGLAS — IDs conferidos por ele mesmo
   (página do canal pelo handle + youtube.com/channel/UC… abrindo no
   canal certo). NENHUM channelId nulo, NENHUMA resolução de handle em
   runtime, NENHUM canal fora desta lista.
   ---------------------------------------------------------------------
   Reprodução, por canal, nesta ordem:
     1. RSS oficial feeds/videos.xml?channel_id=UC… via proxies CORS
        (allorigins → corsproxy.io → rss2json → codetabs), em paralelo,
        parseando yt:videoId + título → toca um dos MAIS RECENTES.
     2. Se o RSS falhar em todos: playlist de uploads UU… (channelId
        com UC→UU) direto no embed — não precisa de proxy.
     3. Se o canal não tocar, passa automaticamente ao próximo da lista.
   ---------------------------------------------------------------------
   Não altere os IDs: cada UC abaixo tem exatamente 24 caracteres.
===================================================================== */
export const TECH_CHANNELS=[
  { nome:'Reset',               handle:'@Reset-hub',         channelId:'UCAJVTC8JP4VQirlyqM8yPzw' }, // 1
  { nome:'TecMundo',            handle:'@tecmundo',          channelId:'UCdmGjywrxeOPfC7vDllmSgQ' }, // 2
  { nome:'Loop Infinito',       handle:'@oloopinfinito',     channelId:'UCCbD39MVnMsTLGxsHLnOKlg' }, // 3
  { nome:'Lock Gamer Hardware', handle:'@LockGamer_',        channelId:'UCzJTDiINSmjKQtGgPCwqItg' }, // 4
  { nome:'MW Informática',      handle:'@mwinformatica',     channelId:'UCbK5Us4E-HsXw6fQ1PYUuog' }, // 5
  { nome:'Diolinux',            handle:'@Diolinux',          channelId:'UCEf5U1dB5a2e2S-XUlnhxSA' }, // 6
  { nome:'BPV',                 handle:'@BPV',               channelId:'UCddVa_i8yri-wNyomMMUiXg' }, // 7
  { nome:'Canaltech',           handle:'@canaltech',         channelId:'UC_bXJnsgwOqEPA_-6N6faKw' }, // 8
  { nome:'Nuno Agonia',         handle:'@nunoagonia',        channelId:'UCUDCUqwwlV7NwLBWo3oFMwA' }, // 9
  { nome:'Bóson Treinamentos',  handle:'@bosontreinamentos', channelId:'UCzOGJclZQvPVgYZIwERsf5g' }, // 10
  { nome:'Breno Masi',          handle:'@MacMasi',           channelId:'UC-9rcQnfJinZcrohexfxblA' }, // 11
  { nome:'macOS & iOS',         handle:'@macOSeiOS',         channelId:'UC9u_YTz8gtvrgjxfQ6wHteg' }, // 12
  { nome:'Coisa de Nerd',       handle:'@coisadenerd',       channelId:'UCuxfOdbKQy0tgGXcm9sjHiw' }, // 13
  { nome:'Tech Alerta',         handle:'@TechAlerta',        channelId:'UCI5jRw1AYf8ju7UWoCNa3cw' }, // 14
  { nome:'Luan Pires',          handle:'@luan',              channelId:'UC7-GQTIi-YFsarivmHHa2QQ' }, // 15
  { nome:'Gabriel Pato',        handle:'@GabrielPato',       channelId:'UC70YG2WHVxlOJRng4v-CIFQ' }  // 16
];

/* quantos dos vídeos mais recentes entram no sorteio quando o RSS responde */
export const RECENT_POOL=6;

/* manchetes da vinheta da TV enquanto sintoniza / sem sinal */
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