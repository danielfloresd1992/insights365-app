import assert from 'node:assert/strict'
import test from 'node:test'
import { formatDuration } from '../../libs/formatDuration.ts'
import { noteOf } from './AlertWall/hook/note.ts'
import { layoutOf, resolveFlexibleStage } from './TablesViewer/hook/planLayout.ts'
import { activityByTable, isTable, minutesBetween, phaseOf, shortHour, sumDays } from './TablesViewer/hook/tableActivity.ts'

test('formatDuration calcula duraciones normales y cruzando medianoche', () => {
  assert.equal(formatDuration('15:58:04', '16:15:45'), '17 min 41 s')
  assert.equal(formatDuration('23:50:00', '00:15:00'), '25 min')
  assert.equal(formatDuration('10:00:00', '11:05:00'), '1 h 05 min')
  assert.equal(formatDuration('10:00:00', '10:00:45'), '45 s')
  assert.equal(formatDuration('mal', '10:00:00'), null)
})

test('noteOf extrae la nota del mensaje de monitoreo sin marcas de WhatsApp', () => {
  assert.equal(noteOf({ menu: 'Mesa: 12\n*Nota:* cliente espera hace 10 min' }), 'cliente espera hace 10 min')
  assert.equal(noteOf({ menu: 'Mesa: 12\nSin nota' }), null)
})

test('phaseOf y activityByTable calculan fases, rotaciones y toques sin takeOut', () => {
  const base = {
    clientId: 'loc-1',
    status: 'open' as const,
    takeOut: false,
    date: '2026-12-10T18:00:00Z',
    operationalDate: '2026-12-10',
    hourOccupies: '14:00:00',
    hourFirstAttention: '',
    breakUp: '',
    tableCleaning: '',
    process: [],
    touch: [],
  }

  assert.equal(phaseOf({ ...base, _id: '1', tableNumber: '10' }), 'espera')
  assert.equal(phaseOf({ ...base, _id: '2', tableNumber: '10', hourFirstAttention: '14:03:00' }), 'ocupada')
  assert.equal(
    phaseOf({
      ...base,
      _id: '3',
      tableNumber: '10',
      hourFirstAttention: '14:03:00',
      process: [{ dishType: 'Entrada', orderTaking: '14:05:00', markedReadyOnTablet: '', readyInTheKitchen: '', dishDelivery: '14:18:00' }],
    }),
    'servida',
  )
  assert.equal(phaseOf({ ...base, _id: '4', tableNumber: '10', hourFirstAttention: '14:03:00', breakUp: '15:00:00' }), 'limpieza')
  assert.equal(
    phaseOf({ ...base, _id: '5', tableNumber: '10', hourFirstAttention: '14:03:00', breakUp: '15:00:00', tableCleaning: '15:05:00' }),
    'libre',
  )

  const byTable = activityByTable([
    {
      ...base,
      _id: 'r1',
      tableNumber: ' m1 ',
      hourFirstAttention: '14:02:00',
      touch: [
        { name: 'Ana', hourTouch: '14:10:00' },
        { name: 'Ana', hourTouch: '14:30:00' },
      ],
    },
    { ...base, _id: 'r2', tableNumber: 'M1', status: 'closed', breakUp: '13:30:00', tableCleaning: '13:35:00' },
    { ...base, _id: 'r3', tableNumber: '#110', takeOut: true },
  ])

  assert.equal(byTable.size, 1)
  const totals = sumDays(byTable.values())
  assert.deepEqual(totals, { live: 1, occupied: 1, cleaning: 0, saved: 1, rotations: 2, firsts: 1, others: 1 })
  assert.equal(minutesBetween('23:55:00', '00:05:00'), 10)
  assert.equal(shortHour('09:05:12'), '09:05')
})

test('resolveFlexibleStage separa mesas vecinas de 2 dígitos para que no se amontonen', () => {
  const plan = {
    establishment: 'est-1',
    board: { w: 200, h: 120 },
    zonas: [{ id: 'z1', label: 'Salón' }],
    piezas: Array.from({ length: 7 }, (_, idx) => ({
      id: `m${20 + idx}`,
      label: String(20 + idx),
      kind: 'mesa',
      zona: 'z1',
      x: 10 + idx * 20,
      y: 40,
      w: 20,
      h: 22,
    })),
  }
  const layout = layoutOf(plan)
  const { rects, plates } = resolveFlexibleStage(layout, 0.85, 40, 40, 340, 400, isTable)
  const ordered = plan.piezas.map(piece => rects.get(piece.id)!)

  for (let idx = 0; idx < ordered.length - 1; idx += 1) {
    const gap = ordered[idx + 1].left - (ordered[idx].left + ordered[idx].width)
    assert.ok(gap >= 3.5, `Esperaba separación >= 3.5px entre ${ordered[idx].id} y ${ordered[idx + 1].id}, fue ${gap}`)
  }
  assert.equal(plates.length, 1)
  assert.ok(plates[0].left <= ordered[0].left, 'La placa debe envolver la primera mesa')
  assert.ok(
    plates[0].left + plates[0].width >= ordered[ordered.length - 1].left + ordered[ordered.length - 1].width,
    'La placa debe envolver la última mesa',
  )
})

