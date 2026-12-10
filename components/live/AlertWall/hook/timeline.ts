import type { Novelty } from '@/ajax/novelty.ajax'

/*  LA LÍNEA DE TIEMPO DEL MURO: agrupar por día y escribir las horas
 *
 *  Adaptación de src/components/AlertWall/hook/timeline.ts de insights365.
 *  Las alertas llegan de la más nueva a la más vieja; aquí se juntan por día (en la hora local del teléfono) con su
 *  rótulo: «Hoy · domingo, 22 de noviembre», «Ayer · …» y, para lo de antes, la fecha sola.
 */

export type TimelineWhen = 'today' | 'yesterday' | 'earlier'
export type TimelineDay = { key: string; label: string; when: TimelineWhen; items: Novelty[] }

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`

const capitalize = (text: string) => (text ? text[0].toLocaleUpperCase() + text.slice(1) : text)

function validDate(value: string | null | undefined) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function groupByDay(items: Novelty[], now: number): TimelineDay[] {
  const today = new Date(now)
  const yesterday = new Date(now)
  yesterday.setDate(today.getDate() - 1)
  const withWeekday = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' })
  const withYear = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  const labelOf = (date: Date | null) => {
    if (!date) return ''
    const key = dayKey(date)
    if (key === dayKey(today)) return `Hoy · ${withWeekday.format(date)}`
    if (key === dayKey(yesterday)) return `Ayer · ${withWeekday.format(date)}`
    return capitalize((date.getFullYear() === today.getFullYear() ? withWeekday : withYear).format(date))
  }

  const whenOf = (date: Date | null): TimelineWhen => {
    if (!date) return 'earlier'
    const key = dayKey(date)
    return key === dayKey(today) ? 'today' : key === dayKey(yesterday) ? 'yesterday' : 'earlier'
  }

  const days = new Map<string, TimelineDay>()
  for (const item of items) {
    const date = validDate(item.date)
    const key = date ? dayKey(date) : 'sin-fecha'
    const day = days.get(key) ?? { key, label: labelOf(date), when: whenOf(date), items: [] }
    day.items.push(item)
    days.set(key, day)
  }
  return [...days.values()]
}

export function titleOf(novelty: Novelty): string {
  return novelty.title || novelty.alert?.name || 'Alerta'
}

export function clockOf(value: string | null | undefined): string {
  const date = validDate(value)
  return date ? new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date) : ''
}

export function oldestDayLabel(items: Novelty[]): string {
  const oldest = items.length > 0 ? items[items.length - 1]?.date : null
  const date = validDate(oldest)
  if (!date) return ''
  const weekday = new Intl.DateTimeFormat('es', { weekday: 'long' }).format(date)
  return `${weekday} ${date.getDate()}`
}
