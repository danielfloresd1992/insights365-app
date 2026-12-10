import type { LucideIcon } from 'lucide-react-native'
import type { InboxNotification } from '@/ajax/inbox.ajax'
import type { ReportFocusTarget } from '@/store/slices/reportFocus.slice'

/*  CONTRATO DEL PATRÓN ESTRATEGIA PARA LOS AVISOS
 *
 *  Cada tipo de notificación (reporte completado, alerta de demora/incidencia, o futuros tipos) implementa esta
 *  interfaz: cómo reconocerse (`matches`), cómo presentarse en la lista (`present`) y qué hacer al pulsarla (`open`).
 *  La vista nunca necesita `if/else` por tipo de notificación.
 */

export type NotificationKind = 'report' | 'delay' | 'incident'

export type NotificationPresentation = {
  kind: NotificationKind
  badgeLabel: string
  icon: LucideIcon
  lightColor: string
  darkColor: string
  softBg: string
  place: string
  headline: string
  subtitle: string | null
  thumbnail: string | null
  actionHint: string
}

export type NotificationActionContext = {
  openReport: (target: ReportFocusTarget) => void
  openAlertDetail: (item: InboxNotification, presentation: NotificationPresentation) => void
}

export type NotificationStrategy = {
  readonly id: string
  matches: (item: InboxNotification) => boolean
  present: (item: InboxNotification) => NotificationPresentation
  open: (item: InboxNotification, context: NotificationActionContext) => void
}
