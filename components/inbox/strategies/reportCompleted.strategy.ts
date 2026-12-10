import { FileCheck2 } from 'lucide-react-native'
import type { ShiftName } from '@/ajax/documents.ajax'
import { REPORT_TYPE, type InboxNotification } from '@/ajax/inbox.ajax'
import type { NotificationActionContext, NotificationPresentation, NotificationStrategy } from './types'

/*  ESTRATEGIA: REPORTE NUEVO (`report.completed`)
 *
 *  Cuando el usuario pulsa este aviso, abre directamente el informe correspondiente en «Reportes → Por turno»
 *  (local, mes, día y turno/documento exactos).
 */

const SHIFT_LABEL: Record<ShiftName, string> = {
  day: 'Turno diurno',
  night: 'Turno nocturno',
  all: 'Turno único',
}

function normalizeShift(value: string | null | undefined): ShiftName | null {
  if (value === 'day' || value === 'night' || value === 'all') return value
  return null
}

function normalizeDate(value: string | null | undefined): string | null {
  if (!value) return null
  const trimmed = value.trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null
}

function formatShortDate(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('es', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date)
}

export const reportCompletedStrategy: NotificationStrategy = {
  id: REPORT_TYPE,
  matches: item => item.type === REPORT_TYPE,
  present: (item): NotificationPresentation => {
    const meta = item.meta
    const place = meta?.place?.trim() || item.i18n?.es?.title || 'Local sin nombre'
    const shift = normalizeShift(meta?.shift)
    const date = normalizeDate(meta?.date)
    const body = item.i18n?.es?.body?.trim()
    const generated = [shift ? SHIFT_LABEL[shift] : null, date ? formatShortDate(date) : null].filter(Boolean).join(' · ')

    return {
      kind: 'report',
      badgeLabel: 'Reporte nuevo',
      icon: FileCheck2,
      lightColor: '#177406',
      darkColor: '#7dd36a',
      softBg: 'rgba(41, 197, 12, 0.14)',
      place,
      headline: body || generated || 'Nuevo informe de turno disponible',
      subtitle: date && shift ? `${SHIFT_LABEL[shift]} · ${formatShortDate(date)}` : null,
      thumbnail: null,
      actionHint: 'Abrir reporte',
    }
  },
  open: (item, context: NotificationActionContext) => {
    const meta = item.meta
    context.openReport({
      id: item._id,
      establishmentId: meta?.establishment ? String(meta.establishment) : null,
      date: normalizeDate(meta?.date),
      shift: normalizeShift(meta?.shift),
      documentId: meta?.documentId ? String(meta.documentId) : null,
    })
  },
}
