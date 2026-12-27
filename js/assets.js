// Media for a project: photos, logos, clips and music. Kept in the browser (IndexedDB) and, when small enough, in the
// team's private Studio storage so the project opens on another computer too.
import { uid, localPut, localGet, cloudSave, cloudLoad, CLOUD_LIMIT, vaultLoad } from './store.js';
import { GOOGLE } from './config.js';
import { driveBlob } from './legacy-google.js';

const blobs = new Map();   // id -> Blob
const urls = new Map();    // id -> object URL
const images = new Map();  // id -> HTMLImageElement (loaded)
const pending = new Map();
let onLoaded = () => { };
export function setOnLoaded(fn) { onLoaded = fn; }

export function kindOf(type, name = '') {
  if (/^image\//.test(type) || /\.(png|jpe?g|webp|gif|heic)$/i.test(name)) return 'image';
  if (/^video\//.test(type) || /\.(mp4|mov|m4v|webm)$/i.test(name)) return 'video';
  if (/^audio\//.test(type) || /\.(mp3|m4a|wav|aac|ogg)$/i.test(name)) return 'audio';
  return 'file';
}

async function probe(blob, kind) {
  const url = URL.createObjectURL(blob);
  try {
    if (kind === 'image') { const im = await loadImg(url); return { w: im.naturalWidth, h: im.naturalHeight }; }
    if (kind === 'video' || kind === 'audio') {
      const el = document.createElement(kind); el.preload = 'metadata'; el.muted = true; el.src = url;
      await new Promise((res, rej) => { el.onloadedmetadata = res; el.onerror = () => rej(new Error('This file type can\'t be played in this browser.')); setTimeout(res, 8000); });
      const out = { dur: isFinite(el.duration) ? el.duration : 0, w: el.videoWidth || 0, h: el.videoHeight || 0 };
      el.removeAttribute('src'); el.load?.();
      return out;
    }
  } finally { URL.revokeObjectURL(url); }
  return {};
}
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image failed')); i.src = src; });

/* Add files to a project's manifest. Returns the new asset ids. */
export async function importFiles(files, manifest, { onProgress } = {}) {
  const ids = [];
  let i = 0;
  for (const file of files) {
    i++; onProgress?.(i, files.length, file.name);
    const kind = kindOf(file.type, file.name);
    if (kind === 'file') continue;
    const id = uid();
    const meta = await probe(file, kind).catch(() => ({}));
    const rec = { id, name: file.name, type: file.type || '', kind, ...meta, size: file.size, added: Date.now(), ...(file._vault ? { vault: file._vault } : {}), ...(file._drive ? { drive: file._drive } : {}) };
    await localPut({ ...rec, blob: file });
    blobs.set(id, file);
    manifest[id] = rec;
    if (!file._vault && !file._drive && kind !== 'video' && file.size <= CLOUD_LIMIT) cloudSave({ ...rec, blob: file }).then(p => { if (p) manifest[id].cloud = p; });
    ids.push(id);
  }
  return ids;
}
export async function importBlob(blob, name, manifest) {
  const f = new File([blob], name, { type: blob.type });
  return (await importFiles([f], manifest))[0];
}
export async function backupVideos(manifest, onProgress) {
  let done = 0, skipped = 0;
  for (const rec of Object.values(manifest)) {
    if (rec.kind !== 'video' || rec.cloud || rec.vault || rec.drive) continue;
    const b = await blob(rec.id, manifest); if (!b) continue;
    if (b.size > CLOUD_LIMIT) { skipped++; continue; }
    const p = await cloudSave({ ...rec, blob: b }); if (p) { rec.cloud = p; done++; }
    onProgress?.(done);
  }
  return { done, skipped };
}

export async function blob(id, manifest) {
  if (!id) return null;
  if (blobs.has(id)) return blobs.get(id);
  if (pending.has(id)) return pending.get(id);
  const p = (async () => {
    const loc = await localGet(id).catch(() => null);
    if (loc?.blob) { blobs.set(id, loc.blob); return loc.blob; }
    const rec = manifest?.[id];
    if (rec?.cloud) { const b = await cloudLoad(rec.cloud); if (b) { blobs.set(id, b); localPut({ ...rec, blob: b }).catch(() => { }); return b; } }
    if (rec?.drive) { const b = await driveBlob(GOOGLE, rec.drive, { quiet: true }).catch(() => null); if (b) { blobs.set(id, b); localPut({ ...rec, blob: b }).catch(() => { }); return b; } }
    if (rec?.vault) { const b = await vaultLoad(rec.vault); if (b) { blobs.set(id, b); localPut({ ...rec, blob: b }).catch(() => { }); return b; } }
    return null;
  })();
  pending.set(id, p);
  const out = await p; pending.delete(id); return out;
}
export async function url(id, manifest) {
  if (urls.has(id)) return urls.get(id);
  const b = await blob(id, manifest); if (!b) return null;
  const u = URL.createObjectURL(b); urls.set(id, u); return u;
}
export function cached(id) { return blobs.get(id) || null; }
export function missing(manifest) { return Object.values(manifest || {}).filter(r => !blobs.has(r.id)); }
export async function preload(manifest) {
  const out = [];
  await Promise.all(Object.values(manifest || {}).map(async r => { const b = await blob(r.id, manifest); if (!b) out.push(r); else if (r.kind === 'image') await image(r.id, manifest); }));
  return out; // the ones that couldn't be found
}
/* Synchronous image getter for drawing; starts loading when needed and redraws once ready. */
export function img(manifest) {
  return id => {
    if (!id) return null;
    if (images.has(id)) return images.get(id);
    if (!pending.has('i' + id)) {
      pending.set('i' + id, image(id, manifest).then(i => { pending.delete('i' + id); if (i) onLoaded(); }));
    }
    return null;
  };
}
export async function image(id, manifest) {
  if (images.has(id)) return images.get(id);
  const u = await url(id, manifest); if (!u) return null;
  try { const i = await loadImg(u); images.set(id, i); return i; } catch { return null; }
}
export async function relink(id, file, manifest) {
  await localPut({ ...manifest[id], blob: file }); blobs.set(id, file);
  if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
  images.delete(id);
}
export function thumbOf(rec) { return rec?.thumb || null; }

/* A small poster frame for a video asset (data URL), cached on the record. */
export async function videoThumb(id, manifest, at = 0.5) {
  const rec = manifest[id]; if (rec?.thumb) return rec.thumb;
  const u = await url(id, manifest); if (!u) return null;
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u;
  try {
    await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = rej; setTimeout(res, 6000); });
    v.currentTime = Math.min(at, (v.duration || 1) * 0.3);
    await new Promise(res => { v.onseeked = res; setTimeout(res, 3000); });
    const c = document.createElement('canvas'); const s = 160 / Math.max(1, v.videoHeight || 90); c.width = Math.round((v.videoWidth || 160) * s); c.height = 160;
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    rec.thumb = c.toDataURL('image/jpeg', 0.6);
    return rec.thumb;
  } catch { return null; } finally { v.removeAttribute('src'); v.load(); }
}

/* ---------- songs: an MP3/M4A as is, or the sound pulled out of a video (MP4, MOV) ---------- */
// The sound is copied out without re-encoding when it can be (fast, same quality), so a 100 MB video becomes a few MB.
export async function songFile(file) {
  if (kindOf(file.type, file.name) === 'audio') return file;
  if (kindOf(file.type, file.name) !== 'video') throw new Error('That file isn\'t a song or a video.');
  const base = String(file.name || 'song').replace(/\.[a-z0-9]+$/i, '');
  const mb = await import('mediabunny');
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  const track = await input.getPrimaryAudioTrack().catch(() => null);
  if (!track) throw new Error(`${file.name} has no sound to use.`);
  try {
    const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() });
    const conv = await mb.Conversion.init({ input, output, video: { discard: true } });
    if (!conv.isValid) throw new Error('not valid');
    await conv.execute();
    return new File([output.target.buffer], base + ' (sound).m4a', { type: 'audio/mp4' });
  } catch (e) {
    console.warn('sound copy failed, using the video file as the song', e);
    return new File([file], base + ' (sound).mp4', { type: 'audio/mp4' }); // browsers play a video's sound as audio
  }
}
export async function importSongs(files, manifest, opts) {
  const out = [];
  for (const f of files) out.push(await songFile(f));
  return importFiles(out, manifest, opts);
}
