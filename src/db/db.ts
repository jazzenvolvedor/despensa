import Dexie, { type EntityTable } from 'dexie'
import type { Compra, CicloDeVidaRegistro, EventoConsumo, Lote, Produto } from '@/types/domain'

export class DespensaDB extends Dexie {
  produtos!: EntityTable<Produto, 'id'>
  lotes!: EntityTable<Lote, 'id'>
  eventos!: EntityTable<EventoConsumo, 'id'>
  compras!: EntityTable<Compra, 'id'>
  ciclos!: EntityTable<CicloDeVidaRegistro, 'id'>

  constructor() {
    super('despensa-db')
    this.version(1).stores({
      produtos: 'id, categoria, local, arquivado, nome',
      lotes: 'id, produtoId, validade',
      eventos: 'id, produtoId, data, tipo, [produtoId+data]',
      compras: 'id, produtoId, data, [produtoId+data]',
      ciclos: 'id, produtoId, abertoEm, esgotadoEm, [produtoId+abertoEm]',
    })
  }
}

export const db = new DespensaDB()
