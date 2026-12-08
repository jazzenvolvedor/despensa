import { useRef, useState, type ChangeEvent } from 'react'
import { Botao } from '@/components/ui/Botao'
import { Cartao } from '@/components/ui/Cartao'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { Contador } from '@/components/ui/Contador'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { baixarArquivo, exportarBackup, importarBackup } from '@/lib/backup'
import { gerarCsvHistorico } from '@/lib/csv'
import { useConfigStore, type Tema } from '@/store/useConfigStore'
import { useDespensaStore } from '@/store/useDespensaStore'
import { usePwaStore } from '@/store/usePwaStore'
import { useUiStore } from '@/store/useUiStore'

const OPCOES_TEMA: { valor: Tema; rotulo: string }[] = [
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'escuro', rotulo: 'Escuro' },
  { valor: 'sistema', rotulo: 'Sistema' },
]

export default function AjustesScreen() {
  const leadTimeDias = useConfigStore((s) => s.leadTimeDias)
  const diasDeSeguranca = useConfigStore((s) => s.diasDeSeguranca)
  const horizonteCompra = useConfigStore((s) => s.horizonteCompra)
  const categorias = useConfigStore((s) => s.categorias)
  const locais = useConfigStore((s) => s.locais)
  const tema = useConfigStore((s) => s.tema)

  const definirLeadTimeDias = useConfigStore((s) => s.definirLeadTimeDias)
  const definirDiasDeSeguranca = useConfigStore((s) => s.definirDiasDeSeguranca)
  const definirHorizonteCompra = useConfigStore((s) => s.definirHorizonteCompra)
  const definirTema = useConfigStore((s) => s.definirTema)
  const adicionarCategoria = useConfigStore((s) => s.adicionarCategoria)
  const removerCategoria = useConfigStore((s) => s.removerCategoria)
  const adicionarLocal = useConfigStore((s) => s.adicionarLocal)
  const removerLocal = useConfigStore((s) => s.removerLocal)

  const hidratar = useDespensaStore((s) => s.hidratar)
  const apagarTodosOsDados = useDespensaStore((s) => s.apagarTodosOsDados)
  const mostrarToast = useUiStore((s) => s.mostrarToast)

  const online = useOnlineStatus()
  const eventoInstalacao = usePwaStore((s) => s.eventoInstalacao)
  const instalado = usePwaStore((s) => s.instalado)
  const ehIosSafari = usePwaStore((s) => s.ehIosSafari)
  const precisaAtualizar = usePwaStore((s) => s.precisaAtualizar)
  const prontoOffline = usePwaStore((s) => s.prontoOffline)
  const armazenamentoPersistente = usePwaStore((s) => s.armazenamentoPersistente)
  const acaoAtualizar = usePwaStore((s) => s.acaoAtualizar)
  const instalarApp = usePwaStore((s) => s.instalarApp)

  const [novaCategoria, setNovaCategoria] = useState('')
  const [novoLocal, setNovoLocal] = useState('')
  const [confirmarApagarAberto, setConfirmarApagarAberto] = useState(false)
  const [arquivoImportacaoPendente, setArquivoImportacaoPendente] = useState<File | null>(null)
  const inputArquivoRef = useRef<HTMLInputElement>(null)

  async function aoExportarBackup() {
    const backup = await exportarBackup()
    baixarArquivo(
      JSON.stringify(backup, null, 2),
      `despensa-backup-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json',
    )
    mostrarToast('Backup exportado')
  }

  async function aoConfirmarApagarTudo() {
    setConfirmarApagarAberto(false)
    await apagarTodosOsDados()
    mostrarToast('Dados apagados')
  }

  async function aoExportarCsv() {
    const csv = await gerarCsvHistorico()
    baixarArquivo(csv, `despensa-historico-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8')
    mostrarToast('Histórico exportado')
  }

  function aoSelecionarArquivoImportacao(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    e.target.value = ''
    if (!arquivo) return
    setArquivoImportacaoPendente(arquivo)
  }

  async function aoConfirmarImportacao() {
    const arquivo = arquivoImportacaoPendente
    setArquivoImportacaoPendente(null)
    if (!arquivo) return

    try {
      await importarBackup(arquivo)
      await hidratar()
      mostrarToast('Backup importado')
    } catch {
      mostrarToast('Não foi possível importar este arquivo', 'erro')
    }
  }

  function aoAdicionarCategoria() {
    const nome = novaCategoria.trim()
    if (!nome) return
    adicionarCategoria(nome)
    setNovaCategoria('')
  }

  function aoAdicionarLocal() {
    const nome = novoLocal.trim()
    if (!nome) return
    adicionarLocal(nome)
    setNovoLocal('')
  }

  return (
    <div className="flex flex-col gap-4 p-4 pb-8">
      <Cartao className="flex flex-col gap-3">
        <p className="font-body text-sm font-bold text-text">Aplicativo e offline</p>
        <ul className="flex flex-col gap-1.5 font-body text-xs text-text-muted">
          <li>
            Modo: <strong className="text-text">{instalado ? 'Instalado como aplicativo' : 'Aberto no navegador'}</strong>
          </li>
          <li>
            Conexão:{' '}
            <strong className="text-text">
              {online ? (prontoOffline ? 'Online · pronto para uso offline' : 'Online') : 'Offline · funcionando localmente'}
            </strong>
          </li>
          {armazenamentoPersistente !== null && (
            <li>
              Armazenamento local:{' '}
              <strong className="text-text">
                {armazenamentoPersistente ? 'Protegido no dispositivo' : 'Salvo no dispositivo'}
              </strong>
            </li>
          )}
        </ul>

        {eventoInstalacao && !instalado && (
          <Botao onClick={() => instalarApp()}>Instalar na tela inicial</Botao>
        )}

        {ehIosSafari && !instalado && (
          <p className="rounded-button bg-surface-alt p-3 font-body text-xs text-text-corpo">
            Para instalar no iPhone ou iPad: toque no botão <strong>Compartilhar</strong> do Safari e escolha{' '}
            <strong>Adicionar à Tela de Início</strong>.
          </p>
        )}

        {precisaAtualizar && acaoAtualizar && (
          <Botao variante="secondary" onClick={() => acaoAtualizar()}>
            Atualizar aplicativo
          </Botao>
        )}
      </Cartao>

      <Cartao className="flex flex-col gap-4">
        <p className="font-body text-sm font-bold text-text">Previsão</p>
        <CampoNumerico rotulo="Lead time (dias até a compra chegar)" valor={leadTimeDias} onAlterar={definirLeadTimeDias} />
        <CampoNumerico rotulo="Dias de segurança" valor={diasDeSeguranca} onAlterar={definirDiasDeSeguranca} />
        <CampoNumerico
          rotulo="Horizonte da lista de compras"
          valor={horizonteCompra}
          min={1}
          onAlterar={definirHorizonteCompra}
        />
      </Cartao>

      <Cartao className="flex flex-col gap-3">
        <p className="font-body text-sm font-bold text-text">Tema</p>
        <div className="flex gap-2">
          {OPCOES_TEMA.map((opcao) => (
            <Botao
              key={opcao.valor}
              tamanho="sm"
              variante={tema === opcao.valor ? 'primary' : 'secondary'}
              onClick={() => definirTema(opcao.valor)}
            >
              {opcao.rotulo}
            </Botao>
          ))}
        </div>
      </Cartao>

      <Cartao className="flex flex-col gap-3">
        <p className="font-body text-sm font-bold text-text">Categorias</p>
        <ListaEditavel itens={categorias} onRemover={removerCategoria} />
        <FormularioAdicionar
          valor={novaCategoria}
          onAlterar={setNovaCategoria}
          onAdicionar={aoAdicionarCategoria}
          placeholder="Nova categoria"
        />
      </Cartao>

      <Cartao className="flex flex-col gap-3">
        <p className="font-body text-sm font-bold text-text">Locais</p>
        <ListaEditavel itens={locais} onRemover={removerLocal} />
        <FormularioAdicionar valor={novoLocal} onAlterar={setNovoLocal} onAdicionar={aoAdicionarLocal} placeholder="Novo local" />
      </Cartao>

      <Cartao className="flex flex-col gap-3">
        <p className="font-body text-sm font-bold text-text">Dados</p>
        <Botao variante="secondary" onClick={aoExportarBackup}>
          Exportar backup (JSON)
        </Botao>
        <Botao variante="secondary" onClick={() => inputArquivoRef.current?.click()}>
          Importar backup (JSON)
        </Botao>
        <input
          ref={inputArquivoRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={aoSelecionarArquivoImportacao}
        />
        <Botao variante="secondary" onClick={aoExportarCsv}>
          Exportar histórico (CSV)
        </Botao>
      </Cartao>

      <Cartao className="flex flex-col gap-3">
        <p className="font-body text-sm font-bold text-text">Recomeçar do zero</p>
        <p className="font-body text-xs text-text-muted">
          Apaga todos os produtos, lotes, compras e histórico deste dispositivo. Suas categorias, locais e preferências
          continuam. Não dá para desfazer — exporte um backup antes se quiser guardar.
        </p>
        <Botao variante="danger" onClick={() => setConfirmarApagarAberto(true)}>
          Apagar todos os dados
        </Botao>
      </Cartao>

      <ConfirmModal
        aberto={arquivoImportacaoPendente !== null}
        titulo="Importar backup?"
        descricao="Importar este backup substitui todos os produtos, lotes e históricos atuais deste dispositivo."
        rotuloConfirmar="Importar"
        varianteConfirmar="primary"
        onConfirmar={aoConfirmarImportacao}
        onCancelar={() => setArquivoImportacaoPendente(null)}
      />

      <ConfirmModal
        aberto={confirmarApagarAberto}
        titulo="Apagar todos os dados?"
        descricao="Todos os produtos, lotes, compras e histórico serão apagados deste dispositivo. Essa ação não pode ser desfeita."
        rotuloConfirmar="Apagar tudo"
        onConfirmar={aoConfirmarApagarTudo}
        onCancelar={() => setConfirmarApagarAberto(false)}
      />
    </div>
  )
}

function CampoNumerico({
  rotulo,
  valor,
  min = 0,
  onAlterar,
}: {
  rotulo: string
  valor: number
  min?: number
  onAlterar: (valor: number) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <label className="font-body text-sm text-text-muted">{rotulo}</label>
      <Contador valor={valor} min={min} unidade="dias" onAlterar={onAlterar} />
    </div>
  )
}

function ListaEditavel({ itens, onRemover }: { itens: string[]; onRemover: (item: string) => void }) {
  if (itens.length === 0) return <p className="font-body text-xs text-text-muted">Nenhum ainda.</p>

  return (
    <div className="flex flex-wrap gap-2">
      {itens.map((item) => (
        <span
          key={item}
          className="inline-flex min-h-11 items-center gap-1 rounded-chip bg-surface-alt py-1 pl-3 pr-1 font-body text-xs text-text-muted"
        >
          {item}
          <button
            type="button"
            aria-label={`Remover ${item}`}
            onClick={() => onRemover(item)}
            className="flex h-11 w-11 items-center justify-center text-sm text-text-muted hover:text-danger-texto"
          >
            ×
          </button>
        </span>
      ))}
    </div>
  )
}

interface FormularioAdicionarProps {
  valor: string
  onAlterar: (valor: string) => void
  onAdicionar: () => void
  placeholder: string
}

function FormularioAdicionar({ valor, onAlterar, onAdicionar, placeholder }: FormularioAdicionarProps) {
  return (
    <div className="flex gap-2">
      <input
        type="text"
        value={valor}
        onChange={(e) => onAlterar(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onAdicionar()
        }}
        placeholder={placeholder}
        className="h-11 flex-1 rounded-button border border-border bg-surface px-3 font-body text-base text-text placeholder:text-text-muted sm:text-sm"
      />
      <Botao tamanho="sm" onClick={onAdicionar}>
        Adicionar
      </Botao>
    </div>
  )
}
