"use strict";

/* Marca do Grupo Nimbora (fictício): o "N" em azul e violeta. */

// Cada cópia precisa de um id próprio de degradê: a da capa fica oculta e não serviria às outras.
const marca = (i) => `<svg viewBox="-4 -4 216 120" aria-hidden="true">
  <defs><linearGradient id="n-azul${i}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#1590ff"/><stop offset="1" stop-color="#2b6cf6"/></linearGradient></defs>
  <path d="M8 110Q-3 110 3 100L60 12Q68 1 83 2Q98 3 106 16L150 84L128 105Q116 115 104 101L74 56L46 101Q40 110 30 110Z" fill="url(#n-azul${i}) #1d82fb"/>
  <path d="M102 96L160 9Q165 2 176 2H198Q211 2 203 14L148 99Q141 110 127 110Q111 110 102 96Z" fill="#5a35ee"/></svg>`;

function desenharMarca() {
  document.querySelectorAll("[data-logo]").forEach((el, i) => { el.innerHTML = `${marca(i)}<span><small>Grupo</small>Nimbora</span>`; });
}
