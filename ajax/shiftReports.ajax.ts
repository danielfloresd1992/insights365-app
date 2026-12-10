import { http } from '@/libs/http'
import type { ShiftName } from './documents.ajax'

/*  LOS INFORMES POR TURNO CONTRA LA API (api_jarvis365, colección `documents`)
 *
 *  Copia de src/ajax/shiftReports.ajax.ts de insights365.
 *  - GET /insights/documents?establishment=<id>&from=AAAA-MM-DD&to=AAAA-MM-DD → lista de informes del rango
 *  - GET /document/:id?populate=pages → informe completo con sus páginas
 */

export type ShiftDocumentSummary = {
  _id: string
  date: string
  shift: ShiftName
  pages: number
  createdAt: string | null
}

export type ReportPage = { _id: string; type: string; data: unknown }

export type ShiftDocument = {
  _id: string
  date: string
  shift: ShiftName
  establishmentName: string | null
  establishmentId: string | null
  pages: ReportPage[]
}

export async function getShiftDocuments(
  establishmentId: string,
  from: string,
  to: string,
  signal?: AbortSignal,
): Promise<ShiftDocumentSummary[]> {
  const response = await http.get<{ documents?: ShiftDocumentSummary[] }>('/insights/documents', {
    params: { establishment: establishmentId, from, to },
    signal,
  })
  return Array.isArray(response.data?.documents) ? response.data.documents : []
}

export async function getShiftDocument(id: string, signal?: AbortSignal): Promise<ShiftDocument> {
  const response = await http.get<Record<string, unknown>>(`/document/${id}`, {
    params: { populate: 'pages' },
    signal,
  })
  const raw = response.data ?? {}
  const pages = Array.isArray(raw.pages) ? raw.pages : []
  return {
    _id: String(raw._id ?? id),
    date: String(raw.date ?? ''),
    shift: (raw.shift as ShiftName) ?? 'all',
    establishmentName: typeof raw.establishmentName === 'string' ? raw.establishmentName : null,
    establishmentId: raw.establishmentId ? String(raw.establishmentId) : null,
    pages: pages
      .filter((page): page is Record<string, unknown> => Boolean(page) && typeof page === 'object')
      .map(page => ({ _id: String(page._id ?? ''), type: String(page.type ?? ''), data: page.data ?? null })),
  }
}
