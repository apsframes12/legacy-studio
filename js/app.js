// Legacy Studio app shell: one sign-in shared with Legacy ARM and ProgramFit, pages, and the editor.
import { ARM_URL, PF_URL } from './config.js';
import { sb, state, DEMO, loadProfile, loadAthletes, loadPresets, savePreset, deletePreset, loadRefs, addRef, updateRef, deleteRef, loadProjects, getProject, createProject, saveProject, deleteProject, signed, athleteName, ai } from './store.js';
import { $, $$, esc, toast, ago, KIND_LABEL, ICON, form, busy } from './ui.js';
import { mountApps } from './legacy-apps.js';
import { loadFonts, TPL, GRAPHIC_TEMPLATES, FONTS, ACCENTS, SIZE_LABEL } from './templates.js';
import { blankDesign, designManual } from './design.js?v=3';
import { blankVideo, FILTERS, CAPTION_STYLES } from './timeline.js';
import { videoManual } from './video.js';
import { aiView, aiStatus } from './aichat.js';
import { cutroomJob, sendToCutroom } from './cutroom.js';
import { readRequest, RECIPES } from './director.js';
import { slideCanvas, toBlob } from './render.js';
import * as A from './assets.js';

const root = $('#root');
const isVideo = k => k === 'short' || k === 'long';
let EDITOR = null;

/* ---------- sign in (same account as Legacy ARM) ---------- */
function gate(msg = '', wait = false) {
  root.innerHTML = `<div class="gate"><div class="gatebox">
    <div class="logo">${ICON.mark()}<b>Legacy Studio</b><span>studio</span></div>
    <h1>Make the <em>content.</em></h1>
    ${wait ? `<p class="sub" style="margin:0">${esc(msg)}</p><div class="row"><a class="btn" href="${ARM_URL}">Go to Legacy ARM</a><button class="btn ghost" id="gout">Sign out</button></div>` : `
    <p class="sub" style="margin:0">Use your Legacy ARM sign-in. It's the same account for Legacy ARM, ProgramFit and the Studio.</p>
    <form id="gf" style="display:grid;gap:10px"><input type="email" id="ge" placeholder="Email" autocomplete="email" required><input type="password" id="gp" placeholder="Password" autocomplete="current-password" required>
    <p class="err" id="gerr">${esc(msg)}</p><button class="btn go" type="submit">Sign in</button></form>
    <p class="mono">New here? Ask for access in <a href="${ARM_URL}" style="text-decoration:underline">Legacy ARM</a>.</p>`}
  </div></div>`;
  const go = $('#gout'); if (go) go.onclick = async () => { await sb.auth.signOut(); location.reload(); };
  const f = $('#gf'); if (f) f.onsubmit = async e => { e.preventDefault(); $('#gerr').textContent = ''; const { error } = await sb.auth.signInWithPassword({ email: $('#ge').value.trim(), password: $('#gp').value }); if (error) $('#gerr').textContent = error.message; else boot(); };
}

async function boot() {
  const prof = await loadProfile().catch(() => null);
  if (!state.me) return gate();
  if (!prof || !['admin', 'agent', 'intern'].includes(prof.role)) return gate(prof?.role === 'partner' ? 'The Studio is for the Legacy team. Your partner account works in Legacy ARM.' : 'An admin needs to approve your account in Legacy ARM first.', true);
  await Promise.all([loadFonts(), loadAthletes().catch(() => { }), loadPresets().catch(e => { console.warn(e); state.presets = []; })]);
  addEventListener('hashchange', route);
  route();
}

