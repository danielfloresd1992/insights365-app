import type { Dish, FullEstablishment } from '@/ajax/establishments.ajax'
import type { ShiftDocument } from '@/ajax/shiftReports.ajax'
import { imageUrl } from '@/libs/imageUrl'
import { clock, durationOf, list, longestFirst, orderedPages, periodOf, rec, secondsOf, spanSeconds, text, type Dict } from './reportPages'

/*  LAS HOJAS DEL INFORME, COMO LAS ARMA REPORTES365. Funciones puras, sin React.
 *
 *  El PDF del informe diario es una hoja apaisada de 1000×700 por cada pieza: portada, resumen, demoras, punto de
 *  venta, entregas, servicios, toques y una por novedad. Aquí se arma la MISMA lista de hojas, con sus títulos, sus
 *  tablas partidas igual (chunkArray) y sus fotos con su flecha, para que insights365 las enseñe como el PDF. Las reglas
 *  vienen de reportes365 (app/components/page/…, ver la nota de cada tipo); los textos de las hojas van en español,
 *  como en el PDF.
 *
 *  Tres cosas se corrigen a propósito respecto del PDF:
 *  - los tiempos guardados como texto JSON se leen (el PDF pone «...:...:...»), y una demora que cruza la medianoche
 *    no sale negativa;
 *  - la hoja de entrega lee bien «EntregaPLato» (el PDF busca «entregaPlato» y pone «...:...:...»);
 *  - en la reunión pre-shift la segunda fila se llama «Fin» (el PDF dice «Duración», pero guarda la hora de fin).
 */

export type SheetSection = 'cover' | 'summary' | 'firstAttention' | 'prep' | 'cleaning' | 'touches' | 'novelties'

// SECTION_ORDER = «el orden de las secciones en el índice»
export const SECTION_ORDER: SheetSection[] = ['cover', 'summary', 'firstAttention', 'prep', 'cleaning', 'touches', 'novelties']

// Arrow = «la flecha roja sobre una foto», como la guarda reportes365: desplazamiento y giro
export type Arrow = { x: number; y: number; rotate: number }
// SheetImage = «una foto de una hoja»: src null es «sin foto» (el PDF pone ahí una imagen de relleno)
export type SheetImage = { src: string | null; caption: string | null; arrow: Arrow | null }

// SummarySection = «el momento del servicio al que pertenece una fila del resumen»: con él la hoja las agrupa en
// tarjetas (propuesta B del lienzo «Resumen del reporte por turno», elegida por el usuario)
export type SummarySection = 'preshift' | 'tables' | 'firstAttention' | 'kitchen' | 'bar' | 'cleaning' | 'managers' | 'floor'
// SummaryLine = «una fila del resumen»: una cifra (row; delays = es un conteo de mesas con demora, que se marca si
// pasa de cero), un grupo con sus cifras (group: un gerente, la barra, los mesoneros, el pre-shift) o los gerentes
// que no tuvieron ningún toque (absent)
export type SummaryLine =
  | { kind: 'row'; section: SummarySection; label: string; value: string; delays?: boolean }
  | { kind: 'group'; section: SummarySection; title: string; items: { label: string; value: string }[] }
  | { kind: 'absent'; section: 'managers'; names: string[] }
export type DynamicNode = { key: string; value: string; children: { key: string; value: string }[] }

// MetricRow = «una categoría de plato en las métricas»: su tiempo promedio frente a su límite (excess = cuánto se pasó,
// null si no se pasó), procesos y demoras
export type MetricRow = { name: string; avg: string; limit: string | null; overLimit: boolean; excess: string | null; tickets: number; delays: number; share: number | null }
// MetricKpi = «una de las tres cifras de arriba de las métricas»; kind dice cuál es (y con él, su icono)
export type MetricKpi = { kind: 'processes' | 'preparation' | 'delivery'; label: string; value: string; warn: boolean }

export type Block =
  | { type: 'table'; header: string[]; rows: string[][] }
  | { type: 'text'; heading: string | null; line: string | null; tone: 'light' | 'dark' }
  // fit 'contain' = la foto entera (capturas de la tablet); 'cover' = llena el hueco (fotos de cámara)
  | { type: 'images'; images: SheetImage[]; width: string; height: number; fit?: 'cover' | 'contain' }
  | { type: 'box'; text: string; size: 'title' | 'line' }
  | { type: 'summary'; lines: SummaryLine[]; simplified: boolean }
  | { type: 'dynamic'; nodes: DynamicNode[]; fontSize: number }
  | { type: 'preShift'; images: SheetImage[]; start: string; end: string }
  | { type: 'metrics'; kpis: MetricKpi[]; rows: MetricRow[] }
  | { type: 'novelty'; images: SheetImage[]; title: string; meta: string | null; duration: string | null; note: string | null; side: boolean }

// CoverData = «lo que lleva la portada»: la fecha como la escribe el PDF (date, según americanDateFormatForCoverPage)
// y en palabras (when; null si no es una fecha), el turno en texto y cuál es, el local, su franquicia y la imagen de
// portada del local (config_report.urlImgFront)
export type CoverWhen = { weekday: string; weekdayShort: string; day: string; month: string; monthShort: string; year: string }
export type CoverData = { date: string; when: CoverWhen | null; shift: string; shiftKey: 'day' | 'night' | 'all'; name: string; franchise: string | null; image: string | null }

