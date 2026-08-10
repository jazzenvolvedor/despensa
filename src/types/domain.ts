export type Unidade = 'un' | 'g' | 'kg' | 'ml' | 'L' | 'rolo' | 'pacote'

export const CATEGORIAS_PADRAO = ['Alimentos', 'Limpeza', 'Higiene', 'Pet', 'Bebidas', 'Outros'] as const

export const LOCAIS_PADRAO = [
  'Despensa',
  'Geladeira',
  'Freezer',
  'Armário do banheiro',
  'Área de serviço',
] as const

export interface Produto {
  id: string
  nome: string
  categoria: string
  local: string
  unidade: Unidade
  /** ex.: 5 (kg) para um saco de arroz */
  tamanhoEmbalagem: number
  /** na mesma unidade */
  quantidadeAtual: number
  /** opcional; se ausente, o sistema calcula o ponto de reposição */
  estoqueMinimoManual?: number
  perecivel: boolean
  precoMedio?: number
  marcaPreferida?: string
  arquivado: boolean
}

/** Apenas para produtos perecíveis. */
export interface Lote {
  id: string
  produtoId: string
  quantidade: number
  /** data ISO (yyyy-MM-dd) */
  validade: string
  compraId?: string
}

export type TipoEventoConsumo = 'uso' | 'descarte' | 'vencido' | 'ajuste_inventario'

export interface EventoConsumo {
  id: string
  produtoId: string
  /** data ISO (yyyy-MM-dd ou datetime) */
  data: string
  quantidade: number
  tipo: TipoEventoConsumo
}

export interface Compra {
  id: string
  produtoId: string
  /** data ISO (yyyy-MM-dd ou datetime) */
  data: string
  quantidade: number
  precoUnitario?: number
  mercado?: string
}

/**
 * Forma "pura" descrita no spec: derivada, não editável pelo usuário, e só
 * faz sentido depois de fechada (esgotadoEm/duracaoDias preenchidos).
 */
export interface CicloDeVida {
  produtoId: string
  abertoEm: string
  esgotadoEm: string
  duracaoDias: number
}

/**
 * Forma persistida no Dexie: precisa de chave primária própria e representa
 * também o ciclo enquanto ainda está aberto (produto em uso, sem ter esgotado).
 * `metrics.ts` só considera ciclos com `esgotadoEm`/`duracaoDias` definidos.
 */
export interface CicloDeVidaRegistro {
  id: string
  produtoId: string
  abertoEm: string
  esgotadoEm?: string
  duracaoDias?: number
}
