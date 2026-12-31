// The dates Maja can't take. Only plain dates are accepted, stored or returned: never titles, names or reasons
import { timingSafeEqual, createHash } from 'node:crypto';
import { get, put } from '@vercel/blob';

const FILE = 'unavailable-dates.json';
const TOO_OLD = 3 * 24 * 60 * 60 * 1000; // after three days without an update, show no dates rather than old ones

const reply = (body, status = 200, cache = 'no-store') => Response.json(body, { status, headers: { 'Cache-Control': cache } });
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton' }).format(new Date());
const isDate = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
const digest = s => createHash('sha256').update(s).digest();

export async function GET() {
  try {
    const file = await get(FILE, { access: 'private', useCache: false });
    if (file?.statusCode !== 200) return reply({ dates: null });
    const { updated, dates } = await new Response(file.stream).json();
    if (!(Date.now() - Date.parse(updated) < TOO_OLD)) return reply({ dates: null });
    const from = today();
    return reply({ updated, dates: dates.filter(d => d >= from) }, 200, 'public, max-age=0, s-maxage=900');
  } catch {
    return reply({ dates: null });
  }
}

export async function POST(request) {
  const key = process.env.DATES_KEY, sent = request.headers.get('authorization') ?? '';
  if (!key || !timingSafeEqual(digest(sent), digest('Bearer ' + key))) return reply({ error: 'Not allowed' }, 401);
  let body;
  try { body = JSON.parse(await request.text()); } catch { return reply({ error: 'Send JSON' }, 400); }
  const ok = body && Object.keys(body).join() === 'dates' && Array.isArray(body.dates) && body.dates.length <= 500 && body.dates.every(isDate);
  if (!ok) return reply({ error: 'Send dates only, as YYYY-MM-DD' }, 400);
  const dates = [...new Set(body.dates)].sort();
  await put(FILE, JSON.stringify({ updated: new Date().toISOString(), dates }), { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60 });
  return reply({ saved: dates.length });
}
