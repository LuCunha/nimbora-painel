"use strict";

/* Gráficos, árvore, dica flutuante e detalhe lateral. */

/* ---------- dica e alvos clicáveis ---------- */

const linhaDica = (rotulo, valor) => `<div><span>${rotulo}</span><b>${valor}</b></div>`;
const montarDica = (titulo, pares, rodape = "Clique para abrir o detalhe") =>
  `<strong>${titulo}</strong>${pares.map(([r, v]) => linhaDica(r, v)).join("")}<em>${rodape}</em>`;

function mostrarDica(html, x, y) {
  const dica = $("#dica");
  dica.innerHTML = html;
  dica.hidden = false;
  const w = dica.offsetWidth;
  const h = dica.offsetHeight;
  const tela = document.documentElement.clientWidth;
  const esquerda = x + 16 + w > tela ? x - w - 16 : x + 16;
  dica.style.left = `${Math.max(4, Math.min(esquerda, tela - w - 4))}px`;
  dica.style.top = `${y - h - 12 < 4 ? y + 16 : y - h - 12}px`;
}
const esconderDica = () => { $("#dica").hidden = true; };

let alvos = [];
function registrar(dica, abrir) {
  alvos.push({ dica, abrir });
  return alvos.length - 1;
}

/* "98,3% da meta", em verde quando bate a meta e em vermelho quando não. */
const daMeta = (atingimento) => ({ texto: `${pct(atingimento)} da meta`, classe: atingimento >= 1 ? "bom" : "ruim" });
const comSinal = (v) => `${v > 0 ? "+" : ""}${pct(v)}`;

/* ---------- gráficos de colunas ---------- */

function passoRedondo(maximo) {
  const bruto = maximo / 4;
  const base = 10 ** Math.floor(Math.log10(bruto));
  return [1, 2, 2.5, 5, 10].map((m) => m * base).find((p) => p >= bruto);
}

const semZeros = (s) => s.replace(/,0+(?= |$)/, "");

function eixos(caixa, maximo, formato, altura) {
  const L = Math.max(caixa.clientWidth, 240);
  const m = { cima: 24, direita: 8, baixo: 26, esquerda: 70 };
  const passo = passoRedondo(maximo || 1);
  const topo = passo * Math.ceil((maximo || 1) / passo);
  const y = (v) => m.cima + (1 - v / topo) * (altura - m.cima - m.baixo);
  let svg = "";
  for (let v = 0; v <= topo + passo / 2; v += passo) {
    svg += `<line x1="${m.esquerda}" x2="${L - m.direita}" y1="${y(v)}" y2="${y(v)}" stroke="var(--linha)"/>`;
    svg += `<text x="${m.esquerda - 8}" y="${y(v) + 4}" text-anchor="end">${semZeros(formato(v))}</text>`;
  }
  return { L, m, y, svg, util: L - m.esquerda - m.direita };
}

/* Coluna com cantos arredondados em cima. */
function coluna(x, yTopo, largura, base, cor, atraso) {
  const alto = Math.max(0, base - yTopo);
  const r = Math.min(5, largura / 2, alto);
  return `<path class="col" style="animation-delay:${atraso}ms" fill="${cor}" d="M${x} ${base}v${-(alto - r)}q0 ${-r} ${r} ${-r}h${largura - 2 * r}q${r} 0 ${r} ${r}v${alto - r}z"/>`;
}

const alvoColuna = (p, x, y, w, h, sel) =>
  `<rect class="alvo${sel ? " sel" : ""}" tabindex="0" role="button" aria-label="${p.rotulo}" data-alvo="${registrar(p.dica, p.abrir)}" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/>`;

function vazio(caixa) { caixa.textContent = "Sem dados para esses filtros."; }

/*
 * pontos: [{rotulo, coluna, linha, taxa, dica, abrir}] — uma série em coluna e outra em linha, no mesmo eixo.
 * taxa: {texto, classe} escrita sobre o mês; resumo: HTML da faixa abaixo do gráfico.
 */
