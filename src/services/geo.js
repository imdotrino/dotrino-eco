// Cliente del índice geo (geo.dotrino.com) — usa el paquete del ecosistema.
// El beacon (pin) lleva el eco más reciente del autor; uno por identidad con
// overwrite. Los lectores acumulan en su store local lo que ven vivo.

import { createGeoClient } from '@dotrino/geo'
import { signData, getPublicKeyJwk, getEncryptionPubkey } from './identity'
import { TTL_24H } from '../feed/constants.js'
import { beaconOf } from '../feed/beacon.js'

/** @import { GeoClient, QueryRadiusInput, Pin, PublishPinResult } from '@dotrino/geo' */
/** @import { Eco } from '../types.js' */

/** @type {GeoClient | null} */
let geo = null

/** @returns {GeoClient} */
export function getGeo () {
  if (!geo) {
    geo = createGeoClient({
      // Sin bóveda no hay firma: se para y se dice (antes, `null` llegaba al cliente y
      // reventaba leyendo `.signature`).
      signData: async (data) => {
        const s = await signData(data)
        if (!s) throw Object.assign(new Error('identity not available'), { code: 'no-identity' })
        return s
      },
      getPublicKeyJwk
    })
    // baseUrl default = https://geo.dotrino.com
  }
  return geo
}


/**
 * Publica/rehidrata mi beacon con un eco. Overwrite del anterior.
 * @param {Eco} eco       el eco completo (va en payload)
 * @param {number} lat
 * @param {number} lng
 * @param {number} ttlMs     vida restante hasta expiresAt (cap del server)
 * @returns {Promise<PublishPinResult>}
 */
export async function publishEco (eco, lat, lng, ttlMs = TTL_24H) {
  // Mi llave de cifrado va en el beacon, que está firmado: es lo que permite que me
  // respondan sin que el proxio lea la respuesta (CONVENCIONES §4.1). Es una clave
  // PÚBLICA; no revela nada. Si el vault no está, el beacon sigue siendo válido.
  let encPub = null
  try { encPub = await getEncryptionPubkey() } catch { /* sin llave: quien responda verá que no se puede sellar */ }
  return getGeo().publishPin(beaconOf(eco, lat, lng, ttlMs, encPub))
}

/**
 * Retira mi beacon (deja de descubrirse; mi copia local queda).
 * @returns {Promise<{ ok: true }>}
 */
export async function removeEco () {
  return getGeo().removePin()
}

/**
 * Descubre ecos en un radio. Devuelve los pins crudos del índice.
 * @param {number} lat
 * @param {number} lng
 * @param {number} radiusMeters
 * @param {string[]} tags  filtro opcional (overlap)
 * @returns {Promise<Pin[]>}
 */
export async function discover (lat, lng, radiusMeters, tags = []) {
  const g = getGeo()
  /** @type {QueryRadiusInput} */
  const opts = { lat, lng, radiusMeters }
  if (tags.length) opts.tags = tags
  const { pins } = await g.queryRadius(opts)
  return pins || []
}
