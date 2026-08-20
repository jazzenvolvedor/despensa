import { useState, type FormEvent } from 'react'
import { Botao } from '@/components/ui/Botao'
import { Modal } from '@/components/ui/Modal'
import { Selecao } from '@/components/ui/Selecao'
import { formatarNumero } from '@/lib/format'
import { useConfigStore } from '@/store/useConfigStore'
import { useDespensaStore } from '@/store/useDespensaStore'
import { useUiStore } from '@/store/useUiStore'
import type { Produto, Unidade } from '@/types/domain'

const OPCOES_UNIDADE: { valor: Unidade; rotulo: string }[] = [
  { valor: 'un', rotulo: 'Unidade (un)' },
  { valor: 'g', rotulo: 'Grama (g)' },
  { valor: 'kg', rotulo: 'Quilo (kg)' },
  { valor: 'ml', rotulo: 'Mililitro (ml)' },
  { valor: 'L', rotulo: 'Litro (L)' },
  { valor: 'rolo', rotulo: 'Rolo' },
  { valor: 'pacote', rotulo: 'Pacote' },
]

/** Unidades onde "um item" já É a embalagem — não faz sentido perguntar um tamanho separado. */
const UNIDADES_DE_CONTAGEM: Unidade[] = ['un', 'rolo', 'pacote']

function paraNumero(texto: string): number {
  return Number(texto.trim().replace(',', '.'))
}

/** `inputMode="decimal"` só troca o teclado no celular — no físico dá pra digitar qualquer coisa. Filtra aqui. */
function filtrarEntradaDecimal(texto: string): string {
  return texto.replace(/[^0-9.,]/g, '')
}

/**
 * `tamanhoEmbalagem` não é mais perguntado no formulário — é inferido e só
 * usado internamente pelo motor de métricas (sugestão de compra, custo
 * mensal). Para unidades de contagem, cada item já é "uma embalagem"; para
 * peso/volume, usamos o maior item informado como referência de embalagem.
 */
function derivarTamanhoEmbalagem(unidade: Unidade, quantidades: number[]): number {
  if (UNIDADES_DE_CONTAGEM.includes(unidade)) return 1
  const maior = Math.max(0, ...quantidades)
  return maior > 0 ? maior : 1
}

interface LinhaItem {
  /** chave estável só para o React — não é o id do lote */
  chave: string
  quantidade: string
  marca: string
  /** yyyy-mm-dd ou '' */
  validade: string
}

function novaLinhaVazia(): LinhaItem {
  return { chave: crypto.randomUUID(), quantidade: '', marca: '', validade: '' }
}

interface ProdutoFormModalProps {
  aberto: boolean
  onFechar: () => void
  /** presente = edição de um produto existente; ausente = criação de um novo */
  produtoExistente?: Produto
}

