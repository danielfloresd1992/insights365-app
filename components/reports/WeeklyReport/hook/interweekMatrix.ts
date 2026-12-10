import { METRICS, combine, type Metric, type MetricId, type Summary } from './weekData'

/*  LA MATRIZ DEL INTERSEMANAL: todos los locales de quien entra, sus seis indicadores y las cuatro semanas (sin React)
 *
 *  Propuesta A del lienzo «insights365 · intersemanal, tres propuestas» (2026-12-09). Aquí solo se cuenta; lo pinta
 *  assets/InterweekMatrix.tsx.
 *  - Cada cambio es la última semana frente a la anterior, redondeado a un decimal como lo que se enseña, y es bueno o
 *    malo según hacia dónde es mejor el indicador (METRICS.better).
 *  - «Todos juntos» suma las cuentas de los locales con informes esa semana y recalcula los porcentajes sobre esas
 *    sumas (combine), como el total de la vista global.
 *  - Un local mejoró si, de los indicadores que se pueden comparar, más de la mitad mejoraron y son más que los que
 *    empeoraron; al revés, empeoró. Con mitad y mitad no se dice nada de él.
 *  - El mejor de cada columna es el local con la mejor cifra de la última semana; solo se marca si hay al menos dos
 *    locales con dato, y un empate marca a todos los empatados.
 */

// WEEKS = «cuántas semanas se comparan»: las cuatro que terminan en la elegida
export const WEEKS = 4

// LocalWeeks = «un local y lo que se sabe de él en cada semana», de la más vieja a la última; null = sin informes
export type LocalWeeks = { id: string; name: string; summaries: (Summary | null)[] }

// Change = «cómo se movió un indicador de una semana a la siguiente»
export type Change = { direction: 'up' | 'down' | 'flat'; good: boolean | null; diff: number; relative: number }

export type Cell = { metric: Metric; values: (number | null)[]; last: number | null; change: Change | null; best: boolean }

export type MatrixRow = {
  id: string
  name: string
  cells: Cell[]
  better: number
  worse: number
  compared: number
  hasData: boolean
  // last = «lo de la última semana», para decir si le faltaron turnos
  last: Summary | null
}

export type MatrixTile = { metric: Metric; last: number | null; change: Change | null; better: number; worse: number; compared: number }

export type Matrix = {
  rows: MatrixRow[]
  network: { values: (number | null)[][]; changes: (Change | null)[] }
  tiles: MatrixTile[]
  improved: MatrixRow[]
  worsened: MatrixRow[]
  comparable: boolean
  biggest: { row: MatrixRow; cell: Cell } | null
  // range = «la escala de cada columna»: la menor y la mayor cifra de todos los locales en las cuatro semanas
  range: { min: number; max: number }[]
  // localMean = «la media de los locales en la última semana», la raya del detalle
  localMean: (number | null)[]
}

// changeBetween = «cuánto cambió de `previous` a `last`»; null si falta alguna de las dos
export function changeBetween(metric: Metric, previous: number | null, last: number | null): Change | null {
  if (previous === null || last === null) return null
  const diff = Math.round((last - previous) * 10) / 10
  const direction = diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat'
  const good = direction === 'flat' ? null : (direction === 'up') === (metric.better === 'higher')
  return { direction, good, diff, relative: Math.abs(diff) / (Math.abs(previous) || 1) }
}

const valuesOf = (summaries: (Summary | null)[], metric: Metric) => summaries.map(summary => (summary ? metric.value(summary) : null))
const isNumber = (value: number | null): value is number => value !== null && Number.isFinite(value)

