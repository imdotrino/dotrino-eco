// Los avisos salen en el idioma activo aunque el error venga en inglés.
import test from 'node:test'
import assert from 'node:assert/strict'
import { causeOf, noticeText } from '../src/feed/notices.js'
import { attachImage, IMAGE_MAX_BYTES } from '../src/services/publicEco.js'

test('una imagen que pesa de más se explica en los dos idiomas, con los tamaños', async () => {
  const image = { bytes: new Uint8Array(IMAGE_MAX_BYTES + 100 * 1024), mime: 'image/jpeg' }
  const error = await attachImage({ cc: { put () { throw new Error('must not upload') } }, image }).catch((e) => e)
  assert.equal(error.message, 'image is 300 KB, the maximum is 200 KB')
  const notice = { kind: 'image-failed', cause: causeOf(error) }
  assert.equal(noticeText(notice, 'es'), 'No se pudo subir la imagen (la imagen pesa 300 KB y el máximo es 200 KB): el eco sale sin ella.')
  assert.equal(noticeText(notice, 'en'), 'The image could not be uploaded (the image is 300 KB and the maximum is 200 KB): the eco goes out without it.')
})

test('un código sin traducción enseña el mensaje del error, no un hueco', () => {
  const cause = causeOf(Object.assign(new Error('the node did not answer'), { code: 'timeout' }))
  assert.match(noticeText({ kind: 'link-failed', cause }, 'es'), /the node did not answer/)
  assert.match(noticeText({ kind: 'link-failed', cause: causeOf(Object.assign(new Error('node limit'), { code: 'too-large' })) }, 'es'), /node limit/)
  assert.match(noticeText({ kind: 'link-failed', cause: causeOf('plain text') }, 'en'), /plain text/)
})

test('sin causa: la frase sola, sin jerga', () => {
  assert.equal(noticeText({ kind: 'no-node', cause: null }, 'es'), 'No tienes ninguna máquina tuya encendida.')
  assert.equal(noticeText({ kind: 'no-node', cause: null }, 'en'), 'None of your machines is on.')
})