// coverWhenOf = 'AAAA-MM-DD' → «Viernes», «VIE», «27», «noviembre», «NOV», «2026» (en español, como el informe)
export function coverWhenOf(date: string, lang: 'es' | 'en' = 'es'): CoverWhen | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.test(date)) return null
  const at = new Date(`${date}T12:00:00Z`)
  if (Number.isNaN(at.getTime())) return null
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, { timeZone: 'UTC', ...options }).format(at).replace('.', '')
  const weekday = part({ weekday: 'long' })
  return {
    weekday: weekday.charAt(0).toUpperCase() + weekday.slice(1),
    weekdayShort: part({ weekday: 'short' }).toUpperCase(),
    day: String(at.getUTCDate()),
    month: part({ month: 'long' }),
    monthShort: part({ month: 'short' }).toUpperCase(),
    year: String(at.getUTCFullYear()),
  }
}

// Sheet = «una hoja»: title null la deja sin barra de título (como las novedades con noSubtitleInTheReport)
export type Sheet = { key: string; section: SheetSection; label: string; title: string | null; cover: CoverData | null; blocks: Block[] }

// SheetStyle = «los colores del informe del local» (config_report.style), con los de reportes365 por defecto
export type SheetStyle = { page: string; border: string; bg: string; gradient: string; frontText: string; boxBg: string; boxText: string; boxBorder: string }

export function sheetStyleOf(config: Dict): SheetStyle {
  const style = rec(config.style)
  const pick = (key: string, fallback: string) => text(style[key]) ?? fallback
  return {
    page: pick('pageColor', '#ffffff'),
    border: pick('borderColor', '#29c709'),
    bg: pick('bg', '#dddddd'),
    gradient: pick('colorGreadientLogo', '#000000'),
    frontText: pick('colorTextFront', '#ffffff'),
    boxBg: pick('bgTextBox', '#ffffff'),
    boxText: pick('colorTextBox', '#000000'),
    boxBorder: pick('colorBorderBox', '#000000'),
  }
}

// ── Lo que copia tal cual de reportes365 ──

// timePeriod = '00:05:00' → '5 minutos' / '5 minutes'
export function timePeriodEs(time: unknown, lang: 'es' | 'en' = 'es'): string {
  const parts = (typeof time === 'string' ? time : '00:00:00').split(':').map(Number)
  const [hours, minutes, seconds] = [parts[0] || 0, parts[1] || 0, parts[2] || 0]
  if (lang === 'en') {
    const hourPart = hours ? `${hours} ${hours === 1 ? 'hour' : 'hours'} and ` : ''
    return `${hourPart}${minutes ? `${minutes}` : ''}${seconds ? `:${seconds}` : ''} minutes`
  }
  return `${hours ? `${hours} hora y ` : ''}${minutes ? `${minutes}` : ''}${seconds ? `:${seconds}` : ''} minutos`
}

// americanDateFormat = 'AAAA-MM-DD' → 'DD-MM-AAAA' (o 'MM-DD-AAAA' si el local lo pide); otra cosa, 'N/A'
export function americanDateFormat(date: string, american: boolean): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.test(date)) return 'N/A'
  const [year, month, day] = date.split('-')
  return american ? `${month}-${day}-${year}` : `${day}-${month}-${year}`
}

// shiftToEs = 'day' → 'diurno', 'night' → 'nocturno', 'all' → 'diario'
export const shiftToEs = (shift: string) => (shift === 'day' ? 'diurno' : shift === 'night' ? 'nocturno' : shift === 'all' ? 'diario' : shift)

// chunkArray = el reparto en hojas de reportes365 (app/lib/dataParser/arr.js): hasta 15 filas, una hoja; si no, de a
// `size`, y si la última queda con menos de 5, sus filas se corren hacia las primeras
export function chunkArray<T>(rows: T[], size: number): T[][] {
  if (rows.length <= 15) return [rows]
  const chunks: T[][] = []
  for (let index = 0; index < rows.length; index += size) chunks.push(rows.slice(index, index + size))
  const last = chunks[chunks.length - 1]
  if (last.length > 0 && last.length < 5) {
    const rest = chunks.pop() as T[]
    const shift = rest.length
    if (chunks.length > 1) {
      for (let target = chunks.length - 2; target >= 0; target--) chunks[target].push(...chunks[target + 1].splice(0, shift))
    }
    chunks[chunks.length - 1].push(...rest)
  }
  return chunks
}

// chunkArr = de a `size`, sin más
export function chunkArr<T>(rows: T[], size = 4): T[][] {
  const chunks: T[][] = []
  for (let index = 0; index < rows.length; index += size) chunks.push(rows.slice(index, index + size))
  return chunks
}

// ── Piezas ──

const arrowOf = (value: unknown): Arrow | null => {
  const data = rec(value)
  const position = rec(data.position)
  const x = Number(position.x), y = Number(position.y), rotate = Number(data.rotate)
  return Object.keys(data).length === 0 ? null : { x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0, rotate: Number.isFinite(rotate) ? rotate : 0 }
}
// DEFAULT_ARROW = «la flecha que el PDF pinta aunque nadie la haya movido»
const DEFAULT_ARROW: Arrow = { x: 0, y: 0, rotate: 0 }

