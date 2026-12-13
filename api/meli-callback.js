/**
 * Endpoint de Callback para recibir la autorización de Mercado Libre
 * e intercambiar el código por tokens de acceso.
 */

const { exchangeCodeForToken } = require('../../lib/mercadolibre-client');

module.exports = async (req, res) => {
  const code = req.query.code;
  const error = req.query.error;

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
          <p style="color: #94A3B8; font-size: 13px;">Copiá estos valores en las variables de entorno de Vercel para mantener la sincronización activa.</p>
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
};
