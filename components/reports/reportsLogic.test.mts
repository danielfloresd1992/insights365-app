import assert from 'node:assert/strict'
import test from 'node:test'
import { dayRows, daysDescending, monthRange } from './ShiftReports/hook/shiftData.ts'
import { combine, isoWeekOf, mondayOf, trendOf, type Summary } from './WeeklyReport/hook/weekMath.ts'

test('shiftData arma rangos de mes sin pasar de hoy y filas por día y turno', () => {
  assert.deepEqual(monthRange('2026-12', '2026-12-10'), { from: '2026-12-01', to: '2026-12-10' })
  assert.equal(monthRange('2027-01', '2026-12-10'), null)
  const days = daysDescending('2026-12-08', '2026-12-10')
  assert.deepEqual(days, ['2026-12-10', '2026-12-09', '2026-12-08'])

  const rows = dayRows(
    ['2026-12-10'],
    [{ _id: 'doc-1', date: '2026-12-10', shift: 'day', pages: 5, createdAt: null }],
    ['day', 'night'],
  )
  assert.equal(rows[0].shifts[0].document?._id, 'doc-1')
  assert.equal(rows[0].shifts[1].document, null)
})

test('weekMath calcula lunes ISO, combina resúmenes recalculando porcentajes y detecta tendencia', () => {
  assert.equal(mondayOf('2026-12-10'), '2026-12-07')
  assert.deepEqual(isoWeekOf('2026-12-07'), { year: 2026, week: 50 })

  const one: Summary = {
    rotaciones: 100,
    demora1ra: 10,
    pct1ra: 10,
    demoraLimpieza: 5,
    pctLimpieza: 5,
    procesos: 200,
    demorasPrep: 20,
    pctPrep: 10,
    devoluciones: 4,
    pctDevoluciones: 2,
    turnosEncontrados: 14,
    turnosEsperados: 14,
  }
  const two: Summary = {
    rotaciones: 300,
    demora1ra: 30,
    pct1ra: 10,
    demoraLimpieza: 35,
    pctLimpieza: 11.7,
    procesos: 200,
    demorasPrep: 0,
    pctPrep: 0,
    devoluciones: 0,
    pctDevoluciones: 0,
    turnosEncontrados: 14,
    turnosEsperados: 14,
  }
  const combined = combine([one, two])
  assert.equal(combined.rotaciones, 400)
  assert.equal(combined.pctLimpieza, 10)
  assert.equal(combined.pctPrep, 5)
  assert.equal(trendOf([100, 120, 140, 160]), 'up')
  assert.equal(trendOf([160, 140, 120, 100]), 'down')
  assert.equal(trendOf([100, 101, 100, 101]), 'flat')
})
