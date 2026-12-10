import { http } from '@/libs/http'

/*  EL USUARIO CONTRA LA API (api_jarvis365, /auth). Copia de src/ajax/user.ajax.ts de insights365.
 *
 *  - la sesión: entrar con correo y contraseña, confirmar quién tiene la sesión abierta (al abrir la app) y cerrarla;
 *  - pedir el enlace para crear una contraseña nueva. El enlace del correo abre el portal web (/acceso/restablecer):
 *    la contraseña nueva se pone allí, no en la app.
 *
 *  La cookie de sesión la pone y la manda libs/http. Los errores de la API llegan tal cual (400, 401, 403, 404, 429,
 *  503): los traduce quien muestra el formulario.
 */

// ApiSessionAccess = «qué locales ve el usuario, ya relacionados con él» (user.access en la API). Llega en /auth/login
// y en /auth/isAuth, leído de la base en cada /auth/isAuth: lo que cambie un administrador en Client365 llega solo.
//   scope: 'assigned' sus franquicias y locales · 'staff' del equipo, todos · 'none' todavía nada asignado
export type ApiSessionAccess = {
  mode: 'all' | 'only'
  scope: 'assigned' | 'staff' | 'none'
  franchises: { _id: string; name: string | null }[]
  locals: { _id: string; name: string | null; franchise: string | null; franchiseName: string | null }[]
  updatedAt: string | null
}

// ApiUser = «el usuario tal como lo devuelve la API»; solo se nombra lo que la app usa
export type ApiUser = {
  _id: string
  name?: string
  surName?: string
  email?: string
  admin?: boolean
  super?: boolean
  // access = null si la API no lo pudo leer: entonces decide GET /insights/establishments
  access?: ApiSessionAccess | null
}

// ALREADY_SIGNED_IN = «lo que contesta /auth/login cuando ya había sesión: un aviso, sin el usuario»
const ALREADY_SIGNED_IN = 'User already authenticated'

/*  Entra con correo y contraseña (POST /auth/login). Si ya había una sesión abierta, la API no devuelve el usuario
 *  sino un aviso, y entonces se le pregunta por la sesión. 404 si el correo no existe, 401 si la contraseña no es,
 *  403 si la cuenta está deshabilitada. */
export async function login(email: string, password: string): Promise<ApiUser> {
  const response = await http.post<ApiUser | { message?: string }>('/auth/login', { email, password })
  const body = response.data
  if (body && 'message' in body && body.message === ALREADY_SIGNED_IN) return fetchSession()
  return body as ApiUser
}

// fetchSession = «quién tiene la sesión abierta (GET /auth/isAuth)»; 401 si no hay sesión o caducó
export async function fetchSession(): Promise<ApiUser> {
  const response = await http.get<ApiUser>('/auth/isAuth')
  return response.data
}

// logout = «cierra la sesión en la API (GET /auth/logout): la API la destruye y la cookie deja de valer»
export async function logout(): Promise<void> {
  await http.get('/auth/logout')
}

// PORTAL = «a qué portal apunta el enlace del correo»: el web, que es donde se pone la contraseña nueva
const PORTAL = 'insights'

// ForgotAnswer = «la respuesta al pedir el enlace: la misma exista la cuenta o no, con los minutos que dura»
export type ForgotAnswer = { message: string; minutes: number }

// requestPasswordReset = «pide que le llegue un enlace a ese correo» (POST /auth/password/forgot, sin sesión)
export async function requestPasswordReset(email: string): Promise<ForgotAnswer> {
  const response = await http.post<ForgotAnswer>('/auth/password/forgot', { email, app: PORTAL })
  return response.data
}