const image = (url: unknown, caption: string | null, arrow: Arrow | null): SheetImage => ({ src: imageUrl(text(url)), caption, arrow })
const urlOf = (row: unknown, index: number) => {
  const entry = list(rec(row).imageUrl).map(rec).find((item, position) => (typeof item.index === 'number' ? item.index : position) === index)
  return entry ? entry.url : undefined
}
const show = (value: unknown) => text(value) ?? ''
const tableOf = (row: unknown) => show(rec(row).table)
const durationText = (row: unknown) => durationOf(row) ?? '...:...:...'
const lineOf = (row: unknown, withTable = true, lang: 'es' | 'en' = 'es') => {
  const { init, end } = periodOf(row)
  if (lang === 'en') {
    return `${withTable ? `Table ${tableOf(row)} ` : ''}(From: ${init ?? '...'} - To: ${end ?? '...'}) Duration: ${durationText(row)}`
  }
  return `${withTable ? `Mesa ${tableOf(row)} ` : ''}(Desde: ${init ?? '...'} - Hasta: ${end ?? '...'}) Duración: ${durationText(row)}`
}
const timeRow = (row: unknown, withTable = true) => {
  const { init, end } = periodOf(row)
  return [...(withTable ? [tableOf(row)] : []), init ?? '', end ?? '', durationText(row)]
}
// hasPeriod = «la fila tiene un tiempo de verdad»: las filas vacías de la plantilla (00:00:00 a 00:00:00) no cuentan
const hasPeriod = (row: unknown) => {
  const { init, end } = periodOf(row)
  return Boolean((init && init !== '00:00:00') || (end && end !== '00:00:00') || (secondsOf(durationOf(row)) ?? 0) > 0)
}

// cleanLimit = «un límite de la configuración, o null si no hay» ('00:00:00' cuenta como sin configurar)
const cleanLimit = (value: unknown): string | null => {
  const seconds = secondsOf(value)
  return seconds ? String(value) : null
}

// imageSize = «el alto de las fotos bajo una tabla», como reportes365: una 330, dos 300, tres 250
const sizeFor = (count: number) => (count <= 1 ? { width: '100%', height: 330 } : count === 2 ? { width: '48%', height: 300 } : { width: '31.5%', height: 250 })

// ── Cada tipo de página ──

function coverSheets(document: ShiftDocument, establishment: FullEstablishment, config: Dict, lang: 'es' | 'en' = 'es'): Sheet[] {
  return [{
    key: 'portada', section: 'cover', label: lang === 'en' ? 'Cover' : 'Portada', title: null, blocks: [],
    cover: {
      date: americanDateFormat(document.date, Boolean(config.americanDateFormatForCoverPage)),
      when: coverWhenOf(document.date, lang),
      shift: shiftToEs(document.shift),
      shiftKey: document.shift === 'day' || document.shift === 'night' ? document.shift : 'all',
      name: document.establishmentName ?? establishment.name,
      franchise: establishment.franchiseName ?? null,
      image: imageUrl(text(config.urlImgFront)),
    },
  }]
}

