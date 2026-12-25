// Data layer: Supabase (shared Legacy login), the Studio tables, and a local media library in the browser.
import { SUPABASE_URL, SUPABASE_KEY, GOOGLE } from './config.js';
import { driveBlob } from './legacy-google.js';

export const DEMO = /[?&]demo/.test(location.search);
export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
export const state = { me: null, profile: null, athletes: [], presets: [], schools: new Map() };

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Math.random().toString(36).slice(2) + Date.now().toString(36));
const must = r => { if (r.error) throw new Error(r.error.message || String(r.error)); return r.data; };

/* ---------- people and athletes (read from Legacy ARM) ---------- */
export async function loadProfile() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return null;
  state.me = session.user;
  state.profile = (await sb.from('profiles').select('id,full_name,email,role').eq('id', session.user.id).maybeSingle()).data;
  return state.profile;
}
export async function loadAthletes() {
  const [a, s, st] = await Promise.all([
    sb.from('athletes').select('id,first_name,last_name,preferred_name,position,grad_year,height_inches,weight_lbs,current_school_id,level,status,instagram,photo_path').order('last_name'),
    sb.from('schools').select('id,name,short_name,logo_url'),
    sb.from('athlete_stats').select('athlete_id,season,stats,team').order('season', { ascending: false })
  ]);
  state.schools = new Map((s.data || []).map(x => [x.id, x]));
  const stats = new Map(); for (const r of st.data || []) if (!stats.has(r.athlete_id)) stats.set(r.athlete_id, r);
  state.athletes = (a.data || []).map(x => ({ ...x, school: state.schools.get(x.current_school_id) || null, stats: stats.get(x.id) || null }));
  return state.athletes;
}
export const athleteName = a => a ? [a.preferred_name || a.first_name, a.last_name].filter(Boolean).join(' ') : '';
export function athleteFields(a) {
  if (!a) return {};
  const ht = a.height_inches ? `${Math.floor(a.height_inches / 12)}'${a.height_inches % 12}` : '';
  const stats = [];
  for (const [k, v] of Object.entries(a.stats?.stats || {}).slice(0, 4)) stats.push({ v: String(v), l: k.replace(/_/g, ' ') });
  return {
    first: a.preferred_name || a.first_name || '', last: a.last_name || '', position: a.position || '',
    size: [ht, a.weight_lbs ? a.weight_lbs : ''].filter(Boolean).join(' '),
    klass: a.grad_year ? 'Class of ' + a.grad_year : '', school: a.school?.short_name || a.school?.name || '',
    name: athleteName(a), by: athleteName(a), ...(stats.length ? { stats } : {})
  };
}
const urlCache = new Map();
export async function signed(bucket, path, ttl = 3600) {
  if (!path) return null;
  const k = bucket + '/' + path; const c = urlCache.get(k);
  if (c && c.exp > Date.now()) return c.url;
  const r = await sb.storage.from(bucket).createSignedUrl(path, ttl);
  if (r.error || !r.data?.signedUrl) return null;
  urlCache.set(k, { url: r.data.signedUrl, exp: Date.now() + (ttl - 60) * 1000 });
  return r.data.signedUrl;
}
export async function athletePhotoBlob(a) {
  if (!a?.photo_path) return null;
  const r = await sb.storage.from('athlete-files').download(a.photo_path);
  return r.error ? null : r.data;
}

/* ---------- presets ---------- */
export async function loadPresets() { state.presets = must(await sb.from('studio_presets').select('*').order('sort')); return state.presets; }
export async function savePreset(p) {
  const row = { post_type: p.post_type, name: p.name, kind: p.kind, template_id: p.template_id, style: p.style || {}, notes: p.notes || '', sort: p.sort ?? 100 };
  const r = p.id ? await sb.from('studio_presets').update(row).eq('id', p.id).select().single() : await sb.from('studio_presets').insert(row).select().single();
  await loadPresets(); return must(r);
}
export async function deletePreset(id) { must(await sb.from('studio_presets').delete().eq('id', id)); await loadPresets(); }

