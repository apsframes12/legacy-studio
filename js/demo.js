// Demo mode (?demo): a stand-in for Supabase with made-up athletes, so the Studio can be tried without signing in.
(function () {
  const uid = 'demo-user';
  const now = () => new Date().toISOString();
  const T = {
    profiles: [{ id: uid, full_name: 'Demo Agent', email: 'demo@example.com', role: 'admin' }],
    schools: [{ id: 's1', name: 'Northfield Prep', short_name: 'Northfield' }, { id: 's2', name: 'Tulsa', short_name: 'Tulsa' }],
    athletes: [
      { id: 'a1', first_name: 'Jordan', last_name: 'Vale', preferred_name: null, position: 'WR', grad_year: 2027, height_inches: 74, weight_lbs: 190, current_school_id: 's1', level: 'high_school', status: 'active', instagram: 'jordanvale', photo_path: null },
      { id: 'a2', first_name: 'Marcus', last_name: 'Ortiz', preferred_name: null, position: 'CB', grad_year: null, height_inches: 71, weight_lbs: 182, current_school_id: 's2', level: 'college', status: 'in_portal', instagram: 'mortiz', photo_path: null }
    ],
    athlete_stats: [{ id: 'st1', athlete_id: 'a2', season: 2026, stats: { tackles: 41, int: 4, pbu: 11 } }],
    studio_presets: [], studio_refs: [], studio_projects: [], media: [], content_queue: []
  };
  const P = [
    ['commit', 'Commitment', 'graphic', 'commit', { accent: '#c8ff3d', font: 'barlow', motion: 'full', size: '4x5' }, 'Full photo, huge name, school underneath.'],
    ['portal', 'Portal entry', 'graphic', 'portal', { accent: '#c8ff3d', font: 'anton', motion: 'full', size: '4x5' }, 'Black slab on the left, stats and eligibility.'],
    ['letter', 'Portal letter', 'graphic', 'letter', { accent: '#c8ff3d', font: 'anton', motion: 'none', size: '4x5' }, 'Thank-you letter in school colors. Layout rotates so no two players look the same.'],
    ['stats', 'Game recap stats', 'graphic', 'stats', { accent: '#c8ff3d', font: 'anton', motion: 'full', size: '4x5' }, 'Three to four big numbers.'],
    ['portal', 'Portal profile carousel', 'carousel', 'portal', { accent: '#c8ff3d', font: 'anton', motion: 'none', size: '4x5', slides: ['portal', 'stats', 'quote', 'contact'] }, 'Cover, numbers, a quote, contact.'],
    ['highlight', 'Highlight reel', 'short', 'title', { accent: '#c8ff3d', font: 'anton', motion: 'full', size: '9x16', captions: 'none', cut: 'fast' }, 'Hard cuts, big intro card.'],
    ['interview', 'Interview clip', 'short', 'title', { accent: '#c8ff3d', font: 'barlow', motion: 'none', size: '9x16', captions: 'clean', lower: true }, 'Clean captions only, name lower third.'],
    ['hype', 'Hype edit', 'short', 'title', { accent: '#c8ff3d', font: 'anton', motion: 'full', size: '9x16', captions: 'pop' }, 'Word-by-word pop captions, motion stat cards.'],
    ['recap', 'Long form recap', 'long', 'title', { accent: '#c8ff3d', font: 'barlow', motion: 'subtle', size: '16x9', captions: 'clean', chapters: true }, '16:9, chapter cards, clean captions.']
  ];
  P.forEach(([post_type, name, kind, template_id, style, notes], i) => T.studio_presets.push({ id: 'p' + i, post_type, name, kind, template_id, style, notes, sort: i * 10, updated_at: now() }));
  window.__STUDIO_DEMO = T;
  const FILES = new Map();
  let n = 0; const nid = () => 'd' + (++n) + Math.random().toString(36).slice(2, 7);
  function q(table) {
    const f = [], nf = []; let op = 'select', payload = null, single = 0, order = null, lim = null, inF = null;
    const rows = () => (T[table] ||= []);
    const match = r => f.every(([k, v]) => String(r[k]) === String(v)) && nf.every(([k, v]) => String(r[k]) !== String(v)) && (!inF || inF[1].map(String).includes(String(r[inF[0]])));
    const api = {
      select() { if (op === 'select') op = 'select'; return api; }, eq(k, v) { f.push([k, v]); return api; }, neq(k, v) { nf.push([k, v]); return api; }, in(k, v) { inF = [k, v]; return api; },
      order(k, o = {}) { order = [k, o.ascending !== false]; return api; }, limit(x) { lim = x; return api; }, range() { return api; },
      single() { single = 1; return api; }, maybeSingle() { single = 2; return api; },
      insert(p) { op = 'insert'; payload = p; return api; }, update(p) { op = 'update'; payload = p; return api; }, delete() { op = 'delete'; return api; }, upsert(p) { op = 'upsert'; payload = p; return api; },
      then(res, rej) { return Promise.resolve().then(run).then(res, rej); }
    };
    function run() {
      let data;
      if (op === 'insert' || op === 'upsert') {
        const list = (Array.isArray(payload) ? payload : [payload]).map(r => ({ id: nid(), created_at: now(), updated_at: now(), created_by: uid, ...JSON.parse(JSON.stringify(r)) }));
        for (const r of list) { const i = rows().findIndex(x => x.id === r.id); if (i >= 0) rows()[i] = { ...rows()[i], ...r }; else rows().push(r); }
        data = list;
      } else if (op === 'update') { data = rows().filter(match); data.forEach(r => Object.assign(r, JSON.parse(JSON.stringify(payload)), { updated_at: now() })); }
      else if (op === 'delete') { data = rows().filter(match); T[table] = rows().filter(r => !match(r)); }
      else { data = rows().filter(match); if (order) data = [...data].sort((a, b) => { const x = a[order[0]] ?? '', y = b[order[0]] ?? ''; return (x > y ? 1 : x < y ? -1 : 0) * (order[1] ? 1 : -1); }); if (lim) data = data.slice(0, lim); }
      data = JSON.parse(JSON.stringify(data));
      if (single) return { data: data[0] ?? null, error: single === 1 && !data[0] ? { message: 'not found' } : null };
      return { data, error: null };
    }
    return api;
  }
  window.supabase = {
    createClient() {
      const session = { user: { id: uid, email: 'demo@example.com' }, access_token: 'demo' };
      return {
        auth: {
          getSession: async () => ({ data: { session } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() { } } } }),
          signInWithPassword: async () => ({ data: { session }, error: null }), signOut: async () => ({ error: null })
        },
        from: q,
        rpc: async (name) => ({ data: name === 'is_team_member' ? true : null, error: null }),
        storage: {
          from(b) {
            return {
              upload: async (path, blob) => { FILES.set(b + '/' + path, blob); return { data: { path }, error: null }; },
              createSignedUrl: async (path) => { const blob = FILES.get(b + '/' + path); return blob ? { data: { signedUrl: URL.createObjectURL(blob) }, error: null } : { data: null, error: { message: 'missing' } }; },
              createSignedUrls: async (paths) => ({ data: paths.map(p => { const blob = FILES.get(b + '/' + p); return { path: p, signedUrl: blob ? URL.createObjectURL(blob) : null }; }), error: null }),
              download: async (path) => { const blob = FILES.get(b + '/' + path); return blob ? { data: blob, error: null } : { data: null, error: { message: 'missing' } }; },
              remove: async (paths) => { paths.forEach(p => FILES.delete(b + '/' + p)); return { data: paths, error: null }; }
            };
          }
        },
        functions: { invoke: async (name, opts) => ({ data: window.__STUDIO_DEMO_AI ? await window.__STUDIO_DEMO_AI(name, opts) : { error: 'no_key' }, error: null }) }
      };
    }
  };
})();
