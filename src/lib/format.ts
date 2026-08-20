import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'

export function formatarMoeda(valor: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor)
}

export function formatarNumero(valor: number, casasDecimais = 1): string {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: casasDecimais }).format(valor)
}

export function formatarData(data: Date | string, padrao = 'd MMM yyyy'): string {
  // `new Date('yyyy-MM-dd')` interpreta a string como meia-noite UTC — em fusos
  // atrás de UTC (Brasil) isso exibe o dia anterior. `parseISO` interpreta
  // como meia-noite local, que é o que faz sentido para uma data de validade.
  const dataObjeto = typeof data === 'string' ? parseISO(data) : data
  return format(dataObjeto, padrao, { locale: ptBR })
}

export function formatarDataCurta(data: Date | string): string {
  return formatarData(data, "d 'de' MMMM")
}
