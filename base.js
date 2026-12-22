"use strict";

/* Dados, filtros, somas e formatação. */

const D = window.DADOS;
const $ = (s) => document.querySelector(s);
const NOMES_MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

const LINHAS = D.linhas.map(([mes, unidade, produto, regiao, canal, ...valores]) => {
  const linha = { mes, unidade, produto, regiao, canal };
  D.medidas.forEach((nome, i) => { linha[nome] = valores[i]; });
  return linha;
});
const NOMES = {
  unidade: D.unidades,
  produto: D.produtos.map((p) => p[0]),
  regiao: D.regioes,
  canal: D.canais,
};
const ROTULOS = { unidade: "Unidade de negócio", produto: "Produto", regiao: "Região", canal: "Canal" };

/* Estado dos filtros: listas vazias significam "todos". */
const filtro = { periodo: "u12", unidade: new Set(), regiao: new Set(), canal: new Set(), produto: "" };

function limparFiltro() {
  filtro.periodo = "u12";
  filtro.produto = "";
  for (const k of ["unidade", "regiao", "canal"]) filtro[k].clear();
}

function mesesDoPeriodo() {
  const v = filtro.periodo;
  const todos = D.meses.map((_, i) => i);
  if (v === "tudo") return todos;
  if (v.startsWith("u")) return todos.slice(-Number(v.slice(1)));
  return todos.filter((i) => D.meses[i].startsWith(v));
}

function filtrar(meses) {
  const conjunto = new Set(meses);
  return LINHAS.filter((l) => conjunto.has(l.mes)
    && ["unidade", "regiao", "canal"].every((k) => !filtro[k].size || filtro[k].has(l[k]))
    && (filtro.produto === "" || l.produto === Number(filtro.produto)));
}

/* Os mesmos meses um ano antes, ou null quando algum deles não existe na base. */
function anoAntes(meses) {
  return meses.every((m) => m >= 12) ? meses.map((m) => m - 12) : null;
}

function somar(linhas) {
  const t = { n: linhas.length };
  for (const nome of D.medidas) t[nome] = 0;
  for (const l of linhas) for (const nome of D.medidas) t[nome] += l[nome];
  const dividir = (a, b) => (b ? a / b : 0);
  t.lucro = t.receita - t.custo;
  t.ebitda = t.lucro - t.despesa;
  t.margem = dividir(t.ebitda, t.receita);
  t.atingimento = dividir(t.receita, t.meta);
  t.ticket = dividir(t.receita, t.transacoes);
  t.sla = dividir(t.noPrazo, t.chamados);
  t.resolucao = dividir(t.primeiro, t.chamados);
  t.tempo = dividir(t.minutos, t.chamados);
  t.csat = dividir(t.notaSoma, t.respostas);
  t.nps = dividir(t.promotores - t.detratores, t.respostas) * 100;
  return t;
}

/* Soma separada por valor de um campo: [{indice, nome, linhas, ...somas}] */
function agrupar(linhas, campo) {
  const grupos = new Map();
  for (const l of linhas) {
    if (!grupos.has(l[campo])) grupos.set(l[campo], []);
    grupos.get(l[campo]).push(l);
  }
  return [...grupos].map(([indice, lista]) => ({
    indice,
    nome: campo === "mes" ? rotuloMes(indice) : NOMES[campo][indice],
    linhas: lista,
    ...somar(lista),
  }));
}

const rotuloMes = (i) => `${NOMES_MES[Number(D.meses[i].slice(5)) - 1]}/${D.meses[i].slice(2, 4)}`;

/* Situação de uma combinação produto × região diante da meta. */
const SITUACOES = [
  { id: "abaixo", nome: "Abaixo da meta", cor: "var(--vermelho)", icone: "alerta", ate: 0.97 },
  { id: "atencao", nome: "Em atenção", cor: "var(--ambar)", icone: "relogio", ate: 1 },
  { id: "meta", nome: "Na meta", cor: "var(--verde)", icone: "certo", ate: Infinity },
];

function porSituacao(linhas) {
  const grupos = new Map();
  for (const l of linhas) {
    const chave = `${l.produto}|${l.regiao}`;
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(l);
  }
  const saida = SITUACOES.map((s) => ({ ...s, linhas: [], combinacoes: 0 }));
  for (const lista of grupos.values()) {
    const t = somar(lista);
    const alvo = saida.find((s) => t.atingimento < s.ate);
    alvo.linhas.push(...lista);
    alvo.combinacoes++;
  }
  for (const s of saida) Object.assign(s, { total: somar(s.linhas) });
  return saida;
}

/* ---------- formatação ---------- */

const numero = (v, casas = 0) => v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

function curto(v) {
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${numero(v / 1e9, 2)} bi`;
  if (abs >= 1e6) return `${numero(v / 1e6, 1)} mi`;
  if (abs >= 1e3) return `${numero(v / 1e3, 1)} mil`;
  return numero(v);
}
const reais = (v) => `R$ ${curto(v)}`;
const reaisExatos = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v) => `${numero(v * 100, 1)}%`;

/* Variação contra o ano anterior. "pontos" para indicadores que já são taxas. */
function variacao(atual, anterior, { pontos = 0, menorMelhor = false } = {}) {
  if (anterior === null || anterior === undefined || (!pontos && !anterior)) return "sem ano anterior para comparar";
  const d = pontos ? (atual - anterior) * pontos : (atual / anterior - 1) * 100;
  const zero = Math.abs(d) < 0.05;
  const classe = zero ? "" : (d > 0) !== menorMelhor ? "bom" : "ruim";
  const seta = zero ? "=" : d > 0 ? "▲" : "▼";
  const unidade = pontos === 100 ? " p.p." : pontos ? " pts" : "%";
  return `<b class="${classe}">${seta} ${numero(Math.abs(d), 1)}${unidade}</b> vs. ano anterior`;
}

const ICONES = {
  dinheiro: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M14.500 9.200c-.5-.8-1.400-1.200-2.500-1.200-1.400 0-2.400.8-2.400 1.900 0 2.800 5 1.400 5 4.200 0 1.100-1.100 1.900-2.600 1.900-1.200 0-2.200-.5-2.700-1.400M12 6.500V8M12 16v1.500",
  grafico: "M4 20h16M6 20v-7M11 20V5M16 20v-10",
  sacola: "M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2",
  pessoas: "M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M3 20c0-4 2.500-6 6-6s6 2 6 6M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .8 3 2.700 3 5.500",
  relogio: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3.500 2",
  estrela: "M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z",
  alerta: "M12 4l9 16H3zM12 10v4M12 17v.1",
  certo: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8 12.500l3 3 5-6",
  alvo: "M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12l8-8",
  fone: "M4 14v-2a8 8 0 0 1 16 0v2M4 13h3v6H4zM17 13h3v6h-3zM20 19c0 1.500-2 2-5 2",
  nota: "M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7",
  inicio: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  arvore: "M3 10h5v4H3zM16 3h5v4h-5zM16 10h5v4h-5zM16 17h5v4h-5zM8 12h8M12 12V5h4M12 12v7h4",
  seta: "M9 6l6 6-6 6",
  voltar: "M15 6l-6 6 6 6",
  menu: "M4 7h16M4 12h16M4 17h16",
  fechar: "M6 6l12 12M18 6L6 18",
};
const icone = (nome) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONES[nome]}"/></svg>`;
