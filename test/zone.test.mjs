// Lo que sale del aparato al publicar un eco es la ZONA (~1 km), nunca el punto exacto.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGeoClient } from '@dotrino/geo'
import { beaconOf } from '../src/feed/beacon.js'
import { canonical } from '../src/feed/canonical.js'
import { coarsePosition } from '../src/coarse.js'

const HOME = { lat: -0.180653, lng: -78.467834 }
const eco = {
  id: 'e1', author: 'PK', authorName: 'ana', text: 'hola', links: [], tags: ['x'], ...HOME,
  createdAt: 1, expiresAt: 2, repostOf: null, replyTo: null, quoted: null, media: null
}

test('el pin firmado y enviado no lleva el punto exacto, ni dentro del eco', async () => {
  const signed = []; const sent = []
  const geo = createGeoClient({
    getPublicKeyJwk: async () => '{"kty":"EC"}',
    signData: async (d) => { signed.push(d); return { signature: 's', publickey: 'PK' } },
    fetch: async (_u, o) => { sent.push(o.body); return { ok: true, status: 200, json: async () => ({ ok: true }) } }
  })
  await geo.publishPin(beaconOf(eco, HOME.lat, HOME.lng, 1000, 'ENC'))
  const zone = coarsePosition(HOME.lat, HOME.lng)
  assert.deepEqual({ lat: signed[0].lat, lng: signed[0].lng }, zone)
  assert.deepEqual({ lat: signed[0].payload.lat, lng: signed[0].payload.lng }, zone)
  assert.equal(signed[0].payload.encPub, 'ENC')
  for (const exact of ['0.1806', '78.4678']) assert.ok(!sent[0].includes(exact), exact)
})

test('ajustar la zona de un eco ya firmado no rompe su firma', () => {
  assert.equal(canonical(beaconOf(eco, HOME.lat, HOME.lng, 1).payload), canonical(eco))
})

test('la misma celda que @dotrino/geo (valores fijos, para que las copias no se separen)', () => {
  assert.deepEqual(coarsePosition(-0.180653, -78.467834), { lat: -0.185, lng: -78.465 })
  assert.deepEqual(coarsePosition(40.416775, -3.70379), { lat: 40.415, lng: -3.703893 })
})

test('las coordenadas del navegador solo se leen para reducirlas a la zona', () => {
  const src = readFileSync(new URL('../src/feed/feedStore.js', import.meta.url), 'utf8')
  const uses = src.split('\n').filter((l) => l.includes('.coords.'))
  assert.deepEqual(uses.map((l) => l.trim()), ['this.pos = coarsePosition(p.coords.latitude, p.coords.longitude)'])
})
