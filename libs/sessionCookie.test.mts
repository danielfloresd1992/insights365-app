import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readSessionCookie } from './sessionCookie.ts'

/*  PRUEBAS DE readSessionCookie: npm test (node con tipos borrados, sin compilar) */

const SID = 's%3AAbC-123_xyz.Q%2Bk%2FzZ9'

test('lee la cookie de una Set-Cookie como la manda express-session', () => {
  assert.equal(readSessionCookie(`connect.sid=${SID}; Path=/; HttpOnly; Secure; SameSite=None`), `connect.sid=${SID}`)
})

test('la encuentra en una lista (axios en el navegador)', () => {
  assert.equal(readSessionCookie(['otra=1; Path=/', `connect.sid=${SID}; Path=/`]), `connect.sid=${SID}`)
})

test('la encuentra detrás de otra cookie en una sola cadena (iOS y Android las juntan con comas)', () => {
  assert.equal(readSessionCookie(`otra=1; Path=/, connect.sid=${SID}; Path=/; HttpOnly`), `connect.sid=${SID}`)
})

test('no confunde otra cookie que termina igual', () => {
  assert.equal(readSessionCookie('xconnect.sid=malo; Path=/'), null)
})

test('sin cabecera, sin la cookie o con la cookie vacía: null', () => {
  assert.equal(readSessionCookie(undefined), null)
  assert.equal(readSessionCookie(null), null)
  assert.equal(readSessionCookie([]), null)
  assert.equal(readSessionCookie('otra=1; Path=/'), null)
  assert.equal(readSessionCookie('connect.sid=; Path=/'), null)
})
