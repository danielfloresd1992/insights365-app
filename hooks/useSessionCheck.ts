import { useCallback, useEffect, useState } from 'react'
import { isAxiosError } from 'axios'
import { fetchSession } from '@/ajax/user.ajax'
import { loadSessionCookie } from '@/libs/cookieJar'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { signedIn, signedOut, toSessionUser } from '@/store/slices/session.slice'

/*  ¿HAY SESIÓN ABIERTA? (useSessionCheck de insights365, en layouts/hook/)
 *
 *  Al abrir la app la sesión está «sin comprobar»: primero se trae del llavero la cookie de la última vez (en la web la
 *  tiene el navegador), luego se le pregunta a la API una vez y queda abierta o cerrada en el store. Lo usa
 *  app/_layout.tsx para decidir qué pantallas se pueden abrir.
 *
 *  Diferencia con el portal: si la API no contesta (el teléfono sin red), la sesión NO se da por cerrada, porque eso
 *  borraría la cookie guardada y habría que volver a entrar. Se queda «sin comprobar» con `offline` y `retry`, para
 *  que la pantalla de espera ofrezca intentarlo de nuevo. Cualquier respuesta de la API (401 incluido) la cierra.
 */
export function useSessionCheck() {
  const status = useAppSelector(state => state.session.status)
  const user = useAppSelector(state => state.session.user)
  const dispatch = useAppDispatch()
  // offline = «la última vez la API no contestó»; attempt = «cuántas veces se ha preguntado» (retry lo sube)
  const [offline, setOffline] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (status !== 'unknown') return
    let cancelled = false
    setOffline(false)
    loadSessionCookie()
      .then(() => fetchSession())
      .then(apiUser => {
        if (!cancelled) dispatch(signedIn(toSessionUser(apiUser)))
      })
      .catch(error => {
        if (cancelled) return
        if (isAxiosError(error) && !error.response) setOffline(true)
        else dispatch(signedOut())
      })
    return () => {
      cancelled = true
    }
  }, [status, attempt, dispatch])

  const retry = useCallback(() => setAttempt(count => count + 1), [])

  return { status, user, offline, retry }
}
