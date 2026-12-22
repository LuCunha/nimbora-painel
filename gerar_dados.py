"""Gera os dados fictícios do painel do Grupo Nimbora (empresa inventada).

Uso:  python gerar_dados.py
Saída: data/dados.js

Tudo aqui é sorteado. A semente fixa faz cada execução produzir o mesmo arquivo.
Cada linha é um mês × produto × região × canal, e todas as medidas podem ser somadas.
"""
import json
import random
from pathlib import Path

SEMENTE = 2026
MESES = [f"{ano}-{mes:02d}" for ano in (2024, 2025, 2026) for mes in range(1, 13)][:-1]

# nome, receita anual de partida (R$), crescimento ao mês, custo, despesas, força da sazonalidade
UNIDADES = [
    ("Nimbora Shop", 3.6e9, 0.010, 0.63, 0.24, 1.0),
    ("Nimbora Pay", 1.7e9, 0.015, 0.45, 0.28, 0.5),
    ("Nimbora Crédito", 1.4e9, 0.007, 0.50, 0.22, 0.25),
    ("Nimbora Cloud", 0.7e9, 0.021, 0.39, 0.31, 0.1),
]
# unidade: (produto, participação na unidade, ticket médio em R$)
PRODUTOS = [
    [("Marketplace", 0.52, 186), ("Loja própria", 0.33, 254), ("Assinatura Nimbora+", 0.15, 29)],
    [("Maquininha", 0.46, 118), ("Pagamento online", 0.38, 142), ("Conta digital", 0.16, 61)],
    [("Cartão Nimbora", 0.55, 212), ("Empréstimo pessoal", 0.30, 1850), ("Capital de giro", 0.15, 9400)],
    [("Hospedagem em nuvem", 0.50, 2300), ("Análise de dados", 0.28, 4100), ("Segurança digital", 0.22, 1700)],
]
REGIOES = [("Sudeste", 0.47), ("Sul", 0.18), ("Nordeste", 0.19), ("Centro-Oeste", 0.10), ("Norte", 0.06)]
CANAIS = [("Aplicativo", 0.44), ("Site", 0.34), ("Parceiros", 0.22)]
SAZONALIDADE = [0.89, 0.86, 0.95, 0.95, 1.08, 0.97, 0.99, 1.00, 0.98, 1.04, 1.30, 1.34]


def gerar():
    rng = random.Random(SEMENTE)
    ruido = lambda amplitude: rng.uniform(1 - amplitude, 1 + amplitude)
    linhas = []
    produto_id = 0

    for u, (_, anual, cresc, frac_custo, frac_desp, forca) in enumerate(UNIDADES):
        for _, part_produto, ticket in PRODUTOS[u]:
            for r, (_, part_regiao) in enumerate(REGIOES):
                ritmo_regiao = rng.uniform(-0.002, 0.003)
                # Alguns produtos vão melhor que o planejado em certas regiões, outros pior.
                desempenho = rng.uniform(0.945, 1.085)
                for c, (_, part_canal) in enumerate(CANAIS):
                    ritmo_canal = (0.004, -0.001, -0.004)[c]
                    for m, mes in enumerate(MESES):
                        sazonal = 1 + (SAZONALIDADE[int(mes[5:]) - 1] - 1) * forca
                        base = (anual / 12 * part_produto * part_regiao * part_canal * sazonal
                                * (1 + cresc + ritmo_regiao + ritmo_canal) ** m)
                        receita = base * desempenho * ruido(0.09)
                        meta = base * (1.012 if mes < "2026-01" else 1.022)
                        custo = receita * frac_custo * (1 - 0.0009 * m) * ruido(0.03)
                        despesa = receita * frac_desp * (1 - 0.0011 * m) * ruido(0.05)
                        transacoes = receita / (ticket * ruido(0.04))
                        novos = transacoes * 0.035 * ruido(0.15)
                        chamados = transacoes * (0.004 if ticket > 1000 else 0.0016) * ruido(0.12)
                        melhora = 0.0022 * m
                        # Cada unidade e região atende um pouco melhor ou pior que a média.
                        nivel = (0.030, 0.005, -0.060, 0.022)[u] + (0.012, 0.028, -0.022, -0.004, -0.045)[r]
                        no_prazo = chamados * min(0.97, (0.83 + melhora + nivel) * ruido(0.03))
                        primeiro = chamados * min(0.92, (0.66 + melhora + nivel) * ruido(0.04))
                        minutos = chamados * (14 - 0.11 * m) * ruido(0.1)
                        respostas = chamados * 0.21
                        nota_soma = respostas * min(4.8, (4.05 + melhora * 4 + nivel * 3) * ruido(0.03))
                        promotores = respostas * min(0.80, (0.56 + melhora + nivel) * ruido(0.06))
                        detratores = respostas * max(0.06, (0.19 - melhora - nivel) * ruido(0.1))
                        linhas.append([m, u, produto_id, r, c] + [round(v) for v in (
                            receita, meta, custo, despesa, transacoes, novos, chamados,
                            no_prazo, primeiro, minutos, respostas, nota_soma,
                            promotores, detratores)])
            produto_id += 1

    return {
        "meses": MESES,
        "unidades": [u[0] for u in UNIDADES],
        "produtos": [[nome, u] for u, grupo in enumerate(PRODUTOS) for nome, _, _ in grupo],
        "regioes": [r[0] for r in REGIOES],
        "canais": [c[0] for c in CANAIS],
        "medidas": ["receita", "meta", "custo", "despesa", "transacoes", "novos", "chamados",
                    "noPrazo", "primeiro", "minutos", "respostas", "notaSoma",
                    "promotores", "detratores"],
        "linhas": linhas,
    }


if __name__ == "__main__":
    dados = gerar()
    destino = Path(__file__).parent / "data" / "dados.js"
    destino.parent.mkdir(exist_ok=True)
    corpo = json.dumps(dados, ensure_ascii=False, separators=(",", ":"))
    destino.write_text(
        "// Dados fictícios gerados por gerar_dados.py. Não editar à mão.\n"
        f"window.DADOS={corpo};\n",
        encoding="utf-8",
    )
    ultimos = [x for x in dados["linhas"] if x[0] >= len(MESES) - 12]
    print(f"{len(dados['linhas'])} linhas; receita dos últimos 12 meses: "
          f"R$ {sum(x[5] for x in ultimos) / 1e9:.2f} bi; "
          f"meta atingida: {sum(x[5] for x in ultimos) / sum(x[6] for x in ultimos):.1%}")
