// Shared helpers for the website admin API.
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { head, BlobNotFoundError } from '@vercel/blob';

const PROJECT = 'kadij-crm'; // the Firebase project the CRM already uses for sign-in
const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));

// Who may change the website. Override with the ADMIN_EMAILS env var (comma separated).
const ADMINS = (process.env.ADMIN_EMAILS || 'rashidp.connect@gmail.com,fidhafidhz123@gmail.com')
  .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

export const DATA_PATH = 'site/products.json';

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });

// Checks the Firebase sign-in token sent by the admin page. Returns the email or throws.
export async function requireAdmin(request) {
  const m = /^Bearer (.+)$/.exec(request.headers.get('authorization') || '');
  if (!m) throw json({ error: 'Please sign in again.' }, 401);
  let payload;
  try {
    ({ payload } = await jwtVerify(m[1], JWKS, { issuer: 'https://securetoken.google.com/' + PROJECT, audience: PROJECT }));
  } catch {
    throw json({ error: 'Your sign-in has expired. Please sign in again.' }, 401);
  }
  const email = String(payload.email || '').toLowerCase();
  if (!ADMINS.includes(email)) throw json({ error: 'This account is not allowed to edit the website.' }, 403);
  return email;
}

// Reads the saved product list from Blob storage; null if nothing has been saved yet.
export async function readProducts() {
  let meta;
  try { meta = await head(DATA_PATH); } catch (e) { if (e instanceof BlobNotFoundError) return null; throw e; }
  const r = await fetch(meta.url + '?v=' + new Date(meta.uploadedAt).getTime(), { cache: 'no-store' });
  if (!r.ok) throw new Error('Could not read products (' + r.status + ')');
  return r.json();
}
