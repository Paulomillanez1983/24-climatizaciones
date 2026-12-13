/**
 * Endpoint serverless para consultar precios de insumos en tiempo real
 * utilizando la API oficial de Mercado Libre Argentina (MLA)
 */

const { syncPrices } = require('../../scripts/sync-meli-prices');

module.exports = async (req, res) => {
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
  } catch (error) {
    return res.status(500).json({
      ok: false,
      error: 'Error al sincronizar precios de referencia',
      details: error.message
    });
  }
};
