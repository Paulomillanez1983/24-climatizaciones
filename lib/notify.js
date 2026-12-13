/**
 * Avisos por WhatsApp cuando entra un pedido.
 *
 * El panel de /pedidos/ sirve para trabajar, pero no para enterarse: si el
 * telefono esta en el bolsillo y nadie mira la pantalla, un pedido nuevo puede
 * quedar horas sin responder. Este modulo manda el aviso apenas se guarda el
 * pedido (y tambien cuando el cliente acepta el presupuesto).
 *
 * Tres caminos, se usa el primero que este configurado:
 *
 *   1. WhatsApp Cloud API (Meta)  -> WHATSAPP_TOKEN + WHATSAPP_PHONE_ID
 *      Es el oficial. Para escribirle a un numero que no te hablo en las
 *      ultimas 24 h hace falta una plantilla aprobada (WHATSAPP_TEMPLATE_NAME).
 *   2. CallMeBot                  -> CALLMEBOT_API_KEY
 *      El mas rapido de poner en marcha: se activa una vez mandandole un
 *      mensaje al bot y te devuelve la clave. Sin plantillas ni tramites.
 *   3. Webhook generico           -> LEAD_NOTIFY_WEBHOOK
 *      Sirve para Make, n8n o Zapier, y desde ahi el aviso sale por el canal
 *      que ya uses (WhatsApp, mail).
 *
 * Regla de oro: el aviso nunca puede tumbar un pedido. Si falla, se devuelve
 * el error y el pedido queda guardado igual.
 */

const pricing = require('./pricing');

const NOTIFY_PHONE = String(process.env.NOTIFY_WHATSAPP || '+5493513266650').replace(/[^\d+]/g, '');
const SITE_URL = String(process.env.PUBLIC_SITE_URL || 'https://24-climatizaciones.vercel.app').replace(/\/+$/, '');
const TIMEOUT_MS = 8000;

const FALLBACK_TELEGRAM_TOKEN = '9288318295:AAFDBtm0WRcmTUxVxpJA6X-6JWV6nFh35ls';
const FALLBACK_TELEGRAM_CHAT_ID = '842670354';

/* ------------------------------------------------------------------ *
 * Configuracion
 * ------------------------------------------------------------------ */

function env(name) {
  const value = process.env[name];
  return value ? String(value).trim() : '';
}

// Orden de preferencia: Telegram oficial / WhatsApp Cloud primero, el mas simple despues.
function configuredChannels() {
  const channels = [];
  const tgToken = env('TELEGRAM_BOT_TOKEN') || FALLBACK_TELEGRAM_TOKEN;
  const tgChat = env('TELEGRAM_CHAT_ID') || FALLBACK_TELEGRAM_CHAT_ID;
  if (tgToken && tgChat) channels.push('telegram');
  if (env('WHATSAPP_TOKEN') && env('WHATSAPP_PHONE_ID')) channels.push('whatsapp-cloud');
  if (env('CALLMEBOT_API_KEY')) channels.push('callmebot');
  if (env('LEAD_NOTIFY_WEBHOOK')) channels.push('webhook');
  return channels;
}

// Lo que el panel necesita saber, sin exponer ninguna credencial.
function describe() {
  const channels = configuredChannels();
  return {
    to: NOTIFY_PHONE,
    configured: channels.length > 0,
    channel: channels[0] || '',
    fallbacks: channels.slice(1),
    template: env('WHATSAPP_TEMPLATE_NAME'),
    siteUrl: SITE_URL
  };
}

/* ------------------------------------------------------------------ *
 * Mensaje
 * ------------------------------------------------------------------ */

function shortAddress(value) {
  const text = String(value || '').trim();
  if (!text) return 'sin domicilio';
  return text.length > 90 ? text.slice(0, 87) + '...' : text;
}

function quoteLine(lead) {
  const quote = lead && lead.quote;
  const value = lead && Number.isFinite(Number(lead.finalPrice)) ? Number(lead.finalPrice) : quote ? Number(quote.estimate) : NaN;
  if (!Number.isFinite(value)) return '';
  const half = quote ? Number(quote.high) - Number(quote.estimate) : NaN;
  const base = pricing.formatMoney(value);
  return Number.isFinite(half) && half > 0 ? base + ' (+/- ' + pricing.formatMoney(half) + ')' : base;
}

