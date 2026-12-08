import { Botao } from './Botao'
import { Modal } from './Modal'

interface ConfirmModalProps {
  aberto: boolean
  titulo: string
  descricao: string
  rotuloConfirmar?: string
  rotuloCancelar?: string
  varianteConfirmar?: 'primary' | 'danger'
  onConfirmar: () => void | Promise<void>
  onCancelar: () => void
}

export function ConfirmModal({
  aberto,
  titulo,
  descricao,
  rotuloConfirmar = 'Confirmar',
  rotuloCancelar = 'Cancelar',
  varianteConfirmar = 'danger',
  onConfirmar,
  onCancelar,
}: ConfirmModalProps) {
  return (
    <Modal aberto={aberto} onFechar={onCancelar} titulo={titulo}>
      <div className="flex flex-col gap-4">
        <p className="font-body text-sm text-text-corpo">{descricao}</p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Botao type="button" variante="secondary" onClick={onCancelar} className="w-full sm:w-auto">
            {rotuloCancelar}
          </Botao>
          <Botao type="button" variante={varianteConfirmar} onClick={onConfirmar} className="w-full sm:w-auto">
            {rotuloConfirmar}
          </Botao>
        </div>
      </div>
    </Modal>
  )
}
