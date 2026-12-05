// POST /api/save: replaces the whole product list (admins only).
import { put, del } from '@vercel/blob';
import { json, requireAdmin, readProducts, DATA_PATH } from './_lib.js';

const str = (v, max) => String(v ?? '').trim().slice(0, max);
const isImg = u => typeof u === 'string' && (/^\/img\/[\w.-]+\.webp$/.test(u) || /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/products\/[\w./-]+$/i.test(u));

export async function POST(request) {
  let email;
  try { email = await requireAdmin(request); } catch (r) { return r; }

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad request' }, 400); }
  if (!Array.isArray(body?.products) || body.products.length > 500) return json({ error: 'Bad request' }, 400);

  const seen = new Set();
  const products = [];
  for (const p of body.products) {
    const name = str(p?.name, 80);
    if (!name) return json({ error: 'Every piece needs a name.' }, 400);
    let id = str(p.id, 60).toLowerCase().replace(/[^a-z0-9-]/g, '') || Math.random().toString(36).slice(2, 10);
    while (seen.has(id)) id += '-2';
    seen.add(id);
    const price = p.price === null || p.price === '' || p.price === undefined ? null : Math.round(Number(p.price));
    if (price !== null && !(price >= 0 && price < 10000000)) return json({ error: 'Check the price for ' + name + '.' }, 400);
    const imgs = (Array.isArray(p.imgs) ? p.imgs : []).filter(isImg).slice(0, 20);
    products.push({
      id, c: str(p.c, 40) || 'Other', name, price, imgs,
      alt: str(p.alt, 160), soldOut: !!p.soldOut, hidden: !!p.hidden
    });
  }

  // remember which uploaded photos are no longer used, so they can be removed after saving
  let old = null;
  try { old = await readProducts(); } catch {}
  // if someone else saved since this page loaded, don't overwrite their changes
  if (old?.updatedAt && body.base !== old.updatedAt) {
    return json({ error: 'The website was changed from another device. Reload to see the latest, then make your change again.', conflict: true }, 409);
  }

  const data = { products, updatedAt: new Date().toISOString(), updatedBy: email };
  await put(DATA_PATH, JSON.stringify(data), {
    access: 'public', addRandomSuffix: false, allowOverwrite: true,
    contentType: 'application/json', cacheControlMaxAge: 60
  });

  if (old?.products) {
    const keep = new Set(products.flatMap(p => p.imgs));
    const gone = old.products.flatMap(p => p.imgs || []).filter(u => u.startsWith('https://') && !keep.has(u));
    if (gone.length) await del(gone).catch(e => console.error('cleanup', e));
  }
  return json(data);
}
