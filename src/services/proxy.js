// Transporte del ecosistema (proxy.dotrino.com). En Eco lo usamos para lo
// dirigido: reply / repost / mención van por sendByPubkey y caen en la cola
// offline 24h del destinatario (su misma identidad del vault). El descubrimiento
// del feed va por geo; esto es el canal punto-a-punto.

import { getWebSocketProxyClient, identitySealing } from '@dotrino/proxy-client'
import { getIdentity, getMyPubkey } from './identity'
/** @import { WebSocketProxyClient } from '@dotrino/proxy-client' */
/** @import { ProxyEvent } from '../types.js' */

/** @type {WebSocketProxyClient | null} */
let client = null
let identified = false
/** @type {Set<(ev: ProxyEvent) => void>} */
const handlers = new Set()

/** @returns {Promise<WebSocketProxyClient>} */
async function ensureConnected () {
  if (!client) {
    const id = await getIdentity()
    if (!id) throw Object.assign(new Error('identity not available'), { code: 'no-identity' })
    // `requireSealed`: nada en claro, ni al enviar ni al recibir (CONVENCIONES §4.1). El
    // sellado lo pone el pilar, con la marca `eco` de siempre en el sobre.
    client = getWebSocketProxyClient({ requireSealed: true, sealing: identitySealing(id, { app: 'eco' }) })
    // 'message' → (from, payload, meta); el pubkey del remitente va en meta.fromPubkey
    client.on?.('message', (/** @type {string} */ from, /** @type {ProxyEvent['payload']} */ payload, /** @type {{ fromPubkey?: string } | undefined} */ meta) => {
      const ev = { from, payload, fromPubkey: meta?.fromPubkey || null }
      for (const h of handlers) { try { h(ev) } catch (_) {} }
    })
  }
  if (identified) return client
  await client.connect()
  const id = await getIdentity()
  const publickey = getMyPubkey()
  if (!id || !publickey) throw new Error('vault has no pubkey; cannot identify')
  // El sobre lo arma el pilar, con el destinatario dentro (antes se copiaba en cada app).
  await client.identifyAs({ publickey, sign: (d) => id.signData(d) })
  identified = true
  return client
}

/**
 * El cliente del proxio, conectado e identificado (para leer lo público del content).
 * @returns {Promise<WebSocketProxyClient>}
 */
export async function getClient () { return ensureConnected() }

/**
 * Suscribirse a mensajes entrantes (reply/repost/mención de otros).
 * @param {(ev: ProxyEvent) => void} fn
 * @returns {() => boolean}
 */
export function onMessage (fn) {
  handlers.add(fn)
  return () => handlers.delete(fn)
}

/**
 * Activa Web Push del proxy (reusa el SW propio; requiere permiso concedido).
 * @returns {Promise<true>}
 */
export async function enablePush () {
  const c = await ensureConnected()
  const id = await getIdentity()
  const publickey = getMyPubkey()
  if (!id || !publickey) throw new Error('vault has no pubkey')
  await c.enablePush({ publicKey: publickey, sign: (d) => id.signData(d) })
  return true
}

/**
 * Conecta e identifica de forma proactiva (para recibir aunque no publiques).
 * @returns {Promise<boolean>}  false si no se pudo
 */
export async function connect () {
  try { await ensureConnected(); return true } catch (e) {
    console.warn('[proxy] could not identify:', e instanceof Error ? e.message : e); return false
  }
}

/**
 * Envía un evento dirigido (reply / repost / mención) al autor original.
 *
 * Va SELLADO: el proxio no cifra (CONVENCIONES §4.1), y esto lleva contenido del
 * usuario y dice quién le responde a quién. La pública de cifrado del destinatario
 * viaja en su beacon, que ya va firmado.
 *
 * @param {string|string[]} toPubkey
 * @param {string | undefined} toEncPub  su pública de cifrado (`payload.encPub` del beacon)
 * @param {object} payload  { type:'eco-reply'|'eco-repost'|'eco-mention', eco, refId, ... }
 * @returns {Promise<void>}
 */
export async function sendEcoEvent (toPubkey, toEncPub, payload) {
  const c = await ensureConnected()
  await c.sendSealed(Array.isArray(toPubkey) ? toPubkey : [toPubkey], {
    app: 'eco',
    ...payload,
    ts: Date.now()
  }, { peerEncPub: toEncPub })
}
