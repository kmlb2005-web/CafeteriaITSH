// Fixture del build del frontend para spa.test.ts (spec 015).
// El service worker real vive en frontend/public/sw.js y usa skipWaiting +
// clients.claim; aquí basta un archivo con extensión .js para comprobar que
// el backend lo sirve con su content-type y no cae al fallback SPA.
const VERSION = 'v1'

export default VERSION
