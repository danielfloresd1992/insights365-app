import type { FloorPlan } from '@/ajax/tables.ajax'

/*  GEOMETRÍA Y AUTO-ACOMODO DEL CROQUIS EN PANTALLAS VERTICALES
 *
 *  Extraído de FloorPlanStage.tsx de insights365.
 *  Calcula las placas de cada zona, gira el croquis 90° si así crece al menos un 15 % (TURN_GAIN) y, en pantallas
 *  verticales (autoLayout), prueba repartir las zonas en filas para que las mesas salgan lo más grandes posible sin
 *  deformarse ni pisar etiquetas.
 */

const PLATE_PAD = 14
const LABEL_ROOM = 44
const TURN_GAIN = 1.05
const PACK_GAIN = 1.1
const PACK_KEEP = 0.85
const ZONE_GAP = 24
const LABEL_CHAR = 21
const PACK_STEPS = 24

export type Plate = { id: string; label: string; x0: number; y0: number; x1: number; y1: number }
export type PlanBounds = { x0: number; y0: number; x1: number; y1: number }
export type PlanLayout = { plan: FloorPlan; plates: Plate[]; bounds: PlanBounds; width: number; height: number }

type ZoneBlock = { pieces: FloorPlan['piezas']; x0: number; y0: number; w: number; h: number }

export function layoutOf(plan: FloorPlan): PlanLayout {
  const plates = plan.zonas
    .map(zona => {
      const pieces = plan.piezas.filter(piece => piece.zona === zona.id)
      if (!pieces.length) return null
      const x0 = Math.min(...pieces.map(piece => piece.x)) - PLATE_PAD
      const y0 = Math.min(...pieces.map(piece => piece.y)) - PLATE_PAD
      const x1 = Math.max(...pieces.map(piece => piece.x + piece.w)) + PLATE_PAD
      const y1 = Math.max(...pieces.map(piece => piece.y + piece.h)) + PLATE_PAD
      return { id: zona.id, label: zona.label, x0, y0, x1, y1 }
    })
    .filter((plate): plate is Plate => plate !== null)

  const all = [
    ...plates.map(plate => ({ x0: plate.x0, y0: plate.y0 - LABEL_ROOM, x1: plate.x1, y1: plate.y1 })),
    ...plan.piezas.map(piece => ({ x0: piece.x, y0: piece.y, x1: piece.x + piece.w, y1: piece.y + piece.h })),
  ]
  const bounds: PlanBounds = all.length
    ? {
        x0: Math.min(...all.map(box => box.x0)),
        y0: Math.min(...all.map(box => box.y0)),
        x1: Math.max(...all.map(box => box.x1)),
        y1: Math.max(...all.map(box => box.y1)),
      }
    : { x0: 0, y0: 0, x1: plan.board.w, y1: plan.board.h }

  return { plan, plates, bounds, width: bounds.x1 - bounds.x0 + 16, height: bounds.y1 - bounds.y0 + 16 }
}

export function turnPlan(plan: FloorPlan): FloorPlan {
  return {
    ...plan,
    board: { ...plan.board, w: plan.board.h, h: plan.board.w },
    piezas: plan.piezas.map(piece => ({
      ...piece,
      x: plan.board.h - (piece.y + piece.h),
      y: piece.x,
      w: piece.h,
      h: piece.w,
    })),
  }
}

function zoneBlocks(plan: FloorPlan): ZoneBlock[] {
  return plan.zonas
    .map(zona => {
      const pieces = plan.piezas.filter(piece => piece.zona === zona.id)
      if (!pieces.length) return null
      const x0 = Math.min(...pieces.map(piece => piece.x))
      const y0 = Math.min(...pieces.map(piece => piece.y))
      const x1 = Math.max(...pieces.map(piece => piece.x + piece.w))
      const y1 = Math.max(...pieces.map(piece => piece.y + piece.h))
      return {
        pieces,
        x0,
        y0,
        w: Math.max(x1 - x0 + 2 * PLATE_PAD, zona.label.length * LABEL_CHAR + 8),
        h: y1 - y0 + 2 * PLATE_PAD + LABEL_ROOM,
      }
    })
    .filter((block): block is ZoneBlock => block !== null)
    .sort((one, other) => Math.floor(one.y0 / 120) - Math.floor(other.y0 / 120) || one.x0 - other.x0)
}

