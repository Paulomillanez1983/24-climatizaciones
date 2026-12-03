/**
 * /api/notify-test
 *
 * Prueba del aviso por WhatsApp. Sirve para confirmar, sin esperar a que entre
 * un pedido real, que el numero configurado recibe el mensaje.
 *
 *   GET   (admin) ->  { ok, notifications }   estado de la configuracion
 *   POST  (admin) ->  { ok, notice }          manda un aviso de ejemplo
 *
 * Si no hay ningun canal configurado responde ok:false y explica cual falta.
 * Nunca inventa un envio: el resultado es el que devolvio el proveedor.
 */

const notify = require('../lib/notify');
const { sendJson, requireAdmin } = require('../lib/store');

function sampleLead() {
  return {
    id: 'PED-DEMO-0001',
    name: 'Cliente de prueba',
    phone: '+5493510000000',
    address: 'Av. Colón 1234, Córdoba Capital',
    module: 'air-install',
    problem: 'Prueba del aviso automático. Si estás leyendo esto, las notificaciones funcionan.',
    status: 'nuevo',
    coords: { lat: -31.4201, lng: -64.1888 },
    quote: {
      moduleLabel: 'Aire acondicionado · Instalación',
      estimate: 0,
      low: 0,
      high: 0
    }
  };
}

module.exports = async function notifyTest(request, response) {
  if (!requireAdmin(request, response)) return;

  const status = notify.describe();

  if (request.method === 'GET') {
    sendJson(response, 200, { ok: true, notifications: status });
    return;
  }

  if (request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST');
    sendJson(response, 405, { ok: false, error: 'method_not_allowed' });
    return;
  }

  if (!status.configured) {
    sendJson(response, 200, {
      ok: false,
      error: 'not_configured',
      notifications: status,
      hint: 'Cargá WHATSAPP_TOKEN + WHATSAPP_PHONE_ID (camino oficial) o CALLMEBOT_API_KEY (prueba rápida) en Vercel y volvé a probar.'
    });
    return;
  }

  const notice = await notify.notifyLead(sampleLead(), 'nuevo');
  sendJson(response, 200, { ok: notice.ok, notice, notifications: status });
};
