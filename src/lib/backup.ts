import { db } from '@/db/db'
import type { Compra, CicloDeVidaRegistro, EventoConsumo, Lote, Produto } from '@/types/domain'

export interface BackupDespensa {
  versao: 1
  exportadoEm: string
  produtos: Produto[]
  lotes: Lote[]
  eventos: EventoConsumo[]
  compras: Compra[]
  ciclos: CicloDeVidaRegistro[]
}

export async function exportarBackup(): Promise<BackupDespensa> {
  const [produtos, lotes, eventos, compras, ciclos] = await Promise.all([
    db.produtos.toArray(),
    db.lotes.toArray(),
    db.eventos.toArray(),
    db.compras.toArray(),
    db.ciclos.toArray(),
  ])
  return { versao: 1, exportadoEm: new Date().toISOString(), produtos, lotes, eventos, compras, ciclos }
}

export function baixarArquivo(conteudo: string, nomeArquivo: string, tipoMime: string): void {
  const blob = new Blob([conteudo], { type: tipoMime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = nomeArquivo
  link.click()
  URL.revokeObjectURL(url)
}

function ehBackupValido(dados: unknown): dados is BackupDespensa {
  return typeof dados === 'object' && dados !== null && Array.isArray((dados as BackupDespensa).produtos)
}

/** Substitui todos os dados do Dexie pelos do backup. Assume que o arquivo já foi confirmado pelo usuário. */
export async function importarBackup(arquivo: File): Promise<void> {
  const texto = await arquivo.text()
  const dados: unknown = JSON.parse(texto)

  if (!ehBackupValido(dados)) throw new Error('Arquivo de backup inválido.')

  await db.transaction('rw', db.produtos, db.lotes, db.eventos, db.compras, db.ciclos, async () => {
    await Promise.all([db.produtos.clear(), db.lotes.clear(), db.eventos.clear(), db.compras.clear(), db.ciclos.clear()])
    await db.produtos.bulkAdd(dados.produtos)
    await db.lotes.bulkAdd(dados.lotes ?? [])
    await db.eventos.bulkAdd(dados.eventos ?? [])
    await db.compras.bulkAdd(dados.compras ?? [])
    await db.ciclos.bulkAdd(dados.ciclos ?? [])
  })
}