function packPlan(plan: FloorPlan, blocks: ZoneBlock[], width: number): FloorPlan {
  const piezas: FloorPlan['piezas'] = []
  let cursorX = 0
  let cursorY = 0
  let rowHeight = 0
  let boardWidth = 0

  for (const block of blocks) {
    if (cursorX > 0 && cursorX + block.w > width) {
      cursorY += rowHeight + ZONE_GAP
      cursorX = 0
      rowHeight = 0
    }
    const deltaX = cursorX + PLATE_PAD - block.x0
    const deltaY = cursorY + LABEL_ROOM + PLATE_PAD - block.y0
    for (const piece of block.pieces) piezas.push({ ...piece, x: piece.x + deltaX, y: piece.y + deltaY })
    cursorX += block.w + ZONE_GAP
    rowHeight = Math.max(rowHeight, block.h)
    boardWidth = Math.max(boardWidth, cursorX - ZONE_GAP)
  }

  return {
    ...plan,
    board: { ...plan.board, w: Math.max(1, boardWidth), h: Math.max(1, cursorY + rowHeight) },
    piezas,
  }
}

function crowded({ plates }: PlanLayout): boolean {
  const nameOf = (plate: Plate) => ({
    x0: plate.x0 + 4,
    y0: plate.y0 - LABEL_ROOM + 6,
    x1: plate.x0 + 4 + plate.label.length * LABEL_CHAR,
    y1: plate.y0 - 2,
  })
  const hit = (one: PlanBounds, other: PlanBounds) =>
    one.x0 < other.x1 && other.x0 < one.x1 && one.y0 < other.y1 && other.y0 < one.y1
  return plates.some((plate, index) =>
    plates.some(
      (other, otherIndex) =>
        index !== otherIndex && (hit(nameOf(plate), other) || hit(nameOf(plate), nameOf(other)) || hit(plate, other)),
    ),
  )
}

export function packedLayouts(plan: FloorPlan): PlanLayout[] {
  const layouts: PlanLayout[] = []
  for (const source of [plan, turnPlan(plan)]) {
    const blocks = zoneBlocks(source)
    if (blocks.length < 2) continue
    const widest = Math.max(...blocks.map(block => block.w))
    const total = blocks.reduce((sum, block) => sum + block.w, 0) + ZONE_GAP * (blocks.length - 1)
    for (let step = 0; step <= PACK_STEPS; step++) {
      layouts.push(layoutOf(packPlan(source, blocks, widest + ((total - widest) * step) / PACK_STEPS)))
    }
  }
  return layouts
}

export function chooseBestLayout(
  upright: PlanLayout,
  turned: PlanLayout,
  packed: PlanLayout[],
  boxWidth: number,
  boxHeight: number,
): { layout: PlanLayout; scale: number } {
  const fit = (layout: PlanLayout) => (boxWidth > 0 && boxHeight > 0 ? Math.min(boxWidth / layout.width, boxHeight / layout.height) : 0)
  const asDrawn = fit(turned) > fit(upright) * TURN_GAIN ? turned : upright
  const bestPacked = packed.reduce<PlanLayout | null>((best, layout) => (!best || fit(layout) > fit(best) ? layout : best), null)
  const packWins =
    bestPacked !== null &&
    (fit(bestPacked) > fit(asDrawn) * PACK_GAIN || (crowded(asDrawn) && fit(bestPacked) >= fit(asDrawn) * PACK_KEEP))
  const chosen = packWins && bestPacked ? bestPacked : asDrawn
  return { layout: chosen, scale: fit(chosen) }
}

export type ScreenRect = {
  id: string
  zona: string
  isTable: boolean
  left: number
  top: number
  width: number
  height: number
}

export type ScreenPlate = {
  id: string
  label: string
  left: number
  top: number
  width: number
  height: number
}

const MIN_TABLE_GAP = 4.5
const MIN_FURNITURE_GAP = 5
const ZONE_GAP_X = 10
const ZONE_GAP_Y = 20
const RELAX_PASSES = 60
const ZONE_RELAX_PASSES = 24
const PLATE_SCREEN_PAD = 8

/**
 *  Da flexibilidad al croquis en coordenadas de pantalla:
 *  1) Asegura un tamaño mínimo legible según los dígitos de cada mesa y el texto de cada mueble (BARRA, ENTRADA, etc.).
 *  2) Separa suavemente mesas vecinas (≥ 4 px) y mesas respecto a muebles (≥ 5 px), preservando filas y columnas.
 *  3) Reajusta las placas de zona alrededor de las piezas y centra el conjunto dentro del escenario sin salirse.
 */
