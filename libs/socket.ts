import { io, type Socket } from 'socket.io-client'

/*  EL SOCKET DE LA API (socket.io)
 *
 *  Adaptación de src/libs/socket.ts de insights365.
 *  La API de Jarvis365 monta socket.io en /socket.io sobre el mismo dominio. Se crea con autoConnect: false:
 *  quien lo necesita llama a socket.connect() y el store llama a socket.disconnect() al cerrar sesión.
 *  El socket no lleva cookie de sesión, así que va directo al dominio público (o a EXPO_PUBLIC_SOCKET_URL).
 */

const DEFAULT_SOCKET_URL = 'wss://amazona365.ddns.net'

export const SOCKET_URL = process.env.EXPO_PUBLIC_SOCKET_URL?.trim() || DEFAULT_SOCKET_URL

export const socket: Socket = io(SOCKET_URL, {
  autoConnect: false,
  transports: ['websocket', 'polling'],
})
