/*  LAS IMÁGENES DE LAS NOVEDADES
 *
 *  Adaptación de src/libs/imageUrl.ts de insights365.
 *  La API guarda la URL de cada imagen con su dominio público. Si EXPO_PUBLIC_API_URL_IMAGE está definida (por ejemplo
 *  en la red local), cambia el dominio por ese.
 */

const PUBLIC_IMAGE_HOST = 'https://amazona365.ddns.net'

export function imageUrl(url: string | null | undefined): string | null {
  if (!url) return null
  const host = process.env.EXPO_PUBLIC_API_URL_IMAGE?.trim()
  if (!host || !url.startsWith(PUBLIC_IMAGE_HOST)) return url
  return `${host.replace(/\/$/, '')}${url.slice(PUBLIC_IMAGE_HOST.length)}`
}
