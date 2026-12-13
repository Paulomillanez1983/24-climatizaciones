/**
 * API unificada para integraciones de Mercado Libre
 * Consolida consulta de precios y callback de autorización en un solo archivo
 * para optimizar la cuota de funciones serverless de Vercel.
 */

const { syncPrices } = require('../scripts/sync-meli-prices');
const { exchangeCodeForToken } = require('../lib/mercadolibre-client');

module.exports = async (req, res) => {
  const { action, code, error } = req.query;

  // 1. Manejo de Callback OAuth
  if (action === 'callback' || code || error) {
    if (error) {
      return res.status(400).send(`
        <html>
          <body style="font-family: sans-serif; padding: 40px; text-align: center;">
            <h2 style="color: #dc2626;">Error de autorización</h2>
            <p>${error}: ${req.query.error_description || ''}</p>
          </body>
        </html>
      `);
    }

    if (!code) {
      return res.status(400).send('Falta el parámetro "code" en la solicitud.');
    }

    try {
      const tokenData = await exchangeCodeForToken(code);
      return res.status(200).send(`
        <html>
          <body style="font-family: sans-serif; padding: 40px; text-align: center; background: #070F1E; color: #fff;">
            <h2 style="color: #00D2FF;">¡Conexión con Mercado Libre Exitosa!</h2>
            <p>Se generó el Access Token para la consulta de precios.</p>
            <div style="background: rgba(255,255,255,0.08); padding: 15px; border-radius: 10px; max-width: 500px; margin: 20px auto; word-break: break-all; font-family: monospace; text-align: left;">
              <strong>MELI_ACCESS_TOKEN:</strong><br>${tokenData.access_token}<br><br>
              <strong>MELI_REFRESH_TOKEN:</strong><br>${tokenData.refresh_token}
            </div>
            <p style="color: #94A3B8; font-size: 13px;">Copiá estos valores en las variables de entorno de Vercel.</p>
          </body>
        </html>
      `);
    } catch (err) {
      return res.status(500).send(`
        <html>
          <body style="font-family: sans-serif; padding: 40px; text-align: center;">
            <h2 style="color: #dc2626;">Error al obtener tokens</h2>
            <p>${err.message}</p>
          </body>
        </html>
      `);
    }
  }

  // 2. Consulta de Precios Sincronizados
  res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=43200');
  res.setHeader('Content-Type', 'application/json');

  try {
    const data = await syncPrices();
    return res.status(200).json({
      ok: true,
      timestamp: new Date().toISOString(),
      source: 'Mercado Libre Argentina (MLA API)',
      data
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: 'Error al sincronizar precios de referencia',
      details: err.message
    });
  }
};
