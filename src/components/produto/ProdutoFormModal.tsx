import { useState, type FormEvent } from 'react'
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

function paraNumero(texto: string): number {
  return Number(texto.trim().replace(',', '.'))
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
  const criarProduto = useDespensaStore((s) => s.criarProduto)
  const atualizarProduto = useDespensaStore((s) => s.atualizarProduto)
  const mostrarToast = useUiStore((s) => s.mostrarToast)

  const ehEdicao = produtoExistente !== undefined

  const [nome, setNome] = useState(produtoExistente?.nome ?? '')
  const [categoria, setCategoria] = useState(produtoExistente?.categoria ?? categorias[0] ?? '')
  const [local, setLocal] = useState(produtoExistente?.local ?? locais[0] ?? '')
  const [unidade, setUnidade] = useState<Unidade>(produtoExistente?.unidade ?? 'un')
  const [tamanhoEmbalagem, setTamanhoEmbalagem] = useState(
    produtoExistente ? String(produtoExistente.tamanhoEmbalagem) : '',
  )
  const [quantidadeAtual, setQuantidadeAtual] = useState(String(produtoExistente?.quantidadeAtual ?? '0'))
  const [estoqueMinimoManual, setEstoqueMinimoManual] = useState(
    produtoExistente?.estoqueMinimoManual !== undefined ? String(produtoExistente.estoqueMinimoManual) : '',
  )
  const [precoMedio, setPrecoMedio] = useState(
    produtoExistente?.precoMedio !== undefined ? String(produtoExistente.precoMedio) : '',
  )
  const [marcaPreferida, setMarcaPreferida] = useState(produtoExistente?.marcaPreferida ?? '')
  const [perecivel, setPerecivel] = useState(produtoExistente?.perecivel ?? false)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function aoSubmeter(e: FormEvent) {
    e.preventDefault()
    setErro(null)

    const nomeAparado = nome.trim()
    const tamanho = paraNumero(tamanhoEmbalagem)
    const quantidade = paraNumero(quantidadeAtual)

    if (!nomeAparado) {
      setErro('Dê um nome ao produto.')
      return
    }
    if (!categoria || !local) {
      setErro('Escolha categoria e local.')
      return
    }
    if (!Number.isFinite(tamanho) || tamanho <= 0) {
      setErro('O tamanho da embalagem precisa ser maior que zero.')
      return
    }
    if (!Number.isFinite(quantidade) || quantidade < 0) {
      setErro('A quantidade atual não pode ser negativa.')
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

    const dados = {
      nome: nomeAparado,
      categoria,
      local,
      unidade,
      tamanhoEmbalagem: tamanho,
      quantidadeAtual: quantidade,
      estoqueMinimoManual: estoqueMinimo,
      precoMedio: preco,
      marcaPreferida: marcaPreferida.trim() || undefined,
      perecivel,
    }

    setEnviando(true)
    try {
      if (ehEdicao) {
        await atualizarProduto(produtoExistente.id, dados)
        mostrarToast('Produto atualizado')
      } else {
        await criarProduto(dados)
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

        <div className="grid grid-cols-2 gap-3">
          <Selecao
            rotulo="Unidade"
            valor={unidade}
            onAlterar={(v) => setUnidade(v as Unidade)}
            opcoes={OPCOES_UNIDADE.map((o) => ({ valor: o.valor, rotulo: o.rotulo }))}
          />
          <CampoTexto
            rotulo="Tamanho da embalagem"
            valor={tamanhoEmbalagem}
            onAlterar={setTamanhoEmbalagem}
            placeholder="Ex.: 5"
            inputMode="decimal"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <CampoTexto rotulo="Quantidade atual" valor={quantidadeAtual} onAlterar={setQuantidadeAtual} inputMode="decimal" />
          <CampoTexto
            rotulo="Estoque mínimo"
            valor={estoqueMinimoManual}
            onAlterar={setEstoqueMinimoManual}
            inputMode="decimal"
            placeholder="Automático"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <CampoTexto rotulo="Preço médio" valor={precoMedio} onAlterar={setPrecoMedio} inputMode="decimal" placeholder="R$" />
          <CampoTexto rotulo="Marca preferida" valor={marcaPreferida} onAlterar={setMarcaPreferida} placeholder="Opcional" />
        </div>

        <label className="flex min-h-11 items-center gap-2 font-body text-sm text-text">
          <input
            type="checkbox"
            checked={perecivel}
            onChange={(e) => setPerecivel(e.target.checked)}
            className="h-5 w-5 accent-primary"
          />
          Perecível (controla validade por lote)
        </label>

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
        onChange={(e) => onAlterar(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="h-11 rounded-button border border-border bg-surface px-3 font-body text-sm text-text placeholder:text-text-muted"
      />
    </label>
  )
}
