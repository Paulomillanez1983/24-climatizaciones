/**
 * 24 Climatizaciones - Cliente y Gestor OAuth de Mercado Libre
 * ============================================================
 * Extraído y adaptado de promo-automation-romina para el entorno de 24 Climatizaciones.
 * Gestiona el intercambio de tokens OAuth 2.0, refresh automático y consultas autenticadas.
 */

const https = require('https');

const ML_CONFIG = {
  clientId: process.env.ML_CLIENT_ID || '5179195396333432',
  clientSecret: process.env.ML_CLIENT_SECRET || '',
  redirectUri: process.env.ML_REDIRECT_URI || 'https://24-climatizaciones.vercel.app/api/meli-callback',
  siteId: 'MLA'
};

/**
 * Genera la URL para iniciar la autorización con Mercado Libre
 */
function getAuthorizationUrl(state = '24clima_auth') {
  return `https://auth.mercadolibre.com.ar/authorization?response_type=code&client_id=${ML_CONFIG.clientId}&redirect_uri=${encodeURIComponent(ML_CONFIG.redirectUri)}&state=${state}`;
}

/**
 * Intercambia el código de autorización por un access_token y refresh_token
 */
function exchangeCodeForToken(code) {
  return new Promise((resolve, reject) => {
    const payload = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: ML_CONFIG.clientId,
      client_secret: ML_CONFIG.clientSecret,
      code: code,
      redirect_uri: ML_CONFIG.redirectUri
    }).toString();

    const options = {
      hostname: 'api.mercadolibre.com',
      path: '/oauth/token',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json',
        'User-Agent': '24Climatizaciones-PricingSync/1.0'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(json);
          } else {
            reject(new Error(json.message || `Error HTTP ${res.statusCode} al obtener token`));
          }
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

/**
 * Refresca un token vencido usando el refresh_token
 */
function refreshToken(currentRefreshToken) {
  return new Promise((resolve, reject) => {
    const payload = new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: ML_CONFIG.clientId,
      client_secret: ML_CONFIG.clientSecret,
      refresh_token: currentRefreshToken
    }).toString();

    const options = {
      hostname: 'api.mercadolibre.com',
      path: '/oauth/token',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json',
        'User-Agent': '24Climatizaciones-PricingSync/1.0'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(json);
          } else {
            reject(new Error(json.message || `Error HTTP ${res.statusCode} al refrescar token`));
          }
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

module.exports = {
  ML_CONFIG,
  getAuthorizationUrl,
  exchangeCodeForToken,
  refreshToken
};
