import { http } from '@/libs/http'

/*  LAS NOVEDADES (ALERTAS) CONTRA LA API (api_jarvis365, colección `novelties`)
 *
 *  Copia de src/ajax/novelty.ajax.ts de insights365.
 *  El muro pide GET /novelties/wall con los ids de los establecimientos del store (store/slices/establishments.slice)
 *  y la API devuelve, en una sola llamada por página, las alertas validadas y enviadas al grupo del cliente, de la más
 *  nueva a la más vieja, de 30 en 30, paginadas por cursor (`next`).
 */

// NoveltyPeriod = «de cuándo a cuándo duró lo que se reporta, como hh:mm:ss»
export type NoveltyPeriod = { start: string; end: string }

// NoveltyImage = «una foto de la secuencia» («Inicio», «Secuencia», «Fin»…)
export type NoveltyImage = { url: string; caption: string | null }

// NoveltyAlert = «qué alerta del catálogo es»: su nombre y su categoría (delay, client, food, protocol…)
export type NoveltyAlert = { _id: string; name: string | null; nameEn?: string | null; category: string | null }

// Novelty = «una alerta del muro, tal como la ve el cliente»
export type Novelty = {
  _id: string
  title: string
  establishment: string | null
  place: string | null
  date: string | null
  shift: 'day' | 'night' | null
  table: string | null
  nameDish: string | null
  amount: number | null
  orderTicketNumber: number | null
  period: NoveltyPeriod | null
  menu: string | null
  imageToShare: string | null
  images: NoveltyImage[]
  videoUrl: string | null
  alert: NoveltyAlert | null
  validatedAt: string | null
}

// NoveltyPage = «una página del muro» y el cursor de la siguiente (null si no hay más)
export type NoveltyPage = { novelties: Novelty[]; hasMore: boolean; next: string | null }

// NOVELTY_PAGE_SIZE = «cuántas alertas trae cada página»
export const NOVELTY_PAGE_SIZE = 30

export async function getWallNovelties(establishments: string[], before?: string | null): Promise<NoveltyPage> {
  const response = await http.get<NoveltyPage>('/novelties/wall', {
    params: { establishments: establishments.join(','), before: before || undefined, limit: NOVELTY_PAGE_SIZE },
  })
  const body = response.data
  return {
    novelties: Array.isArray(body?.novelties) ? body.novelties : [],
    hasMore: Boolean(body?.hasMore),
    next: body?.next ?? null,
  }
}
