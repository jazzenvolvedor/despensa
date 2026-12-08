import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EstadoBadge } from '@/components/produto/EstadoBadge'
import { ProdutoFormModal } from '@/components/produto/ProdutoFormModal'
import { Botao } from '@/components/ui/Botao'
import { Cartao } from '@/components/ui/Cartao'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { Contador } from '@/components/ui/Contador'
import { useDataAtual } from '@/hooks/useDataAtual'
import { useProdutosComputados } from '@/hooks/useProdutosComputados'
import { cn } from '@/lib/cn'
import { fraseDePrevisao, ROTULO_CONFIANCA, textoValidade } from '@/lib/copy'
import { formatarData, formatarMoeda, formatarNumero } from '@/lib/format'
import { diasAteVencer, diasAteVencerMaisProximo, media } from '@/lib/metrics'
import { ordenarLotesFefo, useDespensaStore } from '@/store/useDespensaStore'
import { useUiStore } from '@/store/useUiStore'
import type { Lote, TipoEventoConsumo } from '@/types/domain'

const ROTULO_TIPO_EVENTO: Record<TipoEventoConsumo, string> = {
  uso: 'Uso registrado',
  descarte: 'Descarte',
  vencido: 'Vencido',
  ajuste_inventario: 'Ajuste de estoque',
  embalagem_aberta: 'Embalagem aberta',
}

interface ItemHistorico {
  id: string
  data: string
  rotulo: string
  quantidade: number
}

interface AcaoLotePendente {
  lote: Lote
  tipo: 'vencido' | 'descarte'
}

