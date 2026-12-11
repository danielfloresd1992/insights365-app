import { useState } from 'react'
import { logout } from '@/ajax/user.ajax'
import { unregisterDeviceFromPush } from '@/libs/pushNotifications'
import { useAppDispatch } from '@/store/hooks'
import { signedOut } from '@/store/slices/session.slice'

/*  CERRAR SESIÓN (lo que hace onSignOut en PortalLayout de insights365)
 *
 *  Antes de cerrar la sesión en la API, borra el token push de este teléfono con la sesión aún abierta para que deje
 *  de recibir avisos. Al cerrarse, el store olvida la cookie y app/_layout.tsx lleva a /acceso.
 */
export function useSignOut() {
  const dispatch = useAppDispatch()
  const [signingOut, setSigningOut] = useState(false)

  const signOut = () => {
    if (signingOut) return
    setSigningOut(true)
    unregisterDeviceFromPush()
      .catch(() => {})
      .then(() => logout())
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
