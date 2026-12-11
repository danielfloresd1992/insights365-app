import { Platform } from 'react-native'
import Constants from 'expo-constants'
import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'
import * as SecureStore from 'expo-secure-store'
import type { InboxNotification } from '@/ajax/inbox.ajax'
import { registerExpoPushToken, removeExpoPushToken } from '@/ajax/push.ajax'

/*  NOTIFICACIONES PUSH NATIVAS (iOS / Android)
 *
 *  - Registra el Expo Push Token en api_jarvis365 (`/push/expo/register`) para que las mismas notificaciones que genera
 *    el servidor (reportes terminados y alertas de demora/incidencia) lleguen con la app cerrada.
 *  - En Expo Go o simuladores (donde el push remoto no está disponible), deja activos los avisos locales por socket sin
 *    lanzar errores.
 *  - Al cerrar sesión, borra el token del servidor con la sesión aún abierta (`unregisterDeviceFromPush`).
 */

export const ANDROID_CHANNEL_ID = 'insights365-alerts'
const PUSH_TOKEN_KEY = 'insights365_expo_push_token'

export type PushRegistrationStatus = 'idle' | 'active' | 'local-only' | 'denied' | 'unsupported' | 'error'

export type PushRegistrationState = {
  status: PushRegistrationStatus
  token: string | null
  note: string | null
}

let currentState: PushRegistrationState = { status: 'idle', token: null, note: null }
const listeners = new Set<(state: PushRegistrationState) => void>()

function publish(next: PushRegistrationState) {
  currentState = next
  listeners.forEach(listener => listener(next))
}

export function getPushState(): PushRegistrationState {
  return currentState
}

export function subscribePushState(listener: (state: PushRegistrationState) => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// Configura cómo se muestran los avisos cuando la app ya está abierta en pantalla
let handlerConfigured = false
export function configureNotificationPresentation() {
  if (Platform.OS === 'web' || handlerConfigured) return
  handlerConfigured = true
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  })
}

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return
  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: 'Alertas y reportes',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 220, 120, 220],
    lightColor: '#29c50c',
    sound: 'default',
  })
}

function resolveEasProjectId(): string | undefined {
  const fromExtra = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId
  const fromEas = (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig?.projectId
  return fromExtra || fromEas || undefined
}

export async function registerDeviceForPush(lang: 'es' | 'en' = 'es'): Promise<PushRegistrationState> {
  if (Platform.OS === 'web') {
    const next: PushRegistrationState = {
      status: 'unsupported',
      token: null,
      note: 'En navegador los avisos push se activan desde el portal web.',
    }
    publish(next)
    return next
  }

  configureNotificationPresentation()

  try {
    await ensureAndroidChannel()

    const existing = await Notifications.getPermissionsAsync()
    let granted = existing.status === 'granted'
    if (!granted) {
      const requested = await Notifications.requestPermissionsAsync()
      granted = requested.status === 'granted'
    }

    if (!granted) {
      const next: PushRegistrationState = {
        status: 'denied',
        token: null,
        note: 'Permiso denegado en el sistema. Actívalo en los ajustes del teléfono.',
      }
      publish(next)
      return next
    }

    if (!Device.isDevice) {
      const next: PushRegistrationState = {
        status: 'local-only',
        token: null,
        note: 'En emulador solo llegan avisos locales con la app abierta.',
      }
      publish(next)
      return next
    }

    const projectId = resolveEasProjectId()
    let expoToken: string
    try {
      const tokenResult = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)
      expoToken = tokenResult.data
    } catch {
      // En Expo Go (Android SDK 53+) o sin EAS projectId configurado, getExpoPushTokenAsync falla; los avisos locales
      // por socket siguen funcionando sin interrumpir la app.
      const next: PushRegistrationState = {
        status: 'local-only',
        token: null,
        note: 'Avisos locales activos. Para push con la app cerrada compila un Development Build.',
      }
      publish(next)
      return next
    }

    const platform: 'ios' | 'android' = Platform.OS === 'ios' ? 'ios' : 'android'
    await registerExpoPushToken(expoToken, platform, lang)
    await SecureStore.setItemAsync(PUSH_TOKEN_KEY, expoToken).catch(() => {})

    const next: PushRegistrationState = {
      status: 'active',
      token: expoToken,
      note: 'Notificaciones push activas en este dispositivo.',
    }
    publish(next)
    return next
  } catch {
    const next: PushRegistrationState = {
      status: 'error',
      token: null,
      note: 'No se pudo registrar este dispositivo en el servidor.',
    }
    publish(next)
    return next
  }
}

export async function unregisterDeviceFromPush(): Promise<void> {
  if (Platform.OS === 'web') return
  try {
    const token = currentState.token ?? (await SecureStore.getItemAsync(PUSH_TOKEN_KEY).catch(() => null))
    if (token) {
      await removeExpoPushToken(token).catch(() => {})
      await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY).catch(() => {})
    }
  } finally {
    publish({ status: 'idle', token: null, note: null })
  }
}

/** Muestra una notificación nativa inmediata cuando llega un aviso en tiempo real por Socket.IO. */
export async function scheduleLocalNotificationFromInbox(item: InboxNotification): Promise<void> {
  if (Platform.OS === 'web') return
  if (currentState.status === 'denied' || currentState.status === 'unsupported') return

  configureNotificationPresentation()
  const title = item.i18n?.es?.title?.trim() || item.meta?.place?.trim() || 'Nuevo aviso · Insights365'
  const body = item.i18n?.es?.body?.trim() || item.meta?.title?.trim() || 'Tienes una actualización en tus locales.'

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        data: {
          id: item._id,
          type: item.type ?? null,
          meta: item.meta ?? null,
        },
      },
      trigger: null,
    })
  } catch {
    // Un fallo mostrando el banner local nunca debe afectar el flujo de la app
  }
}
