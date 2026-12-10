import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit'
import { clearSessionCookie } from '@/libs/cookieJar'
import { socket } from '@/libs/socket'
import { establishmentsSlice, loadEstablishments } from './slices/establishments.slice'
import { reportFocusSlice } from './slices/reportFocus.slice'
import { sessionSlice, signedIn, signedOut } from './slices/session.slice'

/*  EL ESTADO GLOBAL (Redux Toolkit), como en insights365 (src/store/index.ts)
 *
 *  Un slice por cosa, en store/slices/<nombre>.slice.ts, y se registra aquí. Los tipos RootState y AppDispatch
 *  salen del propio store: así los hooks de store/hooks.ts siempre cuadran con lo registrado.
 *
 *  Lo que pasa SOLO al ocurrir algo va en los listeners de aquí abajo, no en un componente: así no depende de qué
 *  pantalla esté montada.
 */
const listener = createListenerMiddleware()

export const store = configureStore({
  reducer: {
    session: sessionSlice.reducer,
    establishments: establishmentsSlice.reducer,
    reportFocus: reportFocusSlice.reducer,
  },
  middleware: getDefaultMiddleware => getDefaultMiddleware().prepend(listener.middleware),
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch

// Al abrir sesión, sea al entrar o al abrir la app con la sesión ya abierta, se cargan sus establecimientos
listener.startListening.withTypes<RootState, AppDispatch>()({
  actionCreator: signedIn,
  effect: (_action, listenerApi) => {
    void listenerApi.dispatch(loadEstablishments())
  },
})

// Al cerrarse la sesión (salir, o la API dijo 401) el teléfono olvida su cookie y desconecta el socket
listener.startListening.withTypes<RootState, AppDispatch>()({
  actionCreator: signedOut,
  effect: () => {
    clearSessionCookie()
    if (socket.connected) socket.disconnect()
  },
})