/* ---------- references ---------- */
export async function loadRefs() { return must(await sb.from('studio_refs').select('*').order('created_at', { ascending: false })); }
export async function addRef({ file, url, post_type, title, notes, tags, palette }) {
  let file_path = null, kind = url ? 'link' : 'note';
  if (file) {
    if (file.size > 50 * 1024 * 1024) throw new Error('That file is over 50 MB, the free storage limit. Trim it or save a screenshot instead.');
    const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
    file_path = `refs/${uid()}.${ext}`; kind = file.type.startsWith('video') ? 'video' : 'image';
    must(await sb.storage.from('studio').upload(file_path, file, { contentType: file.type, upsert: false }));
  }
  return must(await sb.from('studio_refs').insert({ post_type, title, notes, tags: tags || [], url: url || null, file_path, kind, palette: palette || null }).select().single());
}
export async function updateRef(id, patch) { return must(await sb.from('studio_refs').update(patch).eq('id', id).select().single()); }
export async function deleteRef(r) { if (r.file_path) await sb.storage.from('studio').remove([r.file_path]); must(await sb.from('studio_refs').delete().eq('id', r.id)); }

/* ---------- projects ---------- */
export async function loadProjects() { return must(await sb.from('studio_projects').select('id,title,kind,athlete_id,preset_id,thumb_path,status,updated_at,created_by').order('updated_at', { ascending: false }).limit(200)); }
export async function getProject(id) { return must(await sb.from('studio_projects').select('*').eq('id', id).single()); }
export async function createProject(p) { return must(await sb.from('studio_projects').insert({ title: p.title || 'Untitled', kind: p.kind, athlete_id: p.athlete_id || null, preset_id: p.preset_id || null, data: p.data || {} }).select().single()); }
export async function saveProject(p, thumbBlob) {
  let thumb_path = p.thumb_path || null;
  if (thumbBlob) { thumb_path = `projects/${p.id}/thumb.jpg`; await sb.storage.from('studio').upload(thumb_path, thumbBlob, { contentType: 'image/jpeg', upsert: true }); urlCache.delete('studio/' + thumb_path); }
  return must(await sb.from('studio_projects').update({ title: p.title, data: p.data, athlete_id: p.athlete_id || null, preset_id: p.preset_id || null, thumb_path, status: p.status || 'draft' }).eq('id', p.id).select('id,updated_at,thumb_path').single());
}
export async function deleteProject(p) { if (p.thumb_path) await sb.storage.from('studio').remove([p.thumb_path]); must(await sb.from('studio_projects').delete().eq('id', p.id)); }

/* ---------- local media library (IndexedDB) ----------
   Footage stays on this device so editing is fast and free. Small files also go to the cloud
   so a project opens on another computer. */
