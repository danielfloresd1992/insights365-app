/*  MATEMÁTICAS DE SEMANAS Y RESÚMENES (100 % puro, sin red ni React)
 *
 *  Fechas ISO de lunes a domingo, catálogo de los 6 indicadores comparables (METRICS), combinación de resúmenes
 *  recalculando porcentajes y detección de tendencia lineal.
 */

const DAY_MS = 86_400_000

const pad = (value: number) => String(value).padStart(2, '0')
const toIso = (date: Date) => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
const fromIso = (iso: string) => new Date(`${iso}T00:00:00Z`)

export function mondayOf(date: Date | string): string {
  const utc =
    typeof date === 'string'
      ? fromIso(date)
      : new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const weekday = (utc.getUTCDay() + 6) % 7
  return toIso(new Date(utc.getTime() - weekday * DAY_MS))
}

export const addWeeks = (monday: string, weeks: number) => toIso(new Date(fromIso(monday).getTime() + weeks * 7 * DAY_MS))

export const weekDates = (monday: string) =>
  Array.from({ length: 7 }, (_, index) => toIso(new Date(fromIso(monday).getTime() + index * DAY_MS)))

export function isoWeekOf(monday: string): { year: number; week: number } {
  const thursday = new Date(fromIso(monday).getTime() + 3 * DAY_MS)
  const year = thursday.getUTCFullYear()
  const firstThursday = new Date(Date.UTC(year, 0, 4))
  const firstMonday = fromIso(mondayOf(toIso(firstThursday)))
  return { year, week: Math.round((fromIso(monday).getTime() - firstMonday.getTime()) / (7 * DAY_MS)) + 1 }
}

export function weeksOfYear(year: number): string[] {
  const weeks: string[] = []
  for (let monday = mondayOf(`${year}-01-04`); isoWeekOf(monday).year === year; monday = addWeeks(monday, 1)) {
    weeks.push(monday)
  }
  return weeks
}

export function weekRangeLabel(monday: string, lang: string): string {
  const sunday = new Date(fromIso(monday).getTime() + 6 * DAY_MS)
  const format = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', timeZone: 'UTC' })
  return `${format.format(fromIso(monday))} – ${format.format(sunday)} ${sunday.getUTCFullYear()}`
}

export type Summary = {
  rotaciones: number
  demora1ra: number
  pct1ra: number | null
  demoraLimpieza: number
  pctLimpieza: number | null
  procesos: number
  demorasPrep: number
  pctPrep: number | null
  devoluciones: number
  pctDevoluciones: number | null
  turnosEncontrados: number
  turnosEsperados: number
}

export type MetricId = 'rotaciones' | 'pct1ra' | 'pctLimpieza' | 'procesos' | 'pctPrep' | 'devoluciones'
export type Metric = {
  id: MetricId
  kind: 'count' | 'percent'
  better: 'higher' | 'lower'
  value: (summary: Summary) => number | null
}

export const METRICS: Metric[] = [
  { id: 'rotaciones', kind: 'count', better: 'higher', value: summary => summary.rotaciones },
  { id: 'pct1ra', kind: 'percent', better: 'lower', value: summary => summary.pct1ra },
  { id: 'pctLimpieza', kind: 'percent', better: 'lower', value: summary => summary.pctLimpieza },
  { id: 'procesos', kind: 'count', better: 'higher', value: summary => summary.procesos },
  { id: 'pctPrep', kind: 'percent', better: 'lower', value: summary => summary.pctPrep },
  { id: 'devoluciones', kind: 'count', better: 'lower', value: summary => summary.devoluciones },
]

export function formatMetric(value: number | null, kind: Metric['kind'], lang: string): string {
  if (value === null || !Number.isFinite(value)) return '—'
  const number = new Intl.NumberFormat(lang, { maximumFractionDigits: kind === 'percent' ? 1 : 0 }).format(value)
  return kind === 'percent' ? `${number} %` : number
}

const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : null)

export function combine(summaries: Summary[]): Summary {
  const sum = (pick: (summary: Summary) => number) => summaries.reduce((total, summary) => total + pick(summary), 0)
  const rotaciones = sum(summary => summary.rotaciones)
  const procesos = sum(summary => summary.procesos)
  const demora1ra = sum(summary => summary.demora1ra)
  const demoraLimpieza = sum(summary => summary.demoraLimpieza)
  const demorasPrep = sum(summary => summary.demorasPrep)
  const devoluciones = sum(summary => summary.devoluciones)
  return {
    rotaciones,
    demora1ra,
    pct1ra: percent(demora1ra, rotaciones),
    demoraLimpieza,
    pctLimpieza: percent(demoraLimpieza, rotaciones),
    procesos,
    demorasPrep,
    pctPrep: percent(demorasPrep, procesos),
    devoluciones,
    pctDevoluciones: percent(devoluciones, procesos),
    turnosEncontrados: sum(summary => summary.turnosEncontrados),
    turnosEsperados: sum(summary => summary.turnosEsperados),
  }
}

export function trendOf(values: (number | null)[]): 'up' | 'down' | 'flat' | null {
  const points = values
    .map((value, index) => ({ value, index }))
    .filter((point): point is { value: number; index: number } => point.value !== null)
  if (points.length < 3) return null
  const meanX = points.reduce((total, point) => total + point.index, 0) / points.length
  const meanY = points.reduce((total, point) => total + point.value, 0) / points.length
  const slope =
    points.reduce((total, point) => total + (point.index - meanX) * (point.value - meanY), 0) /
    points.reduce((total, point) => total + (point.index - meanX) ** 2, 0)
  if (meanY === 0 || Math.abs(slope) < Math.abs(meanY) * 0.05) return 'flat'
  return slope > 0 ? 'up' : 'down'
}
