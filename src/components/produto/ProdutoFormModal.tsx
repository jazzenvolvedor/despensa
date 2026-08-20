import { useRef, useState, type FormEvent, type RefObject } from 'react'
import { Botao } from '@/components/ui/Botao'
import { Modal } from '@/components/ui/Modal'
import { Selecao } from '@/components/ui/Selecao'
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
 * `tamanhoEmbalagem` não é mais perguntado no formulário — é inferido e só
 * usado internamente pelo motor de métricas (sugestão de compra, custo
 * mensal). Para unidades de contagem, a quantidade já É a embalagem; para
 * peso/volume, usamos a quantidade informada como referência de embalagem.
 */
function derivarTamanhoEmbalagem(unidade: Unidade, quantidade: number): number {
  if (UNIDADES_DE_CONTAGEM.includes(unidade)) return 1
  return quantidade > 0 ? quantidade : 1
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

  // se o produto já tem um lote (marca/validade), parte dele; senão, campos em branco
  const loteExistente = produtoExistente
    ? Object.values(todosOsLotes).find((l) => l.produtoId === produtoExistente.id)
    : undefined

  const [nome, setNome] = useState(produtoExistente?.nome ?? '')
  const [categoria, setCategoria] = useState(produtoExistente?.categoria ?? categorias[0] ?? '')
  const [local, setLocal] = useState(produtoExistente?.local ?? locais[0] ?? '')
  const [unidade, setUnidade] = useState<Unidade>(produtoExistente?.unidade ?? 'un')
  const [perecivel, setPerecivel] = useState(produtoExistente?.perecivel ?? false)
  const [quantidade, setQuantidade] = useState(String(produtoExistente?.quantidadeAtual ?? '0'))
  const [marca, setMarca] = useState(loteExistente?.marca ?? '')
  const [validade, setValidade] = useState(loteExistente?.validade ?? '')
  const [estoqueMinimoManual, setEstoqueMinimoManual] = useState(
    produtoExistente?.estoqueMinimoManual !== undefined ? String(produtoExistente.estoqueMinimoManual) : '',
  )
  const [precoMedio, setPrecoMedio] = useState(
    produtoExistente?.precoMedio !== undefined ? String(produtoExistente.precoMedio) : '',
  )
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  function limparParaProximoProduto() {
    setNome('')
    setQuantidade('0')
    setMarca('')
    setValidade('')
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

    const quantidadeTexto = quantidade.trim()
    const quantidadeNumero = quantidadeTexto === '' ? 0 : paraNumero(quantidadeTexto)
    if (!Number.isFinite(quantidadeNumero) || quantidadeNumero < 0) {
      setErro('A quantidade precisa ser um número válido.')
      return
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

    const marcaAparada = marca.trim() || undefined
    const validadeFinal = perecivel && validade ? validade : undefined
    const precisaDeLote = marcaAparada !== undefined || validadeFinal !== undefined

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
        await atualizarProduto(produtoExistente.id, { ...metadados, quantidadeAtual: quantidadeNumero })
        await substituirLotesDoProduto(
          produtoExistente.id,
          precisaDeLote ? [{ quantidade: quantidadeNumero, marca: marcaAparada, validade: validadeFinal }] : [],
        )
        mostrarToast('Produto atualizado')
        onFechar()
      } else {
        const tamanhoEmbalagem = derivarTamanhoEmbalagem(unidade, quantidadeNumero)
        const novoProduto = await criarProduto({ ...metadados, tamanhoEmbalagem, quantidadeAtual: quantidadeNumero })
        if (precisaDeLote) {
          await substituirLotesDoProduto(novoProduto.id, [{ quantidade: quantidadeNumero, marca: marcaAparada, validade: validadeFinal }])
        }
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

        <div className="grid grid-cols-2 gap-3">
          <Selecao
            rotulo="Unidade"
            valor={unidade}
            onAlterar={(v) => setUnidade(v as Unidade)}
            opcoes={OPCOES_UNIDADE.map((o) => ({ valor: o.valor, rotulo: o.rotulo }))}
          />
          <CampoTexto rotulo="Quantidade" valor={quantidade} onAlterar={setQuantidade} inputMode="decimal" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <CampoTexto rotulo="Marca" valor={marca} onAlterar={setMarca} placeholder="Opcional" />
          <CampoTexto rotulo="Preço médio" valor={precoMedio} onAlterar={setPrecoMedio} inputMode="decimal" placeholder="R$" />
        </div>

        <label className="flex min-h-11 items-center gap-2 font-body text-sm text-text">
          <input
            type="checkbox"
            checked={perecivel}
            onChange={(e) => setPerecivel(e.target.checked)}
            className="h-5 w-5 accent-primary"
          />
          Controlar validade
        </label>

        {perecivel && (
          <label className="flex flex-col gap-1 font-body text-sm text-text-muted">
            Validade
            <input
              type="date"
              value={validade}
              onChange={(e) => setValidade(e.target.value)}
              className="h-11 rounded-button border border-border bg-surface px-3 font-body text-sm text-text"
            />
          </label>
        )}

        <CampoTexto
          rotulo="Estoque mínimo"
          valor={estoqueMinimoManual}
          onAlterar={setEstoqueMinimoManual}
          inputMode="decimal"
          placeholder="Automático"
        />

        {erro && <p className="font-body text-xs text-danger-texto">{erro}</p>}

        <Botao type="submit" disabled={enviando} className="mt-1">
          {enviando ? 'Salvando…' : ehEdicao ? 'Salvar alterações' : 'Criar e adicionar outro'}
        </Botao>
        {!ehEdicao && (
          <Botao type="button" variante="ghost" tamanho="sm" onClick={onFechar} disabled={enviando}>
            Concluído, fechar
          </Botao>
        )}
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
