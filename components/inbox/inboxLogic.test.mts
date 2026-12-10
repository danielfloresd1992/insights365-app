import assert from 'node:assert/strict'
import test from 'node:test'
import { parseWhatsApp } from '../../libs/whatsappText.ts'

test('parseWhatsApp interpreta negritas, cursivas, listas y citas de las alertas', () => {
  const blocks = parseWhatsApp('*Mesa 12*\n_Demora en entrada_\n- Plato: Carpaccio\n> Nota: cliente espera')
  assert.equal(blocks.length, 3)
  assert.equal(blocks[0].type, 'paragraph')
  assert.equal(blocks[1].type, 'list')
  assert.equal(blocks[2].type, 'quote')
})