test('resolveFlexibleStage separa mesas de muebles con texto (ALMACÉN, BARRA) y da espacio al texto', () => {
  const plan = {
    establishment: 'est-1',
    board: { w: 220, h: 140 },
    zonas: [{ id: 'z1', label: 'Salón' }],
    piezas: [
      { id: 'alma', label: 'ALMACÉN', kind: 'mueble', zona: 'z1', x: 8, y: 20, w: 30, h: 24 },
      { id: 'm20', label: '20', kind: 'mesa', zona: 'z1', x: 26, y: 20, w: 20, h: 22 },
      { id: 'barra', label: 'BARRA', kind: 'barra', zona: 'z1', x: 160, y: 10, w: 18, h: 110 },
    ],
  }
  const layout = layoutOf(plan)
  const { rects } = resolveFlexibleStage(layout, 0.9, 20, 20, 340, 420, isTable)
  const alma = rects.get('alma')!
  const m20 = rects.get('m20')!
  const barra = rects.get('barra')!

  const gapX = m20.left - (alma.left + alma.width)
  const gapY = Math.max(m20.top - (alma.top + alma.height), alma.top - (m20.top + m20.height))
  assert.ok(Math.max(gapX, gapY) >= 4.5, `Esperaba margen >= 4.5px entre ALMACÉN y Mesa 20, fue (${gapX}, ${gapY})`)
  assert.ok(alma.width >= 40, `ALMACÉN debe ensancharse para mostrar su texto, fue ${alma.width}`)
  assert.ok(barra.width >= 18, `BARRA vertical debe tener ancho legible, fue ${barra.width}`)
})

test('resolveFlexibleStage separa zonas vecinas como bloques rígidos para que no se pisen', () => {
  const plan = {
    establishment: 'est-doral',
    board: { w: 420, h: 160 },
    zonas: [
      { id: 'barra', label: 'Barra' },
      { id: 'z5', label: 'Zona 5' },
      { id: 'terraza', label: 'Terraza' },
    ],
    piezas: [
      { id: 'b1', label: 'B1', kind: 'mesa', zona: 'barra', x: 20, y: 40, w: 22, h: 22 },
      ...Array.from({ length: 10 }, (_, idx) => ({
        id: `m${60 - idx}`,
        label: String(60 - idx),
        kind: 'mesa',
        zona: 'z5',
        x: 68 + idx * 18,
        y: 40,
        w: 18,
        h: 22,
      })),
      { id: 't41', label: '41', kind: 'mesa', zona: 'terraza', x: 268, y: 40, w: 22, h: 22 },
    ],
  }
  const layout = layoutOf(plan)
  const { plates } = resolveFlexibleStage(layout, 0.75, 10, 20, 400, 360, isTable)
  const barra = plates.find(p => p.id === 'barra')!
  const z5 = plates.find(p => p.id === 'z5')!
  const terraza = plates.find(p => p.id === 'terraza')!

  assert.ok(z5.left >= barra.left + barra.width + 5, 'Zona 5 no debe pisar a Barra')
  assert.ok(terraza.left >= z5.left + z5.width + 5, 'Terraza no debe pisar a Zona 5')
})

test('resolveFlexibleStage separa completamente una columna vertical larga de 14 mesas', () => {
  const plan = {
    establishment: 'est-miami',
    board: { w: 120, h: 300 },
    zonas: [{ id: 'izq', label: 'Salón izquierdo' }],
    piezas: Array.from({ length: 14 }, (_, idx) => ({
      id: `m${14 - idx}`,
      label: String(14 - idx),
      kind: 'mesa',
      zona: 'izq',
      x: 20,
      y: 10 + idx * 18,
      w: 26,
      h: 18,
    })),
  }
  const layout = layoutOf(plan)
  const { rects } = resolveFlexibleStage(layout, 0.9, 20, 20, 340, 460, isTable)
  const ordered = plan.piezas.map(piece => rects.get(piece.id)!)

  for (let idx = 0; idx < ordered.length - 1; idx += 1) {
    const gapY = ordered[idx + 1].top - (ordered[idx].top + ordered[idx].height)
    assert.ok(gapY >= 3.5, `Esperaba separación vertical >= 3.5px entre ${ordered[idx].id} y ${ordered[idx + 1].id}, fue ${gapY}`)
  }
})
