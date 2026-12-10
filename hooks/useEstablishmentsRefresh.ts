import { useEffect, useRef } from 'react'
import { AppState } from 'react-native'
import { useAppDispatch } from '@/store/hooks'
import { refreshAccess } from '@/store/slices/establishments.slice'

/*  LOS LOCALES DE QUIEN ENTRA, AL DÍA (useEstablishmentsRefresh de insights365, en layouts/hook/)
 *
 *  Un administrador puede asignarle o quitarle locales en Client365 con la app abierta. Para que valga sin salir y
 *  volver a entrar, se vuelve a preguntar por la sesión (refreshAccess: /auth/isAuth trae el acceso leído de la base)
 *  al volver la app al frente, y cada REFRESH_MS mientras se ve; nunca más de una vez por MIN_GAP_MS. Si el acceso
 *  cambió, los establecimientos se vuelven a pedir por detrás. Un 401 cierra la sesión y la app vuelve a /acceso.
 *  En el teléfono, «volver a la pestaña» es AppState pasando a 'active' (en la web también lo da react-native-web).
 */

// REFRESH_MS = «cada cuánto se vuelve a preguntar con la app a la vista»; MIN_GAP_MS = «lo mínimo entre dos»
const REFRESH_MS = 5 * 60_000
const MIN_GAP_MS = 60_000

export function useEstablishmentsRefresh(enabled: boolean) {
  const dispatch = useAppDispatch()
  // last = «cuándo se preguntó por última vez»: al abrir sesión acaba de preguntar el store, así que cuenta desde ahí
  const last = useRef(0)

  useEffect(() => {
    if (!enabled) return
    last.current = Date.now()
    const refresh = () => {
      if (AppState.currentState !== 'active') return
      if (Date.now() - last.current < MIN_GAP_MS) return
      last.current = Date.now()
      void dispatch(refreshAccess())
    }
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh()
    })
    const timer = setInterval(refresh, REFRESH_MS)
    return () => {
      subscription.remove()
      clearInterval(timer)
    }
  }, [enabled, dispatch])
}