function colunaLinha(caixa, pontos, formato, resumo = "") {
  if (!pontos.some((p) => p.coluna || p.linha)) return vazio(caixa);
  const A = 290;
  const e = eixos(caixa, Math.max(...pontos.flatMap((p) => [p.coluna, p.linha || 0])), formato, A);
  const faixa = e.util / pontos.length;
  if (faixa < 44) { e.m.direita = 18; }
  const x = (i) => e.m.esquerda + faixa * (i + 0.5);
  const base = e.y(0);
  const largura = Math.max(3, Math.min(36, faixa * 0.56));
  const salto = Math.ceil(46 / faixa);
  let svg = e.svg;
  pontos.forEach((p, i) => {
    svg += coluna(x(i) - largura / 2, e.y(p.coluna), largura, base, "var(--azul)", i * 22);
    const ultimo = i === pontos.length - 1;
    if ((pontos.length - 1 - i) % salto === 0) {
      svg += `<text x="${ultimo && faixa < 44 ? e.L : x(i)}" y="${A - 6}" text-anchor="${ultimo && faixa < 44 ? "end" : "middle"}">${p.rotulo}</text>`;
    }
  });
  const comLinha = pontos.map((p, i) => ({ p, i })).filter(({ p }) => p.linha !== null);
  svg += `<polyline fill="none" stroke="var(--ambar)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${comLinha.map(({ p, i }) => `${x(i)},${e.y(p.linha)}`).join(" ")}"/>`;
  if (faixa > 18) for (const { p, i } of comLinha) svg += `<circle cx="${x(i)}" cy="${e.y(p.linha)}" r="4.5" fill="var(--cartao)" stroke="var(--ambar)" stroke-width="2.5"/>`;
  if (faixa >= 46) pontos.forEach((p, i) => {
    if (p.taxa) svg += `<text class="rot ${p.taxa.classe}" x="${x(i)}" y="${e.y(Math.max(p.coluna, p.linha || 0)) - 10}" text-anchor="middle">${p.taxa.texto}</text>`;
  });
  pontos.forEach((p, i) => { svg += alvoColuna(p, e.m.esquerda + faixa * i, e.m.cima - 18, faixa, base - e.m.cima + 18); });
  caixa.innerHTML = `<svg viewBox="0 0 ${e.L} ${A}" height="${A}" role="group">${svg}</svg>${resumo}`;
}

/* Meta (cinza) ao lado do realizado (azul), com o desvio escrito em cima. */
function metaRealizado(caixa, pontos, formato, selecionado) {
  if (!pontos.length) return vazio(caixa);
  const A = 330;
  const e = eixos(caixa, Math.max(...pontos.flatMap((p) => [p.meta, p.real])) * 1.05, formato, A);
  const faixa = e.util / pontos.length;
  const largura = Math.max(2, Math.min(30, faixa * 0.36));
  const base = e.y(0);
  const salto = Math.ceil(46 / faixa);
  let svg = e.svg;
  pontos.forEach((p, i) => {
    const cx = e.m.esquerda + faixa * (i + 0.5);
    svg += coluna(cx - largura - 1, e.y(p.meta), largura, base, "var(--cinza-col)", i * 22);
    svg += coluna(cx + 1, e.y(p.real), largura, base, p.mes === selecionado ? "var(--azul-vivo)" : "var(--marinho-2)", i * 22 + 60);
    const desvio = p.real / p.meta - 1;
    if (faixa >= 50) svg += `<text class="rot ${desvio >= 0 ? "bom" : "ruim"}" x="${cx}" y="${e.y(Math.max(p.meta, p.real)) - 7}" text-anchor="middle">${desvio >= 0 ? "+" : ""}${numero(desvio * 100, 1)}%</text>`;
    if ((pontos.length - 1 - i) % salto === 0) svg += `<text x="${Math.min(cx, e.L - 22)}" y="${A - 6}" text-anchor="middle">${p.rotulo}</text>`;
  });
  pontos.forEach((p, i) => { svg += alvoColuna(p, e.m.esquerda + faixa * i, 4, faixa, base - 4, p.mes === selecionado); });
  const lista = faixa >= 50 ? "" : `<p class="lista-titulo">Realizado e desvio da meta em cada mês</p><div class="lista-meses">${pontos.map((p) => {
    const desvio = p.real / p.meta - 1;
    return `<button type="button" aria-pressed="${p.mes === selecionado}" data-alvo="${registrar(p.dica, p.abrir)}"><span>${p.rotulo}</span><b>${formato(p.real)}</b><em class="${desvio >= 0 ? "bom" : "ruim"}">${comSinal(desvio)}</em></button>`;
  }).join("")}</div>`;
  caixa.innerHTML = `<svg viewBox="0 0 ${e.L} ${A}" height="${A}" role="group">${svg}</svg>${lista}`;
}

/*
 * Cascata. passos: [{rotulo, valor, total?, dica, abrir}]
 * Totais partem do zero; os demais somam ou subtraem do acumulado.
 */
