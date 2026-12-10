# insights365-app

La app de teléfono de insights365, hecha con Expo (React Native). El portal web sigue en `../insights365`; esta app es otro proyecto con su propio repositorio.

Tiene el acceso igual que el portal: entrar con correo y contraseña, pedir el enlace para una contraseña nueva, la sesión guardada en el teléfono y las pantallas protegidas. Con sesión: cuatro pestañas (En vivo, Analítica, Reportes, Avisos), que todavía dicen «En construcción», y la cuenta (el círculo de arriba a la derecha) con los locales del usuario y «Cerrar sesión».

## Cómo funciona la sesión

- La misma API y la misma cookie de express-session que insights365: `POST /auth/login`, `GET /auth/isAuth`, `GET /auth/logout` y `GET /insights/establishments` (`ajax/`, `store/`, copiados del portal).
- **En el teléfono** la app habla directo con `https://amazona365.ddns.net/api_jarvis/v1/`. La cookie `connect.sid` no caduca y iOS y Android la tirarían al cerrar la app, así que `libs/http.ts` la lee de `Set-Cookie`, la guarda en el llavero (`libs/cookieJar.ts`, expo-secure-store) y la manda en cada petición.
- **En la web** se pide a `/api_jarvis/…` del propio dominio y Metro la reenvía a la API (`metro.config.js`), como Vite en el portal. El navegador lleva la cookie.
- El guard está en `app/_layout.tsx` con `Stack.Protected`: sin sesión solo se abren `acceso` y `recuperar`; con sesión, las pestañas y `cuenta`. Mientras se comprueba, la splash sigue puesta. Si la API no contesta, no se cierra la sesión: se deja reintentar.
- Cada 5 minutos y al volver la app al frente se vuelve a preguntar por la sesión (`hooks/useEstablishmentsRefresh.ts`): lo que se asigne en Client365 llega solo, y un 401 manda a entrar.
- La contraseña nueva se pone en el portal web: el enlace del correo abre `/acceso/restablecer` de insights365.

## Arrancar

```sh
npm start         # Metro; escanea el QR con Expo Go en el teléfono
npm run web       # la misma app en el navegador, para revisar rápido
npm run typecheck
npm test          # pruebas de libs/sessionCookie (leer la cookie de Set-Cookie)
```

`EXPO_PUBLIC_API_URL` en `.env.local` cambia la API (ver `.env.example`). Si se toca `metro.config.js` o `.env.local`, hay que reiniciar `npm start`.

El teléfono tiene que estar en la misma red que el computador. Para instalarla en iPhone sin Expo Go hace falta un build con EAS (`npx eas build`), que pide la cuenta de Apple.

## Dónde está cada cosa

| Ruta | Qué es |
|---|---|
| `app/(tabs)/_layout.tsx` | Las cuatro pestañas y sus iconos (SF Symbols en iPhone, Material en Android y web) |
| `app/(tabs)/*.tsx` | Una pantalla por pestaña; `index.tsx` es En vivo, la de arranque |
| `app/_layout.tsx` | El tema de navegación sacado de `constants/Colors.ts` |
| `app/+html.tsx` | Solo web: el HTML raíz del render de servidor |
| `constants/Colors.ts` | La paleta del portal: fondo marfil y verde en claro, tabaco oscuro en oscuro |
| `components/ComingSoon.tsx` | La tarjeta «En construcción» |

## Trampas

- **`+html.tsx` tiene que pintar `headNodes` y `bodyNodes`** de `useServerDocumentContext()`. En el SDK 58 Expo ya no pega el bundle en el texto del HTML. La plantilla de `create-expo-app` no lo hacía y la versión web no hidrataba.
- **En web el primer render es siempre claro** (`components/useColorScheme.web.ts`), porque el servidor no conoce el tema del sistema. Ya montada, sigue al sistema.
- **La barra de pestañas en web lleva 56 px más la zona segura.** Con los 49 px de serie, la etiqueta salía cortada con las fuentes de escritorio. En la app nativa la altura no se toca.

## Lo que falta

1. Las pantallas de cada pestaña, copiando de insights365 sus llamadas (`ajax/`), textos (i18n) y las cuentas de `analytics/format.ts`.
2. Avisos push con Expo. Para eso api_jarvis365 tiene que guardar el token de cada teléfono. Al cerrar sesión hay que borrar antes ese token (`hooks/useSignOut.ts`).
3. Probar el acceso en un teléfono de verdad con Expo Go: la web ya está probada; en el teléfono falta confirmar que la cookie se guarda y vuelve al reabrir la app.
