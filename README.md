# Eco

> **Parte del ecosistema [Dotrino](https://dotrino.com).** Dotrino es un ecosistema de aplicaciones centradas en la privacidad de los datos: tu información es tuya, y las decisiones sobre ella también — qué compartes, con quién, cuándo y por qué. Sin anuncios, sin cookies, sin rastreo de datos, sin vender tu identidad a nadie.

**Microblogging efímero y georreferenciado del ecosistema Dotrino.**
Tu voz, en tu zona, bajo tus reglas. → `https://eco.dotrino.com/`

Publicas un **eco** (hasta 280 caracteres; los enlaces y los #hashtags se detectan
solos) con tu **zona** de ~1 km, nunca el punto exacto. Quien lo tenga en su **radio de
escucha** (5, 20 o 100 km, o global) lo descubre por `geo.dotrino.com` y lo **archiva
localmente** en su store. A las **24 h** el eco muere en la red y sale del feed; se queda
a la vista si le diste 👍 o si lo abriste por su enlace. Cada persona tiene **un solo
beacon**: su eco más reciente. Una respuesta o un re-eco a ese eco le devuelve las 24 h; a
uno más antiguo, no.

## No reimplementa nada: compone el ecosistema

Eco es una composición de los pilares compartidos, sin backend propio:

| Pilar | Paquete | Rol en Eco |
|-------|---------|------------|
| Identidad | `@dotrino/identity` | firma cada eco; grafo de afinidad |
| Transporte | `@dotrino/proxy-client` | `sendSealed` para respuestas y re-ecos, sellados (cola 24 h); leer lo público de otro node |
| Almacenamiento | `@dotrino/store` | tu archivo local durable (lo único persistente) |
| Descubrimiento geo | `@dotrino/geo` | beacon firmado: publicar y descubrir por radio |
| Reputación | `@dotrino/reputation` | filtro de mensajes dirigidos + orden del feed (web-of-trust) |
| Contenido (opcional) | `@dotrino/content-client` | imágenes, copia pública y copia guardada, en tu propia máquina |
| Avisos | `@dotrino/notifications` | respuestas y re-ecos, con Web Push |
| Interfaz | `@dotrino/topbar`, `profile`, `share`, `install`, `nav`, `theme` | barra, perfiles, compartir (QR y redes), instalar, volver, tema |

## Las dos capas

1. **Descubrimiento (qué te llega):** geo por radio + TTL 24 h, menos los autores que
   silenciaste. Lo dirigido a ti tiene su propio filtro: pasa lo que responde a un eco
   tuyo y lo de tus contactos; un desconocido avalado por tu red va a la bandeja; sin
   aval, se descarta.
2. **Orden del feed (cómo se muestra):** ranking ponderado **100 % en el
   cliente** — recencia · afinidad · reputación · tags · geo. Presets: Equilibrado /
   Fresco / Tu gente / Cerca / Temas / Cronológico.

Detalle completo en [`DESIGN.md`](./DESIGN.md).

## Privacidad

- Efímero en la red, durable sólo en tu store local (y en tu máquina, si lo pides);
  **nada se indexa**.
- La posición se ajusta a una cuadrícula de ~1 km antes de publicar y de preguntar qué
  hay cerca (`src/coarse.js`); el punto exacto no sale del aparato.
- Las respuestas y los re-ecos viajan **sellados** para su destinatario.
- Ranking y grafo de afinidad sólo en tu cliente; el server nunca ve tu orden.
- Sin trackers de terceros. Analítica: GoatCounter cookieless, sólo producción.

## Desarrollo

```bash
npm install
npm run dev          # http://localhost:3120
npm run type-check   # vue-tsc, JSDoc con checkJs + strict
npm test             # node --test
npm run build        # dist/
```

Un push a `main` despliega por la forja (`dotrino-forge`), que corre `type-check` y
`build` antes de publicar; si uno falla, no se publica. Las pruebas contra los servicios
reales están en [`e2e/`](./e2e/README.md).

Requiere el vault `id.dotrino.com` para publicar (firma). Sin vault, Eco abre en
solo lectura y vacío: el archivo local se abre con la identidad, así que tampoco se ve.

---

Parte del ecosistema **Dotrino** — *tu información, en tu servidor, bajo tus
reglas*. Soporte: [Ko-fi](https://ko-fi.com/dotrino) ·
[Discord](https://discord.gg/D648uq7cth).

## Imágenes (con tu propia máquina)

Si tienes un [content node](https://content.dotrino.com/) encendido, puedes **añadir
una imagen** a un eco. La imagen se guarda **en tu propia máquina**, pública, y vive lo
mismo que el eco (24 horas), salvo que guardes una copia. Quien lo lee la pide **por la
red de Dotrino** a tu máquina, o la carga de la URL de tu almacén, si tienes uno. Si tu
máquina está apagada, los demás ven tu eco sin la imagen. **Sin node, el botón no aparece
y Eco sigue siendo texto**, como siempre.

Lo mismo hace que tu **enlace** a un eco se abra en manos de otra persona mientras tu
máquina esté encendida: tu node guarda una copia pública de cada eco que publicas, con
su misma vida.

> **Fallo conocido:** hoy leer la imagen o el enlace de **otra** persona no funciona. Eco
> abre el transporte con `requireSealed` y `fetchPublic` (`@dotrino/content-client` 0.3.1)
> pide en claro, así que el transporte rechaza el pedido (`unsealed`).

## Guardar una copia de tus ecos (opt-in, por eco)

Eco es **efímero**: el beacon geo dura 24 h y lo que sobrevive es la copia local de
quien lo guardó. Con un [content node](https://content.dotrino.com/) propio encendido,
Eco ofrece además **guardar una copia tuya en tu propia máquina** — y eso cambia lo que
la app promete, así que se pide **eco a eco** y nunca se hace por detrás. Se puede pedir al
publicar o después, y también dejar de guardarla.

- **Lo efímero sigue siendo el default.** El interruptor del composer no se recuerda
  entre un eco y otro: publicar creyendo que se borra solo y toparte el enlace vivo un
  año después es exactamente lo que no hacemos.
- **Va cifrada.** El node guarda bytes que no puede leer; la llave sale en el
  `#fragment` del enlace y nunca llega a un servidor. Esa copia solo la abre un aparato de
  tu cuenta; lo que abre otra persona es la copia pública, que al guardar deja de caducar.
- **Sin node, Eco funciona igual.** El interruptor no aparece y ya está. Ninguna app del
  ecosistema puede exigir que tengas una máquina encendida.
- **El reparto con el almacén** (CONVENCIONES §4): en el `@dotrino/store` vive el
  **índice** de lo guardado —qué eco es qué `cid`—, porque tiene que estar disponible
  aunque la máquina esté apagada; en el content viven **los bytes**, que es un objeto
  firmado e inmutable y por eso encaja en el direccionado por hash. La línea de tiempo
  no es un blob: es una lista que crece.
