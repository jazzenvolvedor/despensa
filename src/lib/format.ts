import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

export function formatarMoeda(valor: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor)
}

export function formatarNumero(valor: number, casasDecimais = 1): string {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: casasDecimais }).format(valor)
}

export function formatarData(data: Date | string, padrao = 'd MMM yyyy'): string {
  const dataObjeto = typeof data === 'string' ? new Date(data) : data
  return format(dataObjeto, padrao, { locale: ptBR })
}

export function formatarDataCurta(data: Date | string): string {
  return formatarData(data, "d 'de' MMMM")
}