export function buildMatrix(locals: LocalWeeks[]): Matrix {
  const lastIndex = WEEKS - 1

  // La mejor cifra de cada columna en la última semana, entre los locales que la tienen
  const bestValue = METRICS.map(metric => {
    const lasts = locals.map(local => valuesOf(local.summaries, metric)[lastIndex]).filter(isNumber)
    if (lasts.length < 2) return null
    return metric.better === 'higher' ? Math.max(...lasts) : Math.min(...lasts)
  })

  const rows: MatrixRow[] = locals.map(local => {
    const cells = METRICS.map((metric, index): Cell => {
      const values = valuesOf(local.summaries, metric)
      const last = values[lastIndex]
      return { metric, values, last, change: changeBetween(metric, values[lastIndex - 1], last), best: last !== null && last === bestValue[index] }
    })
    const changes = cells.map(cell => cell.change).filter((change): change is Change => change !== null)
    return {
      id: local.id,
      name: local.name,
      cells,
      better: changes.filter(change => change.good === true).length,
      worse: changes.filter(change => change.good === false).length,
      compared: changes.length,
      hasData: local.summaries.some(summary => summary !== null),
      last: local.summaries[lastIndex] ?? null,
    }
  })

  const weekly = Array.from({ length: WEEKS }, (_, week) => {
    const present = locals.map(local => local.summaries[week]).filter((summary): summary is Summary => summary !== null)
    return present.length ? combine(present) : null
  })
  const network = {
    values: METRICS.map(metric => valuesOf(weekly, metric)),
    changes: METRICS.map(metric => changeBetween(metric, valuesOf(weekly, metric)[lastIndex - 1], valuesOf(weekly, metric)[lastIndex])),
  }

  const tiles: MatrixTile[] = METRICS.map((metric, index) => {
    const changes = rows.map(row => row.cells[index].change).filter((change): change is Change => change !== null)
    return {
      metric,
      last: network.values[index][lastIndex],
      change: network.changes[index],
      better: changes.filter(change => change.good === true).length,
      worse: changes.filter(change => change.good === false).length,
      compared: changes.length,
    }
  })

  const improved = rows.filter(row => row.compared > 0 && row.better > row.worse && row.better * 2 > row.compared)
  const worsened = rows.filter(row => row.compared > 0 && row.worse > row.better && row.worse * 2 > row.compared)

  let biggest: Matrix['biggest'] = null
  for (const row of rows) {
    for (const cell of row.cells) {
      if (!cell.change || cell.change.direction === 'flat') continue
      if (!biggest || cell.change.relative > (biggest.cell.change?.relative ?? 0)) biggest = { row, cell }
    }
  }

  const range = METRICS.map((_, index) => {
    const all = rows.flatMap(row => row.cells[index].values).filter(isNumber)
    return all.length ? { min: Math.min(...all), max: Math.max(...all) } : { min: 0, max: 0 }
  })

  const localMean = METRICS.map((_, index) => {
    const lasts = rows.map(row => row.cells[index].last).filter(isNumber)
    return lasts.length ? lasts.reduce((total, value) => total + value, 0) / lasts.length : null
  })

  return { rows, network, tiles, improved, worsened, comparable: rows.some(row => row.compared > 0), biggest, range, localMean }
}

// Sort = «por qué va la tabla»: por nombre (de la A a la Z) o por un indicador, del mejor al peor o al revés
export type Sort = { by: 'name' } | { by: MetricId; bestFirst: boolean }

// sortRows = «las filas en ese orden»; las que no tienen cifra en la última semana van siempre al final
export function sortRows(rows: MatrixRow[], sort: Sort, lang: string): MatrixRow[] {
  if (sort.by === 'name') return [...rows].sort((a, b) => a.name.localeCompare(b.name, lang))
  const index = METRICS.findIndex(metric => metric.id === sort.by)
  const metric = METRICS[index]
  return [...rows].sort((a, b) => {
    const x = a.cells[index].last
    const y = b.cells[index].last
    if (x === null || y === null) return x === y ? a.name.localeCompare(b.name, lang) : x === null ? 1 : -1
    const bestFirst = metric.better === 'higher' ? y - x : x - y
    return (sort.bestFirst ? bestFirst : -bestFirst) || a.name.localeCompare(b.name, lang)
  })
}

// firstToOpen = «el local que se abre al entrar»: el que más indicadores empeoró; sin ninguno así, el primero con datos
export function firstToOpen(rows: MatrixRow[]): MatrixRow | null {
  const worst = rows.filter(row => row.worse > 0).sort((a, b) => b.worse - a.worse)[0]
  return worst ?? rows.find(row => row.hasData) ?? rows[0] ?? null
}