function cascata(caixa, passos, formato, subirEhBom = true) {
  const A = 310;
  let acumulado = 0;
  const faixas = passos.map((p) => {
    if (p.total) { acumulado = p.valor; return [0, p.valor]; }
    const de = acumulado;
    acumulado += p.valor;
    return [Math.min(de, acumulado), Math.max(de, acumulado)];
  });
  const e = eixos(caixa, Math.max(...faixas.map((f) => f[1])), formato, A);
  const faixa = e.util / passos.length;
  const largura = Math.min(74, faixa * 0.6);
  let svg = e.svg;
  passos.forEach((p, i) => {
    const [de, ate] = faixas[i];
    const x = e.m.esquerda + faixa * (i + 0.5) - largura / 2;
    const cor = p.total ? "var(--marinho-2)" : (p.valor >= 0) === subirEhBom ? "var(--verde)" : "var(--vermelho)";
    svg += `<rect class="col" style="animation-delay:${i * 60}ms" x="${x}" y="${e.y(ate)}" width="${largura}" height="${Math.max(1.5, e.y(de) - e.y(ate))}" rx="4" fill="${cor}"/>`;
    if (faixa >= 58) {
      const texto = (!p.total && p.valor > 0 ? "+" : "") + curto(p.valor);
      svg += `<text class="rot neutro" x="${x + largura / 2}" y="${e.y(ate) - 7}" text-anchor="middle">${texto}</text>`;
    }
    const nome = faixa >= 92 ? p.rotulo : p.curto || p.rotulo;
    svg += `<text x="${x + largura / 2}" y="${A - 6}" text-anchor="middle">${faixa >= 44 ? nome : ""}</text>`;
  });
  passos.forEach((p, i) => { svg += alvoColuna(p, e.m.esquerda + faixa * i, 4, faixa, e.y(0) - 4); });
  const lista = `<div class="passos">${passos.map((p) => {
    const sinal = !p.total && p.valor > 0 ? "+" : "";
    return `<button type="button" class="${p.total ? "total" : ""}" data-alvo="${registrar(p.dica, p.abrir)}"><span>${p.rotulo}</span><b>${sinal}${formato(p.valor)}</b><em class="${p.nota.classe}">${p.nota.texto}</em></button>`;
  }).join("")}</div>`;
  caixa.innerHTML = `<svg viewBox="0 0 ${e.L} ${A}" height="${A}" role="group">${svg}</svg>${lista}`;
}

/* ---------- barras horizontais ---------- */

function barras(caixa, itens) {
  if (!itens.length) return vazio(caixa);
  const maximo = Math.max(...itens.flatMap((i) => [i.valor, i.marca || 0]));
  caixa.innerHTML = itens.map((i) => `
    <button type="button" class="barra" data-alvo="${registrar(i.dica, i.abrir)}">
      <span>${i.nome}</span><b>${i.texto}${i.nota ? ` <small class="${i.nota.classe}">${i.nota.texto}</small>` : ""}</b>
      <span class="pista">
        <i style="width:${Math.max(0, (i.valor / maximo) * 100)}%"></i>
        ${i.marca ? `<u style="left:calc(${(i.marca / maximo) * 100}% - 2px)"></u>` : ""}
      </span>
    </button>`).join("");
}

/* Uma linha dividida em abaixo / atenção / na meta, com largura proporcional à receita. */
function pilha(nome, linhas, maximo, abrir, cabeca = false) {
  const partes = porSituacao(linhas);
  const total = somar(linhas);
  const dica = montarDica(nome, [
    ...partes.filter((p) => p.linhas.length).map((p) => [p.nome, reais(p.total.receita)]),
    ["Receita", reais(total.receita)], ["Atingimento", pct(total.atingimento)],
  ]);
  return `<button type="button" class="pilha${cabeca ? " cabeca" : ""}" data-alvo="${registrar(dica, abrir)}">
    <span>${nome}</span>
    <span class="trilha">${partes.filter((p) => p.linhas.length).map((p) => `<i style="width:${(p.total.receita / maximo) * 100}%;background:${p.cor}"></i>`).join("")}</span>
    <b>${reais(total.receita)}<small class="${daMeta(total.atingimento).classe}">${daMeta(total.atingimento).texto}</small></b></button>`;
}

/* ---------- árvore de decomposição ---------- */

const ORDEM_PADRAO = ["unidade", "regiao", "canal", "produto"];
const arvore = { ordem: [...ORDEM_PADRAO], caminho: [] };

