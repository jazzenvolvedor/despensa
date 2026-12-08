import { db } from '@/db/db'
import { useConfigStore, type Tema } from '@/store/useConfigStore'
import type { Compra, CicloDeVidaRegistro, EventoConsumo, Lote, Produto } from '@/types/domain'

export interface BackupConfig {
  leadTimeDias: number
  diasDeSeguranca: number
  horizonteCompra: number
  categorias: string[]
  locais: string[]
  tema: Tema
}

export interface BackupDespensa {
  versao: 1
  exportadoEm: string
  produtos: Produto[]
  lotes: Lote[]
  eventos: EventoConsumo[]
  compras: Compra[]
  ciclos: CicloDeVidaRegistro[]
  config?: BackupConfig
}

export async function exportarBackup(): Promise<BackupDespensa> {
  const [produtos, lotes, eventos, compras, ciclos] = await Promise.all([
    db.produtos.toArray(),
    db.lotes.toArray(),
    db.eventos.toArray(),
    db.compras.toArray(),
    db.ciclos.toArray(),
  ])
  const { leadTimeDias, diasDeSeguranca, horizonteCompra, categorias, locais, tema } = useConfigStore.getState()
  return {
    versao: 1,
    exportadoEm: new Date().toISOString(),
    produtos,
    lotes,
    eventos,
    compras,
    ciclos,
    config: { leadTimeDias, diasDeSeguranca, horizonteCompra, categorias, locais, tema },
  }
}

export function baixarArquivo(conteudo: string, nomeArquivo: string, tipoMime: string): void {
  const blob = new Blob([conteudo], { type: tipoMime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = nomeArquivo
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Atraso pequeno evita cancelamento do download no Safari/iOS e em PWAs instalados
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function ehArrayOpcional(valor: unknown): boolean {
  return valor === undefined || Array.isArray(valor)
}

function ehBackupValido(dados: unknown): dados is BackupDespensa {
  if (typeof dados !== 'object' || dados === null) return false
  const b = dados as Record<string, unknown>
  if (!Array.isArray(b.produtos)) return false
  if (
    !ehArrayOpcional(b.lotes) ||
    !ehArrayOpcional(b.eventos) ||
    !ehArrayOpcional(b.compras) ||
    !ehArrayOpcional(b.ciclos)
  ) {
    return false
  }
  return b.produtos.every(
    (p) => typeof p === 'object' && p !== null && typeof (p as Produto).id === 'string' && typeof (p as Produto).nome === 'string',
  )
}

/** Substitui todos os dados do Dexie (e preferências se presentes) pelos do backup. Assume confirmação prévia. */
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

  if (dados.config && typeof dados.config === 'object') {
    const cfg = dados.config
    const patch: Partial<BackupConfig> = {}
    if (typeof cfg.leadTimeDias === 'number' && cfg.leadTimeDias >= 0) patch.leadTimeDias = cfg.leadTimeDias
    if (typeof cfg.diasDeSeguranca === 'number' && cfg.diasDeSeguranca >= 0) patch.diasDeSeguranca = cfg.diasDeSeguranca
    if (typeof cfg.horizonteCompra === 'number' && cfg.horizonteCompra >= 1) patch.horizonteCompra = cfg.horizonteCompra
    if (Array.isArray(cfg.categorias) && cfg.categorias.every((c) => typeof c === 'string')) patch.categorias = cfg.categorias
    if (Array.isArray(cfg.locais) && cfg.locais.every((l) => typeof l === 'string')) patch.locais = cfg.locais
    if (cfg.tema === 'claro' || cfg.tema === 'escuro' || cfg.tema === 'sistema') patch.tema = cfg.tema
    if (Object.keys(patch).length > 0) useConfigStore.setState(patch)
  }
}
