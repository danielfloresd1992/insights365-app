/*  EL TEXTO CON FORMATO DE WHATSAPP, LEÍDO COMO LO PINTA WHATSAPP (sin React)
 *
 *  Las alertas llevan el mensaje que se mandó al grupo, con sus marcas. parseWhatsApp lo convierte en bloques
 *  (párrafos, listas, citas y código) y cada línea en trozos con su estilo, para pintarlo con negritas y no con
 *  asteriscos. Las marcas son las de WhatsApp:
 *    *negrita*   _cursiva_   ~tachado~   `código`   ```monoespaciado```
 *    «* » o «- » al empezar la línea: lista;  «1. »: lista numerada;  «> »: cita
 *  Como en WhatsApp, una marca solo abre pegada a lo que marca y detrás de un espacio o de un signo, y solo cierra
 *  pegada a lo marcado y delante de un espacio, un signo o el final: «snake_case» o «2*3*4» se quedan como están, y
 *  una marca sin pareja se escribe tal cual. No cruzan de una línea a otra (salvo el bloque de ```). Se anidan:
 *  «*_negrita y cursiva_*». Función pura.
 */

export type WaStyle = 'bold' | 'italic' | 'strike'

// WaInline = «un trozo de una línea»: texto, código, o un estilo con lo que va dentro
export type WaInline = { type: 'text'; text: string } | { type: 'code'; text: string } | { type: WaStyle; children: WaInline[] }

// WaBlock = «un bloque»: varias líneas seguidas de la misma clase
export type WaBlock =
  | { type: 'paragraph'; lines: WaInline[][] }
  | { type: 'quote'; lines: WaInline[][] }
  | { type: 'list'; ordered: boolean; start: number; items: WaInline[][] }
  | { type: 'pre'; text: string }

const STYLE_OF: Record<string, WaStyle> = { '*': 'bold', _: 'italic', '~': 'strike' }
const FENCE = '```'

const isSpace = (char: string | undefined) => char === undefined || /\s/.test(char)
const isWord = (char: string | undefined) => char !== undefined && /[\p{L}\p{N}]/u.test(char)

// closerOf = «dónde cierra la marca que abre en `from`»: la misma marca, pegada a lo marcado y sin letra detrás
function closerOf(text: string, from: number, mark: string): number {
  for (let index = from + 2; index < text.length; index++) {
    if (text.startsWith(mark, index) && !isSpace(text[index - 1]) && !isWord(text[index + mark.length])) return index
  }
  return -1
}

// opens = «en `index` puede abrir una marca»: detrás, el principio, un espacio o un signo; delante, algo que no es espacio
const opens = (text: string, index: number, mark: string) => !isWord(text[index - 1]) && !isSpace(text[index + mark.length]) && text[index + mark.length] !== mark[0]

export function parseInline(text: string): WaInline[] {
  const out: WaInline[] = []
  let plain = ''
  const flush = () => {
    if (plain) out.push({ type: 'text', text: plain })
    plain = ''
  }
  let index = 0
  while (index < text.length) {
    const char = text[index]
    // ```así``` dentro de una línea: monoespaciado, sin mirar lo de dentro
    if (text.startsWith(FENCE, index) && opens(text, index, FENCE)) {
      const end = closerOf(text, index + 1, FENCE)
      if (end > index) {
        flush()
        out.push({ type: 'code', text: text.slice(index + FENCE.length, end) })
        index = end + FENCE.length
        continue
      }
    }
    if (char === '`' && opens(text, index, '`')) {
      const end = closerOf(text, index, '`')
      if (end > index) {
        flush()
        out.push({ type: 'code', text: text.slice(index + 1, end) })
        index = end + 1
        continue
      }
    }
    if (char in STYLE_OF && opens(text, index, char)) {
      const end = closerOf(text, index, char)
      if (end > index) {
        flush()
        out.push({ type: STYLE_OF[char], children: parseInline(text.slice(index + 1, end)) })
        index = end + 1
        continue
      }
    }
    plain += char
    index++
  }
  flush()
  return out
}

const BULLET = /^\s*[-*•]\s+(.*)$/
const NUMBERED = /^\s*(\d{1,3})[.)]\s+(.*)$/
const QUOTE = /^\s*>\s?(.*)$/

export function parseWhatsApp(text: string): WaBlock[] {
  const lines = text.replace(/\r\n?/g, '\n').trim().split('\n')
  const blocks: WaBlock[] = []
  const last = () => blocks[blocks.length - 1]
  let gap = false

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]

    // Un bloque de ``` que empieza al principio de la línea y acaba en otra: va entero, tal cual
    if (line.trimStart().startsWith(FENCE) && !line.trimStart().slice(FENCE.length).includes(FENCE)) {
      const close = lines.findIndex((other, at) => at > index && other.includes(FENCE))
      if (close > index) {
        const body = [line.trimStart().slice(FENCE.length), ...lines.slice(index + 1, close), lines[close].slice(0, lines[close].indexOf(FENCE))]
        blocks.push({ type: 'pre', text: body.join('\n').replace(/^\n|\n$/g, '') })
        index = close
        gap = false
        continue
      }
    }

    if (!line.trim()) {
      gap = true
      continue
    }

    const bullet = line.match(BULLET)
    const numbered = line.match(NUMBERED)
    const quote = line.match(QUOTE)
    const previous = last()
    if (bullet || numbered) {
      const ordered = !bullet
      const item = parseInline((bullet ? bullet[1] : numbered?.[2]) ?? '')
      if (!gap && previous?.type === 'list' && previous.ordered === ordered) previous.items.push(item)
      else blocks.push({ type: 'list', ordered, start: numbered ? Number(numbered[1]) : 1, items: [item] })
    } else if (quote) {
      const content = parseInline(quote[1])
      if (!gap && previous?.type === 'quote') previous.lines.push(content)
      else blocks.push({ type: 'quote', lines: [content] })
    } else {
      const content = parseInline(line.trim())
      if (!gap && previous?.type === 'paragraph') previous.lines.push(content)
      else blocks.push({ type: 'paragraph', lines: [content] })
    }
    gap = false
  }
  return blocks
}