function anel(fatia) {
  const c = 2 * Math.PI * 19;
  return `<svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="19" fill="none" stroke="var(--linha)" stroke-width="5"/>
    <circle cx="23" cy="23" r="19" fill="none" stroke="var(--azul)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${Math.max(0, fatia) * c} ${c}" transform="rotate(-90 23 23)"/>
    <text x="23" y="27" text-anchor="middle">${Math.round(fatia * 100)}%</text></svg>`;
}

function desenharArvore(caixa, linhas, medida) {
  const total = somar(linhas)[medida.chave];
  const colunas = [`<div class="coluna raiz-col"><div class="raiz"><span>${medida.nome} total</span><b>${medida.formato(total)}</b><small>${linhas.length ? pct(somar(linhas).atingimento) + " da meta de receita" : ""}</small></div></div>`];
  let recorte = linhas;
  arvore.ordem.forEach((campo, nivel) => {
    const liberado = nivel === 0 || arvore.caminho.length >= nivel;
    const opcoes = Object.keys(ROTULOS).map((k) => `<option value="${k}"${k === campo ? " selected" : ""}>${ROTULOS[k]}</option>`).join("");
    let corpo = `<div class="vazio">Clique em um item da coluna anterior</div>`;
    if (liberado) {
      const grupos = agrupar(recorte, campo).sort((a, b) => b[medida.chave] - a[medida.chave]).slice(0, 8);
      const soma = somar(recorte)[medida.chave];
      corpo = grupos.map((g) => {
        const aberto = arvore.caminho[nivel] === g.indice;
        const dica = montarDica(g.nome, [[medida.nome, medida.formato(g[medida.chave])], ["Peso no nível anterior", pct(soma ? g[medida.chave] / soma : 0)], ["Meta atingida", pct(g.atingimento)], ["Margem EBITDA", pct(g.margem)]], "Clique para abrir o próximo nível");
        const id = registrar(dica, () => {
          arvore.caminho = arvore.caminho.slice(0, nivel);
          if (!aberto) arvore.caminho.push(g.indice);
          esconderDica();
          desenharArvore(caixa, linhas, medida);
          // Em tela estreita, rola até a coluna recém-aberta.
          const rolagem = caixa.querySelector(".arvore-rolagem");
          const proxima = caixa.querySelectorAll(".coluna")[nivel + 2];
          if (!aberto && proxima && proxima.offsetLeft + proxima.offsetWidth > rolagem.scrollLeft + rolagem.clientWidth) {
            rolagem.scrollTo({ left: proxima.offsetLeft + proxima.offsetWidth - rolagem.clientWidth, behavior: "smooth" });
          }
        });
        return `<button type="button" class="no" aria-expanded="${aberto}" data-alvo="${id}">${anel(soma ? g[medida.chave] / soma : 0)}<span><span>${g.nome}</span><b>${medida.formato(g[medida.chave])}</b><small>${pct(g.atingimento)} da meta</small></span></button>`;
      }).join("");
      if (arvore.caminho.length > nivel) recorte = recorte.filter((l) => l[campo] === arvore.caminho[nivel]);
    }
    colunas.push(`<div class="coluna"><label class="nivel${liberado ? "" : " apagado"}"><em>${nivel + 1}</em><select data-nivel="${nivel}" aria-label="Dimensão do nível ${nivel + 1}">${opcoes}</select></label>${corpo}</div>`);
  });
  const rolagem = caixa.querySelector(".arvore-rolagem")?.scrollLeft || 0;
  caixa.innerHTML = `<div class="arvore-rolagem"><div class="arvore"><svg class="ligas"></svg>${colunas.join("")}</div></div>`;
  caixa.firstElementChild.scrollLeft = rolagem;
  ligarNos(caixa.querySelector(".arvore"));
  for (const sel of caixa.querySelectorAll("select[data-nivel]")) {
    sel.onchange = () => {
      const n = Number(sel.dataset.nivel);
      const antes = arvore.ordem.indexOf(sel.value);
      // Troca as duas posições para nenhuma dimensão se repetir.
      [arvore.ordem[n], arvore.ordem[antes]] = [sel.value, arvore.ordem[n]];
      arvore.caminho = arvore.caminho.slice(0, Math.min(n, antes));
      desenharArvore(caixa, linhas, medida);
    };
  }
}

