import { http } from '@/libs/http'

/*  EL CROQUIS DE MESAS Y LAS ROTACIONES, CONTRA LA API (api_jarvis365)
 *
 *  Copia de src/ajax/tables.ajax.ts de insights365.
 *  - GET /local/floor-plans → todos los croquis de los locales que puede ver quien entra
 *  - GET /rotation?establishment=:id&status=open → las rotaciones ABIERTAS (en vivo)
 *  - GET /rotation?establishment=:id&from=AAAA-MM-DD&to=AAAA-MM-DD → las GUARDADAS del día operativo
 */

export type FloorPlanZone = { id: string; label: string }
export type FloorPlanPiece = { id: string; zona: string; kind: string; label: string; x: number; y: number; w: number; h: number; cap: number }

export type FloorPlan = {
  establishment: string
  version: number
  board: { w: number; h: number; grid: number }
  zonas: FloorPlanZone[]
  piezas: FloorPlanPiece[]
  updatedAt: string | null
}

export type RotationTouch = { _id?: string; name: string; hourTouch: string; createdAt?: string | null }
export type RotationProcess = {
  _id?: string
  dishType: string
  orderTaking: string
  markedReadyOnTablet: string
  readyInTheKitchen: string
  dishDelivery: string
}
export type Rotation = {
  _id: string
  clientId: string
  tableNumber: string
  status: 'open' | 'closed'
  takeOut: boolean
  date: string
  operationalDate: string
  hourOccupies: string
  hourFirstAttention: string
  breakUp: string
  tableCleaning: string
  process: RotationProcess[]
  touch: RotationTouch[]
}

type RotationList = { documents?: Rotation[] }

/** Todos los croquis de los locales que puede ver quien entra, en una sola petición. */
export async function getFloorPlans(): Promise<FloorPlan[]> {
  const response = await http.get<{ data?: FloorPlan[] }>('/local/floor-plans')
  return Array.isArray(response.data?.data) ? response.data.data : []
}

/** Las rotaciones abiertas de un local (las que siguen en Mesas: en vivo). */
export async function getOpenRotations(establishmentId: string): Promise<Rotation[]> {
  const response = await http.get<RotationList>('/rotation', { params: { establishment: establishmentId, status: 'open' } })
  return response.data?.documents ?? []
}

/** Las rotaciones guardadas de un local en un día operativo (AAAA-MM-DD). */
export async function getSavedRotations(establishmentId: string, day: string): Promise<Rotation[]> {
  const response = await http.get<RotationList>('/rotation', { params: { establishment: establishmentId, from: day, to: day } })
  return response.data?.documents ?? []
}
