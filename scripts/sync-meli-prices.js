/**
 * 24 Climatizaciones - Sincronizador de Precios de Referencia (Mercado Libre Argentina)
 * ===================================================================================
 * Consulta la API oficial de Mercado Libre (MLA) para obtener precios de mercado
 * actualizados de insumos testigo (cobre, kit de instalación, cable, ménsulas, gas)
 * y calcular medianas de referencia sin depender de scraping inestable.
 */

const https = require('https');

const SEARCH_TARGETS = [
  {
    key: 'materialsKit',
    query: 'kit instalacion aire acondicionado 3000 frigorias',
    label: 'Kit de materiales de instalación (3m + ménsula)',
    filterMin: 30000,
    filterMax: 140000
  },
  {
    key: 'pipePerMeter',
    query: 'caño cobre refrigeracion 1/4 y 3/8 metro',
    label: 'Metro de cañería de cobre (1/4 + 3/8)',
    filterMin: 4000,
    filterMax: 25000
  },
  {
    key: 'gasCharge',
    query: 'gas refrigerante r410a garrafa kilo',
    label: 'Refrigerante R410A de recarga',
    filterMin: 35000,
    filterMax: 150000
  }
];

function fetchMeli(query) {
  return new Promise((resolve, reject) => {
    const token = process.env.MELI_ACCESS_TOKEN;
    const headers = { 'User-Agent': '24Climatizaciones-PricingSync/1.0' };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const url = `https://api.mercadolibre.com/sites/MLA/search?q=${encodeURIComponent(query)}&limit=15`;
    const req = https.get(url, { headers }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          if (res.statusCode === 403 || res.statusCode === 401) {
            console.log(`  [Aviso] Endpoint MLA requiere autenticación OAuth (MELI_ACCESS_TOKEN). Status: ${res.statusCode}`);
            return resolve([]);
          }
          const json = JSON.parse(data);
          resolve(json.results || []);
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(8000, () => {
      req.destroy();
      reject(new Error('Timeout al consultar Mercado Libre'));
    });
  });
}

function calculateMedian(numbers) {
  if (!numbers.length) return 0;
  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

async function syncPrices() {
  console.log('=== 24 CLIMATIZACIONES | SINCRONIZADOR DE PRECIOS MERCADO LIBRE ===\n');
  const results = {};

  for (const target of SEARCH_TARGETS) {
    try {
      console.log(`Consultando API para: "${target.label}"...`);
      const items = await fetchMeli(target.query);
      
      const validPrices = items
        .map(i => Number(i.price))
        .filter(p => !isNaN(p) && p >= target.filterMin && p <= target.filterMax);

      if (validPrices.length >= 3) {
        const median = calculateMedian(validPrices);
        const min = Math.min(...validPrices);
        const max = Math.max(...validPrices);
        results[target.key] = {
          label: target.label,
          medianPrice: median,
          minPrice: min,
          maxPrice: max,
          sampleCount: validPrices.length,
          status: 'OK'
        };
        console.log(`  -> Mediana relevada: $ ${median.toLocaleString('es-AR')} (Rango: $ ${min.toLocaleString('es-AR')} - $ ${max.toLocaleString('es-AR')} | ${validPrices.length} muestras)\n`);
      } else {
        console.log(`  -> Advertencia: No se obtuvieron suficientes muestras válidas para ${target.key}.\n`);
      }
    } catch (err) {
      console.error(`  -> Error consultando ${target.key}:`, err.message);
    }
  }

  return results;
}

if (require.main === module) {
  syncPrices().then(res => {
    console.log('Resumen de sincronización finalizado:');
    console.log(JSON.stringify(res, null, 2));
  });
}

module.exports = { syncPrices, SEARCH_TARGETS };