function summarySheets(page: Dict | unknown[], key: string, config: Dict, lang: 'es' | 'en' = 'es'): Sheet[] {
  const isEn = lang === 'en'
  const summaryLabel = isEn ? 'Report summary' : 'Resumen del reporte'

  if (Array.isArray(page)) {
    // El cuadro adaptativo: una hoja por cada página de tabla del árbol (las simples no se pintan)
    return page.map(rec).filter(tree => tree.content === 'tableMultiplekey').map((tree, index) => ({
      key: `${key}-${index}`, section: 'summary' as const, label: summaryLabel, title: show(tree.titlePage), cover: null,
      blocks: [{
        type: 'dynamic' as const,
        fontSize: Number(tree.sizeFont) || 14,
        nodes: Object.values(rec(tree.value)).map(rec).map(node => ({
          key: show(node.key),
          value: node.type === 'node' ? '' : valueOf(node),
          children: node.type === 'node' ? Object.values(rec(node.value)).map(rec).map(child => ({ key: show(child.key), value: valueOf(child) })) : [],
        })),
      }],
    }))
  }

  const data = page
  const simplified = config.typePageSumary === 'simplified'
  const withPreShift = !data.hiddenPreShift && Boolean(config.requirePageMeetingPreShift)
  const preshift = rec(rec(data.preshift).result)
  const bar = rec(data.totalOfOccupiedTablesBar)
  const barResult = rec(bar.result)
  const lines: SummaryLine[] = []
  const row = (section: SummarySection, label: string, value: unknown, delays = false) => lines.push({ kind: 'row', section, label, value: show(value), delays })

  if (!simplified && withPreShift) {
    lines.push({
      kind: 'group',
      section: 'preshift',
      title: isEn ? 'Pre-Shift Meeting' : 'Reunión Pre-Shift',
      items: [
        { label: isEn ? 'Start' : 'Inicio', value: show(rec(preshift.firt).value) },
        { label: isEn ? 'End' : 'Fin', value: show(rec(preshift.second).value) },
      ],
    })
  }
  row('tables', isEn ? 'Total evaluated table rotations' : 'Total de rotaciones de mesas evaluadas', text(data.totalOfOccupiedTables) ?? 'N/A')
  if (!simplified) {
    row('firstAttention', isEn ? 'Average wait for first attention' : 'Promedio de espera para primera atención', data.averageTimeToFirstResponse)
    row(
      'firstAttention',
      isEn
        ? `Tables delayed over ${config.time1Attention ? timePeriodEs(config.time1Attention, 'en') : 'unconfigured'} for first attention`
        : `Mesas con demora superior a ${config.time1Attention ? timePeriodEs(config.time1Attention, 'es') : 'sin configurar'} en ser atendidas`,
      data.totalCountFirstResponse,
      true,
    )
  }
  row(
    'kitchen',
    isEn ? 'Average time to receive main course after order' : 'Promedio para recibir plato fuerte una vez tomada la orden',
    data.averageTimeToReceiveTheMainCourse,
  )
  if (!simplified && config.requireBarTable) {
    lines.push({
      kind: 'group',
      section: 'bar',
      title: isEn ? 'Bar Area Rotations' : text(bar.title) ?? 'Rotaciones en el Área de Barra',
      items: ['firt', 'second', 'addRow'].map(name => ({ label: show(rec(barResult[name]).key), value: show(rec(barResult[name]).value) })),
    })
  }
  if (!simplified) {
    const withoutTouches: string[] = []
    for (const item of list(data.touch).map(rec)) {
      const result = rec(item.result)
      const managerName = show(item.name)
      const title = isEn
        ? managerName
          ? `Touches by ${managerName}`
          : text(item.title) ?? 'Manager touches'
        : text(item.title) ?? `Toques de ${managerName}`
      const values = config.typeOfManagerToTableApproachEvaluation === 'single' ? [result.total] : [rec(result.firt).value, rec(result.second).value]
      if (values.every(value => { const shown = text(value); return shown === null || shown === 'N/A' })) {
        withoutTouches.push(managerName || title)
        continue
      }
      if (config.typeOfManagerToTableApproachEvaluation === 'single') {
        lines.push({ kind: 'group', section: 'managers', title, items: [{ label: isEn ? 'Total count' : 'Cantidad total', value: show(result.total) }] })
      } else {
        lines.push({
          kind: 'group',
          section: 'managers',
          title,
          items: [
            { label: isEn ? 'First touches' : 'Primeros toques', value: show(rec(result.firt).value) },
            { label: isEn ? 'Other touches' : 'Otros toques', value: show(rec(result.second).value) },
          ],
        })
      }
    }
    if (withoutTouches.length > 0) lines.push({ kind: 'absent', section: 'managers', names: withoutTouches })
    const waiters = rec(data.waitersApproachTheTable)
    if (Object.keys(waiters).length > 0) {
      const result = rec(waiters.result)
      lines.push({
        kind: 'group',
        section: 'floor',
        title: isEn ? 'Waiter table touch averages' : text(waiters.title) ?? 'Promedios de toque de mesa por los mesoneros',
        items: [
          { label: isEn ? 'Count' : 'Cantidad', value: show(rec(result.firt).value) },
          { label: isEn ? 'Time' : 'Tiempo', value: show(rec(result.second).value) },
        ],
      })
    }
  }
  row(
    'cleaning',
    isEn
      ? `Tables delayed over ${config.timeDelayClean ? timePeriodEs(config.timeDelayClean, 'en') : 'unconfigured'} for cleaning`
      : `Mesas con demora superior a ${config.timeDelayClean ? timePeriodEs(config.timeDelayClean, 'es') : 'Sin configurar'} en ser limpiada`,
    data.totalCountClearTable,
    true,
  )
  row(
    'cleaning',
    isEn ? 'Average table cleaning time after departure' : 'Promedio de tiempo para limpiar mesas después de ser desocupadas',
    data.averageTimeToCleartTable,
  )
  row('floor', isEn ? 'Phone usage' : 'Uso de celular', data.usePhone)

  const sheets: Sheet[] = [{ key, section: 'summary', label: summaryLabel, title: summaryLabel, cover: null, blocks: [{ type: 'summary', lines, simplified }] }]
  if (withPreShift) {
    sheets.push({
      key: `${key}-preshift`, section: 'summary', label: isEn ? 'Pre-shift meeting' : 'Reunión pre-shift', title: '', cover: null,
      blocks: [{ type: 'preShift', start: show(rec(preshift.firt).value), end: show(rec(preshift.second).value), images: [image(rec(preshift.firt).image, null, null), image(rec(preshift.second).image, null, null)] }],
    })
  }
  const barRows = list(bar.bodyForTable).filter(Array.isArray).map(item => (item as unknown[]).map(show))
  if (Number(rec(barResult.firt).value) > 0 && barRows.length > 0) {
    const sorted = [...barRows].sort((a, b) => (a[1] ?? '').localeCompare(b[1] ?? ''))
    const barTitle = isEn ? 'Bar rotations' : 'Rotaciones en barra'
    const barHead = isEn
      ? ['Table', 'Occupied', 'Attention', 'Wait', 'Order', 'Delivery', 'Total delay']
      : ['Mesa', 'Ocupada', 'Atencion', 'Espera', 'Orden', 'Entrega', 'Demora total']
    chunkArray(sorted, 10).forEach((chunk, index) => sheets.push({
      key: `${key}-barra-${index}`, section: 'summary', label: barTitle, title: barTitle, cover: null,
      blocks: [{
        type: 'table', header: barHead,
        rows: chunk.map(item => [item[0], item[1], item[2], clock(spanSeconds(item[1], item[2])) ?? 'N/A', item[4], item[5], clock(spanSeconds(item[4], item[5])) ?? 'N/A']),
      }],
    }))
  }
  return sheets
}

function valueOf(node: Dict): string {
  if (node.disabled) return 'N/A'
  if (node.type === 'checkbox') return node.value ? '✓' : '✗'
  if (node.type === '%') return `${show(node.value)}%`
  return show(node.value)
}

