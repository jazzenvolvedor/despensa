/**
 * Acurácia da previsão: para cada ciclo fechado, recomputa retrospectivamente
 * (usando `metrics.ts`, puro) qual seria a `dataPrevistaFim` com os dados
 * disponíveis apenas até a abertura daquele ciclo, e compara com o
 * esgotamento real — erro médio em dias entre previsão e realidade.
 *
 * Evita adicionar um campo de "previsão no momento" ao modelo de dados: o
 * cálculo é sempre refeito a partir do histórico bruto.
 */
import { differenceInCalendarDays, parseISO } from 'date-fns'
import { calcularConsumoDiario, calcularDataPrevistaFim, calcularDiasDeCobertura, media } from '@/lib/metrics'
import type { Compra, CicloDeVidaRegistro, EventoConsumo, Produto } from '@/types/domain'

export interface AcuraciaPrevisao {
  erroMedioDias: number | null
  amostras: number
}

export function calcularAcuraciaPrevisao(
  produtos: Produto[],
  eventos: EventoConsumo[],
  ciclos: CicloDeVidaRegistro[],
  compras: Compra[],
): AcuraciaPrevisao {
  const erros: number[] = []

  for (const produto of produtos) {
    const ciclosDoProduto = ciclos.filter((c) => c.produtoId === produto.id)
    const fechados = ciclosDoProduto.filter((c) => c.esgotadoEm !== undefined && c.duracaoDias !== undefined)
    const eventosDoProduto = eventos.filter((e) => e.produtoId === produto.id)
    const comprasDoProduto = compras.filter((c) => c.produtoId === produto.id)

    for (const ciclo of fechados) {
      const abertoEm = parseISO(ciclo.abertoEm)
      const esgotadoEmReal = parseISO(ciclo.esgotadoEm as string)

      const eventosAntes = eventosDoProduto.filter((e) => parseISO(e.data) < abertoEm)
      const ciclosAntes = ciclosDoProduto.filter(
        (c) => c.id !== ciclo.id && c.esgotadoEm !== undefined && parseISO(c.esgotadoEm) <= abertoEm,
      )
      const comprasAntes = comprasDoProduto.filter((c) => parseISO(c.data) < abertoEm)

      const consumo = calcularConsumoDiario({
        eventos: eventosAntes,
        ciclos: ciclosAntes,
        compras: comprasAntes,
        produtoId: produto.id,
        tamanhoEmbalagem: produto.tamanhoEmbalagem,
        hoje: abertoEm,
      })
      if (consumo.valor === null) continue

      // no momento em que o ciclo abre, a embalagem está cheia
      const diasDeCobertura = calcularDiasDeCobertura(produto.tamanhoEmbalagem, consumo.valor)
      const dataPrevistaRetroativa = calcularDataPrevistaFim(abertoEm, diasDeCobertura)
      if (dataPrevistaRetroativa === null) continue

      erros.push(Math.abs(differenceInCalendarDays(dataPrevistaRetroativa, esgotadoEmReal)))
    }
  }

  return { erroMedioDias: media(erros), amostras: erros.length }
}
