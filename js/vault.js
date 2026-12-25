// Add media: pick from Legacy ARM's media vault (by athlete) or upload from this device.
// New photos can be saved into the vault so Legacy ARM and the Studio share one library.
// Videos stay on this device unless asked, because Supabase's free plan has 1 GB of file storage.
import { $, $$, esc, toast, pickFiles } from './ui.js';
import { sb, state, athleteName, loadVault, vaultFile, saveToVault, saveDriveRef, VAULT_LIMIT } from './store.js';
import { GOOGLE } from './config.js';
import { driveReady, pickFromDrive, driveBlob, driveThumb, driveToken } from './legacy-google.js';

const kindOf = m => /^video\//.test(m.mime_type || '') || /\.(mp4|mov|m4v|webm)$/i.test(m.file_name || '') ? 'video' : 'image';
const SAVE_KEY = 'studio-vault-save';

/* Returns File objects, like a file picker. Files from the vault carry their vault path. */
export function pickMedia(accept = 'image/*', multiple = true, { athleteId = null } = {}) {
  const want = { image: /image/.test(accept), video: /video/.test(accept) };
  return new Promise(resolve => {
    const d = document.createElement('dialog'); d.className = 'vaultdlg';
    const opts = state.athletes.map(a => `<option value="${a.id}">${esc(athleteName(a))}</option>`).join('');
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    d.innerHTML = `<header><h2>Add media</h2><button class="btn ghost iconbtn" type="button" data-x>×</button></header>
      <div class="body">
        <div class="vbar"><label class="f"><span>Legacy ARM media vault</span><select data-who><option value="">All athletes</option>${opts}</select></label>
          <div class="row"><button class="btn" type="button" data-drive>${DRIVE_ICON} Pick from Google Drive</button><button class="btn go" type="button" data-up>Upload from this device</button></div></div>
        <div class="vhelp" data-dhelp hidden></div>
        <div class="vgrid" data-grid><div class="loading">Loading the vault…</div></div>
        <div class="vsave"><label class="f"><span>Save new uploads to Legacy ARM</span><select data-saveto><option value="">Don't save, this project only</option>${opts}</select></label>
          ${want.video ? `<label class="row vchk"><input type="checkbox" data-vids ${saved.vids ? 'checked' : ''}> Videos too</label>` : ''}
          <p class="hint">Photos you upload get filed under that athlete in Legacy ARM.${want.video ? ' Videos stay on this device unless you tick Videos too, because the free plan has 1 GB of storage and a minute of phone video is about 100 MB. Files over 50 MB always stay on this device. Files picked from Google Drive are filed as a link, so they use none of that storage.' : ''}</p></div>
        <div class="acts"><span class="mono grow" data-count></span><button class="btn" type="button" data-x>Cancel</button><button class="btn go" type="button" data-add disabled>Add</button></div>
      </div>`;
    document.body.appendChild(d); d.showModal();
    const who = $('[data-who]', d), saveTo = $('[data-saveto]', d), grid = $('[data-grid]', d), addBtn = $('[data-add]', d);
    who.value = athleteId || ''; saveTo.value = athleteId || saved.to || '';
    const picked = new Set(); let items = [];
    const done = v => { d.close(); d.remove(); resolve(v); };
    $$('[data-x]', d).forEach(b => b.onclick = () => done([]));
    d.addEventListener('cancel', e => { e.preventDefault(); done([]); });
    const count = () => { addBtn.disabled = !picked.size; addBtn.textContent = picked.size ? `Add ${picked.size}` : 'Add'; $('[data-count]', d).textContent = picked.size ? `${picked.size} picked from the vault` : ''; };

    async function show() {
      grid.innerHTML = '<div class="loading">Loading the vault…</div>';
      try { items = (await loadVault(who.value || null)).filter(m => want[kindOf(m)]); }
      catch (e) { grid.innerHTML = `<div class="empty">The vault didn't load: ${esc(e.message)}</div>`; return; }
      if (!items.length) { grid.innerHTML = `<div class="empty">${who.value ? 'Nothing saved for this athlete in Legacy ARM yet.' : 'The Legacy ARM media vault is empty.'} Upload from this device and save it there.</div>`; return; }
      const byId = new Map(state.athletes.map(a => [a.id, a]));
      grid.innerHTML = items.map(m => `<button type="button" class="vitem${picked.has(m.id) ? ' on' : ''}" data-m="${m.id}" title="${esc(m.caption || m.file_name || '')}">
        <span class="vthumb" data-thumb="${esc(m.file_path)}" data-kind="${kindOf(m)}">${/^drive:/.test(m.file_path) ? `<img loading="lazy" referrerpolicy="no-referrer" src="${driveThumb(m.file_path.slice(6))}" alt="" onerror="this.remove()">` : ''}</span>${kindOf(m) === 'video' || /^drive:/.test(m.file_path) ? `<span class="vtag">${/^drive:/.test(m.file_path) ? 'Drive' : ''}${kindOf(m) === 'video' && /^drive:/.test(m.file_path) ? ' · ' : ''}${kindOf(m) === 'video' ? 'video' : ''}</span>` : ''}
        <span class="vcap">${esc(who.value ? (m.caption || m.file_name || '') : athleteName(byId.get(m.athlete_id)) || m.file_name || '')}</span></button>`).join('');
      $$('[data-m]', grid).forEach(b => b.onclick = () => {
        const id = b.dataset.m;
        if (!multiple) { picked.clear(); $$('.vitem.on', grid).forEach(x => x.classList.remove('on')); }
        picked.has(id) ? picked.delete(id) : picked.add(id); b.classList.toggle('on', picked.has(id)); count();
      });
      const thumbs = $$('[data-thumb]', grid).filter(t => !/^drive:/.test(t.dataset.thumb)), paths = thumbs.map(t => t.dataset.thumb);
      const r = await sb.storage.from('athlete-files').createSignedUrls(paths, 3600).catch(() => ({ data: [] }));
      (r.data || []).forEach((x, i) => {
        if (!x?.signedUrl) return; const t = thumbs[i];
        t.innerHTML = t.dataset.kind === 'video' ? `<video muted playsinline preload="metadata" src="${x.signedUrl}#t=0.5"></video>` : `<img loading="lazy" src="${x.signedUrl}" alt="">`;
      });
    }
    who.onchange = () => { picked.clear(); count(); show(); };
    addBtn.onclick = async () => {
      addBtn.disabled = true; addBtn.textContent = 'Opening…';
      try {
        const list = items.filter(m => picked.has(m.id));
        if (list.some(m => /^drive:/.test(m.file_path))) { if (!driveReady(GOOGLE)) throw new Error('Google Drive isn\'t set up in the Studio yet, so Drive files can\'t open here.'); await driveToken(GOOGLE); }
        const files = []; let i = 0; for (const m of list) { addBtn.textContent = `Opening ${++i} of ${list.length}…`; files.push(await vaultFile(m)); } done(files);
      }
      catch (e) { toast(e.message); count(); }
    };
    $('[data-up]', d).onclick = async () => {
      const files = await pickFiles(accept, multiple); if (!files.length) return;
      const to = saveTo.value, vids = !!$('[data-vids]', d)?.checked;
      localStorage.setItem(SAVE_KEY, JSON.stringify({ to, vids }));
      done(files);
      if (to) saveUploads(files, to, vids);
    };
    if (driveReady(GOOGLE)) driveToken(GOOGLE, { quiet: true }).catch(() => { });
    $('[data-drive]', d).onclick = async () => {
      const help = $('[data-dhelp]', d);
      if (!driveReady(GOOGLE)) { help.hidden = false; help.innerHTML = DRIVE_SETUP; return; }
      try {
        const docs = await pickFromDrive(GOOGLE, { kinds: Object.keys(want).filter(k => want[k]), multiple });
        if (!docs.length) return;
        const to = saveTo.value; const b = $('[data-drive]', d); b.disabled = true;
        const files = []; let i = 0;
        for (const x of docs) {
          b.textContent = `Opening ${++i} of ${docs.length} from Drive…`;
          const blob = await driveBlob(GOOGLE, x.id);
          const f = new File([blob], x.name, { type: x.mimeType || blob.type }); Object.defineProperty(f, '_drive', { value: x.id }); files.push(f);
        }
        done(files);
        if (to) { let ok = 0; for (const x of docs) { try { await saveDriveRef({ athleteId: to, ...x }); ok++; } catch (e) { toast(e.message); } } const a = state.athletes.find(z => z.id === to); if (ok) toast(`Filed ${ok} Drive file${ok > 1 ? 's' : ''} under ${athleteName(a)} in Legacy ARM`); }
      } catch (e) { toast(e.message); const b = $('[data-drive]', d); if (b) { b.disabled = false; b.innerHTML = DRIVE_ICON + ' Pick from Google Drive'; } }
    };
    show();
  });
}
const DRIVE_ICON = '<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.3 3h7.4l6.3 11-3.7 6.4L12 9.4z" fill="#FFC107"/><path d="M8.3 3 2 14l3.7 6.4L12 9.4z" fill="#1E88E5"/><path d="M5.7 20.4h12.6l3.7-6.4H9.4z" fill="#4CAF50"/></svg>';
export const DRIVE_SETUP = `<b>Google Drive is off until it's set up once.</b> It's free and takes about 10 minutes. Google Cloud needs an adult's Google account, so your dad or Mr. Malloy may need to do steps 1 to 5.
<ol><li>Go to console.cloud.google.com and create a project named Legacy Apps.</li>
<li>In APIs &amp; Services, then Library, turn on the Google Drive API and the Google Picker API.</li>
<li>In OAuth consent screen (Google Auth Platform), pick External, name it Legacy Apps, add your email, and add each teammate's Google email under Test users.</li>
<li>In Credentials, create an OAuth client ID, type Web application. Under Authorized JavaScript origins add https://apsframes12.github.io and save. Copy the client ID.</li>
<li>In Credentials, create an API key. Restrict it to websites, add https://apsframes12.github.io/*, and limit it to the Google Picker API. Copy the key.</li>
<li>Send the client ID and the API key to Avy to add to the Studio and Legacy ARM. Both are public IDs that sit in the page, so they're safe to share.</li></ol>
The apps only ever see the files someone picks, never the rest of their Drive.`;

