// POST /api/upload: stores one product photo (admins only). The admin page resizes photos before sending.
import { put } from '@vercel/blob';
import { json, requireAdmin } from './_lib.js';

const TYPES = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };

export async function POST(request) {
  try { await requireAdmin(request); } catch (r) { return r; }
  const type = (request.headers.get('content-type') || '').split(';')[0];
  if (!TYPES[type]) return json({ error: 'Please upload a JPG, PNG or WebP photo.' }, 415);
  const buf = await request.arrayBuffer();
  if (!buf.byteLength) return json({ error: 'The photo was empty.' }, 400);
  if (buf.byteLength > 4 * 1024 * 1024) return json({ error: 'That photo is too large.' }, 413);
  const blob = await put('products/photo.' + TYPES[type], buf, {
    access: 'public', addRandomSuffix: true, contentType: type, cacheControlMaxAge: 31536000
  });
  return json({ url: blob.url });
}
