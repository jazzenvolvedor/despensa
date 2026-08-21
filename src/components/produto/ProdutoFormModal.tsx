import { useRef, useState, type FormEvent, type RefObject } from 'react'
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

/** Unidades onde "uma unidade" já É a embalagem — não faz sentido perguntar um tamanho separado. */
const UNIDADES_DE_CONTAGEM: Unidade[] = ['un', 'rolo', 'pacote']

function paraNumero(texto: string): number {
  return Number(texto.trim().replace(',', '.'))
}

/** `inputMode="decimal"` só troca o teclado no celular — no físico dá pra digitar qualquer coisa. Filtra aqui. */
function filtrarEntradaDecimal(texto: string): string {
  return texto.replace(/[^0-9.,]/g, '')
}

/**
 * `tamanhoEmbalagem` não é perguntado no formulário — é inferido e só usado
 * internamente pelo motor de métricas (sugestão de compra, custo mensal).
 * Para unidades de contagem, uma unidade já É a embalagem; para peso/volume,
 * usamos a maior quantidade informada como referência.
 */
function derivarTamanhoEmbalagem(unidade: Unidade, quantidades: number[]): number {
  if (UNIDADES_DE_CONTAGEM.includes(unidade)) return 1
  const maior = Math.max(0, ...quantidades)
  return maior > 0 ? maior : 1
}

/** Uma marca do mesmo produto: "3 pacotes da POP, vencem em 1 de outubro". */
interface LinhaMarca {
  /** chave estável só para o React — não é o id do lote */
  chave: string
  marca: string
  quantidade: string
  /** yyyy-mm-dd ou '' */
  validade: string
}

function novaLinha(quantidade = ''): LinhaMarca {
  return { chave: crypto.randomUUID(), marca: '', quantidade, validade: '' }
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
  const nomeInputRef = useRef<HTMLInputElement>(null)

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

  // parte das marcas já cadastradas do produto; sem lotes, uma linha só com a quantidade atual
  const [linhas, setLinhas] = useState<LinhaMarca[]>(() => {
    if (!produtoExistente) return [novaLinha()]

    const lotesDoProduto = Object.values(todosOsLotes).filter((l) => l.produtoId === produtoExistente.id)
    if (lotesDoProduto.length === 0) return [novaLinha(String(produtoExistente.quantidadeAtual))]

    return lotesDoProduto.map((l) => ({
      chave: l.id,
      marca: l.marca ?? '',
      quantidade: String(l.quantidade),
      validade: l.validade ?? '',
    }))
  })

  function atualizarLinha(chave: string, patch: Partial<LinhaMarca>) {
    setLinhas((atual) => atual.map((l) => (l.chave === chave ? { ...l, ...patch } : l)))
  }

  function removerLinha(chave: string) {
    setLinhas((atual) => (atual.length > 1 ? atual.filter((l) => l.chave !== chave) : atual))
  }

  const totalQuantidade = linhas.reduce((soma, l) => {
    const n = paraNumero(l.quantidade)
    return soma + (Number.isFinite(n) && n > 0 ? n : 0)
  }, 0)

  function limparParaProximoProduto() {
    setNome('')
    setLinhas([novaLinha()])
    setPrecoMedio('')
    setEstoqueMinimoManual('')
    // categoria, local, unidade e perecível continuam — o próximo produto costuma ser do mesmo local/tipo
    nomeInputRef.current?.focus()
  }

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
      const quantidadeLinha = paraNumero(texto)
      if (!Number.isFinite(quantidadeLinha) || quantidadeLinha < 0) {
        setErro('Cada quantidade precisa ser um número válido.')
        return
      }
      if (quantidadeLinha === 0) continue
      itens.push({
        quantidade: quantidadeLinha,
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
    // uma linha simples, sem marca nem validade, não precisa virar lote
    const precisaDeLotes = itens.length > 1 || itens.some((i) => i.marca !== undefined || i.validade !== undefined)

    const metadados = {
      nome: nomeAparado,
      categoria,
      local,
      unidade,
      estoqueMinimoManual: estoqueMinimo,
      precoMedio: preco,
      perecivel,
    }

    setEnviando(true)
    try {
      if (ehEdicao) {
        await atualizarProduto(produtoExistente.id, { ...metadados, quantidadeAtual: quantidadeTotal })
        await substituirLotesDoProduto(produtoExistente.id, precisaDeLotes ? itens : [])
        mostrarToast('Produto atualizado')
        onFechar()
      } else {
        const tamanhoEmbalagem = derivarTamanhoEmbalagem(
          unidade,
          itens.map((i) => i.quantidade),
        )
        const novoProduto = await criarProduto({ ...metadados, tamanhoEmbalagem, quantidadeAtual: quantidadeTotal })
        if (precisaDeLotes) await substituirLotesDoProduto(novoProduto.id, itens)
        mostrarToast(`${nomeAparado} criado`)
        limparParaProximoProduto()
      }
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo={ehEdicao ? 'Editar produto' : 'Novo produto'}>
      <form onSubmit={aoSubmeter} className="flex flex-col gap-3">
        <CampoTexto rotulo="Nome" valor={nome} onAlterar={setNome} placeholder="Ex.: Arroz branco" autoFocus inputRef={nomeInputRef} />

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
          Controlar validade
        </label>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <p className="font-body text-sm font-bold text-text">Marcas em estoque</p>
            <span className="font-mono text-xs tabular-nums text-text-muted">
              Total: {formatarNumero(totalQuantidade)} {unidade}
            </span>
          </div>
          <p className="-mt-1 font-body text-xs text-text-muted">
            Tem o mesmo produto de marcas diferentes? Cada marca fica numa linha, com a própria validade.
          </p>

          {linhas.map((linha) => (
            <div key={linha.chave} className="flex flex-col gap-2 rounded-button bg-surface-alt p-3">
              <div className="grid grid-cols-2 gap-2">
                <CampoTexto
                  rotulo="Marca"
                  valor={linha.marca}
                  onAlterar={(v) => atualizarLinha(linha.chave, { marca: v })}
                  placeholder="Opcional"
                />
                <CampoTexto
                  rotulo="Quantidade"
                  valor={linha.quantidade}
                  onAlterar={(v) => atualizarLinha(linha.chave, { quantidade: v })}
                  placeholder="0"
                  inputMode="decimal"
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

              {linhas.length > 1 && (
                <button
                  type="button"
                  onClick={() => removerLinha(linha.chave)}
                  className="min-h-11 self-start font-body text-xs text-text-muted hover:text-danger-texto"
                >
                  Remover esta marca
                </button>
              )}
            </div>
          ))}

          <Botao type="button" variante="secondary" tamanho="sm" onClick={() => setLinhas((a) => [...a, novaLinha()])}>
            + Adicionar outra marca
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
          {enviando ? 'Salvando…' : ehEdicao ? 'Salvar alterações' : 'Criar e adicionar outro'}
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
  inputRef?: RefObject<HTMLInputElement>
}

function CampoTexto({ rotulo, valor, onAlterar, placeholder, inputMode = 'text', autoFocus, inputRef }: CampoTextoProps) {
  return (
    <label className="flex flex-col gap-1 font-body text-sm text-text-muted">
      {rotulo}
      <input
        ref={inputRef}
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