/* Save new uploads into Legacy ARM in the background, after they're already in the project. */
async function saveUploads(files, athleteId, vids) {
  const keep = files.filter(f => /^image\//.test(f.type) || (vids && /^video\//.test(f.type)));
  const big = keep.filter(f => f.size > VAULT_LIMIT);
  const go = keep.filter(f => f.size <= VAULT_LIMIT);
  if (!go.length) { if (big.length) toast('Over 50 MB, so it stays on this device only.'); return; }
  let ok = 0;
  for (const f of go) { try { Object.defineProperty(f, '_vault', { value: await saveToVault({ athleteId, file: f }), configurable: true }); ok++; } catch (e) { console.warn(e); toast(e.message); } }
  const a = state.athletes.find(x => x.id === athleteId);
  if (ok) toast(`Saved ${ok} file${ok > 1 ? 's' : ''} to ${athleteName(a) || 'the athlete'} in Legacy ARM${big.length ? `. ${big.length} over 50 MB stayed on this device.` : ''}`);
}

/* For AI mode: an athlete's newest vault media of a kind, as Files. */
export async function athleteMedia(athleteId, kind, max = 6) {
  const list = (await loadVault(athleteId).catch(() => [])).filter(m => kindOf(m) === kind).slice(0, max);
  const out = [];
  for (const m of list) { try { out.push(await vaultFile(m)); } catch (e) { console.warn(e); } }
  return out;
}