/* Curvas entre o item aberto e os filhos dele. */
function ligarNos(raiz) {
  const base = raiz.getBoundingClientRect();
  const colunas = [...raiz.querySelectorAll(".coluna")];
  let svg = "";
  for (let i = 1; i < colunas.length; i++) {
    const pai = i === 1 ? colunas[0].querySelector(".raiz") : colunas[i - 1].querySelector('.no[aria-expanded="true"]');
    if (!pai) break;
    const p = pai.getBoundingClientRect();
    const x1 = p.right - base.left;
    const y1 = p.top + p.height / 2 - base.top;
    for (const filho of colunas[i].querySelectorAll(".no")) {
      const f = filho.getBoundingClientRect();
      // offsetLeft ignora o deslocamento da animação de entrada.
      const x2 = filho.offsetLeft;
      const y2 = f.top + f.height / 2 - base.top;
      const meio = (x1 + x2) / 2;
      svg += `<path d="M${x1} ${y1}C${meio} ${y1} ${meio} ${y2} ${x2} ${y2}"/><circle cx="${x2}" cy="${y2}" r="3"/>`;
    }
  }
  raiz.querySelector(".ligas").innerHTML = svg;
}

/* ---------- detalhe lateral ---------- */

let focoAnterior = null;

function abrirDetalhe(titulo, html) {
  focoAnterior = document.activeElement;
  esconderDica();
  $("#detalhe-titulo").textContent = titulo;
  $("#detalhe-corpo").innerHTML = html;
  $("#detalhe").hidden = false;
  $("#veu-detalhe").hidden = false;
  $("#detalhe").scrollTop = 0;
  $("#fechar").focus();
}

function fecharDetalhe() {
  if ($("#detalhe").hidden) return;
  $("#detalhe").hidden = true;
  $("#veu-detalhe").hidden = true;
  if (focoAnterior?.isConnected) focoAnterior.focus();
}

/* Detalhe padrão de um recorte: números principais e divisão por outras dimensões. */
function detalhar(titulo, linhas, campos) {
  const t = somar(linhas);
  const numeros = [
    ["Receita líquida", reais(t.receita)], ["Meta atingida", pct(t.atingimento)],
    ["EBITDA", reais(t.ebitda)], ["Margem EBITDA", pct(t.margem)],
    ["Transações", curto(t.transacoes)], ["Novos clientes", curto(t.novos)],
    ["Chamados no prazo", pct(t.sla)], ["NPS", numero(t.nps)],
  ];
  const tabelas = campos.map((campo) => `
    <h3>Por ${ROTULOS[campo].toLocaleLowerCase("pt-BR")}</h3>
    <table><thead><tr><th>Nome</th><th class="num">Receita</th><th class="num">% da meta</th></tr></thead><tbody>
    ${agrupar(linhas, campo).sort((a, b) => b.receita - a.receita).map((g) =>
      `<tr><td>${g.nome}</td><td class="num">${reais(g.receita)}</td><td class="num ${g.atingimento >= 1 ? "bom" : "ruim"}">${pct(g.atingimento)}</td></tr>`).join("")}
    </tbody></table>`).join("");
  abrirDetalhe(titulo, `<div class="numeros">${numeros.map(([r, v]) => `<div><span>${r}</span><b>${v}</b></div>`).join("")}</div>${tabelas}`);
}

/* ---------- eventos comuns ---------- */

const alvoDe = (el) => {
  const marcado = el.closest?.("[data-alvo]");
  return marcado ? alvos[marcado.dataset.alvo] : null;
};
document.addEventListener("pointermove", (ev) => {
  const alvo = alvoDe(ev.target);
  if (alvo?.dica) mostrarDica(alvo.dica, ev.clientX, ev.clientY);
  else esconderDica();
});
document.addEventListener("click", (ev) => alvoDe(ev.target)?.abrir());
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") fecharDetalhe();
  // Botões já respondem ao Enter; as áreas do SVG e as linhas de tabela, não.
  if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches?.("[data-alvo]:not(button)")) {
    ev.preventDefault();
    alvoDe(ev.target).abrir();
  }
});
document.addEventListener("focusin", (ev) => {
  if (!ev.target.matches?.("rect[data-alvo]")) return;
  const r = ev.target.getBoundingClientRect();
  mostrarDica(alvoDe(ev.target).dica, r.right, r.top + 60);
});
window.addEventListener("scroll", esconderDica, { passive: true });
$("#fechar").addEventListener("click", fecharDetalhe);
$("#veu-detalhe").addEventListener("click", fecharDetalhe);
