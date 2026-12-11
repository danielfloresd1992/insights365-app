import { useCallback, useEffect, useRef } from 'react'
import { Platform } from 'react-native'
import * as Notifications from 'expo-notifications'
import { router } from 'expo-router'
import type { ShiftName } from '@/ajax/documents.ajax'
import { markInboxRead, REPORT_TYPE, type InboxMeta, type InboxNotification } from '@/ajax/inbox.ajax'
import {
  configureNotificationPresentation,
  registerDeviceForPush,
  scheduleLocalNotificationFromInbox,
} from '@/libs/pushNotifications'
import { socket } from '@/libs/socket'
import { useAppDispatch } from '@/store/hooks'
import { reportFocused } from '@/store/slices/reportFocus.slice'

/*  CICLO DE VIDA DE NOTIFICACIONES PUSH EN LA APP
 *
 *  - Al iniciar sesión: registra el dispositivo para push remoto (`/push/expo/register`) y escucha el evento de socket
 *    `insights:notification` para disparar un banner local inmediato mientras la app está abierta.
 *  - Al tocar una notificación (app abierta, en segundo plano o arranque en frío): la marca leída y abre el destino
 *    exacto (el informe en «Reportes → Por turno» o la bandeja de «Avisos»).
 */

const INSIGHTS_EVENT = 'insights:notification'

type PushPayloadData = {
  id?: string
  type?: string | null
  meta?: InboxMeta | null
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

export function usePushNotifications(signedIn: boolean) {
  const dispatch = useAppDispatch()
  const handledResponses = useRef(new Set<string>())
  const seenSocketIds = useRef(new Set<string>())

  const handleTap = useCallback(
    (response: Notifications.NotificationResponse | null) => {
      if (!response) return
      const responseId = response.notification.request.identifier
      if (handledResponses.current.has(responseId)) return
      handledResponses.current.add(responseId)

      const data = (response.notification.request.content.data ?? {}) as PushPayloadData
      if (typeof data.id === 'string' && data.id.length > 0) {
        void markInboxRead(data.id).catch(() => {})
      }

      if (data.type === REPORT_TYPE) {
        const meta = data.meta
        dispatch(
          reportFocused({
            id: typeof data.id === 'string' ? data.id : responseId,
            establishmentId: meta?.establishment ? String(meta.establishment) : null,
            date: normalizeDate(meta?.date),
            shift: normalizeShift(meta?.shift),
            documentId: meta?.documentId ? String(meta.documentId) : null,
          }),
        )
        router.navigate('/(tabs)/reportes')
        return
      }

      router.navigate('/(tabs)/avisos')
    },
    [dispatch],
  )

  useEffect(() => {
    if (!signedIn || Platform.OS === 'web') return

    configureNotificationPresentation()
    void registerDeviceForPush()

    // Arranque en frío desde una notificación del sistema
    void Notifications.getLastNotificationResponseAsync()
      .then(last => {
        if (last) handleTap(last)
      })
      .catch(() => {})

    // Toques mientras la app está abierta o en segundo plano
    const responseSub = Notifications.addNotificationResponseReceivedListener(handleTap)

    // Avisos en tiempo real por socket → notificación local inmediata (también útil en Expo Go)
    const onSocketNotification = (incoming: InboxNotification) => {
      if (!incoming?._id || seenSocketIds.current.has(incoming._id)) return
      seenSocketIds.current.add(incoming._id)
      void scheduleLocalNotificationFromInbox(incoming)
    }

    socket.on(INSIGHTS_EVENT, onSocketNotification)
    if (!socket.connected) socket.connect()

    return () => {
      responseSub.remove()
      socket.off(INSIGHTS_EVENT, onSocketNotification)
    }
  }, [signedIn, handleTap])
}
