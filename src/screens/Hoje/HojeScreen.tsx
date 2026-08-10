import { useNavigate } from 'react-router-dom'
import { ProdutoCard } from '@/components/produto/ProdutoCard'
import { ReguaDoMes } from '@/components/regua-do-mes/ReguaDoMes'
import { Botao } from '@/components/ui/Botao'
import { EstadoVazio } from '@/components/ui/EstadoVazio'
import { useProdutosComputados } from '@/hooks/useProdutosComputados'
import { formatarDataCurta } from '@/lib/format'
import type { EstadoAtencao } from '@/types/metrics'

const GRUPOS: { estado: EstadoAtencao; titulo: string }[] = [
  { estado: 'esgotado', titulo: 'Esgotado' },
  { estado: 'critico', titulo: 'Crítico' },
  { estado: 'atencao', titulo: 'Atenção' },
]

export default function HojeScreen() {
  const itens = useProdutosComputados()
  const navigate = useNavigate()

  if (itens.length === 0) {
    return (
      <EstadoVazio
        titulo="Sua despensa está vazia"
        descricao="Cadastre seus produtos — nome, unidade e tamanho da embalagem, do seu jeito. Nada de dados de exemplo."
        acao={
          <Botao onClick={() => navigate('/estoque')} className="mt-2">
            Cadastrar primeiro produto
          </Botao>
        }
      />
    )
  }

  const emAlerta = itens.filter((item) => item.previsao.estado !== 'ok')
  const proximoAAcabar = itens.find((item) => item.previsao.dataPrevistaFim !== null) ?? null

  return (
    <div className="pb-4">
      <ReguaDoMes itens={itens} onSelecionar={(id) => navigate(`/produto/${id}`)} />

      {emAlerta.length === 0 ? (
        <EstadoVazio
          titulo="Tudo em dia"
          humorDoMascote="dormindo"
          descricao={
            proximoAAcabar?.previsao.dataPrevistaFim
              ? `Nada para se preocupar agora. O próximo é o ${proximoAAcabar.produto.nome.toLowerCase()}, por volta de ${formatarDataCurta(
                  proximoAAcabar.previsao.dataPrevistaFim,
                )}.`
              : 'Nada para se preocupar agora. Registre alguns usos para eu começar a prever.'
          }
        />
      ) : (
        <div className="flex flex-col gap-5 px-4 pt-4">
          {GRUPOS.map((grupo) => {
            const doGrupo = itens.filter((item) => item.previsao.estado === grupo.estado)
            if (doGrupo.length === 0) return null

            return (
              <section key={grupo.estado} className="flex flex-col gap-2">
                <h2 className="font-display text-sm font-extrabold text-text-muted">{grupo.titulo}</h2>
                <div className="flex flex-col gap-2">
                  {doGrupo.map((item) => (
                    <ProdutoCard key={item.produto.id} item={item} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
