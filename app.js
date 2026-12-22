"use strict";

/* Navegação, filtros e atualização da tela. */

const telaAtual = () => (Object.hasOwn(TELAS, location.hash.slice(1)) ? location.hash.slice(1) : null);
const areaDe = (tela) => AREAS.find((a) => a.telas.includes(tela));
let gruposAbertos = new Set();

/* ---------- filtros ---------- */

function chips(campo) {
  return `<fieldset${campo === "canal" ? ' class="extra"' : ""}><legend>${ROTULOS[campo]}</legend><div class="chips">${NOMES[campo].map((nome, i) =>
    `<button type="button" data-chip="${campo}" data-v="${i}" aria-pressed="${filtro[campo].has(i)}">${nome.replace("Nimbora ", "")}</button>`).join("")}</div></fieldset>`;
}

function desenharFiltros(tela) {
  const form = $("#filtros");
  const abas = TELAS[tela].abas;
  const periodos = [["u3", "Últimos 3 meses"], ["u6", "Últimos 6 meses"], ["u12", "Últimos 12 meses"], ["2026", "2026"], ["2025", "2025"], ["2024", "2024"], ["tudo", "Todo o histórico"]];
  const produtos = D.produtos.map(([nome, u], i) => ({ nome, u, i })).filter((p) => !filtro.unidade.size || filtro.unidade.has(p.u));
  if (filtro.produto !== "" && !produtos.some((p) => p.i === Number(filtro.produto))) filtro.produto = "";
  const ocultos = filtro.canal.size + (filtro.produto !== "" ? 1 : 0);
  const aberto = form.classList.contains("mais");

  form.innerHTML = `
    ${abas ? `<div class="abas-linha"><div class="abas">${Object.entries(abas).map(([k, m]) => `<button type="button" data-aba="${k}" aria-pressed="${k === escolha.medida}">${m.nome}</button>`).join("")}</div></div>` : ""}
    <div class="grupos">
      <label class="campo"><span>Período</span><select name="periodo">${periodos.map(([v, t]) => `<option value="${v}"${v === filtro.periodo ? " selected" : ""}>${t}</option>`).join("")}</select></label>
      ${chips("unidade")}
      ${chips("regiao")}
      ${chips("canal")}
      <label class="campo extra"><span>Produto</span><select name="produto"><option value="">Todos</option>${produtos.map((p) => `<option value="${p.i}"${String(p.i) === filtro.produto ? " selected" : ""}>${p.nome}</option>`).join("")}</select></label>
      <div class="acoes">
        <button type="button" data-mais aria-expanded="${aberto}">${aberto ? "Menos filtros" : "Mais filtros"}${ocultos ? ` (${ocultos})` : ""}</button>
        <button type="button" class="limpar" data-limpar>Limpar</button>
      </div>
    </div>`;
}

$("#filtros").addEventListener("submit", (ev) => ev.preventDefault());
$("#filtros").addEventListener("change", (ev) => {
  filtro[ev.target.name] = ev.target.value;
  rel.pagina = 0;
  atualizar();
});
$("#filtros").addEventListener("click", (ev) => {
  const b = ev.target.closest("button");
  if (!b) return;
  if (b.dataset.chip) {
    const conjunto = filtro[b.dataset.chip];
    const v = Number(b.dataset.v);
    if (!conjunto.delete(v)) conjunto.add(v);
  } else if (b.dataset.aba) {
    escolha.medida = b.dataset.aba;
  } else if ("limpar" in b.dataset) {
    limparFiltro();
    rel.busca = "";
    arvore.caminho = [];
  } else if ("mais" in b.dataset) {
    $("#filtros").classList.toggle("mais");
  }
  rel.pagina = 0;
  // Redesenhar troca os botões; devolve o foco ao equivalente.
  const chave = Object.entries(b.dataset).map(([k, v]) => `[data-${k}="${v}"]`).join("");
  atualizar();
  if (chave) $(`#filtros ${chave}`)?.focus();
});

/* ---------- menu ---------- */

function desenharMenu(tela) {
  $("#nav").innerHTML = AREAS.map((area, i) => {
    const aberto = gruposAbertos.has(i);
    return `<div class="grupo${aberto ? " aberto" : ""}"><button type="button" data-grupo="${i}" aria-expanded="${aberto}">${icone(area.icone)}<span>${area.nome}</span>${icone("seta")}</button>
      <div class="sub"><div>${area.telas.map((t) => `<a href="#${t}"${t === tela ? ' aria-current="page"' : ""}>${TELAS[t].nome}</a>`).join("")}</div></div></div>`;
  }).join("");
}