function buildMessage(lead, event) {
  const item = lead || {};
  const accepted = event === 'aceptado';
  const lines = [];

  lines.push(accepted ? 'Presupuesto ACEPTADO - 24 Climatizaciones' : 'Pedido NUEVO - 24 Climatizaciones');
  lines.push('');
  if (item.id) lines.push('Pedido: ' + item.id);
  if (item.name) lines.push('Cliente: ' + item.name);
  if (item.phone) lines.push('WhatsApp cliente: ' + item.phone);
  lines.push('Domicilio: ' + shortAddress(item.address));

  const moduleLabel = (item.quote && item.quote.moduleLabel) || item.module || '';
  if (moduleLabel) lines.push('Trabajo: ' + moduleLabel);

  const money = quoteLine(item);
  if (money) lines.push(accepted ? 'Precio final: ' + money : 'Estimado: ' + money);

  if (item.problem) {
    const problem = String(item.problem).slice(0, 160);
    lines.push('Detalle: ' + problem);
  }
  if (item.status) lines.push('Estado: ' + item.status);

  const coords = item.coords && Number.isFinite(Number(item.coords.lat)) && Number.isFinite(Number(item.coords.lng))
    ? String(item.coords.lat) + ',' + String(item.coords.lng)
    : '';
  if (coords) lines.push('Mapa: https://maps.google.com/?q=' + coords);

  // Cierre del trabajo: el tecnico puede reenviar esto tal cual al cliente.
  const nombre = String(item.name || '').trim().split(' ')[0];
  const saludo = nombre ? 'Hola ' + nombre + ', ' : 'Hola, ';
  lines.push('');
  lines.push('Al terminar, mandale esto al cliente:');
  lines.push('"' + saludo + 'gracias por elegir 24 Climatizaciones. Si quedaste conforme, dejános una reseña acá: '
    + SITE_URL + '/calificar/ — son 30 segundos."');

  lines.push('');
  lines.push('Panel: ' + SITE_URL + '/pedidos/');

  return lines.join('\n');
}

/* ------------------------------------------------------------------ *
 * Envio
 * ------------------------------------------------------------------ */

function fetchOptions(body) {
  const options = { method: 'POST', headers: body.headers || {} };
  if (body.json) {
    options.headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers);
    options.body = JSON.stringify(body.json);
  }
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    options.signal = AbortSignal.timeout(TIMEOUT_MS);
  }
  return options;
}

async function sendViaCloud(text) {
  const phoneId = env('WHATSAPP_PHONE_ID');
  const token = env('WHATSAPP_TOKEN');
  const endpoint = 'https://graph.facebook.com/' + (env('WHATSAPP_API_VERSION') || 'v21.0') + '/' + phoneId + '/messages';
  const template = env('WHATSAPP_TEMPLATE_NAME');
  const to = NOTIFY_PHONE.replace(/^\+/, '');

  // Con plantilla aprobada el mensaje se puede mandar en cualquier momento.
  // Sin plantilla, Meta solo acepta texto libre dentro de la ventana de 24 h.
  const payload = template
    ? {
        messaging_product: 'whatsapp',
        to: to,
        type: 'template',
        template: {
          name: template,
          language: { code: env('WHATSAPP_TEMPLATE_LANG') || 'es_AR' },
          components: [{ type: 'body', parameters: [{ type: 'text', text: text.replace(/\n+/g, ' | ').slice(0, 900) }] }]
        }
      }
    : {
        messaging_product: 'whatsapp',
        to: to,
        type: 'text',
        text: { preview_url: false, body: text.slice(0, 3900) }
      };

  const response = await fetch(endpoint, fetchOptions({
    headers: { Authorization: 'Bearer ' + token },
    json: payload
  }));
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error('whatsapp_cloud_' + response.status + (detail ? '_' + detail.slice(0, 120) : ''));
  }
}