export function resolveFlexibleStage(
  layout: PlanLayout,
  scale: number,
  originX: number,
  originY: number,
  stageWidth: number,
  stageHeight: number,
  isTableFn: (piece: FloorPlan['piezas'][number]) => boolean,
): { rects: Map<string, ScreenRect>; plates: ScreenPlate[] } {
  const rectsList: ScreenRect[] = layout.plan.piezas.map(piece => {
    const table = isTableFn(piece)
    const labelText = String(piece.label ?? '').trim()
    const rawW = Math.max(12, (piece.w - 6) * scale)
    const rawH = Math.max(table ? 16 : 12, (piece.h - 6) * scale)
    if (!table) {
      let width = rawW
      let height = rawH
      if (labelText.length > 0) {
        const isVertical = rawH > rawW * 1.4
        if (isVertical) {
          width = Math.max(rawW, 18)
          height = Math.max(rawH, Math.min(110, labelText.length * 6 + 12))
        } else {
          width = Math.max(rawW, Math.min(90, labelText.length * 5.8 + 10))
          height = Math.max(rawH, 18)
        }
      }
      return {
        id: piece.id,
        zona: piece.zona,
        isTable: false,
        left: originX + (piece.x + 3) * scale - (width - rawW) / 2,
        top: originY + (piece.y + 3) * scale - (height - rawH) / 2,
        width,
        height,
      }
    }
    const labelLen = labelText.length
    const minW = labelLen <= 1 ? 16 : labelLen === 2 ? 22 : Math.min(96, labelLen * 5.8 + 10)
    const width = Math.max(rawW, minW)
    const height = Math.max(rawH, 16)
    return {
      id: piece.id,
      zona: piece.zona,
      isTable: true,
      left: originX + (piece.x + 3) * scale - (width - rawW) / 2,
      top: originY + (piece.y + 3) * scale - (height - rawH) / 2,
      width,
      height,
    }
  })

  // 1) Separación elástica DENTRO de cada zona: evita que mesas se amontonen entre sí o se peguen a muebles
  for (let pass = 0; pass < RELAX_PASSES; pass += 1) {
    let moved = false
    for (let firstIdx = 0; firstIdx < rectsList.length; firstIdx += 1) {
      const first = rectsList[firstIdx]
      for (let secondIdx = firstIdx + 1; secondIdx < rectsList.length; secondIdx += 1) {
        const second = rectsList[secondIdx]
        if (first.zona !== second.zona) continue
        // Dos muebles decorativos sin texto que el diseñador pegó a propósito no necesitan empujarse entre sí
        if (!first.isTable && !second.isTable) continue

        const gap = first.isTable && second.isTable ? MIN_TABLE_GAP : MIN_FURNITURE_GAP
        const cx1 = first.left + first.width / 2
        const cy1 = first.top + first.height / 2
        const cx2 = second.left + second.width / 2
        const cy2 = second.top + second.height / 2
        const dx = cx2 - cx1
        const dy = cy2 - cy1
        const reqX = (first.width + second.width) / 2 + gap
        const reqY = (first.height + second.height) / 2 + gap
        const overlapX = reqX - Math.abs(dx)
        const overlapY = reqY - Math.abs(dy)

        if (overlapX > 0.1 && overlapY > 0.1) {
          moved = true
          // Si choca una mesa con un mueble, el mueble cede un poco más (65 %) para no desalinear la fila de mesas
          const firstShare = first.isTable === second.isTable ? 0.5 : first.isTable ? 0.35 : 0.65
          const secondShare = 1 - firstShare
          if (overlapX <= overlapY) {
            const dir = dx >= 0 ? 1 : -1
            first.left -= overlapX * firstShare * dir
            second.left += overlapX * secondShare * dir
          } else {
            const dir = dy >= 0 ? 1 : -1
            first.top -= overlapY * firstShare * dir
            second.top += overlapY * secondShare * dir
          }
        }
      }
    }
    if (!moved) break
  }

  // 2) Recalcula las placas de zona para envolver las piezas ya relajadas con margen cómodo
  const screenPlates: ScreenPlate[] = layout.plates.map(plate => {
    const baseLeft = originX + plate.x0 * scale
    const baseTop = originY + plate.y0 * scale
    const baseRight = originX + plate.x1 * scale
    const baseBottom = originY + plate.y1 * scale
    const members = rectsList.filter(item => item.zona === plate.id)
    if (members.length === 0) {
      return {
        id: plate.id,
        label: plate.label,
        left: baseLeft,
        top: baseTop,
        width: baseRight - baseLeft,
        height: baseBottom - baseTop,
      }
    }
    const minLeft = Math.min(baseLeft, ...members.map(item => item.left - PLATE_SCREEN_PAD))
    const minTop = Math.min(baseTop, ...members.map(item => item.top - PLATE_SCREEN_PAD))
    const maxRight = Math.max(baseRight, ...members.map(item => item.left + item.width + PLATE_SCREEN_PAD))
    const maxBottom = Math.max(baseBottom, ...members.map(item => item.top + item.height + PLATE_SCREEN_PAD))
    return {
      id: plate.id,
      label: plate.label,
      left: minLeft,
      top: minTop,
      width: maxRight - minLeft,
      height: maxBottom - minTop,
    }
  })

  // 3) Separación rígida ENTRE ZONAS: si una zona creció y pisa a otra, se desplaza el bloque completo con sus piezas
  const shiftZone = (zonaId: string, deltaX: number, deltaY: number) => {
    const plate = screenPlates.find(item => item.id === zonaId)
    if (plate) {
      plate.left += deltaX
      plate.top += deltaY
    }
    for (const piece of rectsList) {
      if (piece.zona === zonaId) {
        piece.left += deltaX
        piece.top += deltaY
      }
    }
  }

  for (let pass = 0; pass < ZONE_RELAX_PASSES; pass += 1) {
    let moved = false
    for (let firstIdx = 0; firstIdx < screenPlates.length; firstIdx += 1) {
      const first = screenPlates[firstIdx]
      for (let secondIdx = firstIdx + 1; secondIdx < screenPlates.length; secondIdx += 1) {
        const second = screenPlates[secondIdx]
        const cx1 = first.left + first.width / 2
        const cy1 = first.top + first.height / 2
        const cx2 = second.left + second.width / 2
        const cy2 = second.top + second.height / 2
        const dx = cx2 - cx1
        const dy = cy2 - cy1
        const reqX = (first.width + second.width) / 2 + ZONE_GAP_X
        const reqY = (first.height + second.height) / 2 + ZONE_GAP_Y
        const overlapX = reqX - Math.abs(dx)
        const overlapY = reqY - Math.abs(dy)

        if (overlapX > 0.2 && overlapY > 0.2) {
          moved = true
          if (overlapX <= overlapY) {
            const half = overlapX / 2
            const dir = dx >= 0 ? 1 : -1
            shiftZone(first.id, -half * dir, 0)
            shiftZone(second.id, half * dir, 0)
          } else {
            const half = overlapY / 2
            const dir = dy >= 0 ? 1 : -1
            shiftZone(first.id, 0, -half * dir)
            shiftZone(second.id, 0, half * dir)
          }
        }
      }
    }
    if (!moved) break
  }

  // Si la expansión elástica se acercó al borde del escenario, reencaja y centra suavemente
  const allBoxes = [
    ...rectsList.map(item => ({ left: item.left, top: item.top, right: item.left + item.width, bottom: item.top + item.height })),
    ...screenPlates.map(plate => ({ left: plate.left, top: plate.top, right: plate.left + plate.width, bottom: plate.top + plate.height })),
  ]
  if (allBoxes.length > 0 && stageWidth > 0 && stageHeight > 0) {
    const padX = 10
    const padTop = 22
    const padBottom = 10
    const minX = Math.min(...allBoxes.map(box => box.left))
    const minY = Math.min(...allBoxes.map(box => box.top))
    const maxX = Math.max(...allBoxes.map(box => box.right))
    const maxY = Math.max(...allBoxes.map(box => box.bottom))
    const contentW = Math.max(1, maxX - minX)
    const contentH = Math.max(1, maxY - minY)
    const availW = Math.max(1, stageWidth - padX * 2)
    const availH = Math.max(1, stageHeight - padTop - padBottom)
    const fitRatio = Math.min(1, availW / contentW, availH / contentH)
    const nextW = contentW * fitRatio
    const nextH = contentH * fitRatio
    const targetX = padX + (availW - nextW) / 2
    const targetY = padTop + (availH - nextH) / 2

    for (const item of rectsList) {
      item.left = targetX + (item.left - minX) * fitRatio
      item.top = targetY + (item.top - minY) * fitRatio
      item.width *= fitRatio
      item.height *= fitRatio
    }
    for (const plate of screenPlates) {
      plate.left = targetX + (plate.left - minX) * fitRatio
      plate.top = targetY + (plate.top - minY) * fitRatio
      plate.width *= fitRatio
      plate.height *= fitRatio
    }
  }

  const rects = new Map<string, ScreenRect>()
  for (const item of rectsList) rects.set(item.id, item)
  return { rects, plates: screenPlates }
}
