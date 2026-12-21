import { createClient } from 'jsr:@supabase/supabase-js@2';

// Coach planning of 1-on-1 clients' Frisbee Track weeks, from the DBSP Hub (roster.html).
// Same passphrase as roster-api (header x-roster-key). Only touches players linked to a client card.
// Writes the same user_kv keys as the app's own planner: week_template (usual week), week_one (one-off weeks)
// and week_overrides (single-date changes). Weeks saved here carry by:'coach'; the app drops it when the player re-saves.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, x-roster-key, apikey, authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const KEYS = ['week_template', 'week_one', 'week_overrides'];
const ORDER = ['fcs', 'fca', 'fbp', 'lbp', 'lbs', 'gd2', 'team', 'tourn'];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}
async function sha(s: string) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
}
async function keyOk(given: string) {
  const real = Deno.env.get('ROSTER_PASSPHRASE') || '';
  if (!real || !given) return false;
  const [a, b] = await Promise.all([sha(given), sha(real)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
const time = (v: unknown) => (v === 'am' || v === 'pm' ? v : null);
function cleanTpl(t: any) {
  if (!t || !Array.isArray(t.days) || t.days.length !== 7) return null;
  const days = t.days.map((d: any) => ORDER.filter((k) => Array.isArray(d) && d.includes(k)));
  const team = [0, 1, 2, 3, 4, 5, 6].filter((i) => days[i].includes('team'));
  const teamTime: Record<string, string> = {};
  team.forEach((i) => { teamTime[i] = time(t.teamTime?.[i]) || 'pm'; });
  const week = (a: any) => [0, 1, 2, 3, 4, 5, 6].map((i) => time(a?.[i]));
  const gymTime = week(t.gymTime), g = gymTime.filter(Boolean);
  return { v: 2, team, teamTime, gymTime, fcTime: week(t.fcTime), gym: g.filter((x) => x === 'pm').length > g.length / 2 ? 'pm' : 'am', days, by: 'coach' };
}
const parse = (s: unknown, d: any) => { try { return JSON.parse(String(s)) ?? d; } catch { return d; } };
function addDays(iso: string, n: number) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!(await keyOk(req.headers.get('x-roster-key') || ''))) {
    await new Promise((r) => setTimeout(r, 1200)); // slow down guessing
    return json({ error: 'Wrong passphrase' }, 401);
  }
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  let body: any = {};
  try { body = await req.json(); } catch { /* empty */ }
  try {
    const cl = await db.from('coach_clients').select('app_user_id').eq('kind', 'client').not('app_user_id', 'is', null);
    if (cl.error) throw cl.error;
    let ids = [...new Set((cl.data || []).map((x: any) => x.app_user_id as string))];
    if (body.user_id) {
      if (!ids.includes(body.user_id)) return json({ error: 'Not a linked client' }, 400);
      ids = [body.user_id];
    }
    const read = async () => {
      const weeks: Record<string, any> = {};
      if (!ids.length) return weeks;
      const [kv, sub] = await Promise.all([
        db.from('user_kv').select('user_id,key,value,updated_at').in('user_id', ids).in('key', KEYS),
        db.from('subscriptions').select('user_id,tier,status,trial_end,current_period_end,team_key').in('user_id', ids),
      ]);
      if (kv.error) throw kv.error;
      if (sub.error) throw sub.error;
      ids.forEach((id) => { weeks[id] = { tpl: null, one: [], ov: {}, seen: {}, access: false, team_key: null }; });
      (kv.data || []).forEach((r: any) => {
        const w = weeks[r.user_id];
        w.seen[r.key] = r.updated_at;
        if (r.key === 'week_template') w.tpl = parse(r.value, null);
        else if (r.key === 'week_one') { const o = parse(r.value, []); w.one = Array.isArray(o) ? o : []; }
        else w.ov = parse(r.value, {});
      });
      // Mirrors the app's canAccess: without it the app hides F&C and gym sessions
      const now = Date.now(), live = (d: any) => !d || new Date(d).getTime() > now;
      (sub.data || []).forEach((s: any) => {
        const w = weeks[s.user_id];
        w.team_key = s.team_key || null;
        if (s.tier === 'beta') w.access = live(s.current_period_end);
        else w.access = (s.tier === 'pro' && s.status === 'active' && live(s.current_period_end)) || (s.status === 'trialling' && !!s.trial_end && live(s.trial_end));
      });
      return weeks;
    };
    if (body.action === 'list') return json({ weeks: await read() });

    if (body.action === 'save' || body.action === 'clear') {
      const uid = body.user_id;
      if (!uid) return json({ error: 'Client required' }, 400);
      const ws = body.ws || null; // Monday of a one-off week, or null for the usual week
      if (ws && (!/^\d{4}-\d{2}-\d{2}$/.test(ws) || new Date(ws + 'T12:00:00Z').getUTCDay() !== 1)) return json({ error: 'Bad week' }, 400);
      if (body.action === 'clear' && !ws) return json({ error: 'Week required' }, 400);
      const tpl = body.action === 'save' ? cleanTpl(body.tpl) : null;
      if (body.action === 'save' && !tpl) return json({ error: 'Bad week plan' }, 400);
      const cur = (await read())[uid], seen = body.seen || {};
      const touched = ws ? ['week_one', 'week_overrides'] : ['week_template'];
      if (touched.some((k) => (cur.seen[k] || null) !== (seen[k] || null)))
        return json({ error: 'They just changed their week. Reopen it to see the latest', weeks: { [uid]: cur } }, 409);
      const now = new Date().toISOString(), rows: any[] = [];
      const put = (key: string, v: unknown) => rows.push({ user_id: uid, key, value: JSON.stringify(v), updated_at: now });
      if (!ws) put('week_template', tpl);
      else {
        const cut = addDays(now.slice(0, 10), -14); // keep recent weeks; the app prunes its own
        const one = cur.one.filter((x: any) => x && x.ws !== ws && x.ws >= cut);
        if (tpl) one.push({ ws, tpl });
        put('week_one', one);
        // Single-day changes beat a week plan in the app. The Hub folds them into the plan, so drop them for this week
        const ov: Record<string, unknown> = {}, end = addDays(ws, 6);
        let dropped = false;
        for (const [d, v] of Object.entries(cur.ov || {})) { if (d >= ws && d <= end) dropped = true; else ov[d] = v; }
        if (dropped) put('week_overrides', ov);
      }
      const r = await db.from('user_kv').upsert(rows, { onConflict: 'user_id,key' });
      if (r.error) throw r.error;
      return json({ ok: true, weeks: await read() });
    }
    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    return json({ error: (e as Error).message || 'Server error' }, 500);
  }
});
