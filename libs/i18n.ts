import { useAppSelector } from '@/store/hooks'
import type { LanguagePreference } from '@/store/slices/preferences.slice'

/*  TEXTOS DE INTERFAZ EN ESPAÑOL E INGLÉS
 *
 *  Centraliza los rótulos de navegación y configuración de cuenta; las notificaciones y reportes que vienen con `i18n`
 *  desde la API también leen `state.preferences.language`.
 */

export const COPY = {
  es: {
    tabs: {
      live: 'En vivo',
      analytics: 'Analítica',
      reports: 'Reportes',
      inbox: 'Avisos',
    },
    account: {
      screenTitle: 'Tu cuenta',
      preferences: 'PREFERENCIAS',
      appearance: 'Apariencia',
      themeSystem: 'Sistema',
      themeLight: 'Claro',
      themeDark: 'Oscuro',
      language: 'Idioma',
      establishments: 'TUS ESTABLECIMIENTOS',
      loadingEstablishments: 'Cargando los establecimientos…',
      retry: 'Reintentar',
      noEstablishments:
        'Tu cuenta aún no tiene establecimientos. Cuando tu contacto de Jarvis365 los asocie a la cuenta, aquí los verás.',
      staffScope: 'Cuenta del equipo de Jarvis365: todos los locales',
      inactiveSuffix: ' · inactivo',
      notifications: 'NOTIFICACIONES',
      pushActive: 'Activas en este dispositivo',
      pushLocalOnly: 'Activas solo con la app abierta',
      pushDenied: 'Permiso desactivado',
      pushUnsupported: 'No aplica en navegador',
      pushError: 'No se pudieron activar',
      pushChecking: 'Comprobando…',
      pushActivating: 'Activando…',
      pushOpenSettings: 'Abrir ajustes del sistema',
      pushRetry: 'Reintentar activación',
      signOut: 'Cerrar sesión',
      signingOut: 'Cerrando sesión…',
    },
  },
  en: {
    tabs: {
      live: 'Live',
      analytics: 'Analytics',
      reports: 'Reports',
      inbox: 'Alerts',
    },
    account: {
      screenTitle: 'Your account',
      preferences: 'PREFERENCES',
      appearance: 'Appearance',
      themeSystem: 'System',
      themeLight: 'Light',
      themeDark: 'Dark',
      language: 'Language',
      establishments: 'YOUR LOCATIONS',
      loadingEstablishments: 'Loading locations…',
      retry: 'Retry',
      noEstablishments:
        'Your account has no locations yet. Once your Jarvis365 contact links them, they will appear here.',
      staffScope: 'Jarvis365 team account: all locations',
      inactiveSuffix: ' · inactive',
      notifications: 'NOTIFICATIONS',
      pushActive: 'Active on this device',
      pushLocalOnly: 'Active while app is open',
      pushDenied: 'Permission disabled',
      pushUnsupported: 'Not applicable in browser',
      pushError: 'Could not enable',
      pushChecking: 'Checking…',
      pushActivating: 'Enabling…',
      pushOpenSettings: 'Open system settings',
      pushRetry: 'Retry setup',
      signOut: 'Sign out',
      signingOut: 'Signing out…',
    },
  },
} as const

export function useLanguage(): LanguagePreference {
  return useAppSelector(state => state.preferences.language)
}

export function useCopy() {
  const language = useLanguage()
  return { language, text: COPY[language] }
}
