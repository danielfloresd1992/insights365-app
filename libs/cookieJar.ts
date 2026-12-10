import * as SecureStore from 'expo-secure-store'

/*  DÓNDE GUARDA EL TELÉFONO LA COOKIE DE SESIÓN (iOS y Android; en la web, cookieJar.web.ts)
 *
 *  En el llavero del sistema (expo-secure-store: Keychain en iPhone, Keystore en Android), para que la sesión siga
 *  abierta al cerrar y volver a abrir la app, como en el navegador. Mientras la app está abierta se lee de memoria:
 *  libs/http la pone en cada petición sin esperar al llavero. Se carga una vez al arrancar (loadSessionCookie),
 *  antes de preguntar a la API por la sesión.
 */

// MANAGES_COOKIE = «la app lleva la cookie ella misma»: en el teléfono sí; en la web la lleva el navegador
export const MANAGES_COOKIE = true

// STORE_KEY = «el nombre de la cookie en el llavero»
const STORE_KEY = 'insights365.session'

// current = «la cookie que se manda ahora», o null si no hay sesión
let current: string | null = null

// loadSessionCookie = «trae del llavero la cookie de la última vez»; si no se puede leer, se entra sin ella
export async function loadSessionCookie(): Promise<void> {
  try {
    current = await SecureStore.getItemAsync(STORE_KEY)
  } catch {
    current = null
  }
}

// sessionCookie = «la cookie para la cabecera Cookie», o null
export function sessionCookie(): string | null {
  return current
}

// saveSessionCookie = «la API abrió sesión: se guarda la cookie nueva»
export function saveSessionCookie(value: string): void {
  if (value === current) return
  current = value
  SecureStore.setItemAsync(STORE_KEY, value).catch(() => {})
}

// clearSessionCookie = «la sesión se cerró o caducó: se olvida la cookie»
export function clearSessionCookie(): void {
  current = null
  SecureStore.deleteItemAsync(STORE_KEY).catch(() => {})
}
