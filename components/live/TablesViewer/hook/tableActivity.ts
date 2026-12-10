import type { FloorPlan, FloorPlanPiece, Rotation } from '@/ajax/tables.ajax'

/*  LO QUE PASA HOY EN LAS MESAS, MESA POR MESA. Funciones puras.
 *
 *  Copia fiel de src/components/TablesViewer/hook/tableActivity.ts de insights365:
 *  - en vivo = rotación ABIERTA (status 'open'); guardada = cerrada;
 *  - fases: espera (sin 1.ª atención), ocupada (con 1.ª atención), servida (todo entregado), limpieza (desocupada sin
 *    limpiar), libre (limpia o sin rotación abierta);
 *  - primeros toques sobre rotaciones; otros toques sobre primeros; sin pedidos para llevar (takeOut).
 */

export type TableState = 'ocupada' | 'limpieza' | 'libre'
export type TablePhase = 'espera' | 'ocupada' | 'servida' | 'limpieza' | 'libre'
export type TableDay = {
  live: number
  occupied: number
  cleaning: number
  saved: number
  rotations: number
  firsts: number
  others: number
}

export const EMPTY_DAY: TableDay = { live: 0, occupied: 0, cleaning: 0, saved: 0, rotations: 0, firsts: 0, others: 0 }

export type TableCycle = { rotation: Rotation; current: boolean }

const FURNITURE_KINDS = ['barra', 'mueble']

export const isTable = (piece: FloorPlanPiece) => !FURNITURE_KINDS.includes(piece.kind)

export const tableKey = (label: string | null | undefined) => String(label ?? '').trim().toUpperCase()

export function stateOf(rotation: Rotation | null | undefined): TableState {
  if (!rotation || rotation.status !== 'open') return 'libre'
  if (!rotation.breakUp) return 'ocupada'
  return rotation.tableCleaning ? 'libre' : 'limpieza'
}

export function allDelivered(rotation: Rotation): boolean {
  const orders = (rotation.process ?? []).filter(process => process.orderTaking)
  return orders.length > 0 && orders.every(process => process.dishDelivery)
}

export function phaseOf(rotation: Rotation | null | undefined): TablePhase {
  const state = stateOf(rotation)
  if (state !== 'ocupada' || !rotation) return state
  if (!rotation.hourFirstAttention) return 'espera'
  return allDelivered(rotation) ? 'servida' : 'ocupada'
}

export function mergeRotations(open: Rotation[], saved: Rotation[]): Rotation[] {
  const byId = new Map<string, Rotation>()
  for (const rotation of open) byId.set(rotation._id, rotation)
  for (const rotation of saved) byId.set(rotation._id, rotation)
  return [...byId.values()]
}

export function activityByTable(rotations: Rotation[]): Map<string, TableDay> {
  const byTable = new Map<string, TableDay>()
  for (const rotation of rotations) {
    if (rotation.takeOut) continue
    const key = tableKey(rotation.tableNumber)
    if (!key) continue
    const day = { ...(byTable.get(key) ?? EMPTY_DAY) }
    if (rotation.status === 'open') {
      day.live += 1
      const state = stateOf(rotation)
      if (state === 'ocupada') day.occupied += 1
      if (state === 'limpieza') day.cleaning += 1
    } else {
      day.saved += 1
    }
    day.rotations += 1
    const touches = rotation.touch?.length ?? 0
    if (touches > 0) {
      day.firsts += 1
      day.others += touches - 1
    }
    byTable.set(key, day)
  }
  return byTable
}

const newest = (first: Rotation | undefined, second: Rotation) =>
  !first || Date.parse(second.date) >= Date.parse(first.date) ? second : first

export function cyclesByTable(rotations: Rotation[]): Map<string, TableCycle> {
  const open = new Map<string, Rotation>()
  const saved = new Map<string, Rotation>()
  for (const rotation of rotations) {
    if (rotation.takeOut) continue
    const key = tableKey(rotation.tableNumber)
    if (!key) continue
    const target = rotation.status === 'open' ? open : saved
    target.set(key, newest(target.get(key), rotation))
  }
  const cycles = new Map<string, TableCycle>()
  for (const [key, rotation] of saved) cycles.set(key, { rotation, current: false })
  for (const [key, rotation] of open) cycles.set(key, { rotation, current: true })
  return cycles
}

export function sumDays(days: Iterable<TableDay>): TableDay {
  const total = { ...EMPTY_DAY }
  for (const day of days) {
    total.live += day.live
    total.occupied += day.occupied
    total.cleaning += day.cleaning
    total.saved += day.saved
    total.rotations += day.rotations
    total.firsts += day.firsts
    total.others += day.others
  }
  return total
}

export function tablesOf(plan: FloorPlan, zone: string | null): FloorPlanPiece[] {
  return plan.piezas.filter(piece => isTable(piece) && (zone === null || piece.zona === zone))
}

export function unplacedRotations(plan: FloorPlan, byTable: Map<string, TableDay>): number {
  const placed = new Set(tablesOf(plan, null).map(piece => tableKey(piece.label)))
  let count = 0
  for (const [key, day] of byTable) {
    if (!placed.has(key)) count += day.rotations
  }
  return count
}

const seconds = (hour: string | null | undefined) => {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(String(hour ?? '').trim())
  return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3] ?? 0) : null
}

export function minutesBetween(from: string | null | undefined, to: string | null | undefined): number | null {
  const start = seconds(from)
  const end = seconds(to)
  if (start === null || end === null) return null
  const diff = end >= start ? end - start : end + 24 * 3600 - start
  return Math.round(diff / 60)
}

export function shortHour(hour: string | null | undefined): string {
  const value = seconds(hour)
  if (value === null) return ''
  return `${String(Math.floor(value / 3600)).padStart(2, '0')}:${String(Math.floor((value % 3600) / 60)).padStart(2, '0')}`
}

export type LastTouch = { key: string; table: string; name: string; hour: string; occupied: boolean }

const DAY_START = 8 * 3600

export function lastTouchOf(rotations: Rotation[], day: string): LastTouch | null {
  type Best = { touch: LastTouch; at: number; clicked: number }
  let occupiedBest: Best | null = null
  let anyBest: Best | null = null
  const later = (first: Best, second: Best | null) =>
    !second || first.at > second.at || (first.at === second.at && first.clicked > second.clicked)

  for (const rotation of rotations) {
    if (rotation.takeOut) continue
    if (String(rotation.operationalDate ?? '').slice(0, 10) !== day) continue
    const key = tableKey(rotation.tableNumber)
    if (!key) continue
    const occupied = stateOf(rotation) === 'ocupada'
    for (const touch of rotation.touch ?? []) {
      const time = seconds(touch.hourTouch)
      if (time === null) continue
      const at = time < DAY_START ? time + 24 * 3600 : time
      const clicked = touch.createdAt ? Date.parse(touch.createdAt) || 0 : 0
      const candidate: Best = {
        touch: { key, table: rotation.tableNumber.trim(), name: touch.name, hour: shortHour(touch.hourTouch), occupied },
        at,
        clicked,
      }
      if (later(candidate, anyBest)) anyBest = candidate
      if (occupied && later(candidate, occupiedBest)) occupiedBest = candidate
    }
  }
  return (occupiedBest ?? anyBest)?.touch ?? null
}

export function operationalDay(now: Date | number = Date.now()): string {
  const shifted = new Date(new Date(now).getTime() - 8 * 60 * 60 * 1000)
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Caracas',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(shifted)
}

export function percent(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null
}
