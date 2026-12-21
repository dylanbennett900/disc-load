import { createClient } from 'jsr:@supabase/supabase-js@2';

// Public coaching application from dbsportperformance.com/guide.
// Saves to coach_leads (service role only) and adds a DBSP > Coaching to-do so it shows on the Hub's Today view.
// No email: the conversation carries on in Instagram DMs.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, apikey, authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const SPORTS = ['Ultimate frisbee', 'Rugby', 'Other'];
const LEVELS = ['Social / club', 'State / rep', 'National', 'Pro / semi-pro'];
const NEXT = ['Trials / selection', 'Season start', 'Tournament', 'Nothing locked in'];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}
const txt = (v: unknown, n: number) => String(v ?? '').replace(/\s+\n/g, '\n').trim().slice(0, n) || null;
const one = (v: unknown, list: string[]) => (list.includes(String(v)) ? String(v) : null);
async function hash(s: string) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('dbsp-lead:' + s)));
  return Array.from(b.slice(0, 12)).map((x) => x.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  let b: any = {};
  try { b = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  if (b.website) return json({ ok: true }); // honeypot: bots fill every field

  const name = txt(b.name, 80);
  let ig = txt(b.instagram, 60);
  if (ig) ig = ig.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '').replace(/^@+/, '');
  if (ig && !/^[A-Za-z0-9._]{1,30}$/.test(ig)) return json({ error: 'That Instagram handle doesn\'t look right' }, 400);
  if (!name) return json({ error: 'Add your name' }, 400);
  if (!ig) return json({ error: 'Add your Instagram handle so I can find your DM' }, 400);

  let sport = one(b.sport, SPORTS);
  if (sport === 'Other') sport = txt(b.sport_other, 40) ? 'Other: ' + txt(b.sport_other, 40) : 'Other';
  if (!sport) return json({ error: 'Pick your sport' }, 400);
  const nextDate = /^\d{4}-\d{2}-\d{2}$/.test(String(b.next_date || '')) ? String(b.next_date) : null;
  const row = {
    name, instagram: ig, sport,
    team: txt(b.team, 100),
    level: one(b.level, LEVELS),
    injuries: txt(b.injuries, 800),
    injured_now: b.injured_now === true,
    work_ons: txt(b.work_ons, 800),
    next_type: one(b.next_type, NEXT),
    next_date: nextDate,
    source: txt(b.source, 40) || 'guide-page',
  };

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  const ipHash = ip ? await hash(ip) : null;
  if (ipHash) {
    const r = await db.from('coach_leads').select('id', { count: 'exact', head: true }).eq('ip_hash', ipHash).gte('created_at', new Date(Date.now() - 3600e3).toISOString());
    if ((r.count || 0) >= 3) return json({ error: 'Already got your application. DM me COACHING and we\'ll go from there.' }, 429);
  }

  // Hub to-do (DBSP > Coaching), due today
  const syd = new Date(new Date().toLocaleString('en-US', { timeZone: 'Australia/Sydney' }));
  const today = syd.getFullYear() + '-' + String(syd.getMonth() + 1).padStart(2, '0') + '-' + String(syd.getDate()).padStart(2, '0');
  const bits = [sport, [row.team, row.level].filter(Boolean).join(', '), row.injured_now ? 'Injured now (rehab lead)' : null,
    row.next_type && row.next_type !== 'Nothing locked in' ? row.next_type + (nextDate ? ' ' + nextDate : '') : null].filter(Boolean);
  const m = await db.from('coach_todos').select('sort').order('sort', { ascending: false }).limit(1);
  const todo = await db.from('coach_todos').insert({
    section: 'DBSP', stream: 'Coaching', status: 'open', due_date: today,
    title: 'New lead: ' + name + ' (@' + ig + ')' + (row.injured_now ? ' · rehab' : ''),
    detail: bits.join(' · ') + '\nSee the Leads tab for their answers.',
    link: 'https://instagram.com/' + ig,
    sort: ((m.data?.[0] as any)?.sort || 0) + 10,
  }).select('id').single();

  const r = await db.from('coach_leads').insert({ ...row, ip_hash: ipHash, todo_id: todo.data?.id || null }).select('id').single();
  if (r.error) return json({ error: 'Something went wrong. DM me COACHING on Instagram instead.' }, 500);
  return json({ ok: true });
});
