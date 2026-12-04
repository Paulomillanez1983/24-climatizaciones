/**
 * /api/ubicacion
 *
 * Guarda dónde hay que ir. El cliente puede marcar "mi ubicación" desde el
 * celular o escribir la dirección a mano; en los dos casos queda un registro
 * con coordenadas para que el técnico llegue sin preguntar de nuevo.
 *
 *   POST  (publico) { direccion, lat, lng, servicio }  -> alta
 *   GET ?admin=1 (admin) listado de las últimas 100
 */

const {
  sendJson,
  readJsonBody,
  sanitizeText,
  hasStorage,
  requireAdmin,
  readCollection,
  writeCollection,
  makeId,
  MAX_RECORDS,
} = require("../lib/store");

const PATH = "admin/ubicaciones.json";

function limpio(valor, maximo) {
  return sanitizeText(valor, maximo);
}

function coordenadas(lat, lng) {
  const a = Number(lat);
  const b = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (a < -90 || a > 90 || b < -180 || b > 180) return null;
  return { lat: Number(a.toFixed(6)), lng: Number(b.toFixed(6)) };
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    if (!requireAdmin(req, res)) return;
    const items = await readCollection(PATH);
    sendJson(res, 200, { ok: true, total: items.length, items: items.slice(-100).reverse() });
    return;
  }

  if (req.method === "DELETE") {
    if (!requireAdmin(req, res)) return;
    const id = String((req.query && req.query.id) || "").trim();
    if (!id) {
      sendJson(res, 400, { ok: false, error: "Falta el id" });
      return;
    }
    const items = await readCollection(PATH);
    const quedan = items.filter((x) => x.id !== id);
    if (quedan.length === items.length) {
      sendJson(res, 404, { ok: false, error: "No existe" });
      return;
    }
    await writeCollection(PATH, quedan);
    sendJson(res, 200, { ok: true, borrados: items.length - quedan.length });
    return;
  }

  if (req.method !== "POST") {
    sendJson(res, 405, { ok: false, error: "Método no permitido" });
    return;
  }

  if (!hasStorage()) {
    sendJson(res, 503, { ok: false, error: "Sin almacenamiento configurado" });
    return;
  }

  const body = await readJsonBody(req);
  const direccion = limpio(body.direccion, 200);
  const servicio = limpio(body.servicio, 60);
  const punto = coordenadas(body.lat, body.lng);

  const mandaronCoords = body.lat !== undefined && body.lat !== null && body.lat !== '' || body.lng !== undefined && body.lng !== null && body.lng !== '';
  if (mandaronCoords && !punto) {
    sendJson(res, 400, { ok: false, error: 'La ubicación no es válida' });
    return;
  }

  if (!direccion && !punto) {
    sendJson(res, 400, { ok: false, error: "Falta la dirección o la ubicación" });
    return;
  }

  const registro = {
    id: makeId("UBI"),
    direccion,
    servicio,
    coords: punto,
    origen: limpio(body.origen, 30) || "portada",
    creadoEn: new Date().toISOString(),
  };

  try {
    const items = await readCollection(PATH);
    const recortado = items.concat(registro).slice(-MAX_RECORDS);
    await writeCollection(PATH, recortado);
  } catch (error) {
    sendJson(res, 500, { ok: false, error: "No se pudo guardar la ubicación" });
    return;
  }

  sendJson(res, 201, { ok: true, id: registro.id });
};