/* ---------- shell ---------- */
function topbar(on) {
  const me = state.profile; const ini = (me?.full_name || me?.email || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return `<header class="top">
    <a class="logo" href="#home">${ICON.mark()}<b>Legacy Studio</b><span>studio</span></a>
    <nav class="tnav">${[['home', 'Make'], ['projects', 'Projects'], ['refs', 'References'], ['presets', 'Presets']].map(([k, l]) => `<a href="#${k}" class="${on === k ? 'on' : ''}">${l}</a>`).join('')}</nav>
    <div class="tright"><div class="apps" data-appsmount></div></div>
  </header>`;
}
function wireTop() {
  const me = state.profile; const ini = (me?.full_name || me?.email || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const box = mountApps($('[data-appsmount]'), 'studio', { footer: `<div class="who"><span class="avatar">${esc(ini)}</span><span class="grow" style="font-size:12px;overflow:hidden;text-overflow:ellipsis;color:var(--ink)">${esc(me?.full_name || me?.email || '')}<br><span class="mono" style="color:var(--mute)">${esc(me?.role || '')} · one sign-in for all three</span></span><button class="btn xs" data-out>Sign out</button></div>` });
  box.querySelector('[data-out]').onclick = async () => { await sb.auth.signOut(); location.hash = ''; location.reload(); };
}

async function route() {
  const h = location.hash.slice(1) || 'home';
  if (EDITOR) { await EDITOR.flush?.(); EDITOR.destroy(); EDITOR = null; }
  const [page, id] = h.split('/');
  if (page === 'p' && id) return openEditor(id);
  root.innerHTML = topbar(page) + `<main class="page" data-page><div class="loading">Loading…</div></main>`;
  wireTop();
  const el = $('[data-page]');
  try { await ({ home: pHome, projects: pProjects, refs: pRefs, presets: pPresets }[page] || pHome)(el); }
  catch (e) { console.error(e); el.innerHTML = `<div class="empty">That page didn't load: ${esc(e.message)}</div>`; }
}

/* ---------- Make (home) ---------- */
async function pHome(el) {
  const projects = await loadProjects().catch(() => []);
  const st = await aiStatus();
  let kind = 'auto';
  el.innerHTML = `
    <h1 class="h1">What are we <em>making</em> today?</h1>
    <p class="sub">Describe it like you'd ask an editor. Graphics, carousels, reels and long videos, all in the Legacy look.</p>
    <div class="make">
      <textarea data-prompt placeholder="e.g. Make a 30 second workout edit of these clips, fast cuts on the beat, punchy colors and a 'Day 1' title"></textarea>
      <div class="bar">
        <div class="kinds" style="margin:0">${[['auto', 'Let AI decide'], ['graphic', 'Graphic'], ['carousel', 'Carousel'], ['short', 'Short video'], ['long', 'Long video']].map(([k, l]) => `<button class="chip ${k === kind ? 'on' : ''}" data-kind="${k}">${l}</button>`).join('')}</div>
        <span class="grow"></span>
        <select data-ath style="width:auto"><option value="">No athlete</option>${state.athletes.map(a => `<option value="${a.id}">${esc(athleteName(a))}</option>`).join('')}</select>
        <button class="btn hot" data-make>${ICON.spark} Make it</button>
      </div>
    </div>
    <div class="row" style="margin-top:10px"><span class="dot" style="background:${st?.provider ? 'var(--green)' : 'var(--amber)'}"></span><span class="mono">${st?.provider ? 'Smart AI is on (' + esc(st.provider) + ')' : 'Built-in editor for now. Smart AI turns on once the free Groq and Gemini keys are added in Supabase.'}</span></div>
    <div class="ideas">${['Workout edit of my training clips, cut to the beat', 'Commitment graphic with a gold accent', 'Highlight reel with slow-mo on the best plays and a stat card', 'Portal profile carousel', 'Clean interview clip with captions, cut out the pauses', 'Gameday graphic vs Allen, Friday 7:30 PM'].map(s => `<button class="idea" data-idea="${esc(s)}">${esc(s)}</button>`).join('')}</div>
    <div class="sect"><div class="secthead"><h2 class="h2">Start from scratch</h2></div>
      <div class="row">${['graphic', 'carousel', 'short', 'long'].map(k => `<button class="btn" data-blank="${k}">${KIND_LABEL[k]}</button>`).join('')}</div></div>
    <div class="sect"><div class="secthead"><h2 class="h2">Recent</h2><a class="mono" href="#projects">All projects →</a></div>
      ${projects.length ? `<div class="grid">${projects.slice(0, 8).map(cardHtml).join('')}</div>` : '<div class="empty">Nothing made yet. Describe something above.</div>'}</div>`;
  $$('[data-kind]', el).forEach(b => b.onclick = () => { kind = b.dataset.kind; $$('[data-kind]', el).forEach(x => x.classList.toggle('on', x === b)); });
  $$('[data-idea]', el).forEach(b => b.onclick = () => { $('[data-prompt]', el).value = b.dataset.idea; $('[data-prompt]', el).focus(); });
  $('[data-prompt]', el).onkeydown = e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) $('[data-make]', el).click(); };
  $('[data-make]', el).onclick = async () => {
    const text = $('[data-prompt]', el).value.trim(); if (!text) return toast('Describe what you want first');
    const plan = readRequest(text, {});
    const k = kind === 'auto' ? plan.kind : kind;
    const ath = $('[data-ath]', el).value || plan.athleteId || null;
    const p = await newProject(k, { athlete_id: ath, title: titleFrom(text), plan });
    location.hash = `p/${p.id}`; PENDING = { id: p.id, prompt: text };
  };
  $$('[data-blank]', el).forEach(b => b.onclick = async () => { const p = await newProject(b.dataset.blank, {}); location.hash = `p/${p.id}`; PENDING = { id: p.id, mode: 'manual' }; });
  wireCards(el);
}
let PENDING = null;
const titleFrom = t => { const s = t.replace(/\s+/g, ' ').trim(); return (s.length > 46 ? s.slice(0, 44) + '…' : s) || 'Untitled'; };
async function newProject(kind, { athlete_id, title, plan } = {}) {
  const preset = state.presets.find(p => p.kind === kind && (plan?.template ? p.template_id === plan.template || p.post_type === plan.template : plan?.recipe ? p.post_type === plan.recipe : true)) || state.presets.find(p => p.kind === kind);
  let data;
  if (isVideo(kind)) { data = blankVideo(kind === 'long' ? '16x9' : '9x16'); if (preset?.style) data.style = { ...data.style, accent: preset.style.accent || data.style.accent, font: preset.style.font || data.style.font }; if (preset?.style?.size) data.size = preset.style.size; }
  else data = blankDesign(kind, preset);
  return createProject({ kind, title: title || `New ${KIND_LABEL[kind].toLowerCase()}`, athlete_id, preset_id: preset?.id, data });
}
function cardHtml(p) {
  return `<div class="card" data-open="${p.id}"><div class="th" data-th="${esc(p.thumb_path || '')}" style="${isVideo(p.kind) && p.kind === 'long' ? 'aspect-ratio:16/10' : ''}">${KIND_LABEL[p.kind]}</div>
    <div class="meta"><b>${esc(p.title)}</b><span class="mono">${KIND_LABEL[p.kind].toLowerCase()} · ${ago(p.updated_at)}</span></div>
    <button class="btn xs x" data-delp="${p.id}" title="Delete">${ICON.trash}</button></div>`;
}
function wireCards(el, list) {
  $$('[data-th]', el).forEach(async t => { if (!t.dataset.th) return; const u = await signed('studio', t.dataset.th); if (u) t.innerHTML = `<img src="${u}&t=${Date.now() % 1e5}" alt="">`; });
  $$('[data-open]', el).forEach(c => c.onclick = e => { if (e.target.closest('[data-delp]')) return; location.hash = 'p/' + c.dataset.open; });
  $$('[data-delp]', el).forEach(b => b.onclick = async e => {
    e.stopPropagation(); const ok = await form('Delete this project?', [{ id: 'n', type: 'note', value: 'This removes the project for the whole team. Files already exported or sent to Legacy ARM stay.' }], { ok: 'Delete', danger: true }); if (!ok) return;
    await deleteProject({ id: b.dataset.delp, thumb_path: b.closest('.card').querySelector('[data-th]')?.dataset.th || null }); b.closest('.card').remove(); toast('Deleted');
  });
}