let DB = null;
function idb() {
  if (DB) return DB;
  DB = new Promise((res, rej) => { const r = indexedDB.open('legacy-studio', 1); r.onupgradeneeded = () => r.result.createObjectStore('assets', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return DB;
}
async function tx(mode, fn) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('assets', mode); const s = t.objectStore('assets'); const out = fn(s); t.oncomplete = () => res(out?.result ?? out); t.onerror = () => rej(t.error); }); }
export const localPut = rec => tx('readwrite', s => s.put(rec));
export async function localGet(id) { const db = await idb(); return new Promise((res, rej) => { const r = db.transaction('assets').objectStore('assets').get(id); r.onsuccess = () => res(r.result || null); r.onerror = () => rej(r.error); }); }
export const CLOUD_LIMIT = 50 * 1024 * 1024;
export async function cloudSave(asset) {
  if (!asset?.blob || asset.blob.size > CLOUD_LIMIT) return null;
  const ext = (asset.name?.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
  const path = `assets/${asset.id}.${ext}`;
  const r = await sb.storage.from('studio').upload(path, asset.blob, { contentType: asset.type, upsert: true });
  if (r.error) return null;
  return path;
}
export async function cloudLoad(path) { const r = await sb.storage.from('studio').download(path); return r.error ? null : r.data; }

/* ---------- Legacy ARM media vault (bucket athlete-files, folder media/<athlete>, table media) ---------- */
export const VAULT_LIMIT = 50 * 1024 * 1024;   // same cap as Legacy ARM's own upload
export async function loadVault(athleteId) {
  let q = sb.from('media').select('id,athlete_id,file_path,file_name,mime_type,caption,status,created_at').neq('status', 'rejected').order('created_at', { ascending: false }).limit(300);
  if (athleteId) q = q.eq('athlete_id', athleteId);
  return (must(await q) || []).filter(m => /^(image|video)\//.test(m.mime_type || '') || /\.(png|jpe?g|webp|gif|mp4|mov|m4v|webm)$/i.test(m.file_name || ''));
}
export async function vaultLoad(path) { const r = await sb.storage.from('athlete-files').download(path); return r.error ? null : r.data; }
export async function vaultFile(m) {
  const b = /^drive:/.test(m.file_path) ? await driveBlob(GOOGLE, m.file_path.slice(6)) : await vaultLoad(m.file_path);
  if (!b) throw new Error(`Couldn't open ${m.file_name || 'that file'} from Legacy ARM.`);
  const f = new File([b], m.file_name || m.file_path.split('/').pop(), { type: m.mime_type || b.type });
  Object.defineProperty(f, /^drive:/.test(m.file_path) ? '_drive' : '_vault', { value: /^drive:/.test(m.file_path) ? m.file_path.slice(6) : m.file_path });
  return f;
}
/* A Drive file filed in the vault by reference only: no copy in Supabase storage. */
export async function saveDriveRef({ athleteId, id, name, mimeType, caption }) {
  if (!athleteId) throw new Error('Pick an athlete. Legacy ARM files media under an athlete.');
  must(await sb.from('media').insert({ athlete_id: athleteId, uploaded_by: state.me?.id, file_path: 'drive:' + id, file_name: name, mime_type: mimeType, caption: caption || null, status: 'approved' }));
}
const safeName = n => String(n || 'file').replace(/[^\w.\-]+/g, '_').slice(-80);
export async function saveToVault({ athleteId, file, caption }) {
  if (!athleteId) throw new Error('Pick an athlete. Legacy ARM files media under an athlete.');
  if (file.size > VAULT_LIMIT) throw new Error(`${file.name} is over 50 MB, so it stays on this device only.`);
  const path = `media/${athleteId}/${Date.now()}-${safeName(file.name)}`;
  must(await sb.storage.from('athlete-files').upload(path, file, { contentType: file.type, upsert: false }));
  must(await sb.from('media').insert({ athlete_id: athleteId, uploaded_by: state.me?.id, file_path: path, file_name: file.name, mime_type: file.type, caption: caption || null, status: 'approved' }));
  return path;
}

/* ---------- send to Legacy ARM's content queue ---------- */
export async function sendToArm({ athleteId, blobs, blob, ext, caption }) {
  if (!athleteId) throw new Error('Pick an athlete first. Legacy ARM files every post under an athlete.');
  const ids = [];
  for (const [i, b] of (blobs || [blob]).entries()) {
    const path = `media/${athleteId}/studio-${Date.now()}-${i + 1}.${ext}`;
    must(await sb.storage.from('athlete-files').upload(path, b, { contentType: b.type, upsert: false }));
    const media = must(await sb.from('media').insert({ athlete_id: athleteId, uploaded_by: state.me?.id, file_path: path, file_name: path.split('/').pop(), mime_type: b.type, caption: caption || null, status: 'approved' }).select().single());
    ids.push(media.id);
  }
  return must(await sb.from('content_queue').insert({ athlete_id: athleteId, platforms: ['instagram'], caption: caption || '', media_ids: ids, status: 'draft', created_by: state.me?.id }).select().single());
}

/* ---------- AI (Supabase Edge Function studio-ai) ---------- */
export async function ai(body) {
  try {
    const r = await sb.functions.invoke('studio-ai', { body });
    if (r.error) {
      let msg = r.error.message || 'error';
      try { const j = await r.error.context?.json?.(); if (j?.error) msg = j.error; } catch { /* keep message */ }
      return { error: /404|not found/i.test(msg) ? 'no_function' : msg };
    }
    return r.data || { error: 'empty' };
  } catch (e) { return { error: e.message || 'network' }; }
}
