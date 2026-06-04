// api/scrape.js — Vercel Serverless Function
// Scrapes: Pigmento (VTEX), Simplicity (VTEX), Mercado Libre (API oficial)
// GET /api/scrape?source=pigmento|simplicity|mercadolibre&q=sauvage

export const config = { maxDuration: 30 };

// ── VTEX helper ────────────────────────────────────────────────
async function fetchVtex(baseUrl, department, query, page = 0) {
  const perPage = 50;
  const from = page * perPage;
  const to = from + perPage - 1;

  let url;
  if (query) {
    url = `${baseUrl}/api/catalog_system/pub/products/search/${encodeURIComponent(query)}?_from=${from}&_to=${to}&O=OrderByTopSaleDESC`;
  } else {
    url = `${baseUrl}/api/catalog_system/pub/products/search?fq=c:${department}&_from=${from}&_to=${to}&O=OrderByTopSaleDESC`;
  }

  const res = await fetch(url, {
    headers: {
      'Accept': 'application/json',
      'User-Agent': 'Mozilla/5.0 (compatible; PriceBot/1.0)',
    },
  });

  if (!res.ok) throw new Error(`VTEX ${res.status}: ${url}`);
  const data = await res.json();

  // Parse total from header for pagination
  const total = parseInt(res.headers.get('REST-Content-Range')?.split('/')[1] || '0', 10);

  return { products: data, total };
}

function parseVtexProducts(products, source) {
  return products.map(p => {
    const sku = p.items?.[0];
    const sellers = sku?.sellers?.[0]?.commertialOffer;
    const price = sellers?.Price || 0;
    const listPrice = sellers?.ListPrice || 0;
    const available = (sellers?.AvailableQuantity || 0) > 0;
    const slug = p.linkText;
    const domain = source === 'pigmento'
      ? 'https://www.perfumeriaspigmento.com.ar'
      : 'https://www.simplicity.com.ar';

    return {
      source,
      nombre: p.productName,
      marca: p.brand,
      precio: price,
      precio_lista: listPrice,
      descuento: listPrice > price ? Math.round((1 - price / listPrice) * 100) : 0,
      disponible: available,
      link: `${domain}/${slug}/p`,
      imagen: p.items?.[0]?.images?.[0]?.imageUrl || '',
      fecha: new Date().toISOString().split('T')[0],
    };
  }).filter(p => p.precio > 0);
}

// ── Mercado Libre ──────────────────────────────────────────────
async function fetchMeli(query, limit = 50) {
  const url = `https://api.mercadolibre.com/sites/MLA/search?q=${encodeURIComponent(query + ' perfume')}&limit=${limit}&category=MLA1246`;
  const res = await fetch(url, {
    headers: { 'Accept': 'application/json' },
  });
  if (!res.ok) throw new Error(`MeLi ${res.status}`);
  const data = await res.json();

  return (data.results || []).map(item => ({
    source: 'mercadolibre',
    nombre: item.title,
    marca: item.attributes?.find(a => a.id === 'BRAND')?.value_name || '',
    precio: item.price,
    precio_lista: item.original_price || item.price,
    descuento: item.original_price
      ? Math.round((1 - item.price / item.original_price) * 100)
      : 0,
    disponible: item.available_quantity > 0,
    link: item.permalink,
    imagen: item.thumbnail?.replace('-I.jpg', '-O.jpg') || '',
    fecha: new Date().toISOString().split('T')[0],
    vendedor: item.seller?.nickname || '',
    condicion: item.condition === 'new' ? 'Nuevo' : 'Usado',
  }));
}

// ── VTEX category IDs ──────────────────────────────────────────
// Pigmento: perfume department = 5 (detected from URL structure)
// Simplicity: fragancias femeninas path = fragancias/femeninas/fragancias
const VTEX_CONFIGS = {
  pigmento: {
    baseUrl: 'https://www.perfumeriaspigmento.com.ar',
    department: '5',  // perfume category
    categoryPath: 'perfume',
  },
  simplicity: {
    baseUrl: 'https://www.simplicity.com.ar',
    department: null, // use path-based search
    categoryPath: 'fragancias/femeninas/fragancias',
  },
};