// delay1ra y delayClear (compound_pages/delay_clear): la tabla de 10 en 10 y la mesa que más tardó con sus dos fotos
function delaySheets(data: Dict, key: string, kind: 'firstAttention' | 'cleaning', config: Dict, lang: 'es' | 'en' = 'es'): Sheet[] {
  const rows = longestFirst(list(data.body).filter(hasPeriod))
  if (rows.length === 0) return []
  const isEn = lang === 'en'
  const first = kind === 'firstAttention'
  const label = first ? (isEn ? 'First attention' : 'Primera atención') : isEn ? 'Cleaning' : 'Limpieza'
  const limit = timePeriodEs(first ? config.time1Attention : config.timeDelayClean ?? '00:00:00', lang)
  const plural = isEn
    ? first
      ? `Tables delayed over ${limit} for first attention`
      : `Tables delayed over ${limit} for cleaning`
    : text(data.namePageTable) ?? (first ? `Mesas con demoras superior a ${limit} en ser atendidas` : `Mesas con demoras superior ${limit} en ser limpiadas`)
  const singular = isEn
    ? first
      ? `Table delayed over ${limit} for first attention`
      : `Table delayed over ${limit} for cleaning`
    : first
      ? `Mesa con demoras superior a ${limit} en ser atendida`
      : `Mesa con demoras superior a ${limit} en ser limpiada`
  const longest = isEn
    ? first
      ? 'Table with longest first attention delay'
      : 'Table with longest cleaning delay'
    : first
      ? 'Mesa con mayor demora en ser atendida'
      : 'Mesa con mayor demora en ser limpiada'
  const captions = isEn
    ? first
      ? ['Seated', 'First attention']
      : ['Departed', 'Cleaning']
    : first
      ? ['Ocupa', 'Primera atención']
      : ['Desocupa', 'Limpieza']
  const arrows = list(data.coordinates)
  const header = list(data.header).map(show)
  const head = isEn
    ? first
      ? ['Tables', 'Seated', 'First attention', 'Total']
      : ['Tables', 'Departed', 'Cleaning', 'Total']
    : header.length === 4
      ? header
      : first
        ? ['Mesas', 'Ocupa', 'Primera atención', 'Total']
        : ['Mesas', 'Desocupa', 'Limpieza', 'Total']
  const photos = (height: number): Block => ({
    type: 'images', width: '48%', height,
    images: [0, 1].map(index => image(urlOf(rows[0], index), captions[index], arrowOf(arrows[index]) ?? DEFAULT_ARROW)),
  })

  if (rows.length === 1) {
    return [{ key, section: kind, label, title: '', cover: null, blocks: [{ type: 'text', heading: singular, line: lineOf(rows[0], true, lang), tone: 'dark' }, photos(300)] }]
  }
  const sheets: Sheet[] = chunkArray(rows, 10).map((chunk, index) => ({
    key: `${key}-${index}`, section: kind, label, title: plural, cover: null,
    blocks: [
      { type: 'table' as const, header: head, rows: chunk.map(row => timeRow(row)) },
      ...(rows.length < 4 ? [{ type: 'text' as const, heading: longest, line: lineOf(rows[0], true, lang), tone: 'light' as const }, photos(200)] : []),
    ],
  }))
  if (rows.length > 3) {
    sheets.push({ key: `${key}-mayor`, section: kind, label, title: '', cover: null, blocks: [{ type: 'text', heading: longest, line: lineOf(rows[0], true, lang), tone: 'dark' }, photos(300)] })
  }
  return sheets
}

