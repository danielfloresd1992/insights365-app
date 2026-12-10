import axios from 'axios'
import { Platform } from 'react-native'
import { MANAGES_COOKIE, saveSessionCookie, sessionCookie } from './cookieJar'
import { readSessionCookie } from './sessionCookie'

/*  EL CLIENTE HTTP DE LA API (el mismo papel que src/libs/http.ts en insights365)
 *
 *  Una sola instancia de axios para toda la app; las peticiones de cada recurso van en ajax/, una función por endpoint.
 *  La sesión es la misma cookie de express-session que usa el portal web, pero se lleva distinto según dónde corre:
 *
 *  - EN EL TELÉFONO, la app habla directo con la API (no hay Safari que bloquee cookies de otro dominio ni CORS: una
 *    petición sin Origin pasa). La cookie de la API no caduca, así que iOS y Android la tirarían al cerrar la app: por
 *    eso la app la lee de Set-Cookie al entrar, la guarda en el llavero (libs/cookieJar) y la pone ella en cada
 *    petición. withCredentials va apagado para que el sistema no mande también la suya: iOS juntaría las dos.
 *  - EN LA WEB, como el portal: la API se pide al propio dominio (/api_jarvis/v1/), el servidor de desarrollo la
 *    reenvía a la API de verdad (metro.config.js) y la cookie la lleva el navegador.
 *
 *  EXPO_PUBLIC_API_URL en .env cambia la dirección (la API de este equipo en la LAN, por ejemplo).
 */

// DEFAULT_API_URL = «la API cuando .env no dice otra»: la pública en el teléfono; en la web, la ruta del propio dominio
const DEFAULT_API_URL = Platform.OS === 'web' ? '/api_jarvis/v1/' : 'https://amazona365.ddns.net/api_jarvis/v1/'

// API_URL = «la dirección base de todas las peticiones»
export const API_URL = process.env.EXPO_PUBLIC_API_URL?.trim() || DEFAULT_API_URL

// REQUEST_TIMEOUT_MS = «cuánto se espera a la API antes de dar la petición por fallida»
const REQUEST_TIMEOUT_MS = 20_000

export const http = axios.create({
  baseURL: API_URL,
  withCredentials: !MANAGES_COOKIE,
  timeout: REQUEST_TIMEOUT_MS,
})

if (MANAGES_COOKIE) {
  // Cada petición lleva la cookie guardada, si hay sesión
  http.interceptors.request.use(config => {
    const cookie = sessionCookie()
    if (cookie) config.headers.set('Cookie', cookie)
    return config
  })
  // Si la API abre una sesión (al entrar), su cookie se guarda; borrarla es cosa de la sesión (store/index.ts)
  http.interceptors.response.use(response => {
    const cookie = readSessionCookie(response.headers['set-cookie'])
    if (cookie) saveSessionCookie(cookie)
    return response
  })
}
