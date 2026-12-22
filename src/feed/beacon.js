// Lo que se publica en el índice geo por un eco. Aparte y sin nada del navegador, para poder
// probar qué sale de aquí.
import { coarsePosition } from '../coarse.js'

/** @import { Eco } from '../types.js' */
/** @import { PublishPinInput } from '@dotrino/geo' */

/**
 * El pin de un eco, SIEMPRE con la zona (~1 km) y nunca con el punto. `lat`/`lng` viajan también
 * dentro del eco: uno propio guardado antes de este cambio los trae exactos y se vuelve a publicar
 * cuando alguien le responde, así que se ajustan aquí. No entran en la firma del eco
 * (canonical.js), que sigue cuadrando.
 * @param {Eco} eco
 * @param {number} lat
 * @param {number} lng
 * @param {number} ttlMs
 * @param {string | null} [encPub]
 * @returns {PublishPinInput}
 */
export function beaconOf (eco, lat, lng, ttlMs, encPub = null) {
  const zone = coarsePosition(lat, lng)
  // El payload se firma vía postMessage al vault (structured clone): aplanar a
  // objeto plano para no pasarle Proxies reactivos de Vue (DataCloneError).
  const payload = { ...JSON.parse(JSON.stringify(eco)), ...zone }
  if (encPub) payload.encPub = encPub
  return { ...zone, payload, tags: payload.tags || [], ttlMs }
}
