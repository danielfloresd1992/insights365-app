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
const TURN_GAIN = 1.15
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