export function ProdutoFormModal({ aberto, onFechar, produtoExistente }: ProdutoFormModalProps) {
  const categorias = useConfigStore((s) => s.categorias)
  const locais = useConfigStore((s) => s.locais)
  const todosOsLotes = useDespensaStore((s) => s.lotes)
  const criarProduto = useDespensaStore((s) => s.criarProduto)
  const atualizarProduto = useDespensaStore((s) => s.atualizarProduto)
  const substituirLotesDoProduto = useDespensaStore((s) => s.substituirLotesDoProduto)
  const mostrarToast = useUiStore((s) => s.mostrarToast)

  const ehEdicao = produtoExistente !== undefined

  const [nome, setNome] = useState(produtoExistente?.nome ?? '')
  const [categoria, setCategoria] = useState(produtoExistente?.categoria ?? categorias[0] ?? '')
  const [local, setLocal] = useState(produtoExistente?.local ?? locais[0] ?? '')
  const [unidade, setUnidade] = useState<Unidade>(produtoExistente?.unidade ?? 'un')
  const [perecivel, setPerecivel] = useState(produtoExistente?.perecivel ?? false)
  const [estoqueMinimoManual, setEstoqueMinimoManual] = useState(
    produtoExistente?.estoqueMinimoManual !== undefined ? String(produtoExistente.estoqueMinimoManual) : '',
  )
  const [precoMedio, setPrecoMedio] = useState(
    produtoExistente?.precoMedio !== undefined ? String(produtoExistente.precoMedio) : '',
  )
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  // computado uma única vez, na abertura do modal (ele desmonta ao fechar) —
  // parte dos lotes já existentes do produto, ou de uma linha simples com a
  // quantidade atual quando ainda não há lotes.
  const [linhas, setLinhas] = useState<LinhaItem[]>(() => {
    if (!produtoExistente) return [novaLinhaVazia()]

    const lotesDoProduto = Object.values(todosOsLotes).filter((l) => l.produtoId === produtoExistente.id)
    if (lotesDoProduto.length === 0) {
      return [{ chave: crypto.randomUUID(), quantidade: String(produtoExistente.quantidadeAtual), marca: '', validade: '' }]
    }
    return lotesDoProduto.map((l) => ({
      chave: l.id,
      quantidade: String(l.quantidade),
      marca: l.marca ?? '',
      validade: l.validade ?? '',
    }))
  })

  function atualizarLinha(chave: string, patch: Partial<LinhaItem>) {
    setLinhas((atual) => atual.map((l) => (l.chave === chave ? { ...l, ...patch } : l)))
  }

  function adicionarLinha() {
    setLinhas((atual) => [...atual, novaLinhaVazia()])
  }

  function removerLinha(chave: string) {
    setLinhas((atual) => (atual.length > 1 ? atual.filter((l) => l.chave !== chave) : atual))
  }

  const totalQuantidade = linhas.reduce((soma, l) => {
    const n = paraNumero(l.quantidade)
    return soma + (Number.isFinite(n) && n > 0 ? n : 0)
  }, 0)

  async function aoSubmeter(e: FormEvent) {
    e.preventDefault()
    setErro(null)

    const nomeAparado = nome.trim()
    if (!nomeAparado) {
      setErro('Dê um nome ao produto.')
      return
    }
    if (!categoria || !local) {
      setErro('Escolha categoria e local.')
      return
    }

    const itens: { quantidade: number; marca?: string; validade?: string }[] = []
    for (const linha of linhas) {
      const texto = linha.quantidade.trim()
      if (texto === '') continue
      const quantidade = paraNumero(texto)
      if (!Number.isFinite(quantidade) || quantidade < 0) {
        setErro('Cada quantidade precisa ser um número válido.')
        return
      }
      if (quantidade === 0) continue
      itens.push({
        quantidade,
        marca: linha.marca.trim() || undefined,
        validade: perecivel && linha.validade ? linha.validade : undefined,
      })
    }

    const estoqueMinimoTexto = estoqueMinimoManual.trim()
    const estoqueMinimo = estoqueMinimoTexto === '' ? undefined : paraNumero(estoqueMinimoTexto)
    if (estoqueMinimo !== undefined && !Number.isFinite(estoqueMinimo)) {
      setErro('O estoque mínimo precisa ser um número.')
      return
    }

    const precoTexto = precoMedio.trim()
    const preco = precoTexto === '' ? undefined : paraNumero(precoTexto)
    if (preco !== undefined && !Number.isFinite(preco)) {
      setErro('O preço médio precisa ser um número.')
      return
    }

    const quantidadeTotal = itens.reduce((soma, i) => soma + i.quantidade, 0)
    // um item "simples" sozinho (sem marca nem validade) não precisa virar um lote de verdade
    const precisaDeLotes = itens.length > 1 || itens.some((i) => i.marca !== undefined || i.validade !== undefined)

    const metadados = { nome: nomeAparado, categoria, local, unidade, estoqueMinimoManual: estoqueMinimo, precoMedio: preco, perecivel }

    setEnviando(true)
    try {
      if (ehEdicao) {
        await atualizarProduto(produtoExistente.id, { ...metadados, quantidadeAtual: quantidadeTotal })
        await substituirLotesDoProduto(produtoExistente.id, precisaDeLotes ? itens : [])
        mostrarToast('Produto atualizado')
      } else {
        const tamanhoEmbalagem = derivarTamanhoEmbalagem(
          unidade,
          itens.map((i) => i.quantidade),
        )
        const novoProduto = await criarProduto({ ...metadados, tamanhoEmbalagem, quantidadeAtual: quantidadeTotal })
        if (precisaDeLotes) await substituirLotesDoProduto(novoProduto.id, itens)
        mostrarToast('Produto criado')
      }
      onFechar()
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo={ehEdicao ? 'Editar produto' : 'Novo produto'}>
      <form onSubmit={aoSubmeter} className="flex flex-col gap-3">
        <CampoTexto rotulo="Nome" valor={nome} onAlterar={setNome} placeholder="Ex.: Arroz branco" autoFocus />

        <div className="grid grid-cols-2 gap-3">
          <Selecao
            rotulo="Categoria"
            valor={categoria}
            onAlterar={setCategoria}
            opcoes={categorias.map((c) => ({ valor: c, rotulo: c }))}
          />
          <Selecao rotulo="Local" valor={local} onAlterar={setLocal} opcoes={locais.map((l) => ({ valor: l, rotulo: l }))} />
        </div>

        <Selecao
          rotulo="Unidade"
          valor={unidade}
          onAlterar={(v) => setUnidade(v as Unidade)}
          opcoes={OPCOES_UNIDADE.map((o) => ({ valor: o.valor, rotulo: o.rotulo }))}
        />

        <label className="flex min-h-11 items-center gap-2 font-body text-sm text-text">
          <input
            type="checkbox"
            checked={perecivel}
            onChange={(e) => setPerecivel(e.target.checked)}
            className="h-5 w-5 accent-primary"
          />
          Controlar validade dos itens
        </label>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <p className="font-body text-sm font-bold text-text">Itens</p>
            <span className="font-mono text-xs tabular-nums text-text-muted">
              Total: {formatarNumero(totalQuantidade)} {unidade}
            </span>
          </div>
          <p className="-mt-1 font-body text-xs text-text-muted">
            Tem de marcas diferentes? Adicione um item para cada uma.
          </p>

          {linhas.map((linha, indice) => (
            <div key={linha.chave} className="flex flex-col gap-2 rounded-button bg-surface-alt p-3">
              <div className="flex items-center justify-between">
                <span className="font-body text-xs font-bold text-text-muted">Item {indice + 1}</span>
                {linhas.length > 1 && (
                  <button
                    type="button"
                    aria-label="Remover item"
                    onClick={() => removerLinha(linha.chave)}
                    className="flex h-11 w-11 shrink-0 items-center justify-center text-text-muted hover:text-danger-texto"
                  >
                    ×
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <CampoTexto
                  rotulo="Quantidade"
                  valor={linha.quantidade}
                  onAlterar={(v) => atualizarLinha(linha.chave, { quantidade: v })}
                  placeholder="0"
                  inputMode="decimal"
                />
                <CampoTexto
                  rotulo="Marca"
                  valor={linha.marca}
                  onAlterar={(v) => atualizarLinha(linha.chave, { marca: v })}
                  placeholder="Opcional"
                />
              </div>

              {perecivel && (
                <label className="flex flex-col gap-1 font-body text-sm text-text-muted">
                  Validade
                  <input
                    type="date"
                    value={linha.validade}
                    onChange={(e) => atualizarLinha(linha.chave, { validade: e.target.value })}
                    className="h-11 rounded-button border border-border bg-surface px-3 font-body text-sm text-text"
                  />
                </label>
              )}
            </div>
          ))}

          <Botao type="button" variante="secondary" tamanho="sm" onClick={adicionarLinha}>
            + Adicionar outro item
          </Botao>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <CampoTexto rotulo="Preço médio" valor={precoMedio} onAlterar={setPrecoMedio} inputMode="decimal" placeholder="R$" />
          <CampoTexto
            rotulo="Estoque mínimo"
            valor={estoqueMinimoManual}
            onAlterar={setEstoqueMinimoManual}
            inputMode="decimal"
            placeholder="Automático"
          />
        </div>

        {erro && <p className="font-body text-xs text-danger-texto">{erro}</p>}

        <Botao type="submit" disabled={enviando} className="mt-1">
          {enviando ? 'Salvando…' : ehEdicao ? 'Salvar alterações' : 'Criar produto'}
        </Botao>
      </form>
    </Modal>
  )
}

interface CampoTextoProps {
  rotulo: string
  valor: string
  onAlterar: (valor: string) => void
  placeholder?: string
  inputMode?: 'text' | 'decimal'
  autoFocus?: boolean
}

function CampoTexto({ rotulo, valor, onAlterar, placeholder, inputMode = 'text', autoFocus }: CampoTextoProps) {
  return (
    <label className="flex flex-col gap-1 font-body text-sm text-text-muted">
      {rotulo}
      <input
        type="text"
        inputMode={inputMode}
        value={valor}
        onChange={(e) => onAlterar(inputMode === 'decimal' ? filtrarEntradaDecimal(e.target.value) : e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="h-11 rounded-button border border-border bg-surface px-3 font-body text-sm text-text placeholder:text-text-muted"
      />
    </label>
  )
}
