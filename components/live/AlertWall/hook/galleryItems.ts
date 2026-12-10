import type { Novelty } from '@/ajax/novelty.ajax'
import { imageUrl } from '@/libs/imageUrl'

/*  LAS FOTOS DE UNA ALERTA EN ORDEN, SIN REPETIR
 *
 *  Primero la imagen enviada al grupo (la misma que enseña la tarjeta), luego la secuencia de la cámara con sus
 *  rótulos («Inicio», «Secuencia», «Fin»).
 */

export type GalleryPhoto = { src: string; caption: string | null }

export function galleryPhotos(novelty: Novelty): GalleryPhoto[] {
  const items: GalleryPhoto[] = []
  const shared = imageUrl(novelty.imageToShare)
  if (shared) items.push({ src: shared, caption: 'Enviada al grupo' })
  for (const image of novelty.images ?? []) {
    const src = imageUrl(image.url)
    if (src) items.push({ src, caption: image.caption })
  }
  const seen = new Set<string>()
  return items.filter(item => (seen.has(item.src) ? false : (seen.add(item.src), true)))
}