function fecharMenu() {
  $("#menu").classList.remove("aberto");
  $("#veu-menu").hidden = true;
}

$("#nav").addEventListener("click", (ev) => {
  const botao = ev.target.closest("[data-grupo]");
  if (!botao) return void (ev.target.closest("a") && fecharMenu());
  const i = Number(botao.dataset.grupo);
  const grupo = botao.parentElement;
  if (!gruposAbertos.delete(i)) gruposAbertos.add(i);
  grupo.classList.toggle("aberto", gruposAbertos.has(i));
  botao.setAttribute("aria-expanded", gruposAbertos.has(i));
});

function recolher(sim) {
  $("#app").classList.toggle("sem-menu", sim);
  $("#mostrar-menu").hidden = !sim;
}

/* ---------- atualização ---------- */

function atualizar() {
  const nome = telaAtual();
  $("#capa").hidden = Boolean(nome);
  $("#app").hidden = !nome;
  esconderDica();
  fecharDetalhe();
  if (!nome) {
    document.title = "Grupo Nimbora · Central de Resultados";
    return;
  }

  const tela = TELAS[nome];
  alvos = [];
  desenharFiltros(nome);
  const meses = mesesDoPeriodo();
  const antes = anoAntes(meses);
  const linhas = filtrar(meses);
  const ctx = { meses, linhas, t: somar(linhas), a: antes ? somar(filtrar(antes)) : null };

  document.title = `${tela.nome} · Grupo Nimbora`;
  $("#titulo").textContent = tela.nome;
  $("#subtitulo").innerHTML = `<span class="descricao">${tela.subtitulo} </span>Período: ${rotuloMes(meses[0])} a ${rotuloMes(meses.at(-1))}.`;

  if (!linhas.length) {
    $("#indicadores").innerHTML = "";
    $("#tela").innerHTML = painel("Sem dados", "Nenhuma linha com essa combinação de filtros.", "");
    return;
  }
  $("#indicadores").innerHTML = tela.topo(ctx);
  $("#tela").innerHTML = tela.corpo(ctx);
  tela.desenhar(ctx);
}

function navegar() {
  const nome = telaAtual();
  if (nome) {
    gruposAbertos = new Set([AREAS.indexOf(areaDe(nome))]);
    desenharMenu(nome);
  }
  fecharMenu();
  atualizar();
  scrollTo(0, 0);
}

/* ---------- início ---------- */

desenharMarca();
$("#areas").innerHTML = AREAS.map((a) => `<a href="#${a.telas[0]}">${icone(a.icone)}<b>${a.nome}</b><small>${a.desc}</small></a>`).join("");
$("#recolher").innerHTML = icone("voltar");
$("#mostrar-menu").innerHTML = icone("menu");
$("#abrir-menu").innerHTML = `${icone("menu")}<b>Menu</b>`;
$("#fechar").innerHTML = icone("fechar");

$("#recolher").addEventListener("click", () => { recolher(true); atualizar(); });
$("#mostrar-menu").addEventListener("click", () => { recolher(false); atualizar(); });
$("#abrir-menu").addEventListener("click", () => { $("#menu").classList.add("aberto"); $("#veu-menu").hidden = false; });
$("#veu-menu").addEventListener("click", fecharMenu);
// Entrar por um botão da capa começa sem filtros, com o Grupo inteiro.
$("#capa").addEventListener("click", (ev) => { if (ev.target.closest("a")) limparFiltro(); });
$("#tema").addEventListener("click", () => {
  const escuro = document.documentElement.dataset.theme
    ? document.documentElement.dataset.theme === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;
  const novo = escuro ? "light" : "dark";
  document.documentElement.dataset.theme = novo;
  try { localStorage.setItem("tema", novo); } catch (e) { /* sem armazenamento, o tema vale só nesta visita */ }
});
window.addEventListener("hashchange", navegar);

/* Redesenha os gráficos quando a largura do conteúdo muda. */
let largura = 0;
let espera = 0;
new ResizeObserver(([e]) => {
  const nova = Math.round(e.contentRect.width);
  if (nova === largura || !nova) return;
  const primeira = !largura;
  largura = nova;
  clearTimeout(espera);
  if (!primeira) espera = setTimeout(atualizar, 320);
}).observe($("#tela"));

navegar();
