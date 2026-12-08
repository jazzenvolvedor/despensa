import { db } from '@/db/db'

function escaparCampoCsv(valor: string | number): string {
  const texto = String(valor)
  return /[",\n;]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
}

/** Histórico de eventos de consumo + compras, unificado, mais recente primeiro. */
export async function gerarCsvHistorico(): Promise<string> {
  const [produtos, eventos, compras] = await Promise.all([db.produtos.toArray(), db.eventos.toArray(), db.compras.toArray()])
  const nomePorId = new Map(produtos.map((p) => [p.id, p.nome]))
  const unidadePorId = new Map(produtos.map((p) => [p.id, p.unidade]))

  const linhas = [['tipo', 'produto', 'data', 'quantidade', 'unidade', 'detalhe'].join(';')]

  const registros = [
    ...eventos.map((e) => ({ tipo: e.tipo, produtoId: e.produtoId, data: e.data, quantidade: e.quantidade, detalhe: '' })),
    ...compras.map((c) => ({
      tipo: 'compra',
      produtoId: c.produtoId,
      data: c.data,
      quantidade: c.quantidade,
      detalhe: c.mercado ?? '',
    })),
  ].sort((a, b) => b.data.localeCompare(a.data))

  for (const registro of registros) {
    linhas.push(
      [
        registro.tipo,
        nomePorId.get(registro.produtoId) ?? '',
        registro.data,
        registro.quantidade,
        unidadePorId.get(registro.produtoId) ?? '',
        registro.detalhe,
      ]
        .map(escaparCampoCsv)
        .join(';'),
    )
  }

  // BOM UTF-8 para abrir com acentuação correta no Excel e Planilhas
  return `\uFEFF${linhas.join('\n')}`
}
