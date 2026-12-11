import { http } from '@/libs/http'

/*  REGISTRO DE PUSH MÓVIL (Expo Push Token) CONTRA api_jarvis365
 *
 *  - POST /push/expo/register  { app: 'insights365', lang: 'es', token, platform }
 *  - POST /push/expo/remove    { token }
 */

export async function registerExpoPushToken(
  token: string,
  platform: 'ios' | 'android',
  lang: 'es' | 'en' = 'es',
): Promise<void> {
  await http.post('/push/expo/register', {
    app: 'insights365',
    lang,
    token,
    platform,
  })
}

export async function removeExpoPushToken(token: string): Promise<void> {
  await http.post('/push/expo/remove', { token })
}
