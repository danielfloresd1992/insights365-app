import { http } from '@/libs/http'

/*  LA BANDEJA DE AVISOS CONTRA LA API (api_jarvis365, canal 'insights')
 *
 *  Copia de src/ajax/inbox.ajax.ts de insights365.
 *  - GET  /notifications?channel=insights&limit=30      últimos avisos con estado `read`
 *  - GET  /notifications/unread-count?channel=insights  contador de no leídos
 *  - POST /notifications/:id/read                       marcar uno como leído
 *  - POST /notifications/read-all?channel=insights      marcar todos como leídos
 */

const CHANNEL = { channel: 'insights' }

export type AlertCategory = 'delay' | 'incident'

export type InboxMeta = {
  noveltyId?: string | null
  establishment: string | null
  place: string | null
  category?: AlertCategory | string | null
  title?: string | null
  table?: string | null
  image: string | null
  description?: string | null
  documentId?: string | null
  date?: string | null
  shift?: string | null
}

export const ALERT_TYPE = 'novelty.alert'
export const REPORT_TYPE = 'report.completed'
export const INBOX_TYPES: readonly string[] = [ALERT_TYPE, REPORT_TYPE]

export type InboxNotification = {
  _id: string
  type?: string
  createdAt: string
  read: boolean
  i18n: { es?: { title?: string; body?: string }; en?: { title?: string; body?: string } }
  meta: InboxMeta | null
}

export const INBOX_LIMIT = 30

export async function getInbox(): Promise<InboxNotification[]> {
  const response = await http.get<{ notifications?: InboxNotification[] }>('/notifications', {
    params: { ...CHANNEL, limit: INBOX_LIMIT },
  })
  return Array.isArray(response.data?.notifications) ? response.data.notifications : []
}

export async function getUnreadCount(): Promise<number> {
  const response = await http.get<{ unread?: number }>('/notifications/unread-count', { params: CHANNEL })
  return Number(response.data?.unread) || 0
}

export async function markInboxRead(id: string): Promise<void> {
  await http.post(`/notifications/${id}/read`)
}

export async function markInboxAllRead(): Promise<void> {
  await http.post('/notifications/read-all', CHANNEL, { params: CHANNEL })
}