// delayToastPostAndServise (compoudPageDelayToastPosAndServices): métricas, punto de venta por categoría, órdenes sin
// comandar, entregas (una hoja cada una) y servicios
function prepSheets(data: Dict, key: string, config: Dict, dishes: Dish[], night: boolean, lang: 'es' | 'en' = 'es'): Sheet[] {
  const isEn = lang === 'en'
  const legacy = rec(data.body)
  const isLegacy = Object.keys(legacy).length > 0
  const toast = isLegacy
    ? Object.entries(legacy).filter(([name]) => name !== 'delayDeliveryDishWhenItIsReadyInKitchen').flatMap(([name, value]) => list(rec(value).delay).map(row => ({ ...rec(row), nameDish: rec(row).nameDish ?? name })))
    : list(rec(data.delayToastPost).delay).map(rec)
  const delivery = (isLegacy ? list(rec(legacy.delayDeliveryDishWhenItIsReadyInKitchen).delay) : list(rec(data.delayDeliveryDishWhenItIsReadyInKitchen).delay)).map(rec)
  const services = list(rec(data.delayServices).delay).map(rec)
  const metrics = rec(rec(data.delayToastPost).categoryMetrics)
  const isError = (row: Dict) => text(rec(row.menuRef).es) === 'Error en comanda'
  const category = (row: Dict) => text(row.nameDish) ?? (isEn ? 'dish' : 'plato')
  const names = [...new Set([...dishes.map(dish => dish.nameDishe), ...toast.map(category), ...services.map(category)])]
  const sheets: Sheet[] = []

  if (config.propMetricTableInToastPos && (Object.keys(metrics).length > 0 || isLegacy)) {
    const metricOf = (name: string) => rec(isLegacy ? legacy[name] : metrics[name])
    const tickets = (name: string) => Number(isLegacy ? metricOf(name).totalProcess : metricOf(name).totalTickets) || 0
    const average = (name: string) => show(isLegacy ? metricOf(name).average : metricOf(name).avgPreparation)
    const delaysOf = (name: string) => toast.filter(row => category(row) === name).length
    const listed = dishes.length > 0 ? dishes.map(dish => dish.nameDishe) : names
    const total = listed.filter(name => name.trim().toLowerCase() !== 'take out').reduce((sum, name) => sum + tickets(name), 0)
    const limitOf = (name: string) => {
      const dish = dishes.find(item => item.nameDishe === name)
      return cleanLimit(night ? dish?.timeLimit?.night ?? dish?.timeLimit?.day : dish?.timeLimit?.day)
    }
    const metricsTitle = isEn ? 'General metrics summary' : 'Resumen general de métricas'
    sheets.push({
      key: `${key}-metricas`, section: 'prep', label: metricsTitle, title: metricsTitle, cover: null,
      blocks: [{
        type: 'metrics',
        kpis: [
          { kind: 'processes', label: isEn ? 'Evaluated processes' : 'Procesos evaluados', value: String(total), warn: false },
          { kind: 'preparation', label: isEn ? 'Preparation delays' : 'Demoras en preparación', value: String(toast.length), warn: toast.length > 0 },
          { kind: 'delivery', label: isEn ? 'Dish delivery delays' : 'Demoras en entrega de plato', value: String(delivery.length), warn: delivery.length > 0 },
        ],
        rows: listed.map(name => {
          const limit = limitOf(name)
          const avg = average(name)
          const ticketsOf = tickets(name)
          const delays = delaysOf(name)
          const over = limit !== null && (secondsOf(avg) ?? 0) > (secondsOf(limit) ?? Infinity)
          return {
            name, avg, limit, tickets: ticketsOf, delays,
            overLimit: over,
            excess: over ? clock((secondsOf(avg) ?? 0) - (secondsOf(limit) ?? 0)) : null,
            share: ticketsOf > 0 ? Math.min(1, delays / ticketsOf) : null,
          }
        }),
      }],
    })
  }

  const header = list(rec(data.delayToastPost).header).map(show)
  const posHead = isEn
    ? ['Tables', 'Order taken', 'Ready on tablet', 'Total time']
    : header.length === 4
      ? header
      : list(data.header).length === 4
        ? list(data.header).map(show)
        : ['Mesas', 'Toma de orden', 'Listo en tablet', 'Tiempo total']
  for (const name of names) {
    const rows = longestFirst(toast.filter(row => category(row) === name && !isError(row)))
    const title = isEn ? `Preparation delay for ${name}` : `Demora en preparación de ${name}`
    const shared = (row: Dict) => image(row.imageToShare, `${isEn ? 'Table' : 'Mesa'} ${tableOf(row)} · ${durationText(row)}`, null)
    chunkArray(rows, 10).forEach((chunk, index) => {
      if (chunk.length === 0) return
      const size = sizeFor(chunk.length)
      sheets.push({
        key: `${key}-pos-${name}-${index}`, section: 'prep', label: title, title, cover: null,
        blocks: [
          { type: 'table', header: posHead, rows: chunk.map(row => timeRow(row)) },
          ...(chunk.length <= 3 ? [{ type: 'images' as const, images: chunk.map(shared), width: size.width, height: size.height, fit: 'contain' as const }] : []),
        ],
      })
    })
    if (rows.length > 3) {
      chunkArr(rows, 4).forEach((chunk, index) => sheets.push({
        key: `${key}-pos-fotos-${name}-${index}`, section: 'prep', label: title, title, cover: null,
        blocks: [{ type: 'images', images: chunk.map(shared), width: '48%', height: 240, fit: 'contain' }],
      }))
    }
    const errors = toast.filter(row => category(row) === name && isError(row))
    const errTitle = isEn ? `Unordered ticket preparation - ${name}` : `Preparación de orden sin comandar - ${name}`
    chunkArr(errors, 2).forEach((chunk, index) => sheets.push({
      key: `${key}-comanda-${name}-${index}`, section: 'prep', label: errTitle, title: errTitle, cover: null,
      blocks: [{ type: 'images', images: chunk.map(row => image(row.imageToShare, tableOf(row) ? `${isEn ? 'Table' : 'Mesa'} ${tableOf(row)}` : null, null)), width: chunk.length === 1 ? '100%' : '48%', height: chunk.length === 1 ? 420 : 400, fit: 'contain' }],
    }))
  }

  delivery.forEach((row, index) => {
    const period = rec(row.timePeriod)
    const duration = text(period.timeTotal) ?? clock(spanSeconds(text(period.listoCocina), text(period.EntregaPLato ?? period.entregaPlato))) ?? durationText(row)
    sheets.push({
      key: `${key}-entrega-${index}`, section: 'prep', label: isEn ? 'Delivery delay' : 'Demora en entrega', title: '', cover: null,
      blocks: [
        {
          type: 'box',
          text: isEn
            ? `Delivery delay for ${text(row.nameDish) ?? 'dish'} - table: ${tableOf(row)}`
            : `Demora en entrega de ${text(row.nameDish) ?? 'plato'} - mesa: ${tableOf(row)}`,
          size: 'title',
        },
        { type: 'images', width: '48%', height: 200, images: list(row.imageUrl).map(rec).map(item => image(item.url, text(item.caption), arrowOf(item.coordinates))) },
        { type: 'box', text: `${isEn ? 'Duration' : 'Duración'}: ${duration}`, size: 'line' },
      ],
    })
  })

  for (const name of names) {
    const rows = longestFirst(services.filter(row => category(row) === name))
    if (rows.length === 0) continue
    const dish = dishes.find(item => item.nameDishe === name)
    const withTable = dish?.requiresTableNumber !== false
    const limit = timePeriodEs((night ? dish?.timeLimit?.night ?? dish?.timeLimit?.day : dish?.timeLimit?.day) ?? '00:00:00', lang)
    const titleForTable = isEn
      ? withTable
        ? `${rows.length > 1 ? 'Tables' : 'Table'} delayed over ${limit} to receive ${name} service`
        : `Delay over ${limit} to receive ${name} service`
      : withTable
        ? `${rows.length > 1 ? 'Mesas' : 'Mesa'} con demora superior a ${limit} para recibir servicio de ${name}`
        : `Demora superior a ${limit} para recibir servicio de ${name}`
    const titleHead = isEn
      ? withTable
        ? `Table with longest delay receiving ${name} service`
        : `Longest delay receiving ${name} service`
      : withTable
        ? `Mesa con mayor demora en recibir servicio de ${name}`
        : `Demora con mayor tiempo en recibir servicio de ${name}`
    const titleLine = lineOf(rows[0], withTable, lang)
    const arrows = list(rows[0].coordinates)
    const photos = (height: number): Block => ({
      type: 'images',
      width: '48%',
      height,
      images: [
        image(urlOf(rows[0], 0), isEn ? 'Order taken' : 'Toma de orden', arrowOf(arrows[0]) ?? DEFAULT_ARROW),
        image(urlOf(rows[0], 1), isEn ? `Delivery of ${name}` : `Entrega de ${name}`, arrowOf(arrows[1]) ?? DEFAULT_ARROW),
      ],
    })
    const svcLabel = isEn ? `${name} service` : `Servicio de ${name}`
    chunkArray(rows, 10).forEach((chunk, index) => {
      if (chunk.length < 2) return
      sheets.push({
        key: `${key}-servicio-${name}-${index}`, section: 'prep', label: svcLabel, title: titleForTable, cover: null,
        blocks: [
          {
            type: 'table',
            header: isEn
              ? [...(withTable ? ['Tables'] : []), 'Order taken', 'Service delivery', 'Delay']
              : [...(withTable ? ['Mesas'] : []), 'Toma de orden', 'Entrega de servicio', 'Demora'],
            rows: chunk.map(row => timeRow(row, withTable)),
          },
          ...(chunk.length < 4 ? [{ type: 'text' as const, heading: titleHead, line: titleLine, tone: 'light' as const }, photos(170)] : []),
        ],
      })
    })
    if (rows.length > 3 || rows.length === 1) {
      sheets.push({
        key: `${key}-servicio-${name}-mayor`, section: 'prep', label: svcLabel, title: '', cover: null,
        blocks: [{ type: 'text', heading: rows.length === 1 ? titleForTable : titleHead, line: titleLine, tone: 'dark' }, photos(300)],
      })
    }
  }
  return sheets
}

