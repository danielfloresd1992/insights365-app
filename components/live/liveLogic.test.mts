import assert from 'node:assert/strict'
import test from 'node:test'
import { formatDuration } from '../../libs/formatDuration.ts'
import { noteOf } from './AlertWall/hook/note.ts'
import { activityByTable, minutesBetween, phaseOf, shortHour, sumDays } from './TablesViewer/hook/tableActivity.ts'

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
