// Lo que se le dice a la persona cuando falla algo de SU máquina (guardar, subir la imagen,
// abrir un enlace). El store guarda qué pasó y el código del error; el texto sale de aquí, en
// el idioma activo. Los errores van en inglés (§8.1) y nadie los lee tal cual si tienen código.

/** @import { ErrorCause, NodeNotice, NodeNoticeKind } from '../types.js' */

/** @type {Record<'es' | 'en', Record<NodeNoticeKind, (cause: string) => string>>} */
const NOTICES = {
  es: {
    'image-no-node': () => 'No tienes ninguna máquina tuya encendida: el eco sale sin la imagen.',
    'image-failed': (c) => `No se pudo subir la imagen (${c}): el eco sale sin ella.`,
    'public-copy-failed': (c) => `El eco sale, pero sin copia pública (${c}).`,
    'keep-no-node': () => 'No tienes ninguna máquina tuya encendida: el eco se publicó, pero no se guardó.',
    'keep-failed': (c) => `El eco se publicó, pero no se pudo guardar en tu máquina (${c}).`,
    'no-node': () => 'No tienes ninguna máquina tuya encendida.',
    'owner-offline': () => 'La máquina de esa persona no está encendida ahora mismo: inténtalo más tarde.',
    'link-failed': (c) => `No se pudo abrir ese enlace (${c}).`
  },
  en: {
    'image-no-node': () => 'None of your machines is on: the eco goes out without the image.',
    'image-failed': (c) => `The image could not be uploaded (${c}): the eco goes out without it.`,
    'public-copy-failed': (c) => `The eco goes out, but without a public copy (${c}).`,
    'keep-no-node': () => 'None of your machines is on: the eco was posted, but not kept.',
    'keep-failed': (c) => `The eco was posted, but it could not be kept on your machine (${c}).`,
    'no-node': () => 'None of your machines is on.',
    'owner-offline': () => 'That person\'s machine is not on right now: try again later.',
    'link-failed': (c) => `That link could not be opened (${c}).`
  }
}

/**
 * Lo que hace falta de un error para contarlo: su código y sus datos, no el objeto.
 * @param {unknown} e
 * @returns {ErrorCause}
 */
export function causeOf (e) {
  if (!(e instanceof Error)) return { message: String(e) }
  const { code, kb, maxKb } = /** @type {Error & Partial<ErrorCause>} */ (e)
  return { message: e.message, code, kb, maxKb }
}

/**
 * La causa en el idioma activo. Sin traducción para ese código, el mensaje del error.
 * @param {ErrorCause} cause
 * @param {'es' | 'en'} lang
 * @returns {string}
 */
function causeText (cause, lang) {
  const es = lang === 'es'
  switch (cause.code) {
    case 'too-large':
      // El node también usa este código, y sin tamaños: ahí queda su mensaje.
      if (cause.kb == null || cause.maxKb == null) return cause.message
      return es ? `la imagen pesa ${cause.kb} KB y el máximo es ${cause.maxKb} KB` : `the image is ${cause.kb} KB and the maximum is ${cause.maxKb} KB`
    case 'bad-image': return es ? 'ese archivo no es una imagen' : 'that file is not an image'
    case 'empty': return es ? 'llegó sin contenido' : 'it came back empty'
    case 'bad-eco': return es ? 'eso no es un eco' : 'that is not an eco'
    default: return cause.message
  }
}

/**
 * El texto de un aviso, en el idioma activo.
 * @param {NodeNotice} notice
 * @param {'es' | 'en'} lang
 * @returns {string}
 */
export function noticeText (notice, lang) {
  return NOTICES[lang][notice.kind](notice.cause ? causeText(notice.cause, lang) : '')
}
