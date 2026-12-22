"use strict";

/* As áreas e telas do painel. Cada tela informa indicadores, corpo e desenho. */

/* ---------- blocos ---------- */

const painel = (titulo, nota, corpo) =>
  `<section class="cartao painel"><h2>${titulo}</h2><p>${nota}</p>${corpo}</section>`;
const legenda = (itens) =>
  `<div class="legenda">${itens.map(([nome, cor]) => `<span><i style="background:${cor}"></i>${nome}</span>`).join("")}</div>`;
const caixa = (id) => `<div id="${id}" class="grafico"></div>`;

/* itens: [icone, cor, título, valor, rodapé] */
const indicadores = (itens) => `<div class="kpis">${itens.map(([nomeIcone, cor, titulo, valor, rodape], i) => `
  <div class="cartao kpi" style="--cor:var(--${cor});--i:${i}"><div class="kpi-icone">${icone(nomeIcone)}</div>
  <div><span>${titulo}</span><strong>${valor}</strong><small>${rodape}</small></div></div>`).join("")}</div>`;

/* Cartões tingidos com a situação diante da meta; abrem o detalhe. */
function situacoes(linhas) {
  const receita = somar(linhas).receita;
  return `<div class="kpis" style="margin-top:16px">${porSituacao(linhas).map((s, i) => `
    <button type="button" class="cartao kpi situacao" style="--cor:${s.cor};--i:${i + 3}" data-alvo="${registrar(null, () =>
      s.linhas.length && detalhar(s.nome, s.linhas, ["unidade", "regiao"]))}">
      <div class="kpi-icone">${icone(s.icone)}</div>
      <div><span>${s.nome}</span><strong>${reais(s.total.receita)}</strong><small>${receita ? pct(s.total.receita / receita) : "0%"} da receita · ${s.combinacoes} ${s.combinacoes === 1 ? "combinação" : "combinações"} de produto e região</small></div>
    </button>`).join("")}</div>
    <p class="nota">Abaixo da meta: menos de 97% atingido. Em atenção: de 97% a menos de 100%. Na meta: 100% ou mais.</p>`;
}

/* Gráfico mensal de coluna + linha. */
function mensal(id, ctx, { coluna: emColuna, linha, nomeColuna, nomeLinha, formato, extras = () => [], taxa, oQue }) {
  const pontos = ctx.meses.map((mes) => {
    const doMes = ctx.linhas.filter((l) => l.mes === mes);
    const t = somar(doMes);
    const valorLinha = linha(t, mes);
    return {
      rotulo: rotuloMes(mes),
      coluna: emColuna(t),
      linha: valorLinha,
      taxa: taxa(t, [mes]),
      dica: montarDica(rotuloMes(mes), [
        [nomeColuna, formato(emColuna(t))],
        ...(valorLinha === null ? [] : [[nomeLinha, formato(valorLinha)]]),
        ...extras(t),
      ]),
      abrir: () => detalhar(`Detalhe de ${rotuloMes(mes)}`, doMes, ["unidade", "regiao", "canal"]),
    };
  });
  // Último mês e período inteiro por escrito: no celular não há como passar o mouse.
  const quadro = (rotulo, linhas, meses) => {
    const t = somar(linhas);
    const r = taxa(t, meses);
    return `<div><span>${rotulo}</span><b>${formato(emColuna(t))}</b><em class="${r ? r.classe : "neutro"}">${r ? `${r.texto} ${oQue}` : "sem ano anterior"}</em></div>`;
  };
  const ultimo = ctx.meses.at(-1);
  const resumo = `<div class="resumo-mensal">${quadro(`${nomeColuna} em ${rotuloMes(ultimo)}`, ctx.linhas.filter((l) => l.mes === ultimo), [ultimo])}${
    ctx.meses.length > 1 ? quadro(`${nomeColuna} no período`, ctx.linhas, ctx.meses) : ""}</div>`;
  colunaLinha($(`#${id}`), pontos, formato, resumo);
}

