import type { FullEstablishment } from '@/ajax/establishments.ajax'
import { getWeekDocuments, type ShiftName } from '@/ajax/documents.ajax'
import { buildWeeklyReport, type WeeklyReport } from '@/libs/weekly/weeklyMetrics.js'
import { mondayOf, weekDates, type Summary } from './weekMath'

export {
  addWeeks,
  combine,
  formatMetric,
  isoWeekOf,
  METRICS,
  mondayOf,
  trendOf,
  weekDates,
  weekRangeLabel,
  weeksOfYear,
  type Metric,
  type MetricId,
  type Summary,
} from './weekMath'

/*  CARGA Y CACHÉ DE REPORTES SEMANALES
 *
 *  Usa getWeekDocuments + buildWeeklyReport (copia exacta de reportes365). Las semanas cerradas quedan en memoria.
 */

export const shiftsOf = (establishment: FullEstablishment): ShiftName[] =>
  establishment.config_report?.numberOfReports === 'single-diary' ? ['all'] : ['day', 'night']

const cache = new Map<string, Promise<WeeklyReport>>()

export function loadWeek(establishment: FullEstablishment, monday: string): Promise<WeeklyReport> {
  const key = `${establishment._id}|${monday}`
  const cached = cache.get(key)
  if (cached) return cached

  const promise = getWeekDocuments(establishment.name, weekDates(monday), shiftsOf(establishment)).then(
    ({ documents, detalle }) => buildWeeklyReport({ documents, establishment, from: monday, detalle }),
  )
  if (monday < mondayOf(new Date())) cache.set(key, promise)
  promise.catch(() => cache.delete(key))
  return promise
}

export function summarize(report: WeeklyReport): Summary {
  return {
    rotaciones: report.cuadroGeneral.rotaciones.total,
    demora1ra: report.cuadroGeneral.demora1ra.total,
    pct1ra: report.cuadroGeneral.porcentaje1ra.total,
    demoraLimpieza: report.cuadroGeneral.demoraLimpieza.total,
    pctLimpieza: report.cuadroGeneral.porcentajeLimpieza.total,
    procesos: report.metrica.procesosTotales,
    demorasPrep: report.metrica.demorasTotales,
    pctPrep: report.metrica.porcentajeDemora,
    devoluciones: report.devoluciones.total.total,
    pctDevoluciones: report.devoluciones.porcentaje,
    turnosEncontrados: report.cobertura.encontrados,
    turnosEsperados: report.cobertura.esperados,
  }
}
