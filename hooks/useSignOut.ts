import { useState } from 'react'
import { logout } from '@/ajax/user.ajax'
import { useAppDispatch } from '@/store/hooks'
import { signedOut } from '@/store/slices/session.slice'

/*  CERRAR SESIÓN (lo que hace onSignOut en PortalLayout de insights365)
 *
 *  Cierra la sesión en la API y la da por cerrada en la app aunque la API no conteste. Al cerrarse, el store olvida la
 *  cookie del teléfono (store/index.ts) y app/_layout.tsx, sin sesión, lleva a /acceso. Todavía no hay avisos push en
 *  la app: cuando los haya, aquí se borra antes la suscripción de este teléfono, con la sesión aún abierta.
 */
export function useSignOut() {
  const dispatch = useAppDispatch()
  const [signingOut, setSigningOut] = useState(false)

  const signOut = () => {
    if (signingOut) return
    setSigningOut(true)
    logout()
      .catch(() => {
        // Si la API no contesta, la sesión se da por cerrada aquí igualmente
      })
      .finally(() => {
        setSigningOut(false)
        dispatch(signedOut())
      })
  }

  return { signOut, signingOut }
}