/* Percentuais escritos nos gráficos mensais. */
const neutro = (v) => ({ texto: pct(v), classe: "neutro" });
const taxaMeta = (t) => ({ texto: pct(t.atingimento), classe: daMeta(t.atingimento).classe });
function variacaoAnual(chave) {
  return (t, meses) => {
    if (!meses.every((m) => m >= 12)) return null;
    const antes = somar(filtrar(meses.map((m) => m - 12)))[chave];
    if (!antes) return null;
    const v = t[chave] / antes - 1;
    return { texto: comSinal(v), classe: v >= 0 ? "bom" : "ruim" };
  };
}

/* Barras de um agrupamento, clicáveis. */
function ranking(id, ctx, campo, { valor, formato, marca, extras, detalhes }) {
  const grupos = agrupar(ctx.linhas, campo).sort((a, b) => valor(b) - valor(a));
  barras($(`#${id}`), grupos.map((g) => ({
    nome: g.nome,
    valor: valor(g),
    marca: marca ? marca(g) : null,
    texto: formato(valor(g)),
    nota: marca ? daMeta(g.atingimento) : null,
    dica: montarDica(g.nome, extras(g)),
    abrir: () => detalhar(g.nome, g.linhas, detalhes),
  })));
}

const dicaReceita = (g) => [["Receita", reais(g.receita)], ["Meta", reais(g.meta)], ["Atingimento", pct(g.atingimento)], ["Margem EBITDA", pct(g.margem)]];
const porReceita = { valor: (g) => g.receita, marca: (g) => g.meta, formato: reais, extras: dicaReceita };

const kpiReceita = ({ t, a }) => ["dinheiro", "azul", "Receita líquida", reais(t.receita), variacao(t.receita, a?.receita)];
const kpiEbitda = ({ t, a }) => ["grafico", "violeta", "EBITDA", reais(t.ebitda), variacao(t.ebitda, a?.ebitda)];
const kpiMeta = ({ t, a }) => ["alvo", "verde", "Meta atingida", pct(t.atingimento), variacao(t.atingimento, a?.atingimento, { pontos: 100 })];

/* ---------- relatórios e CSV ---------- */

const celulaCSV = (v) => (/[";\r\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
// Separador ";" e vírgula decimal: é o que o Excel em português abre direto.
const numeroCSV = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ","));

function montarCSV(colunas, linhas) {
  const corpo = linhas.map((l) => colunas.map((c) => {
    const v = l[c.chave];
    return celulaCSV(c.pct ? numeroCSV(v * 100) : typeof v === "number" ? numeroCSV(v) : v);
  }).join(";"));
  const cabecalho = colunas.map((c) => celulaCSV(c.titulo + (c.pct ? " %" : ""))).join(";");
  return [cabecalho, ...corpo].join("\r\n") + "\r\n";
}

