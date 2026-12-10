/*  LA COOKIE DE SESIÓN, LEÍDA DE LA RESPUESTA DE LA API
 *
 *  La API (express-session) abre la sesión con una cookie `connect.sid` sin caducidad: en el navegador vive mientras
 *  está abierto, pero en el teléfono iOS y Android la tiran al cerrar la app. Por eso la app la lee de la cabecera
 *  Set-Cookie al entrar, la guarda (libs/cookieJar) y la manda ella misma en cada petición (libs/http).
 *
 *  Sin dependencias de React Native, para poder probarlo con node (sessionCookie.test.mjs).
 */

// SESSION_COOKIE = «el nombre de la cookie de sesión de la API» (el de serie de express-session)
export const SESSION_COOKIE = 'connect.sid'

// COOKIE_PATTERN = «connect.sid=valor», al principio o detrás de otra cookie. iOS y Android juntan varias Set-Cookie
// en una sola cadena separada por comas; el valor nunca lleva coma ni punto y coma (va codificado: s%3A…)
const COOKIE_PATTERN = /(?:^|[,;]\s*)connect\.sid=([^;,\s]*)/

/*  La cookie lista para la cabecera Cookie («connect.sid=…»), o null si la respuesta no trae una con valor.
 *  Acepta la cabecera como llega de axios: una cadena, una lista de cadenas o nada. */
export function readSessionCookie(header: string | string[] | null | undefined): string | null {
  const lines = Array.isArray(header) ? header : header ? [header] : []
  for (const line of lines) {
    const value = COOKIE_PATTERN.exec(String(line))?.[1]
    if (value) return `${SESSION_COOKIE}=${value}`
  }
  return null
}
