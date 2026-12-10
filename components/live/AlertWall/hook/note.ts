import type { Novelty } from '@/ajax/novelty.ajax'

/*  LA NOTA DEL MONITOREO DE UNA ALERTA
 *
 *  Copia de src/components/AlertWall/hook/note.ts de insights365.
 *  Extrae la línea «Nota: …» del texto que se mandó al grupo (`menu`), quitando marcas de WhatsApp de los bordes.
 */

const NOTE_LINE = /^[\s*_~]*nota[\s*_~]*:(.*)$/i
const FIELD_LINE = /^[\s*_~]*[a-záéíóúüñ][a-záéíóúüñ ]{1,24}:\s/i
const clean = (line: string) => line.replace(/^[\s*_~]+|[\s*_~]+$/g, '').replace(/\s+/g, ' ')

export function noteOf(novelty: Pick<Novelty, 'menu'>): string | null {
  const lines = (novelty.menu ?? '').split(/\r?\n/)
  const start = lines.findIndex(line => NOTE_LINE.test(line))
  if (start < 0) return null
  const rest = lines.slice(start + 1)
  const end = rest.findIndex(line => FIELD_LINE.test(line))
  const text = [lines[start].match(NOTE_LINE)?.[1] ?? '', ...(end < 0 ? rest : rest.slice(0, end))].map(clean).filter(Boolean).join('\n')
  return text || null
}