function baixarCSV(nome, texto) {
  // O BOM (\uFEFF) faz o Excel reconhecer os acentos.
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\uFEFF" + texto], { type: "text/csv;charset=utf-8" }));
  link.download = nome;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const COL = {
  receita: { chave: "receita", titulo: "Receita", dinheiro: true },
  meta: { chave: "meta", titulo: "Meta", dinheiro: true },
  atingimento: { chave: "atingimento", titulo: "Atingimento", pct: true },
  ebitda: { chave: "ebitda", titulo: "EBITDA", dinheiro: true },
  margem: { chave: "margem", titulo: "Margem EBITDA", pct: true },
  transacoes: { chave: "transacoes", titulo: "Transações", numero: true },
  novos: { chave: "novos", titulo: "Novos clientes", numero: true },
  chamados: { chave: "chamados", titulo: "Chamados", numero: true },
  sla: { chave: "sla", titulo: "No prazo", pct: true },
};
const PADRAO = ["receita", "meta", "atingimento", "ebitda", "margem", "transacoes", "novos", "chamados", "sla"].map((k) => COL[k]);
const RELATORIOS = {
  mes: { titulo: "Resultado mensal", campo: "mes", nome: "Mês" },
  unidade: { titulo: "Por unidade de negócio", campo: "unidade", nome: "Unidade" },
  regiao: { titulo: "Por região", campo: "regiao", nome: "Região" },
  produto: { titulo: "Por produto", campo: "produto", nome: "Produto" },
  detalhado: { titulo: "Detalhado (mês, produto, região e canal)", campo: null },
};
const POR_PAGINA = 15;
const rel = { tipo: "mes", ordem: null, sentido: 1, pagina: 0, busca: "" };

function dadosRelatorio(ctx) {
  const def = RELATORIOS[rel.tipo];
  if (def.campo) {
    return {
      colunas: [{ chave: "nome", titulo: def.nome }, ...PADRAO],
      linhas: agrupar(ctx.linhas, def.campo).sort((a, b) => a.indice - b.indice),
    };
  }
  return {
    colunas: [
      { chave: "nomeMes", titulo: "Mês" }, { chave: "nomeUnidade", titulo: "Unidade" },
      { chave: "nomeProduto", titulo: "Produto" }, { chave: "nomeRegiao", titulo: "Região" },
      { chave: "nomeCanal", titulo: "Canal" }, COL.receita, COL.meta, COL.ebitda, COL.transacoes,
    ],
    linhas: ctx.linhas.map((l) => ({
      ...l,
      indice: l.mes,
      ebitda: l.receita - l.custo - l.despesa,
      nomeMes: rotuloMes(l.mes),
      nomeUnidade: NOMES.unidade[l.unidade],
      nomeProduto: NOMES.produto[l.produto],
      nomeRegiao: NOMES.regiao[l.regiao],
      nomeCanal: NOMES.canal[l.canal],
    })),
  };
}

function linhasDaTabela(ctx) {
  const { colunas, linhas } = dadosRelatorio(ctx);
  const termo = rel.busca.trim().toLocaleLowerCase("pt-BR");
  const textos = colunas.filter((c) => !c.dinheiro && !c.pct && !c.numero);
  const achadas = termo
    ? linhas.filter((l) => textos.some((c) => String(l[c.chave]).toLocaleLowerCase("pt-BR").includes(termo)))
    : [...linhas];
  if (rel.ordem) {
    // A coluna de mês ordena pela data, não pelo texto.
    const chave = rel.ordem === "nomeMes" || (rel.ordem === "nome" && rel.tipo === "mes") ? "indice" : rel.ordem;
    achadas.sort((a, b) => rel.sentido * (typeof a[chave] === "number" ? a[chave] - b[chave] : a[chave].localeCompare(b[chave], "pt-BR")));
  }
  return { colunas, achadas };
}

const mostrar = (c, v) => (c.pct ? pct(v) : c.dinheiro ? reais(v) : typeof v === "number" ? numero(v) : v);

function desenharRelatorio(ctx) {
  const { colunas, achadas } = linhasDaTabela(ctx);
  const paginas = Math.max(1, Math.ceil(achadas.length / POR_PAGINA));
  rel.pagina = Math.min(rel.pagina, paginas - 1);
  const pagina = achadas.slice(rel.pagina * POR_PAGINA, (rel.pagina + 1) * POR_PAGINA);
  const classe = (c) => (c.dinheiro || c.pct || c.numero ? "num" : "");
  const campo = RELATORIOS[rel.tipo].campo;

  $("#t-rel").innerHTML = `<thead><tr>${colunas.map((c) => {
    const ativa = rel.ordem === c.chave;
    return `<th class="${classe(c)}"${ativa ? ` aria-sort="${rel.sentido > 0 ? "ascending" : "descending"}"` : ""}><button type="button" data-ordem="${c.chave}">${c.titulo}${ativa ? (rel.sentido > 0 ? " ▲" : " ▼") : ""}</button></th>`;
  }).join("")}</tr></thead><tbody>${pagina.length ? pagina.map((l) => {
    const acao = campo ? ` data-det tabindex="0" data-alvo="${registrar(null, () => detalhar(l.nome, l.linhas, ["unidade", "regiao", "canal"].filter((k) => k !== campo)))}"` : "";
    return `<tr${acao}>${colunas.map((c) => `<td class="${classe(c)}">${mostrar(c, l[c.chave])}</td>`).join("")}</tr>`;
  }).join("") : `<tr><td colspan="${colunas.length}">Nada encontrado.</td></tr>`}</tbody>`;

  $("#pagina").textContent = `${numero(achadas.length)} linhas · página ${rel.pagina + 1} de ${numero(paginas)}`;
  $("#anterior").disabled = rel.pagina === 0;
  $("#proxima").disabled = rel.pagina >= paginas - 1;
  $("#exportar").disabled = !achadas.length;
}

/* ---------- telas ---------- */

const MEDIDAS = {
  receita: { chave: "receita", nome: "Receita", formato: reais },
  ebitda: { chave: "ebitda", nome: "EBITDA", formato: reais },
  transacoes: { chave: "transacoes", nome: "Transações", formato: curto },
};
const escolha = { medida: "receita", mes: null };

const TELAS = {
  resumo: {
    nome: "Resumo executivo",
    subtitulo: "Os principais números do Grupo e a situação diante da meta.",
    topo: (ctx) => indicadores([kpiReceita(ctx), kpiEbitda(ctx),
      ["pessoas", "ambar", "Novos clientes", curto(ctx.t.novos), variacao(ctx.t.novos, ctx.a?.novos)]]) + situacoes(ctx.linhas),
    corpo: () => painel("Receita mensal contra a meta", "Os percentuais mostram quanto da meta foi atingido. Toque ou clique em um mês para abrir o detalhe.",
        legenda([["Receita líquida", "var(--azul)"], ["Meta", "var(--ambar)"]]) + caixa("g1"))
      + `<div class="par">${painel("Unidades de negócio", "O traço marca a meta.", '<div id="b1"></div>')}${painel("Regiões", "O traço marca a meta.", '<div id="b2"></div>')}</div>`,
    desenhar(ctx) {
      mensal("g1", ctx, { coluna: (t) => t.receita, linha: (t) => t.meta, nomeColuna: "Receita", nomeLinha: "Meta", formato: reais, extras: (t) => [["Atingimento", pct(t.atingimento)]], taxa: taxaMeta, oQue: "da meta" });
      ranking("b1", ctx, "unidade", { ...porReceita, detalhes: ["produto", "regiao", "canal"] });
      ranking("b2", ctx, "regiao", { ...porReceita, detalhes: ["unidade", "canal"] });
    },
  },

  situacao: {
    nome: "Situação por região",
    subtitulo: "Quanto da receita está abaixo, perto ou dentro da meta em cada região.",
    topo: (ctx) => situacoes(ctx.linhas).replace(' style="margin-top:16px"', ""),
    corpo(ctx) {
      const regioes = agrupar(ctx.linhas, "regiao").sort((a, b) => b.receita - a.receita);
      return `<div class="secao"><h2>Receita por região e produto</h2><p>Barras proporcionais à receita de cada região.</p></div>
        ${legenda(SITUACOES.map((s) => [s.nome, s.cor]))}
        <div class="par">${regioes.map((g) => {
          const produtos = agrupar(g.linhas, "produto").sort((a, b) => b.receita - a.receita).slice(0, 6);
          const maximo = produtos[0].receita;
          return `<section class="cartao painel">
            ${pilha(g.nome, g.linhas, g.receita, () => detalhar(g.nome, g.linhas, ["unidade", "canal"]), true)}
            ${produtos.map((p) => pilha(p.nome, p.linhas, maximo, () => detalhar(`${p.nome} · ${g.nome}`, p.linhas, ["canal", "mes"].slice(0, 1)))).join("")}
          </section>`;
        }).join("")}</div>`;
    },
    desenhar() {},
  },

  orcado: {
    nome: "Meta x realizado",
    subtitulo: "Meta e receita mês a mês, com o desvio de cada unidade no mês escolhido.",
    topo: (ctx) => indicadores([kpiReceita(ctx),
      [ctx.t.receita >= ctx.t.meta ? "certo" : "alerta", ctx.t.receita >= ctx.t.meta ? "verde" : "vermelho", "Desvio da meta", reais(ctx.t.receita - ctx.t.meta), `meta de ${reais(ctx.t.meta)}`],
      kpiMeta(ctx)]),
    corpo: () => painel("Meta x realizado, mês a mês", "Clique em um mês para abrir a ponte dele logo abaixo.",
        legenda([["Meta", "var(--cinza-col)"], ["Realizado", "var(--marinho-2)"], ["Mês escolhido", "var(--azul-vivo)"]]) + caixa("g1"))
      + `<section class="cartao painel"><h2 id="t-ponte"></h2><p>Da meta ao realizado, unidade por unidade.</p>${caixa("g2")}</section>`,
    desenhar(ctx) {
      if (!ctx.meses.includes(escolha.mes)) escolha.mes = ctx.meses.at(-1);
      const desenharPonte = () => {
        const doMes = ctx.linhas.filter((l) => l.mes === escolha.mes);
        const t = somar(doMes);
        $("#t-ponte").textContent = `Ponte de ${rotuloMes(escolha.mes)}`;
        const total = (rotulo, valor) => ({ rotulo, valor, total: true, nota: rotulo === "Meta" ? { texto: "base da ponte", classe: "neutro" } : daMeta(t.atingimento), dica: montarDica(rotulo, [["Valor", reais(valor)]]), abrir: () => detalhar(`Detalhe de ${rotuloMes(escolha.mes)}`, doMes, ["unidade", "regiao"]) });
        cascata($("#g2"), [total("Meta", t.meta), ...agrupar(doMes, "unidade").map((g) => ({
          rotulo: g.nome.replace("Nimbora ", ""),
          valor: g.receita - g.meta,
          nota: { texto: `${comSinal(g.atingimento - 1)} sobre a meta`, classe: g.atingimento >= 1 ? "bom" : "ruim" },
          dica: montarDica(g.nome, [["Desvio", reais(g.receita - g.meta)], ["Atingimento", pct(g.atingimento)]]),
          abrir: () => detalhar(`${g.nome} · ${rotuloMes(escolha.mes)}`, g.linhas, ["produto", "regiao"]),
        })), total("Realizado", t.receita)], reais);
      };
      const desenharMeses = () => {
        metaRealizado($("#g1"), ctx.meses.map((mes) => {
          const t = somar(ctx.linhas.filter((l) => l.mes === mes));
          return {
            mes, rotulo: rotuloMes(mes), meta: t.meta, real: t.receita,
            dica: montarDica(rotuloMes(mes), [["Meta", reais(t.meta)], ["Realizado", reais(t.receita)], ["Atingimento", pct(t.atingimento)]], "Clique para abrir a ponte"),
            abrir: () => { escolha.mes = mes; esconderDica(); desenharMeses(); desenharPonte(); },
          };
        }), reais, escolha.mes);
      };
      desenharMeses();
      desenharPonte();
    },
  },

  vendas: {
    nome: "Desempenho de vendas",
    subtitulo: "Volume de transações, ticket médio e clientes novos.",
    topo: ({ t, a }) => indicadores([
      ["sacola", "azul", "Transações", curto(t.transacoes), variacao(t.transacoes, a?.transacoes)],
      ["dinheiro", "violeta", "Ticket médio", reaisExatos(t.ticket), variacao(t.ticket, a?.ticket)],
      ["pessoas", "ambar", "Novos clientes", curto(t.novos), variacao(t.novos, a?.novos)],
    ]),
    corpo: () => painel("Transações por mês", "A linha mostra o mesmo mês um ano antes, quando existe; o percentual é a variação sobre ela.",
      legenda([["Transações", "var(--azul)"], ["Um ano antes", "var(--ambar)"]]) + caixa("g1"))
      + painel("Novos clientes por mês", "A linha mostra o mesmo mês um ano antes, quando existe; o percentual é a variação sobre ela.",
        legenda([["Novos clientes", "var(--azul)"], ["Um ano antes", "var(--ambar)"]]) + caixa("g2")),
    desenhar(ctx) {
      for (const [id, chave, nome] of [["g1", "transacoes", "Transações"], ["g2", "novos", "Novos clientes"]]) {
        mensal(id, ctx, {
          coluna: (t) => t[chave],
          linha: (t, mes) => (mes >= 12 ? somar(filtrar([mes - 12]))[chave] : null),
          nomeColuna: nome, nomeLinha: "Um ano antes", formato: curto,
          extras: (t) => [["Ticket médio", reaisExatos(t.ticket)]],
          taxa: variacaoAnual(chave), oQue: "sobre um ano antes",
        });
      }
    },
  },

  produtos: {
    nome: "Produtos e canais",
    subtitulo: "O que mais vende e por onde o cliente compra.",
    topo: (ctx) => indicadores([kpiReceita(ctx), kpiMeta(ctx),
      ["sacola", "azul", "Ticket médio", reaisExatos(ctx.t.ticket), variacao(ctx.t.ticket, ctx.a?.ticket)]]),
    corpo: () => `<div class="par">${painel("Receita por produto", "O traço marca a meta.", '<div id="b1"></div>')}${painel("Receita por canal", "O traço marca a meta.", '<div id="b2"></div>')}</div>`,
    desenhar(ctx) {
      ranking("b1", ctx, "produto", { ...porReceita, detalhes: ["regiao", "canal"] });
      ranking("b2", ctx, "canal", { ...porReceita, detalhes: ["unidade", "regiao"] });
    },
  },

  resultado: {
    nome: "Resultado financeiro",
    subtitulo: "Da receita ao EBITDA, no período e mês a mês.",
    topo: (ctx) => indicadores([kpiReceita(ctx),
      ["nota", "ambar", "Custos e despesas", reais(ctx.t.custo + ctx.t.despesa), variacao(ctx.t.custo + ctx.t.despesa, ctx.a && ctx.a.custo + ctx.a.despesa, { menorMelhor: true })],
      kpiEbitda(ctx)]),
    corpo: () => painel("Ponte do resultado", "Verde soma, vermelho subtrai.", caixa("g0"))
      + `<div class="par">${painel("Receita e EBITDA", "Mesma escala. O percentual é a margem EBITDA.", legenda([["Receita líquida", "var(--azul)"], ["EBITDA", "var(--ambar)"]]) + caixa("g1"))}
        ${painel("Custos e despesas", "Mesma escala. O percentual é a soma dos dois sobre a receita.", legenda([["Custos", "var(--azul)"], ["Despesas", "var(--ambar)"]]) + caixa("g2"))}</div>`,
    desenhar(ctx) {
      const { t } = ctx;
      const passo = (rotulo, curtoNome, valor, total) => ({
        rotulo, curto: curtoNome, valor, total,
        dica: montarDica(rotulo, [["Valor", reais(valor)], ["Sobre a receita", pct(t.receita ? Math.abs(valor) / t.receita : 0)]]),
        nota: { texto: `${pct(t.receita ? Math.abs(valor) / t.receita : 0)} da receita`, classe: "neutro" },
        abrir: () => detalhar(rotulo, ctx.linhas, ["unidade", "produto"]),
      });
      cascata($("#g0"), [passo("Receita líquida", "Receita", t.receita, true), passo("Custos", "Custos", -t.custo), passo("Lucro bruto", "Lucro", t.lucro, true), passo("Despesas", "Desp.", -t.despesa), passo("EBITDA", "EBITDA", t.ebitda, true)], reais);
      mensal("g1", ctx, { coluna: (x) => x.receita, linha: (x) => x.ebitda, nomeColuna: "Receita", nomeLinha: "EBITDA", formato: reais, extras: (x) => [["Margem EBITDA", pct(x.margem)]], taxa: (x) => neutro(x.margem), oQue: "de margem EBITDA" });
      mensal("g2", ctx, { coluna: (x) => x.custo, linha: (x) => x.despesa, nomeColuna: "Custos", nomeLinha: "Despesas", formato: reais, taxa: (x) => neutro(x.receita ? (x.custo + x.despesa) / x.receita : 0), oQue: "da receita, somando despesas" });
    },
  },

  demonstrativo: {
    nome: "Demonstrativo",
    subtitulo: "Resultado acumulado de cada unidade de negócio no período.",
    topo: (ctx) => indicadores([kpiReceita(ctx), kpiEbitda(ctx),
      ["grafico", "verde", "Margem EBITDA", pct(ctx.t.margem), variacao(ctx.t.margem, ctx.a?.margem, { pontos: 100 })]]),
    corpo(ctx) {
      const colunas = [...agrupar(ctx.linhas, "unidade").sort((a, b) => a.indice - b.indice), { nome: "Grupo", ...ctx.t }];
      const linhas = [["Receita líquida", "receita"], ["(−) Custos", "custo"], ["Lucro bruto", "lucro", true], ["(−) Despesas", "despesa"], ["EBITDA", "ebitda", true]];
      return painel("Demonstrativo por unidade", "Valores arredondados.", `<div class="rolagem"><table>
          <thead><tr><th>Linha</th>${colunas.map((c) => `<th class="num">${c.nome}</th>`).join("")}</tr></thead>
          <tbody>${linhas.map(([rotulo, k, forte]) => `<tr class="${forte ? "forte" : ""}"><td>${rotulo}</td>${colunas.map((c) => `<td class="num">${reais(c[k])}</td>`).join("")}</tr>`).join("")}
          <tr><td>Margem EBITDA</td>${colunas.map((c) => `<td class="num">${pct(c.margem)}</td>`).join("")}</tr></tbody></table></div>`)
        + painel("Margem EBITDA por unidade", "Quanto da receita vira resultado operacional.", '<div id="b1"></div>');
    },
    desenhar(ctx) {
      ranking("b1", ctx, "unidade", { valor: (g) => g.margem, formato: pct, extras: dicaReceita, detalhes: ["produto", "regiao"] });
    },
  },

  arvore: {
    nome: "Árvore de decomposição",
    subtitulo: "Para onde vai o valor, aberto nível a nível.",
    abas: MEDIDAS,
    topo: (ctx) => indicadores([kpiReceita(ctx), kpiEbitda(ctx), kpiMeta(ctx)]),
    corpo: () => painel("Árvore do resultado", "Clique em um item para abrir o próximo nível; clique de novo para fechar. O anel mostra o peso do item no nível anterior.", '<div id="arvore"></div>'),
    desenhar(ctx) { desenharArvore($("#arvore"), ctx.linhas, MEDIDAS[escolha.medida]); },
  },

  chamados: {
    nome: "Chamados",
    subtitulo: "Volume, prazo e resolução no atendimento.",
    topo: ({ t, a }) => indicadores([
      ["fone", "azul", "Chamados abertos", curto(t.chamados), variacao(t.chamados, a?.chamados, { menorMelhor: true })],
      ["certo", "verde", "Resolvidos no prazo", pct(t.sla), variacao(t.sla, a?.sla, { pontos: 100 })],
      ["relogio", "ambar", "Tempo médio", `${numero(t.tempo, 1)} min`, variacao(t.tempo, a?.tempo, { menorMelhor: true })],
    ]),
    corpo: () => painel("Chamados abertos e resolvidos no prazo", "Quanto menor a distância entre coluna e linha, melhor.",
        legenda([["Chamados", "var(--azul)"], ["Resolvidos no prazo", "var(--ambar)"]]) + '<p class="lista-titulo">Os percentuais são de chamados resolvidos no prazo.</p>' + caixa("g1"))
      + painel("Resolvidos no primeiro contato", "Por unidade de negócio.", '<div id="b1"></div>'),
    desenhar(ctx) {
      mensal("g1", ctx, { coluna: (t) => t.chamados, linha: (t) => t.noPrazo, nomeColuna: "Chamados", nomeLinha: "No prazo", formato: curto, extras: (t) => [["% no prazo", pct(t.sla)]], taxa: (t) => neutro(t.sla), oQue: "no prazo" });
      ranking("b1", ctx, "unidade", { valor: (g) => g.resolucao, formato: pct, extras: (g) => [["Chamados", curto(g.chamados)], ["1º contato", pct(g.resolucao)], ["No prazo", pct(g.sla)]], detalhes: ["produto", "regiao"] });
    },
  },

  experiencia: {
    nome: "Experiência do cliente",
    subtitulo: "Satisfação e recomendação.",
    topo: ({ t, a }) => indicadores([
      ["estrela", "violeta", "NPS", numero(t.nps), variacao(t.nps, a?.nps, { pontos: 1 })],
      ["certo", "verde", "Satisfação (1 a 5)", numero(t.csat, 2), variacao(t.csat, a?.csat)],
      ["pessoas", "azul", "Respostas da pesquisa", curto(t.respostas), variacao(t.respostas, a?.respostas)],
    ]),
    corpo: () => `<div class="par">${painel("NPS por região", "Promotores menos detratores.", '<div id="b1"></div>')}${painel("Satisfação por produto", "Média das notas de 1 a 5.", '<div id="b2"></div>')}</div>`,
    desenhar(ctx) {
      const extras = (g) => [["NPS", numero(g.nps)], ["Satisfação", numero(g.csat, 2)], ["Respostas", curto(g.respostas)]];
      ranking("b1", ctx, "regiao", { valor: (g) => g.nps, formato: (v) => numero(v), extras, detalhes: ["unidade", "canal"] });
      ranking("b2", ctx, "produto", { valor: (g) => g.csat, formato: (v) => numero(v, 2), extras, detalhes: ["regiao", "canal"] });
    },
  },

  relatorios: {
    nome: "Exportação",
    subtitulo: "Os filtros e a busca valem para o arquivo exportado.",
    topo: () => "",
    corpo: () => painel("Relatórios", "Escolha o recorte, busque e exporte em CSV.", `
      <div class="ferramentas">
        <select id="tipo" aria-label="Relatório">${Object.entries(RELATORIOS).map(([k, r]) => `<option value="${k}"${k === rel.tipo ? " selected" : ""}>${r.titulo}</option>`).join("")}</select>
        <input id="busca" type="search" placeholder="Buscar" aria-label="Buscar na tabela">
        <button id="exportar" class="primario" type="button">Exportar CSV</button>
      </div>
      <div class="rolagem"><table id="t-rel"></table></div>
      <div class="paginacao"><button id="anterior" type="button">Anterior</button><span id="pagina" aria-live="polite"></span><button id="proxima" type="button">Próxima</button></div>`),
    desenhar(ctx) {
      $("#busca").value = rel.busca;
      desenharRelatorio(ctx);
      $("#tipo").onchange = (ev) => { Object.assign(rel, { tipo: ev.target.value, ordem: null, pagina: 0 }); desenharRelatorio(ctx); };
      $("#busca").oninput = (ev) => { Object.assign(rel, { busca: ev.target.value, pagina: 0 }); desenharRelatorio(ctx); };
      $("#anterior").onclick = () => { rel.pagina--; desenharRelatorio(ctx); };
      $("#proxima").onclick = () => { rel.pagina++; desenharRelatorio(ctx); };
      $("#exportar").onclick = () => {
        const { colunas, achadas } = linhasDaTabela(ctx);
        baixarCSV(`nimbora-${rel.tipo}.csv`, montarCSV(colunas, achadas));
      };
      $("#t-rel").onclick = (ev) => {
        const chave = ev.target.closest("[data-ordem]")?.dataset.ordem;
        if (!chave) return;
        rel.sentido = chave === rel.ordem ? -rel.sentido : 1;
        rel.ordem = chave;
        rel.pagina = 0;
        desenharRelatorio(ctx);
      };
    },
  },
};

const AREAS = [
  { nome: "Visão Geral", icone: "inicio", desc: "Números do Grupo e metas", telas: ["resumo", "situacao"] },
  { nome: "Metas", icone: "alvo", desc: "Meta x realizado", telas: ["orcado"] },
  { nome: "Vendas", icone: "sacola", desc: "Clientes, produtos e canais", telas: ["vendas", "produtos"] },
  { nome: "Financeiro", icone: "dinheiro", desc: "Resultado e demonstrativo", telas: ["resultado", "demonstrativo"] },
  { nome: "Decomposição", icone: "arvore", desc: "Árvore de indicadores", telas: ["arvore"] },
  { nome: "Atendimento", icone: "fone", desc: "Chamados e satisfação", telas: ["chamados", "experiencia"] },
  { nome: "Relatórios", icone: "nota", desc: "Tabelas e arquivos CSV", telas: ["relatorios"] },
];
