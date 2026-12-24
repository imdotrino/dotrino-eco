// Puente al registro de reputación compartido (reputation.dotrino.com).
// Reusa el web-of-trust local del vault para ponderar (anti-sybil). En Eco:
// (1) gate anti-spam en capa 1 (desconocido avalado → bandeja, no avalado →
// descartar) y (2) boost de orden en capa 2. NO inventamos score propio.

import { createVaultReputation } from '@dotrino/reputation'
import { getIdentity, getMyPubkey } from './identity'

/** @type {import('@dotrino/reputation').VaultReputation | null} */
let _rep = null
/** @type {Map<string, { v: number, exp: number }>} */
const cache = new Map() // pk → { v, exp }
// 5 min: el sondeo de geo es de 60 s y `warmRep` corre en cada vuelta; con 30 s se recalculaba
// la reputación de todos los autores cada minuto, cada uno con varias idas a la bóveda.
const CACHE_MS = 5 * 60_000

/** @returns {Promise<import('@dotrino/reputation').VaultReputation | null>} */
async function getRep () {
  if (_rep) return _rep
  const id = await getIdentity()
  if (!id) return null
  try { _rep = createVaultReputation(id) } catch (_) { _rep = null }
  return _rep
}

/**
 * Instancia compartida de reputación (para el provider de <dotrino-profile>).
 * @returns {Promise<import('@dotrino/reputation').VaultReputation | null>}
 */
export async function getReputation () { return getRep() }

/** @type {Map<string, Promise<number>>} */
const pending = new Map() // pk → cálculo en vuelo

/**
 * reputación(pk) ∈ [0,1] ponderada por mi web-of-trust. 0 si desconocido.
 *
 * Cada cálculo cuesta varias idas a la bóveda (`myMembership` + un `getRatingsForSubject`
 * por emisor) y una al registro, así que el que está en vuelo se comparte: `warmRep` y
 * `rebuild()` preguntan por el mismo autor a la vez, y con la caché fría cada pregunta
 * repetía el cálculo entero.
 * @param {string | null | undefined} pk
 * @returns {Promise<number>}
 */
export function repOf (pk) {
  if (!pk) return Promise.resolve(0)
  if (pk === getMyPubkey()) return Promise.resolve(1)
  const c = cache.get(pk)
  if (c && c.exp > Date.now()) return Promise.resolve(c.v)
  const inFlight = pending.get(pk)
  if (inFlight) return inFlight
  const p = computeRep(pk).finally(() => pending.delete(pk))
  pending.set(pk, p)
  return p
}

/** @param {string} pk @returns {Promise<number>} */
async function computeRep (pk) {
  let v = 0
  try {
    const rep = await getRep()
    if (rep) {
      const r = await rep.reputationOf(pk)
      if (r && r.score != null) v = r.score
    }
  } catch (_) { /* best-effort */ }
  cache.set(pk, { v, exp: Date.now() + CACHE_MS })
  return v
}

/**
 * Versión cacheada sincrónica para el render (hot path).
 * @param {string | null | undefined} pk
 * @returns {number}
 */
export function repOfSync (pk) {
  if (!pk) return 0
  if (pk === getMyPubkey()) return 1
  return cache.get(pk)?.v ?? 0
}

/**
 * ¿Está avalado por mi red? Gate de capa 1 para desconocidos.
 * Avalado = score ≥ umbral. Default 0.15 (bajo: basta una atestación de tu red).
 * @param {string} pk
 * @param {number} [threshold]
 * @returns {Promise<boolean>}
 */
export async function isEndorsed (pk, threshold = 0.15) {
  return (await repOf(pk)) >= threshold
}

/**
 * @param {string[]} pks
 * @returns {Promise<void>}
 */
export async function warmRep (pks) {
  await Promise.all([...new Set(pks)].filter(Boolean).map(repOf))
}