// ── Main handler ───────────────────────────────────────────────
export default async function handler(req, res) {
  // CORS — allow your Vercel domain and localhost
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const { source, q, page = '0' } = req.query;

  if (!source) {
    return res.status(400).json({ error: 'Parámetro source requerido: pigmento | simplicity | mercadolibre' });
  }

  try {
    let results = [];

    // ── Pigmento ──
    if (source === 'pigmento') {
      const cfg = VTEX_CONFIGS.pigmento;
      const pageNum = parseInt(page, 10);

      let vtexData;
      if (q) {
        vtexData = await fetchVtex(cfg.baseUrl, cfg.department, q, pageNum);
      } else {
        // Fetch all perfumes — try category search
        vtexData = await fetchVtex(cfg.baseUrl, cfg.department, null, pageNum);
      }

      results = parseVtexProducts(vtexData.products, 'pigmento');

      return res.status(200).json({
        source: 'pigmento',
        query: q || null,
        page: pageNum,
        total: vtexData.total,
        hasMore: vtexData.total > (pageNum + 1) * 50,
        count: results.length,
        productos: results,
        timestamp: new Date().toISOString(),
      });
    }

    // ── Simplicity ──
    if (source === 'simplicity') {
      const cfg = VTEX_CONFIGS.simplicity;
      const pageNum = parseInt(page, 10);
      const perPage = 50;
      const from = pageNum * perPage;
      const to = from + perPage - 1;

      let url;
      if (q) {
        url = `${cfg.baseUrl}/api/catalog_system/pub/products/search/${encodeURIComponent(q)}?_from=${from}&_to=${to}&O=OrderByTopSaleDESC`;
      } else {
        // Use the category path approach for VTEX store framework
        url = `${cfg.baseUrl}/fragancias/femeninas/fragancias/_search?_from=${from}&_to=${to}&O=OrderByTopSaleDESC`;
      }

      const fetchRes = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'Mozilla/5.0 (compatible; PriceBot/1.0)',
          'Content-Type': 'application/json',
        },
      });

      if (!fetchRes.ok) {
        // Fallback: try the generic search endpoint
        const fallbackUrl = `${cfg.baseUrl}/api/catalog_system/pub/products/search?fq=H:5&_from=${from}&_to=${to}`;
        const fallbackRes = await fetch(fallbackUrl, {
          headers: { 'Accept': 'application/json' },
        });
        if (!fallbackRes.ok) throw new Error(`Simplicity ${fallbackRes.status}`);
        const fallbackData = await fallbackRes.json();
        results = parseVtexProducts(fallbackData, 'simplicity');
      } else {
        const data = await fetchRes.json();
        results = parseVtexProducts(Array.isArray(data) ? data : (data.products || []), 'simplicity');
      }

      return res.status(200).json({
        source: 'simplicity',
        query: q || null,
        page: pageNum,
        count: results.length,
        productos: results,
        timestamp: new Date().toISOString(),
      });
    }

    // ── Mercado Libre ──
    if (source === 'mercadolibre') {
      if (!q) {
        return res.status(400).json({ error: 'Mercado Libre requiere el parámetro q (nombre del perfume)' });
      }
      results = await fetchMeli(q, 20);
      return res.status(200).json({
        source: 'mercadolibre',
        query: q,
        count: results.length,
        productos: results,
        timestamp: new Date().toISOString(),
      });
    }

    return res.status(400).json({ error: `Source inválido: ${source}` });

  } catch (err) {
    console.error('[scrape error]', err);
    return res.status(500).json({
      error: err.message,
      source,
      timestamp: new Date().toISOString(),
    });
  }
}
