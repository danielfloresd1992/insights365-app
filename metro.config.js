// @ts-check
const { getDefaultConfig } = require('expo/metro-config')
const { Readable } = require('node:stream')

/*  METRO CON EL REENVÍO DE LA API PARA LA WEB
 *
 *  En la web la app pide la API a su propio dominio (/api_jarvis/…, ver libs/http.ts) y aquí se reenvía a la API de
 *  verdad, como hace Vite en insights365 (server.proxy) y Netlify publicado (_redirects). Así la cookie de sesión es
 *  del propio dominio y el navegador la guarda y la manda, sin CORS (la API no tiene en su lista el puerto de Expo).
 *  En el teléfono no se usa: la app habla directo con la API.
 *
 *  API_PROXY_TARGET en el entorno cambia a dónde se reenvía (por defecto, la API pública).
 */

// API_PROXY_TARGET = «a dónde va /api_jarvis»
const API_PROXY_TARGET = process.env.API_PROXY_TARGET || 'https://amazona365.ddns.net'

// HOP_HEADERS = «las cabeceras que son de esta conexión y no se reenvían»
const HOP_HEADERS = new Set(['host', 'connection', 'content-length', 'transfer-encoding', 'keep-alive', 'upgrade', 'origin', 'referer'])

// readBody = «el cuerpo de la petición entera» (el login manda JSON pequeño)
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', chunk => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

// apiProxy = «reenvía /api_jarvis… a la API y devuelve su respuesta tal cual, cookies incluidas»
async function apiProxy(req, res) {
  try {
    const headers = {}
    for (const [name, value] of Object.entries(req.headers)) {
      if (!HOP_HEADERS.has(name) && value !== undefined) headers[name] = Array.isArray(value) ? value.join(', ') : value
    }
    const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readBody(req)
    const answer = await fetch(new URL(req.url, API_PROXY_TARGET), { method: req.method, headers, body, redirect: 'manual' })
    res.statusCode = answer.status
    answer.headers.forEach((value, name) => {
      // fetch ya descomprimió el cuerpo: no se dice que va comprimido. Set-Cookie va aparte, una por una
      if (name === 'content-encoding' || name === 'content-length' || name === 'set-cookie' || name === 'transfer-encoding') return
      res.setHeader(name, value)
    })
    // La API marca su cookie Secure; en http://localhost el navegador la acepta igual (localhost cuenta como seguro)
    const cookies = answer.headers.getSetCookie()
    if (cookies.length) res.setHeader('set-cookie', cookies)
    if (!answer.body) return res.end()
    Readable.fromWeb(/** @type {any} */ (answer.body)).pipe(res)
  } catch (error) {
    res.statusCode = 502
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ status: 502, error: 'Bad gateway', message: `No se pudo hablar con la API (${API_PROXY_TARGET}).` }))
  }
}

const config = getDefaultConfig(__dirname)

const previousEnhance = config.server?.enhanceMiddleware
config.server = {
  ...config.server,
  enhanceMiddleware: (metroMiddleware, server) => {
    const next = previousEnhance ? previousEnhance(metroMiddleware, server) : metroMiddleware
    return (req, res, callNext) => {
      if (req.url && req.url.startsWith('/api_jarvis')) return void apiProxy(req, res)
      return next(req, res, callNext)
    }
  },
}

module.exports = config