export default function ProdutoScreen() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const hoje = useDataAtual()
  const itens = useProdutosComputados({ incluirArquivados: true })
  const item = itens.find((i) => i.produto.id === id)

  const eventos = useDespensaStore((s) => s.eventos)
  const compras = useDespensaStore((s) => s.compras)
  const ciclos = useDespensaStore((s) => s.ciclos)
  const lotes = useDespensaStore((s) => s.lotes)
  const registrarUso = useDespensaStore((s) => s.registrarUso)
  const registrarCompra = useDespensaStore((s) => s.registrarCompraEAtualizarEstoque)
  const ajustarEstoque = useDespensaStore((s) => s.ajustarEstoque)
  const abrirNovaEmbalagem = useDespensaStore((s) => s.abrirNovaEmbalagem)
  const marcarLoteVencido = useDespensaStore((s) => s.marcarLoteVencido)
  const marcarLoteDescartado = useDespensaStore((s) => s.marcarLoteDescartado)
  const arquivarProduto = useDespensaStore((s) => s.arquivarProduto)
  const desarquivarProduto = useDespensaStore((s) => s.desarquivarProduto)
  const mostrarToast = useUiStore((s) => s.mostrarToast)

  const [edicaoAberta, setEdicaoAberta] = useState(false)
  const [ajusteAberto, setAjusteAberto] = useState(false)
  const [quantidadeAjuste, setQuantidadeAjuste] = useState(0)
  const [acaoLotePendente, setAcaoLotePendente] = useState<AcaoLotePendente | null>(null)
  const [confirmarArquivoAberto, setConfirmarArquivoAberto] = useState(false)

  const quantidadeAtualProduto = item?.produto.quantidadeAtual
  const idProdutoAtual = item?.produto.id

  useEffect(() => {
    if (quantidadeAtualProduto !== undefined) setQuantidadeAjuste(quantidadeAtualProduto)
  }, [quantidadeAtualProduto, idProdutoAtual])

  const lotesDoProduto = useMemo(
    () => ordenarLotesFefo(Object.values(lotes).filter((l) => l.produtoId === id)),
    [lotes, id],
  )

  const ciclosFechadosDoProduto = useMemo(
    () =>
      Object.values(ciclos)
        .filter(
          (c): c is typeof c & { esgotadoEm: string; duracaoDias: number } =>
            c.produtoId === id && c.esgotadoEm !== undefined && c.duracaoDias !== undefined,
        )
        .sort((a, b) => a.abertoEm.localeCompare(b.abertoEm)),
    [ciclos, id],
  )

  const historico = useMemo<ItemHistorico[]>(() => {
    const dosEventos = Object.values(eventos)
      .filter((e) => e.produtoId === id)
      .map((e) => ({ id: e.id, data: e.data, rotulo: ROTULO_TIPO_EVENTO[e.tipo], quantidade: e.quantidade }))
    const dasCompras = Object.values(compras)
      .filter((c) => c.produtoId === id)
      .map((c) => ({
        id: c.id,
        data: c.data,
        rotulo: c.mercado ? `Compra — ${c.mercado}` : 'Compra',
        quantidade: c.quantidade,
      }))
    return [...dosEventos, ...dasCompras].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 20)
  }, [eventos, compras, id])

  function voltar() {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate('/estoque')
  }

  if (!item) {
    return (
      <div className="p-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <Botao variante="ghost" onClick={() => navigate('/estoque')}>
          ← Voltar
        </Botao>
        <p className="mt-4 font-body text-text-muted">Produto não encontrado.</p>
      </div>
    )
  }

  const { produto, previsao } = item
  const duracaoMedia = media(ciclosFechadosDoProduto.map((c) => c.duracaoDias))
  const dadosGrafico = ciclosFechadosDoProduto.map((c, indice) => ({ ciclo: `#${indice + 1}`, dias: c.duracaoDias }))
  const proximaValidadeDias = diasAteVencerMaisProximo(lotesDoProduto, hoje)
  const semEstoque = produto.quantidadeAtual <= 0

  async function aoRegistrarUso() {
    const quantidade = previsao.consumoDiario.valor ?? produto.tamanhoEmbalagem / 30
    const ok = await registrarUso(produto.id, quantidade)
    if (ok) mostrarToast('Uso registrado')
  }

  async function aoComprar() {
    await registrarCompra({ produtoId: produto.id, quantidade: produto.tamanhoEmbalagem })
    mostrarToast('Compra registrada')
  }

  async function aoSalvarAjuste() {
    await ajustarEstoque(produto.id, quantidadeAjuste)
    setAjusteAberto(false)
    mostrarToast('Estoque ajustado')
  }

  async function aoAbrirEmbalagem() {
    const ok = await abrirNovaEmbalagem(produto.id)
    if (ok) mostrarToast('Embalagem aberta registrada')
  }

  async function confirmarAcaoLote() {
    if (!acaoLotePendente) return
    const { lote, tipo } = acaoLotePendente
    setAcaoLotePendente(null)
    if (tipo === 'vencido') {
      await marcarLoteVencido(lote.id)
      mostrarToast('Lote marcado como vencido')
    } else {
      await marcarLoteDescartado(lote.id)
      mostrarToast('Descarte registrado')
    }
  }

  async function aoConfirmarArquivar() {
    setConfirmarArquivoAberto(false)
    await arquivarProduto(produto.id)
    mostrarToast('Produto arquivado')
    navigate('/estoque')
  }

  async function aoRestaurar() {
    await desarquivarProduto(produto.id)
    mostrarToast('Produto restaurado')
  }

  return (
    <div className="flex flex-col pb-8">
      <header className="sticky top-0 z-10 border-b border-border bg-bg/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
        <div className="flex items-center justify-between px-4 py-2">
          <button
            type="button"
            onClick={voltar}
            className="-ml-2 flex h-11 items-center gap-1 rounded-button px-2 font-body text-sm font-bold text-text-muted active:bg-surface-alt"
          >
            ← Voltar
          </button>
          <div className="flex items-center gap-2">
            <EstadoBadge estado={previsao.estado} />
            <Botao tamanho="sm" variante="secondary" onClick={() => setEdicaoAberta(true)}>
              Editar
            </Botao>
          </div>
        </div>
      </header>

      <div className="flex flex-col gap-4 p-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-text">{produto.nome}</h1>
          <p className="font-body text-sm text-text-muted">
            {produto.categoria} · {produto.local}
            {produto.arquivado && ' · Arquivado'}
          </p>
        </div>

        <Cartao className="flex flex-col gap-1">
          <p className="font-mono text-sm tabular-nums text-text">{fraseDePrevisao(previsao, proximaValidadeDias)}</p>
          <p className="font-body text-xs text-text-muted">{ROTULO_CONFIANCA[previsao.confianca]}</p>
        </Cartao>

        {!produto.arquivado && (
          <Cartao className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2">
              <Botao variante="primary" onClick={aoRegistrarUso} disabled={semEstoque}>
                Registrar uso
              </Botao>
              <Botao variante="secondary" onClick={aoComprar}>
                Comprei
              </Botao>
            </div>

            {ajusteAberto ? (
              <div className="flex flex-col gap-3 border-t border-border pt-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-body text-xs font-bold text-text-muted">Novo estoque atual</span>
                  <Contador
                    valor={quantidadeAjuste}
                    unidade={produto.unidade}
                    passo={produto.tamanhoEmbalagem >= 1 ? 1 : produto.tamanhoEmbalagem}
                    onAlterar={setQuantidadeAjuste}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Botao
                    tamanho="sm"
                    variante="ghost"
                    onClick={() => {
                      setQuantidadeAjuste(produto.quantidadeAtual)
                      setAjusteAberto(false)
                    }}
                  >
                    Cancelar
                  </Botao>
                  <Botao tamanho="sm" onClick={aoSalvarAjuste} disabled={quantidadeAjuste === produto.quantidadeAtual}>
                    Salvar ajuste
                  </Botao>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setQuantidadeAjuste(produto.quantidadeAtual)
                  setAjusteAberto(true)
                }}
                className="min-h-11 rounded-button font-body text-xs font-bold text-primary-texto hover:bg-surface-alt active:bg-surface-alt"
              >
                Ajustar estoque manualmente
              </button>
            )}
          </Cartao>
        )}

        <Cartao className="grid grid-cols-2 gap-4">
          <Estatistica rotulo="Estoque atual" valor={`${formatarNumero(produto.quantidadeAtual)} ${produto.unidade}`} />
          <Estatistica
            rotulo="Ponto de reposição"
            valor={previsao.pontoDeReposicao !== null ? `${formatarNumero(previsao.pontoDeReposicao)} ${produto.unidade}` : '—'}
          />
          <Estatistica
            rotulo="Sugestão de compra"
            valor={previsao.sugestaoDeCompra > 0 ? `${formatarNumero(previsao.sugestaoDeCompra)} ${produto.unidade}` : 'Nenhuma'}
          />
          <Estatistica
            rotulo="Custo mensal estimado"
            valor={previsao.custoMensalEstimado !== null ? formatarMoeda(previsao.custoMensalEstimado) : '—'}
          />
          <Estatistica rotulo="Previsão de término" valor={previsao.dataPrevistaFim ? formatarData(previsao.dataPrevistaFim) : '—'} />
          <Estatistica rotulo="Duração média do ciclo" valor={duracaoMedia !== null ? `${formatarNumero(duracaoMedia)} dias` : '—'} />
        </Cartao>

        {lotesDoProduto.length > 0 && (
          <Cartao className="flex flex-col gap-3">
            <p className="font-body text-sm font-bold text-text">Itens</p>
            <ul className="flex flex-col gap-3">
              {lotesDoProduto.map((lote) => {
                const dias = lote.validade ? diasAteVencer(lote.validade, hoje) : null
                return (
                  <li key={lote.id} className="flex flex-col gap-1.5 border-b border-border pb-3 last:border-b-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 font-body text-sm text-text">
                      <span className="truncate">
                        {formatarNumero(lote.quantidade)} {produto.unidade}
                        {lote.marca && <span className="text-text-muted"> · {lote.marca}</span>}
                      </span>
                      {lote.validade && dias !== null && (
                        <span
                          className={cn(
                            'shrink-0 font-mono text-xs tabular-nums',
                            dias <= 3 ? 'font-bold text-danger-texto' : dias <= 10 ? 'text-warn-texto' : 'text-text-muted',
                          )}
                        >
                          {dias < 0 ? textoValidade(dias) : `Vence ${formatarData(lote.validade)}`}
                        </span>
                      )}
                    </div>
                    {!produto.arquivado && (
                      <div className="flex gap-2">
                        {lote.validade && (
                          <button
                            type="button"
                            onClick={() => setAcaoLotePendente({ lote, tipo: 'vencido' })}
                            className="min-h-9 rounded-button bg-surface-alt px-3 font-body text-xs font-bold text-danger-texto active:opacity-80"
                          >
                            Venceu
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setAcaoLotePendente({ lote, tipo: 'descarte' })}
                          className="min-h-9 rounded-button bg-surface-alt px-3 font-body text-xs font-bold text-text-muted active:opacity-80"
                        >
                          Descartar
                        </button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            <p className="font-body text-xs text-text-muted">Para adicionar ou editar marcas e validades, toque em Editar.</p>
          </Cartao>
        )}

        {!produto.arquivado && (
          <Cartao className="flex flex-col gap-2">
            <p className="font-body text-sm font-bold text-text">Abri uma nova embalagem</p>
            <p className="font-body text-xs text-text-muted">
              Tira uma embalagem do estoque e começa a contar quanto tempo ela dura — é assim que eu aprendo a duração de
              produtos que você usa aos poucos de um pacote só (shampoo, detergente).
            </p>
            <Botao variante="secondary" onClick={aoAbrirEmbalagem} disabled={semEstoque}>
              {semEstoque ? 'Sem estoque para abrir' : 'Comecei a usar uma agora'}
            </Botao>
          </Cartao>
        )}

        {dadosGrafico.length > 0 && (
          <Cartao>
            <p className="mb-3 font-body text-sm font-bold text-text">Duração por ciclo</p>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dadosGrafico}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="ciclo" stroke="var(--text-muted)" fontSize={11} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} unit="d" />
                  <Tooltip contentStyle={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12 }} />
                  <Bar dataKey="dias" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Cartao>
        )}

        <Cartao className="flex flex-col gap-2">
          <p className="font-body text-sm font-bold text-text">Histórico recente</p>
          {historico.length === 0 ? (
            <p className="font-body text-xs text-text-muted">Nenhum registro ainda.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {historico.map((entrada) => (
                <li key={entrada.id} className="flex items-center justify-between gap-2 font-body text-xs text-text-muted">
                  <span className="truncate">{entrada.rotulo}</span>
                  <span className="shrink-0 font-mono tabular-nums">
                    {formatarNumero(entrada.quantidade)} {produto.unidade} · {formatarData(entrada.data)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Cartao>

        <div className="pt-2">
          {produto.arquivado ? (
            <Botao variante="secondary" onClick={aoRestaurar} className="w-full">
              Restaurar produto
            </Botao>
          ) : (
            <Botao variante="ghost" onClick={() => setConfirmarArquivoAberto(true)} className="w-full text-danger-texto">
              Arquivar produto
            </Botao>
          )}
        </div>
      </div>

      <ProdutoFormModal aberto={edicaoAberta} onFechar={() => setEdicaoAberta(false)} produtoExistente={produto} />

      <ConfirmModal
        aberto={acaoLotePendente !== null}
        titulo={acaoLotePendente?.tipo === 'vencido' ? 'Registrar lote vencido?' : 'Descartar este lote?'}
        descricao={
          acaoLotePendente
            ? `Remove ${formatarNumero(acaoLotePendente.lote.quantidade)} ${produto.unidade} do estoque e registra no histórico de desperdício.`
            : ''
        }
        rotuloConfirmar={acaoLotePendente?.tipo === 'vencido' ? 'Marcar vencido' : 'Descartar'}
        onConfirmar={confirmarAcaoLote}
        onCancelar={() => setAcaoLotePendente(null)}
      />

      <ConfirmModal
        aberto={confirmarArquivoAberto}
        titulo="Arquivar produto?"
        descricao={`"${produto.nome}" sai da tela Hoje, do Estoque ativo e da Lista de compras, mas o histórico fica guardado e você pode restaurá-lo depois.`}
        rotuloConfirmar="Arquivar"
        onConfirmar={aoConfirmarArquivar}
        onCancelar={() => setConfirmarArquivoAberto(false)}
      />
    </div>
  )
}

function Estatistica({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <p className="font-body text-xs text-text-muted">{rotulo}</p>
      <p className="font-mono text-sm tabular-nums text-text">{valor}</p>
    </div>
  )
}
