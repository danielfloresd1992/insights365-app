import type { InboxNotification } from '@/ajax/inbox.ajax'
import { noveltyAlertStrategy } from './noveltyAlert.strategy'
import { reportCompletedStrategy } from './reportCompleted.strategy'
import type { NotificationActionContext, NotificationPresentation, NotificationStrategy } from './types'

/*  REGISTRO CENTRAL DE ESTRATEGIAS DE NOTIFICACIONES
 *
 *  Para añadir un tipo nuevo de aviso en el futuro, basta con crear su estrategia y añadirla a `STRATEGIES`.
 *  `noveltyAlertStrategy` actúa también como respaldo para avisos sin tipo reconocido.
 */

export const STRATEGIES: readonly NotificationStrategy[] = [
  reportCompletedStrategy,
  noveltyAlertStrategy,
]

export function resolveNotificationStrategy(item: InboxNotification): NotificationStrategy {
  return STRATEGIES.find(strategy => strategy.matches(item)) ?? noveltyAlertStrategy
}

export function presentNotification(item: InboxNotification): NotificationPresentation {
  return resolveNotificationStrategy(item).present(item)
}

export function openNotification(item: InboxNotification, context: NotificationActionContext): void {
  resolveNotificationStrategy(item).open(item, context)
}

export type { NotificationActionContext, NotificationKind, NotificationPresentation, NotificationStrategy } from './types'