/* ---------- Projects ---------- */
async function pProjects(el) {
  const list = await loadProjects(); let f = 'all';
  const draw = () => {
    const rows = list.filter(p => f === 'all' || p.kind === f);
    el.innerHTML = `<h1 class="h1">Projects</h1><p class="sub">Everything the team has made in the Studio.</p>
      <div class="kinds" style="margin-bottom:16px">${[['all', 'All'], ['graphic', 'Graphics'], ['carousel', 'Carousels'], ['short', 'Short videos'], ['long', 'Long videos']].map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
      ${rows.length ? `<div class="grid">${rows.map(cardHtml).join('')}</div>` : '<div class="empty">Nothing here yet.</div>'}`;
    $$('[data-f]', el).forEach(b => b.onclick = () => { f = b.dataset.f; draw(); }); wireCards(el);
  };
  draw();
}

/* ---------- References ---------- */
const POST_TYPES = [['general', 'General'], ['commit', 'Commitment'], ['portal', 'Portal'], ['letter', 'Portal letter'], ['offer', 'Offer'], ['stats', 'Game stats'], ['gameday', 'Gameday'], ['quote', 'Quote'], ['deal', 'NIL deal'], ['news', 'News'], ['highlight', 'Highlight reel'], ['workout', 'Workout'], ['hype', 'Hype edit'], ['interview', 'Interview'], ['recap', 'Recap'], ['carousel', 'Carousel']];
const PT = Object.fromEntries(POST_TYPES);
export async function palette(fileOrImg, k = 5) {
  const im = fileOrImg instanceof Blob ? await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(fileOrImg); }) : fileOrImg;
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 64, 64);
  const d = x.getImageData(0, 0, 64, 64).data, px = []; for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]]);
  let cent = Array.from({ length: k }, (_, i) => px[Math.floor(i * px.length / k)].slice());
  for (let it = 0; it < 8; it++) { const sum = cent.map(() => [0, 0, 0, 0]); for (const p of px) { let b = 0, bd = 1e9; cent.forEach((c2, j) => { const dd = (p[0] - c2[0]) ** 2 + (p[1] - c2[1]) ** 2 + (p[2] - c2[2]) ** 2; if (dd < bd) { bd = dd; b = j; } }); const s = sum[b]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; } cent = sum.map((s, j) => s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3], s[3]] : [...cent[j], 0]); }
  const hex = c2 => '#' + c2.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const sat = c2 => { const mx = Math.max(...c2.slice(0, 3)), mn = Math.min(...c2.slice(0, 3)); return mx ? (mx - mn) / mx : 0; };
  const sorted = cent.sort((a, b) => (b[3] || 0) - (a[3] || 0));
  const accent = [...sorted].sort((a, b) => sat(b) * Math.sqrt(b[3] || 1) - sat(a) * Math.sqrt(a[3] || 1))[0];
  return { colors: sorted.map(hex), accent: hex(accent) };
}
async function pRefs(el) {
  let list = await loadRefs(); let f = 'all';
  const st = await aiStatus();
  const draw = () => {
    const rows = list.filter(r => f === 'all' || r.post_type === f);
    el.innerHTML = `<h1 class="h1">References</h1><p class="sub">Save posts and edits you like, tagged by type, with a note on what to copy. The AI reads these notes and colors every time it makes that kind of post.</p>
      <div class="row" style="margin-bottom:14px"><button class="btn hot" data-addref>${ICON.plus} Add references</button><button class="btn" data-addlink>Save a link</button><span class="grow"></span></div>
      <div class="kinds" style="margin-bottom:16px"><button class="chip ${f === 'all' ? 'on' : ''}" data-f="all">All ${list.length}</button>${POST_TYPES.filter(([k]) => list.some(r => r.post_type === k)).map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-f="${k}">${l} ${list.filter(r => r.post_type === k).length}</button>`).join('')}</div>
      ${rows.length ? `<div class="grid">${rows.map(r => `<div class="card" data-ref="${r.id}"><div class="th" data-rth="${esc(r.file_path || '')}" data-kind="${r.kind}">${r.kind === 'link' ? `<a href="${esc(r.url)}" target="_blank" rel="noopener" class="mono" style="padding:14px;word-break:break-all">${esc(r.url)}</a>` : r.kind}</div>
        <div class="meta"><b>${esc(r.title || PT[r.post_type] || 'Reference')}</b><span class="mono">${esc(PT[r.post_type] || r.post_type)}</span>
        ${r.palette?.colors ? `<div class="swatches">${r.palette.colors.map(c => `<span class="sw" style="background:${c};width:18px;height:18px"></span>`).join('')}</div>` : ''}
        ${r.notes ? `<span style="font-size:12px;color:var(--mute)">${esc(r.notes)}</span>` : ''}${r.ai_notes ? `<span style="font-size:11.5px;color:var(--dim)">AI: ${esc(r.ai_notes.slice(0, 140))}</span>` : ''}
        <div class="row"><button class="btn xs" data-editref="${r.id}">Edit note</button>${st?.provider && r.kind === 'image' ? `<button class="btn xs" data-airef="${r.id}">${ICON.spark} Describe style</button>` : ''}<button class="btn xs ghost danger" data-delref="${r.id}">${ICON.trash}</button></div></div></div>`).join('')}</div>` : '<div class="empty">No references yet. Add screenshots of posts or edits you want to match, like a Bleacher Report graphic or a reel you love.</div>'}`;
    $$('[data-f]', el).forEach(b => b.onclick = () => { f = b.dataset.f; draw(); });
    $$('[data-rth]', el).forEach(async t => { if (!t.dataset.rth) return; const u = await signed('studio', t.dataset.rth); if (!u) return; t.innerHTML = t.dataset.kind === 'video' ? `<video src="${u}" muted loop playsinline onmouseover="this.play()" onmouseout="this.pause()"></video>` : `<img src="${u}" alt="">`; });
    $('[data-addref]', el).onclick = async () => {
      const v = await form('Add references', [{ id: 'files', label: 'Screenshots or clips (under 50 MB each)', type: 'file', accept: 'image/*,video/*', multiple: true, required: true }, { id: 'post_type', label: 'Kind of post', type: 'select', options: POST_TYPES, value: f === 'all' ? 'general' : f }, { id: 'title', label: 'Name (optional)' }, { id: 'notes', label: 'What to copy from these', type: 'textarea', ph: 'e.g. clean captions only, white bold font, no emojis, hard cuts on the beat' }], { ok: 'Save' });
      if (!v) return; const bz = busy(el, 'Saving references');
      try { let i = 0; for (const file of v.files) { bz.set(i++ / v.files.length, file.name); const pal = file.type.startsWith('image') ? await palette(file).catch(() => null) : null; list.unshift(await addRef({ file, post_type: v.post_type, title: v.title || null, notes: v.notes, palette: pal })); } toast('Saved'); } catch (e) { toast(e.message); } finally { bz.done(); draw(); }
    };
    $('[data-addlink]', el).onclick = async () => { const v = await form('Save a link', [{ id: 'url', label: 'Link to the post or video', required: true }, { id: 'post_type', label: 'Kind of post', type: 'select', options: POST_TYPES, value: 'general' }, { id: 'notes', label: 'What to copy from it', type: 'textarea' }]); if (!v) return; try { list.unshift(await addRef({ url: v.url, post_type: v.post_type, notes: v.notes })); draw(); } catch (e) { toast(e.message); } };
    $$('[data-editref]', el).forEach(b => b.onclick = async () => { const r = list.find(x => x.id === b.dataset.editref); const v = await form('Edit reference', [{ id: 'title', label: 'Name', value: r.title || '' }, { id: 'post_type', label: 'Kind of post', type: 'select', options: POST_TYPES, value: r.post_type }, { id: 'notes', label: 'What to copy from it', type: 'textarea', value: r.notes || '' }]); if (!v) return; Object.assign(r, await updateRef(r.id, v)); draw(); });
    $$('[data-delref]', el).forEach(b => b.onclick = async () => { const r = list.find(x => x.id === b.dataset.delref); const ok = await form('Delete this reference?', [{ id: 'n', type: 'note', value: 'The AI stops using it for this kind of post.' }], { ok: 'Delete', danger: true }); if (!ok) return; await deleteRef(r); list = list.filter(x => x !== r); draw(); });
    $$('[data-airef]', el).forEach(b => b.onclick = async () => {
      const r = list.find(x => x.id === b.dataset.airef); b.disabled = true; b.textContent = 'Looking…';
      try { const u = await signed('studio', r.file_path); const im = await new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = u; }); const c = document.createElement('canvas'); const s = 512 / Math.max(im.width, im.height); c.width = im.width * s; c.height = im.height * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        const res = await ai({ mode: 'describe_ref', image: c.toDataURL('image/jpeg', 0.8), post_type: r.post_type, notes: r.notes }); if (res?.description) { Object.assign(r, await updateRef(r.id, { ai_notes: res.description })); toast('Style notes saved'); } else toast('The AI couldn\'t read that one'); }
      catch (e) { toast(e.message); } finally { draw(); }
    });
  };
  draw();
}

/* ---------- Presets ---------- */
async function pPresets(el) {
  await loadPresets();
  const draw = () => {
    const groups = [['graphic', 'Graphics'], ['carousel', 'Carousels'], ['short', 'Short videos'], ['long', 'Long videos']];
    el.innerHTML = `<h1 class="h1">Presets</h1><p class="sub">How each kind of post should look: template, colors, font, motion, captions and pace. The AI starts from the preset that matches what you ask for.</p>
      <button class="btn hot" data-newp style="margin-bottom:10px">${ICON.plus} New preset</button>
      ${groups.map(([k, l]) => `<div class="sect"><div class="secthead"><h2 class="h2">${l}</h2></div><div class="grid">${state.presets.filter(p => p.kind === k).map(p => `<div class="card" data-pre="${p.id}" style="cursor:default"><div class="meta" style="gap:8px">
        <div class="row"><span class="sw" style="background:${esc(p.style?.accent || '#c8ff3d')};width:18px;height:18px"></span><b class="grow">${esc(p.name)}</b><span class="tag">${esc(PT[p.post_type] || p.post_type)}</span></div>
        <span class="mono">${esc([p.template_id && TPL[p.template_id]?.name, FONTS[p.style?.font]?.label, p.style?.size, p.style?.captions && p.style.captions !== 'none' ? CAPTION_STYLES[p.style.captions] + ' captions' : null, p.style?.motion].filter(Boolean).join(' · '))}</span>
        <span style="font-size:12.5px;color:var(--mute)">${esc(p.notes || '')}</span>
        <div class="row"><button class="btn xs" data-editp="${p.id}">Edit</button><button class="btn xs ghost danger" data-delpre="${p.id}">${ICON.trash}</button></div></div></div>`).join('') || '<div class="empty">None yet.</div>'}</div></div>`).join('')}`;
    $('[data-newp]', el).onclick = () => editPreset({ kind: 'graphic', post_type: 'general', name: '', style: { accent: '#c8ff3d', font: 'anton', motion: 'full', size: '4x5' } });
    $$('[data-editp]', el).forEach(b => b.onclick = () => editPreset(state.presets.find(p => p.id === b.dataset.editp)));
    $$('[data-delpre]', el).forEach(b => b.onclick = async () => { const ok = await form('Delete this preset?', [{ id: 'n', type: 'note', value: 'Projects made with it keep their look.' }], { ok: 'Delete', danger: true }); if (!ok) return; await deletePreset(b.dataset.delpre); draw(); });
  };
  async function editPreset(p) {
    const s = p.style || {};
    const v = await form(p.id ? 'Edit preset' : 'New preset', [
      { id: 'name', label: 'Name', value: p.name, required: true },
      { id: 'kind', label: 'Makes a', type: 'select', options: [['graphic', 'Graphic'], ['carousel', 'Carousel'], ['short', 'Short video'], ['long', 'Long video']], value: p.kind },
      { id: 'post_type', label: 'Kind of post', type: 'select', options: POST_TYPES, value: p.post_type },
      { id: 'template_id', label: 'Template or card', type: 'select', options: [['', 'None'], ['title', 'Title card'], ...GRAPHIC_TEMPLATES.map(t => [t.id, t.name])], value: p.template_id || '' },
      { id: 'accent', label: 'Accent color', type: 'color', value: s.accent || '#c8ff3d' },
      { id: 'font', label: 'Headline font', type: 'select', options: Object.entries(FONTS).map(([k, f]) => [k, f.label]), value: s.font || 'anton' },
      { id: 'size', label: 'Size', type: 'select', options: Object.entries(SIZE_LABEL), value: s.size || '4x5' },
      { id: 'motion', label: 'Motion', type: 'select', options: [['full', 'Full motion graphics'], ['subtle', 'Subtle'], ['none', 'None']], value: s.motion || 'full' },
      { id: 'captions', label: 'Captions (videos)', type: 'select', options: [['none', 'None'], ...Object.entries(CAPTION_STYLES)], value: s.captions || 'none' },
      { id: 'recipe', label: 'Editing style (videos)', type: 'select', options: [['', 'Pick from the request'], ...Object.entries(RECIPES).map(([k, r]) => [k, r.label])], value: s.recipe || '' },
      { id: 'filter', label: 'Look (videos)', type: 'select', options: [['', 'From the editing style'], ...Object.entries(FILTERS).map(([k, f]) => [k, f.label])], value: s.filter || '' },
      { id: 'notes', label: 'Rules for this kind of post', type: 'textarea', value: p.notes || '', ph: 'e.g. never use emojis, school colors only, end card always says Represented by Legacy Sports Advisors' }
    ]);
    if (!v) return;
    const style = { ...s, accent: v.accent, font: v.font, size: v.size, motion: v.motion, captions: v.captions, recipe: v.recipe || undefined, filter: v.filter || undefined };
    await savePreset({ ...p, name: v.name, kind: v.kind, post_type: v.post_type, template_id: v.template_id || null, style, notes: v.notes });
    toast('Preset saved'); draw();
  }
  draw();
}

/* ---------- Editor ---------- */
async function openEditor(id) {
  root.innerHTML = topbar('') + '<div class="loading">Opening…</div>'; wireTop();
  let P;
  try { P = await getProject(id); } catch { root.innerHTML = topbar('') + '<main class="page"><div class="empty">That project wasn\'t found. It may have been deleted.</div></main>'; wireTop(); return; }
  const pend = PENDING?.id === id ? PENDING : null; PENDING = null;
  const vid = isVideo(P.kind);
  let mode = pend?.mode || (pend?.prompt ? 'ai' : (vid ? (P.data.main?.length ? 'manual' : 'ai') : 'manual'));
  root.innerHTML = topbar('') + `<div class="edhead" style="position:sticky;top:56px;z-index:20;background:var(--bg)">
    <a class="btn ghost sm" href="#projects">←</a>
    <input class="title" data-title value="${esc(P.title)}">
    <span class="tag">${KIND_LABEL[P.kind]}</span>
    <div class="modes"><button data-mode="ai">${ICON.spark} AI</button><button data-mode="manual">${ICON.sliders} ${vid ? 'Timeline' : 'Manual'}</button></div>${vid ? '<button class="btn sm" data-cutroom title="Cutroom makes Legacy videos now">Open in Cutroom</button>' : ''}
    <span class="grow"></span>
    <select data-pathlete style="width:auto;height:32px;padding:4px 8px"><option value="">No athlete</option>${state.athletes.map(a => `<option value="${a.id}" ${P.athlete_id === a.id ? 'selected' : ''}>${esc(athleteName(a))}</option>`).join('')}</select>
    <span class="mono" data-saved>Saved</span>
  </div><div data-ed></div>`;
  wireTop();
  const host = $('[data-ed]');
  host.style.height = 'calc(100dvh - 56px - 53px)';
  let view = null, dirtyT = 0, saving = false, again = false, lastThumb = 0;
  const E = {
    project: P, slide: 0, firstPrompt: pend?.prompt || null, __: (window.__E = null),
    dirty() { $('[data-saved]').textContent = 'Saving…'; clearTimeout(dirtyT); dirtyT = setTimeout(save, 1500); },
    setMode(m) { mode = m; mount(); },
    setAthlete(aid) { P.athlete_id = aid; const s = $('[data-pathlete]'); if (s) s.value = aid || ''; E.dirty(); }
  };
  const clean = (k, v) => (k === '_s' || k === '_d' || k === '_ph' || k === '_phKey' || k === '_kf' || k === '_last' || k === '_u' || k === '_autoNote') ? undefined : v;
  async function save() {
    if (saving) { again = true; return; } saving = true;
    try {
      let thumb = null;
      if (Date.now() - lastThumb > 15000) { lastThumb = Date.now(); thumb = await makeThumb().catch(() => null); }
      const out = { ...P, data: JSON.parse(JSON.stringify(P.data, clean)) };
      const r = await saveProject(out, thumb); P.thumb_path = r.thumb_path;
      $('[data-saved]').textContent = 'Saved';
    } catch (e) { console.warn(e); $('[data-saved]').textContent = 'Not saved, will retry'; clearTimeout(dirtyT); dirtyT = setTimeout(save, 5000); }
    finally { saving = false; if (again) { again = false; save(); } }
  }
  async function makeThumb() {
    if (vid) { const c = E.player?.cv; if (!c?.width || !P.data.main?.length) return null; const t = document.createElement('canvas'); const s = 400 / Math.max(c.width, c.height); t.width = c.width * s; t.height = c.height * s; t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); return toBlob(t, 'image/jpeg', 0.8); }
    await A.preload(P.data.assets);
    return toBlob(slideCanvas(P.data.slides[0], P.data.style, P.data.size, null, A.img(P.data.assets), 0.35), 'image/jpeg', 0.82);
  }
  E.flush = async () => { if ($('[data-saved]')?.textContent !== 'Saved') { clearTimeout(dirtyT); lastThumb = 0; await save(); } };
  $('[data-title]').oninput = e => { P.title = e.target.value || 'Untitled'; E.dirty(); };
  $('[data-pathlete]').onchange = e => { P.athlete_id = e.target.value || null; E.dirty(); };
  const cbtn = $('[data-cutroom]');
  if (cbtn) cbtn.onclick = () => { // straight from the click, so the new tab isn't blocked
    const ath = state.athletes.find(a => a.id === P.athlete_id);
    const { job, missing } = cutroomJob({ project: P, plan: P.data.lastPlan || {}, athlete: ath, athleteName: ath ? athleteName(ath) : '' });
    if (!job.clips.length) { toast('Add your clips first, then open it in Cutroom.'); return; }
    sendToCutroom(job).then(() => toast(missing ? `Opened in Cutroom. ${missing} clip${missing > 1 ? 's' : ''} on another device stayed behind.` : 'Opened in Cutroom')).catch(e => toast(e.message || 'Cutroom didn\'t open. Allow pop-ups for this site and try again.', 5000));
  };
  addEventListener('beforeunload', e => { if ($('[data-saved]')?.textContent === 'Saving…') { e.preventDefault(); e.returnValue = ''; } });
  async function mount() {
    view?.destroy(); host.innerHTML = '';
    $$('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
    const box = document.createElement('div'); host.appendChild(box); box.style.height = '100%';
    const missing = await A.preload(P.data.assets);
    if (mode === 'ai') view = aiView(box, E);
    else view = vid ? videoManual(box, E) : designManual(box, E);
    box.querySelector?.('.ed') || null;
    if (missing.length) toast(`${missing.length} file${missing.length > 1 ? 's are' : ' is'} on another computer. Add ${missing.length > 1 ? 'them' : 'it'} again here to use ${missing.length > 1 ? 'them' : 'it'}.`, 5000);
  }
  $$('[data-mode]').forEach(b => b.onclick = () => { if (mode !== b.dataset.mode) E.setMode(b.dataset.mode); });
  EDITOR = { destroy() { view?.destroy(); }, flush: E.flush }; if (DEMO) window.__E = E;
  mount();
}

/* ---------- start ---------- */
sb.auth.onAuthStateChange?.((ev) => { if (ev === 'SIGNED_OUT') gate(); });
boot().catch(e => { console.error(e); root.innerHTML = `<div class="loading">Legacy Studio couldn't start: ${esc(e.message)}</div>`; });
