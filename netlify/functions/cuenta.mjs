// /cuenta/ de taxcerteza.mx: acceso con Google o con un codigo por correo, y las licencias de quien entro. La logica y las
// variables que necesita estan en netlify/lib/cuenta.mjs; la pagina, en cuenta/index.html. Rutas:
//   GET  /cuenta/entrar/google, /cuenta/volver     ida y vuelta con Google
//   POST /cuenta/correo {correo}                   manda el codigo de un solo uso
//   POST /cuenta/codigo {correo, codigo}           lo comprueba y abre la sesion
//   GET  /cuenta/datos                             ordenes y licencias de la sesion
//   POST /cuenta/reclamar {codigo}                 anade una compra con su codigo de activacion
//   POST /cuenta/portal {orden}                    enlace a la pagina de Stripe para la renovacion y la tarjeta
//   POST /cuenta/salir
import { atender } from '../lib/cuenta.mjs';

const env = k => (globalThis.Netlify && Netlify.env.get(k)) || process.env[k] || '';

export default (req, context) => atender(req, { env, ip: (context && context.ip) || '' });

export const config = {
  path: ['/cuenta/entrar/google', '/cuenta/volver', '/cuenta/correo', '/cuenta/codigo', '/cuenta/datos', '/cuenta/reclamar', '/cuenta/portal', '/cuenta/salir'],
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
