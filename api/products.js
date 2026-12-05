// GET /api/products: the product list shown on the website.
import { json, readProducts } from './_lib.js';
import defaults from './_default-products.json' with { type: 'json' };

export async function GET(request) {
  const fresh = new URL(request.url).searchParams.has('fresh');
  try {
    const data = (await readProducts()) || defaults;
    return json(data, 200, fresh ? {} : { 'cache-control': 'public, max-age=0, s-maxage=15, stale-while-revalidate=300' });
  } catch (e) {
    console.error(e);
    return json({ error: 'Could not load products' }, 500);
  }
}
