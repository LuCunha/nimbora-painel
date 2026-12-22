# Grupo Nimbora: Central de Resultados

Painel web de demonstração para um grupo nacional de varejo digital, pagamentos, crédito e tecnologia. A empresa não existe e todos os nomes, números e metas são simulados. Projeto pessoal, desenvolvido com apoio de ferramentas de IA.

Inspirado em painéis de indicadores que desenvolvo no trabalho, recriado com empresa e dados fictícios.

## Como abrir

Dê dois cliques em `index.html`. Não precisa de servidor, instalação nem internet.

## Áreas

| Área | Telas |
|---|---|
| Visão Geral | resumo executivo e situação por região |
| Metas | meta x realizado, com a ponte por unidade no mês escolhido |
| Vendas | desempenho e produtos e canais |
| Financeiro | ponte do resultado e demonstrativo por unidade |
| Decomposição | árvore de receita, EBITDA e transações |
| Atendimento | chamados e experiência do cliente |
| Relatórios | cinco relatórios com busca, ordenação e exportação em CSV |

## Recursos

- Capa com a imagem do grupo inteira e, abaixo dela, um botão para cada área do menu, com o mesmo ícone. No celular, o título é refeito em HTML, com um recorte do prédio.
- Menu lateral em grupos, que pode ser recolhido.
- Filtros por período, unidade e região; canal e produto ficam em "Mais filtros".
- Percentuais e valores principais escritos na tela, para funcionar também no toque.
- Dica ao passar o mouse e detalhe lateral ao clicar em gráficos, barras, cartões de situação e linhas de relatório.
- Árvore em que a ordem das dimensões pode ser trocada.
- Tema claro e escuro, layout para computador e celular.
- CSV com `;` como separador e vírgula decimal, para abrir no Excel em português.

## Como os números são calculados

| Indicador | Cálculo |
|---|---|
| EBITDA | receita líquida − custos − despesas |
| Margem EBITDA | EBITDA ÷ receita líquida |
| Meta atingida | receita líquida ÷ meta |
| Ticket médio | receita líquida ÷ transações |
| NPS | % de promotores − % de detratores, entre quem respondeu |
| Resolvidos no prazo | chamados no prazo ÷ chamados abertos |

Os cartões de situação somam a receita de cada combinação de produto e região: abaixo da meta (menos de 97%), em atenção (de 97% a menos de 100%) e na meta (100% ou mais).

A comparação com o ano anterior só aparece quando todos os meses do período têm o mês equivalente um ano antes. Diferenças entre taxas saem em pontos percentuais.

## Dados

O `gerar_dados.py` usa apenas a biblioteca padrão do Python (3.8 ou mais novo) e grava `data/dados.js`:

```powershell
python gerar_dados.py
```

São 6.300 linhas, uma por mês, produto, região e canal, de janeiro de 2024 a novembro de 2026. A semente é fixa, então o resultado se repete. A sazonalidade, o crescimento e a melhora no atendimento foram programados no gerador e não representam o mercado.

## Estrutura

```
index.html       estrutura da página
estilo.css       layout, temas e animações
marca.js         logo em SVG
img/             imagem da capa e recortes usados no topo e no celular
base.js          dados, filtros, somas e formatação
graficos.js      gráficos, árvore, dica e detalhe lateral
telas.js         áreas, telas, relatórios e CSV
app.js           navegação, menu e filtros
gerar_dados.py   gerador dos dados fictícios
data/dados.js    dados gerados
```

Os gráficos são feitos pelo próprio projeto, sem biblioteca externa. A imagem da capa (`img/capa-original.webp`) foi fornecida pronta e os demais arquivos de `img/` são recortes dela.
