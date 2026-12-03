// Métricas de campo (RUM): recibe lo que mide el navegador y lo deja en el log.
// Sin almacenamiento ni dependencias: una línea por visita, legible en Vercel.

const LIMITES = {
  lcp: 60000,
  cls: 5,
  inp: 60000,
  ttfb: 60000,
};

function numero(valor, tope) {
  const n = Number(valor);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(Math.min(n, tope) * 1000) / 1000;
}

function texto(valor, maximo) {
  return String(valor || "").replace(/[^\w\/\-\.]/g, "").slice(0, maximo);
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método no permitido" });
    return;
  }

  let datos = req.body;
  if (typeof datos === "string") {
    try {
      datos = JSON.parse(datos);
    } catch {
      datos = {};
    }
  }
  if (!datos || typeof datos !== "object") datos = {};

  const muestra = {
    tipo: "rum",
    ruta: texto(datos.path, 60) || "/",
    lcp: numero(datos.lcp, LIMITES.lcp),
    cls: numero(datos.cls, LIMITES.cls),
    inp: numero(datos.inp, LIMITES.inp),
    ttfb: numero(datos.ttfb, LIMITES.ttfb),
    ancho: numero(datos.vw, 4000),
    conexion: texto(datos.conn, 12) || null,
    memoria: numero(datos.memoria, 16),
    tipoNavegacion: texto(datos.nav, 12) || null,
  };

  // Una sola línea por visita: se lee en Vercel > Logs buscando "rum".
  console.log(JSON.stringify(muestra));
  res.status(204).end();
};