// touchPageData (CompoundPageTouch): toda la tabla en una hoja y, si hay más de 3 filas, otra de 4 fotos
function touchSheets(data: Dict, key: string, lang: 'es' | 'en' = 'es'): Sheet[] {
  const isEn = lang === 'en'
  const rows = list(data.body).filter(hasPeriod)
  const urls = list(data.img)
  const arrows = list(data.coordinates)
  if (rows.length === 0 && urls.length === 0) return []
  const rawTitle = text(data.namePageTable)
  const title = isEn
    ? rawTitle?.replace(/^Algunos toques de\b/i, 'Selected touches by').replace(/^Toques de\b/i, 'Touches by') ?? (rows.length < 11 ? 'Touches by' : 'Selected touches by')
    : rawTitle ?? (rows.length < 11 ? 'Toques de' : 'Algunos toques de')
  const header = list(data.header).map(show)
  const touchHead = isEn
    ? ['Tables', 'Started', 'Ended', 'Duration']
    : header.length === 4
      ? header
      : ['Mesas', 'Inició', 'Finalizó', 'Duración']
  const size = sizeFor(rows.length)
  const touchLabel = isEn ? 'Touches' : 'Toques'
  const sheets: Sheet[] = [{
    key, section: 'touches', label: touchLabel, title, cover: null,
    blocks: [
      { type: 'table', header: touchHead, rows: rows.map(row => timeRow(row)) },
      ...(rows.length <= 3 && rows.length > 0 ? [{ type: 'images' as const, width: size.width, height: size.height, images: rows.map((_row, index) => image(urls[index], null, arrowOf(arrows[index]) ?? DEFAULT_ARROW)) }] : []),
    ],
  }]
  if (rows.length > 3) {
    const rawImgTitle = text(data.namePageImg)
    const imgTitle = isEn
      ? rawImgTitle?.replace(/^Toques de\b/i, 'Touches by') ?? 'Touches by'
      : rawImgTitle ?? 'Toques de'
    sheets.push({
      key: `${key}-fotos`, section: 'touches', label: touchLabel, title: imgTitle, cover: null,
      blocks: [{ type: 'images', width: '48%', height: 230, images: [0, 1, 2, 3].map(index => image(urls[index], null, arrowOf(arrows[index]) ?? DEFAULT_ARROW)) }],
    })
  }
  return sheets
}

