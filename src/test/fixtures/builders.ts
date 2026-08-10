import type { Compra, CicloDeVidaRegistro, EventoConsumo, Lote, Produto } from '@/types/domain'

let contador = 0
function proximoId(prefixo: string): string {
  contador += 1
  return `${prefixo}-${contador}`
}

export function criarProduto(sobrescrever: Partial<Produto> = {}): Produto {
  return {
    id: proximoId('produto'),
    nome: 'Arroz',
    categoria: 'Alimentos',
    local: 'Despensa',
    unidade: 'kg',
    tamanhoEmbalagem: 5,
    quantidadeAtual: 5,
    perecivel: false,
    arquivado: false,
    ...sobrescrever,
  }
}

export function criarEvento(sobrescrever: Partial<EventoConsumo> & { produtoId: string }): EventoConsumo {
  return {
    id: proximoId('evento'),
    data: new Date().toISOString(),
    quantidade: 1,
    tipo: 'uso',
    ...sobrescrever,
  }
}

export function criarLote(sobrescrever: Partial<Lote> & { produtoId: string }): Lote {
  return {
    id: proximoId('lote'),
    quantidade: 1,
    validade: new Date().toISOString(),
    ...sobrescrever,
  }
}

export function criarCompra(sobrescrever: Partial<Compra> & { produtoId: string }): Compra {
  return {
    id: proximoId('compra'),
    data: new Date().toISOString(),
    quantidade: 1,
    ...sobrescrever,
  }
}

export function criarCiclo(
  sobrescrever: Partial<CicloDeVidaRegistro> & { produtoId: string },
): CicloDeVidaRegistro {
  return {
    id: proximoId('ciclo'),
    abertoEm: new Date().toISOString(),
    ...sobrescrever,
  }
}

/** Data ISO `n` dias antes de `hoje` — útil para montar históricos determinísticos. */
export function diasAtras(hoje: Date, n: number): string {
  const data = new Date(hoje)
  data.setDate(data.getDate() - n)
  return data.toISOString()
}

/** Data ISO `n` dias depois de `hoje`. */
export function diasDepois(hoje: Date, n: number): string {
  const data = new Date(hoje)
  data.setDate(data.getDate() + n)
  return data.toISOString()
}
