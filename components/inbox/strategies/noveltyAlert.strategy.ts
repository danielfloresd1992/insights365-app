import { AlertTriangle, Clock } from 'lucide-react-native'
import { ALERT_TYPE, type InboxNotification } from '@/ajax/inbox.ajax'
import { imageUrl } from '@/libs/imageUrl'
import type { NotificationActionContext, NotificationPresentation, NotificationStrategy } from './types'

/*  ESTRATEGIA: ALERTA DE DEMORA O INCIDENCIA (`novelty.alert`)
 *
 *  Distingue visualmente demoras (reloj rojo) e incidencias (triángulo azul) y al pulsar abre el modal de detalle
 *  con la foto ampliable, fecha/hora y la descripción formateada de WhatsApp.
 */

function formatTable(table: string | null | undefined): string | null {
  const value = table?.trim()
  if (!value) return null
  return /^\d+$/.test(value) ? `Mesa ${value}` : value
}

export const noveltyAlertStrategy: NotificationStrategy = {
  id: ALERT_TYPE,
  matches: item => item.type === ALERT_TYPE,
  present: (item): NotificationPresentation => {
    const meta = item.meta
    const isIncident = meta?.category === 'incident'
    const place = meta?.place?.trim() || item.i18n?.es?.title || 'Local sin nombre'
    const table = formatTable(meta?.table)
    const title = meta?.title?.trim()
    const headline = title
      ? [title, table].filter(Boolean).join(' · ')
      : item.i18n?.es?.body?.trim() || 'Alerta'

    return {
      kind: isIncident ? 'incident' : 'delay',
      badgeLabel: isIncident ? 'Incidencia' : 'Demora',
      icon: isIncident ? AlertTriangle : Clock,
      lightColor: isIncident ? '#0369a1' : '#c0302b',
      darkColor: isIncident ? '#7cc4f5' : '#ec6a63',
      softBg: isIncident ? 'rgba(3, 105, 161, 0.16)' : 'rgba(192, 48, 43, 0.16)',
      place,
      headline,
      subtitle: table && !headline.includes(table) ? table : null,
      thumbnail: imageUrl(meta?.image),
      actionHint: 'Ver detalle',
    }
  },
  open: (item, context: NotificationActionContext) => {
    const presentation = noveltyAlertStrategy.present(item)
    context.openAlertDetail(item, presentation)
  },
}