// blocked&novelty (compoundPageNovelty): aprovecha menuRef.en, titleForDocumentReport.en y photos.caption[].en de la API
function noveltySheets(data: Dict, key: string, lang: 'es' | 'en' = 'es'): Sheet[] {
  const isEn = lang === 'en'
  const menu = rec(data.menuRef)
  const reportTitle = rec(menu.titleForDocumentReport)
  const slots = list(rec(menu.photos).caption).map(item => {
    const cap = rec(item)
    return isEn ? text(cap.en) ?? text(cap.es) : text(cap.es) ?? text(cap.en)
  })
  const name = isEn
    ? text(reportTitle.en) ?? text(menu.en) ?? text(menu.es) ?? 'Novelty'
    : text(reportTitle.es) ?? text(menu.es) ?? text(menu.en) ?? 'Novedad'
  return list(data.body).map(rec).map((row, index) => {
    const arrows = list(row.coordinates)
    const count = Math.max(slots.length, list(row.imageUrl).length)
    const images = Array.from({ length: count }, (_unused, slot) => slot)
      .filter(slot => !(row.jarvisNewsHydration === true && urlOf(row, slot) === undefined))
      .map(slot => {
        const entry = list(row.imageUrl).map(rec).find((item, position) => (typeof item.index === 'number' ? item.index : position) === slot)
        // En inglés prioriza el caption traducido de menuRef.photos.caption[slot].en sobre el texto en español guardado
        const caption =
          slots.length > 1 && !menu.noSubtitleInTheReport
            ? isEn
              ? slots[slot] ?? text(entry?.caption) ?? null
              : text(entry?.caption) ?? slots[slot] ?? null
            : null
        return image(entry?.url, caption, arrowOf(arrows[slot]) ?? DEFAULT_ARROW)
      })
    const period = periodOf(row)
    const duration = menu.time ? text(row.timeTotal) ?? (period.init || period.end ? durationText(row) : '00:00:00') : null
    const note = menu.descriptionNoteForReportDocument && !row.hiddenDescription ? text(row.description) ?? (isEn ? 'Note:' : 'Nota:') : null
    const meta = period.init && period.end && period.init !== period.end ? `${period.init} → ${period.end}` : period.init ?? period.end ?? null
    // Si la fila trae título en español idéntico al nombre del menú en español, en inglés mostramos `menu.en`
    const rawRowTitle = show(row.title)
    const esMenuName = text(menu.es)
    const enMenuName = text(menu.en)
    const displayTitle =
      isEn && esMenuName && enMenuName && rawRowTitle
        ? rawRowTitle
            .replace(esMenuName, enMenuName)
            .replace(/\bMesa:\s*/i, 'Table: ')
        : rawRowTitle
    return {
      key: `${key}-${index}`, section: 'novelties' as const, label: name, title: menu.noSubtitleInTheReport ? null : name, cover: null,
      blocks: [
        {
          type: 'novelty' as const,
          images,
          title: displayTitle,
          meta,
          duration: duration ? `${isEn ? 'Duration' : 'Duración'}: ${duration}` : null,
          note,
          side: slots.length === 2,
        },
      ],
    }
  })
}

// buildSheets = «todas las hojas del informe, en su orden»
export function buildSheets(document: ShiftDocument, establishment: FullEstablishment, lang: 'es' | 'en' = 'es'): Sheet[] {
  const config = rec(establishment.config_report)
  const sheets: Sheet[] = []
  for (const page of orderedPages(document.pages)) {
    const key = page._id || page.type
    const data = Array.isArray(page.data) ? page.data : rec(page.data)
    if (page.type === 'front') sheets.push(...coverSheets(document, establishment, config, lang))
    else if (page.type === 'summary') sheets.push(...summarySheets(data, key, config, lang))
    else if (page.type === 'delay1ra') sheets.push(...delaySheets(rec(data), key, 'firstAttention', config, lang))
    else if (page.type === 'delayClear') sheets.push(...delaySheets(rec(data), key, 'cleaning', config, lang))
    else if (page.type === 'delayToastPostAndServise') sheets.push(...prepSheets(rec(data), key, config, establishment.dishes, document.shift === 'night', lang))
    else if (page.type === 'touchPageData') sheets.push(...touchSheets(rec(data), key, lang))
    else if (page.type === 'blocked&novelty') sheets.push(...noveltySheets(rec(data), key, lang))
  }
  // Sin página de portada (un informe a medias), igual se abre con la portada: es lo primero del PDF
  if (!sheets.some(sheet => sheet.section === 'cover') && document.pages.length > 0) sheets.unshift(...coverSheets(document, establishment, config, lang))
  // Un hueco de fotos sin ninguna foto no dice nada (el PDF imprime ahí una imagen de relleno): se quita, y la hoja que
  // se queda sin nada (la de fotos de los toques, cuando no se subió ninguna), también
  return sheets
    .map(sheet => ({ ...sheet, blocks: sheet.blocks.filter(block => !(block.type === 'images' && block.images.every(item => !item.src))) }))
    .filter(sheet => sheet.cover !== null || sheet.blocks.length > 0)
}

// photosOfSheet = «las fotos de una hoja», para abrirlas en el visor
export function photosOfSheet(sheet: Sheet): { src: string; caption: string | null }[] {
  return sheet.blocks.flatMap(block => ('images' in block ? block.images : []))
    .filter((item): item is SheetImage & { src: string } => Boolean(item.src))
    .map(item => ({ src: item.src, caption: item.caption }))
}