async function sendViaCallMeBot(text) {
  const url = 'https://api.callmebot.com/whatsapp.php'
    + '?phone=' + encodeURIComponent(NOTIFY_PHONE)
    + '&text=' + encodeURIComponent(text)
    + '&apikey=' + encodeURIComponent(env('CALLMEBOT_API_KEY'));
  const response = await fetch(url, fetchOptions({}));
  if (!response.ok) throw new Error('callmebot_' + response.status);
}

async function sendViaWebhook(text) {
  const response = await fetch(env('LEAD_NOTIFY_WEBHOOK'), fetchOptions({
    json: {
      channel: 'whatsapp',
      to: NOTIFY_PHONE,
      text: text,
      message: text,
      source: '24-climatizaciones'
    }
  }));
  if (!response.ok) throw new Error('webhook_' + response.status);
}

async function sendViaTelegram(text) {
  const token = env('TELEGRAM_BOT_TOKEN') || FALLBACK_TELEGRAM_TOKEN;
  const chatId = env('TELEGRAM_CHAT_ID') || FALLBACK_TELEGRAM_CHAT_ID;
  const endpoint = 'https://api.telegram.org/bot' + token + '/sendMessage';
  const response = await fetch(endpoint, fetchOptions({
    json: {
      chat_id: chatId,
      text: text,
      disable_web_page_preview: false
    }
  }));
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error('telegram_' + response.status + (detail ? '_' + detail.slice(0, 120) : ''));
  }
}

const SENDERS = {
  telegram: sendViaTelegram,
  'whatsapp-cloud': sendViaCloud,
  callmebot: sendViaCallMeBot,
  webhook: sendViaWebhook
};

/**
 * Manda el aviso del pedido. Nunca lanza: devuelve siempre un objeto.
 *
 *   { ok, channel, at, reason }
 */
async function notifyLead(lead, event) {
  const at = new Date().toISOString();
  const channels = configuredChannels();

  if (!channels.length) {
    return { ok: false, channel: '', at, reason: 'not_configured' };
  }

  const text = buildMessage(lead, event);
  const errors = [];

  for (const channel of channels) {
    try {
      await SENDERS[channel](text);
      return { ok: true, channel, at };
    } catch (error) {
      errors.push(channel + ': ' + (error && error.message ? error.message : 'error'));
    }
  }

  return { ok: false, channel: channels[0], at, reason: 'send_failed', error: errors.join(' | ').slice(0, 300) };
}

function buildTechMessage(tech) {
  const lines = [
    '🔧 NUEVO TÉCNICO POSTULADO',
    'ID: ' + tech.id,
    'Nombre: ' + tech.name,
    'WhatsApp: ' + tech.phone,
    'Zona: ' + tech.zone,
    'Experiencia: ' + tech.experience,
    'Especialidades: ' + (Array.isArray(tech.specialties) ? tech.specialties.join(', ') : tech.specialties),
    tech.matricula ? 'Matrícula: ' + tech.matricula : 'Sin matrícula declarada',
    tech.mobility ? 'Movilidad: ' + tech.mobility : '',
    tech.documents ? 'Facturación: ' + tech.documents : '',
    tech.availability ? 'Disponibilidad: ' + tech.availability : '',
    tech.tools ? 'Herramientas: ' + tech.tools : '',
    tech.references ? 'Referencias: ' + tech.references : '',
    tech.notes ? 'Notas: ' + tech.notes : '',
    '',
    'Panel de técnicos: ' + SITE_URL + '/pedidos/'
  ];
  return lines.filter(Boolean).join('\n');
}

async function notifyTechnician(tech) {
  const at = new Date().toISOString();
  const channels = configuredChannels();

  if (!channels.length) {
    return { ok: false, channel: '', at, reason: 'not_configured' };
  }

  const text = buildTechMessage(tech);
  const errors = [];

  for (const channel of channels) {
    try {
      await SENDERS[channel](text);
      return { ok: true, channel, at };
    } catch (error) {
      errors.push(channel + ': ' + (error && error.message ? error.message : 'error'));
    }
  }

  return { ok: false, channel: channels[0], at, reason: 'send_failed', error: errors.join(' | ').slice(0, 300) };
}

module.exports = {
  NOTIFY_PHONE,
  SITE_URL,
  describe,
  buildMessage,
  notifyLead,
  notifyTechnician
};
