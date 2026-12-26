// Manual mode for graphics and carousels: templates, fields, photo framing, free text and shapes, exports.
import { TPL, GRAPHIC_TEMPLATES, SIZES, SIZE_LABEL, FONTS, ACCENTS, drawSlide, defaults } from './templates.js';
import { $, $$, esc, toast, ICON, busy, download, slug, pickFiles } from './ui.js';
import { uid, state, athleteName, athleteFields, athletePhotoBlob, sendToArm } from './store.js';
import { pickMedia, athleteMedia } from './vault.js';
import * as A from './assets.js';
import { exportPng, exportZip, exportMotion, slideCanvas, toBlob, canExportVideo } from './render.js';

export function blankDesign(kind, preset) {
  const st = preset?.style || {};
  const tids = kind === 'carousel' ? (st.slides || ['portal', 'stats', 'quote', 'contact']) : [preset?.template_id && TPL[preset.template_id]?.group === 'graphic' ? preset.template_id : 'commit'];
  return { size: st.size && st.size !== '9x16' ? st.size : '4x5', style: { accent: st.accent || '#c8ff3d', font: st.font || 'anton', motion: st.motion || 'full', grain: true }, slides: tids.map(t => ({ id: uid(), template: t, data: defaults(t), layers: [] })), caption: '', assets: {} };
}

export function designManual(el, E) {
  const P = E.project, D = P.data;
  D.assets ||= {};
  let cur = Math.min(E.slide || 0, D.slides.length - 1), selLayer = null;
  const img = A.img(D.assets);
  el.className = 'ed';
  el.innerHTML = `
  <aside class="l">
    <div class="panel"><h3>template</h3><div class="tplpick" data-tpls></div></div>
    <div class="panel"><h3>size</h3><select data-size>${Object.entries(SIZE_LABEL).map(([k, v]) => `<option value="${k}" ${D.size === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="panel"><h3>style</h3>
      <label class="f"><span>accent</span><div class="swatches" data-sw>${ACCENTS.map(c => `<button class="sw ${D.style.accent === c ? 'on' : ''}" style="background:${c}" data-c="${c}" title="${c}"></button>`).join('')}<input type="color" value="${D.style.accent}" data-cc title="Pick any color"></div></label>
      <label class="f"><span>headline font</span><select data-font>${Object.entries(FONTS).map(([k, f]) => `<option value="${k}" ${D.style.font === k ? 'selected' : ''}>${f.label}</option>`).join('')}</select></label>
      <label class="f"><span>animation (for the motion export)</span><select data-motion>${[['full', 'Full motion'], ['subtle', 'Subtle'], ['none', 'Still']].map(([k, l]) => `<option value="${k}" ${D.style.motion === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="row" style="font-size:12.5px"><input type="checkbox" data-grain ${D.style.grain !== false ? 'checked' : ''}> Film grain</label>
      <label class="row" style="font-size:12.5px"><input type="checkbox" data-brand ${D.style.brand !== false ? 'checked' : ''}> Legacy mark</label>
    </div>
  </aside>
  <section class="stage">
    <div class="dtools"><button class="btn sm ghost" data-undo title="Undo (Ctrl or Cmd + Z)" disabled>Undo</button><button class="btn sm ghost" data-redo title="Redo (Ctrl or Cmd + Shift + Z)" disabled>Redo</button></div>
    <div class="canvaswrap" data-wrap><canvas class="view" data-view></canvas></div>
    <div class="slides" data-slides></div>
  </section>
  <aside class="r" data-right></aside>`;
  const view = $('[data-view]', el), vctx = view.getContext('2d');

  /* ---------- drawing ---------- */
  let raf = 0;
  const redraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); };
  A.setOnLoaded(() => { redraw(); thumbs(); });
  function paint() {
    const [W, H] = SIZES[D.size] || SIZES['4x5'];
    if (view.width !== W || view.height !== H) { view.width = W; view.height = H; }
    drawSlide(vctx, W, H, D.slides[cur], D.style, null, img);
    const L = D.slides[cur].layers?.find(l => l.id === selLayer);
    if (L) { vctx.save(); vctx.strokeStyle = '#ff4d2e'; vctx.lineWidth = 3; vctx.setLineDash([10, 6]); vctx.strokeRect(L.x * W, L.y * H, L.w * W, L.h * H); vctx.setLineDash([]); vctx.fillStyle = '#ff4d2e'; vctx.fillRect((L.x + L.w) * W - 14, (L.y + L.h) * H - 14, 28, 28); vctx.restore(); }
  }
  let thumbT = 0;
  function thumbs() {
    clearTimeout(thumbT); thumbT = setTimeout(() => {
      const box = $('[data-slides]', el);
      box.innerHTML = D.slides.map((s, i) => `<div class="slide ${i === cur ? 'on' : ''}" data-i="${i}"><canvas></canvas><i>${i + 1}</i></div>`).join('') +
        `<button class="btn sm" data-add>${ICON.plus} Slide</button>${D.slides.length > 1 ? `<button class="btn sm ghost" data-left title="Move left">←</button><button class="btn sm ghost" data-right title="Move right">→</button><button class="btn sm ghost danger" data-del>${ICON.trash}</button>` : ''}<button class="btn sm ghost" data-dup>Duplicate</button>`;
      $$('.slide', box).forEach((s, i) => { const [W, H] = SIZES[D.size]; const c = s.querySelector('canvas'); c.width = 128; c.height = Math.round(128 * H / W); s.style.aspectRatio = `${W}/${H}`; const x = c.getContext('2d'); x.scale(128 / W, 128 / W); drawSlide(x, W, H, D.slides[i], D.style, null, img); s.onclick = () => { cur = i; selLayer = null; E.slide = i; renderRight(); redraw(); thumbs(); }; });
      $('[data-add]', box).onclick = () => { const t = D.slides[cur].template; D.slides.splice(cur + 1, 0, { id: uid(), template: t, data: { ...defaults(t), ...pickShared(D.slides[cur].data) }, layers: [] }); cur++; changed(); renderRight(); };
      $('[data-dup]', box).onclick = () => { D.slides.splice(cur + 1, 0, { ...structuredClone(D.slides[cur]), id: uid() }); cur++; changed(); renderRight(); };
      const del = $('[data-del]', box); if (del) del.onclick = () => { D.slides.splice(cur, 1); cur = Math.max(0, cur - 1); changed(); renderRight(); };
      const lf = $('[data-left]', box); if (lf) lf.onclick = () => { if (cur > 0) { [D.slides[cur - 1], D.slides[cur]] = [D.slides[cur], D.slides[cur - 1]]; cur--; changed(); } };
      const rt = $('[data-right]', box); if (rt) rt.onclick = () => { if (cur < D.slides.length - 1) { [D.slides[cur + 1], D.slides[cur]] = [D.slides[cur], D.slides[cur + 1]]; cur++; changed(); } };
    }, 120);
  }
  const pickShared = d => Object.fromEntries(Object.entries(d).filter(([k]) => ['first', 'last', 'photo', 'school', 'position', 'size', 'klass', 'name', 'by'].includes(k)));
  function changed() { dirty(); redraw(); thumbs(); }

  /* ---------- undo / redo: snapshots of the design (photos and other assets stay as they are) ---------- */
  const snap = () => JSON.stringify({ size: D.size, style: D.style, slides: D.slides, caption: D.caption ?? '' });
  const hist = { past: [], future: [], last: snap() };
  let histT = 0, restoring = false;
  function commit() { clearTimeout(histT); histT = 0; const now = snap(); if (now === hist.last) return; hist.past.push(hist.last); if (hist.past.length > 100) hist.past.shift(); hist.last = now; hist.future = []; syncUndo(); }
  function dirty() { E.dirty(); if (!restoring) { clearTimeout(histT); histT = setTimeout(commit, 350); } }
  function syncUndo() { const u = $('[data-undo]', el), r = $('[data-redo]', el); if (u) u.disabled = !hist.past.length; if (r) r.disabled = !hist.future.length; }
  function restore(json) {
    restoring = true;
    const o = JSON.parse(json); D.size = o.size; D.style = o.style; D.slides = o.slides; D.caption = o.caption; hist.last = json;
    cur = Math.min(cur, D.slides.length - 1); selLayer = null;
    syncLeft(); E.dirty(); redraw(); thumbs(); renderRight(); syncUndo();
    restoring = false;
  }
  function undo() { if (histT) commit(); if (!hist.past.length) return; hist.future.push(hist.last); restore(hist.past.pop()); toast('Undone'); }
  function redo() { if (histT) commit(); if (!hist.future.length) return; hist.past.push(hist.last); restore(hist.future.pop()); toast('Redone'); }
  function syncLeft() {
    const q = x => $(x, el);
    if (q('[data-size]')) q('[data-size]').value = D.size;
    $$('.sw', el).forEach(x => x.classList.toggle('on', x.dataset.c === D.style.accent));
    if (q('[data-cc]') && /^#[0-9a-f]{6}$/i.test(D.style.accent || '')) q('[data-cc]').value = D.style.accent;
    if (q('[data-font]')) q('[data-font]').value = D.style.font;
    if (q('[data-motion]')) q('[data-motion]').value = D.style.motion || 'full';
    if (q('[data-grain]')) q('[data-grain]').checked = D.style.grain !== false;
    if (q('[data-brand]')) q('[data-brand]').checked = D.style.brand !== false;
    $$('[data-tpls] button', el).forEach(b => b.classList.toggle('on', b.dataset.t === D.slides[cur].template));
  }
  const keys = e => {
    if (!el.isConnected) { window.removeEventListener('keydown', keys); return; }
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    if (e.target.closest?.('input,textarea,select,[contenteditable]')) return; // text boxes keep their own undo
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo(); }
  };
  window.addEventListener('keydown', keys);
  $('[data-undo]', el).onclick = undo; $('[data-redo]', el).onclick = redo;

  /* ---------- left panel ---------- */
  const tbox = $('[data-tpls]', el);
  tbox.innerHTML = GRAPHIC_TEMPLATES.map(t => `<button data-t="${t.id}" class="${D.slides[cur].template === t.id ? 'on' : ''}"><canvas width="108" height="135"></canvas><span>${esc(t.name)}</span></button>`).join('');
  $$('button', tbox).forEach(b => {
    const t = TPL[b.dataset.t], c = b.querySelector('canvas'), x = c.getContext('2d'); x.scale(0.1, 0.1);
    drawSlide(x, 1080, 1350, { template: t.id, data: { ...defaults(t.id, false), ...t.sample } }, { accent: D.style.accent, font: D.style.font, motion: 'none' }, null, () => null);
    b.onclick = () => { const s = D.slides[cur]; const keep = pickShared(s.data); s.template = t.id; s.data = { ...defaults(t.id), ...keep, ...Object.fromEntries(Object.entries(s.data).filter(([k]) => t.fields.some(f => f.id === k))) }; $$('button', tbox).forEach(z => z.classList.toggle('on', z === b)); changed(); renderRight(); };
  });
  $('[data-size]', el).onchange = e => { D.size = e.target.value; changed(); };
  $('[data-sw]', el).onclick = e => { const c = e.target.dataset.c; if (!c) return; D.style.accent = c; $$('.sw', el).forEach(s => s.classList.toggle('on', s.dataset.c === c)); changed(); };
  $('[data-cc]', el).oninput = e => { D.style.accent = e.target.value; $$('.sw', el).forEach(s => s.classList.remove('on')); changed(); };
  $('[data-font]', el).onchange = e => { D.style.font = e.target.value; changed(); };
  $('[data-motion]', el).onchange = e => { D.style.motion = e.target.value; dirty(); };
  $('[data-grain]', el).onchange = e => { D.style.grain = e.target.checked; changed(); };
  $('[data-brand]', el).onchange = e => { D.style.brand = e.target.checked; changed(); };

  /* ---------- right panel ---------- */
  function renderRight() {
    const s = D.slides[cur], t = TPL[s.template], r = $('[data-right]', el);
    const athOpts = `<option value="">Pick an athlete</option>` + state.athletes.map(a => `<option value="${a.id}" ${P.athlete_id === a.id ? 'selected' : ''}>${esc(athleteName(a))}</option>`).join('');
    r.innerHTML = `
      <div class="panel"><h3>athlete</h3><select data-ath>${athOpts}</select><p class="hint">Fills the name, school, size and stats from Legacy ARM, plus their profile photo if one is saved.</p></div>
      <div class="panel"><h3>${esc(t.name.toLowerCase())} · slide ${cur + 1}</h3>${t.fields.map(f => fieldHtml(f, s.data)).join('')}</div>
      ${t.fields.some(f => f.id === 'photo') ? `<div class="panel"><h3>photo framing <span class="mono">drag the photo to move it</span></h3>
        <label class="f"><span>zoom</span><input type="range" min="1" max="2.5" step="0.01" value="${s.data.photoFx?.zoom || 1}" data-pfx="zoom"></label>
        <label class="f"><span>brightness</span><input type="range" min="-50" max="50" value="${s.data.photoFx?.bright || 0}" data-pfx="bright"></label>
        <label class="f"><span>contrast</span><input type="range" min="-50" max="50" value="${s.data.photoFx?.contrast || 0}" data-pfx="contrast"></label>
        <label class="f"><span>color</span><input type="range" min="-100" max="60" value="${s.data.photoFx?.sat || 0}" data-pfx="sat"></label>
        <label class="row" style="font-size:12.5px"><input type="checkbox" data-pbw ${s.data.photoFx?.bw ? 'checked' : ''}> Black and white</label></div>` : ''}
      <div class="panel"><h3>layers <span class="row" style="gap:4px"><button class="btn xs" data-addl="text">+ Text</button><button class="btn xs" data-addl="rect">+ Box</button><button class="btn xs" data-addl="image">+ Image</button></span></h3>
        <div class="layers">${(s.layers || []).map(L => `<div class="layer ${L.id === selLayer ? 'on' : ''}" data-l="${L.id}"><span class="grow">${esc(L.type === 'text' ? (L.text || 'Text').slice(0, 26) : L.type === 'rect' ? 'Box' : 'Image')}</span><span class="mono">${L.type}</span></div>`).join('') || '<p class="hint">Add your own text, boxes or logos on top of the template.</p>'}</div>
        <div data-lprops></div></div>
      <div class="panel"><h3>caption for the post</h3><textarea data-caption rows="3" placeholder="What goes under the post">${esc(D.caption || '')}</textarea></div>
      <div class="panel"><h3>export</h3>
        <button class="btn go" data-png>${ICON.down} Download image</button>
        ${D.slides.length > 1 ? `<button class="btn" data-zip>${ICON.down} Download all ${D.slides.length} slides</button>` : ''}
        <button class="btn" data-mp4 ${canExportVideo() ? '' : 'disabled title="Needs Chrome, Edge or Safari on a computer"'}>${ICON.play} Animated video</button>
        <button class="btn" data-arm>Send to Legacy ARM content queue</button>
      </div>`;
    // fields
    $$('[data-f]', r).forEach(inp => {
      const id = inp.dataset.f;
      inp.oninput = () => { s.data[id] = inp.type === 'checkbox' ? inp.checked : inp.value; changed(); };
    });
    $$('[data-shuffle]', r).forEach(b => b.onclick = () => {
      if (b.dataset.shuffle === 'look' && t.init) Object.assign(s.data, t.init(true));
      else s.data.words = Math.random().toString(36).slice(2, 8);
      changed(); renderRight();
    });
    $$('[data-stat]', r).forEach(inp => inp.oninput = () => { const [fid, i, k] = inp.dataset.stat.split('.'); const arr = s.data[fid] = [...(s.data[fid] || [])]; arr[+i] = { ...(arr[+i] || {}), [k]: inp.value }; changed(); });
    $$('[data-addrow]', r).forEach(b => b.onclick = () => { const fid = b.dataset.addrow; s.data[fid] = [...(s.data[fid] || []), {}]; changed(); renderRight(); });
    $$('[data-delrow]', r).forEach(b => b.onclick = () => { const [fid, i] = b.dataset.delrow.split('.'); s.data[fid] = (s.data[fid] || []).filter((_, k) => k !== +i); changed(); renderRight(); });
    $$('[data-img]', r).forEach(z => {
      const fid = z.dataset.img;
      const set = async files => { if (!files.length) return; const [id] = await A.importFiles(files, D.assets); s.data[fid] = id; await A.image(id, D.assets); changed(); renderRight(); };
      z.onclick = async e => { if (e.target.dataset.clear != null) { delete s.data[fid]; changed(); renderRight(); return; } set(await pickMedia('image/*', false, { athleteId: P.athlete_id })); };
      z.ondragover = e => { e.preventDefault(); z.classList.add('over'); }; z.ondragleave = () => z.classList.remove('over');
      z.ondrop = e => { e.preventDefault(); z.classList.remove('over'); set([...e.dataTransfer.files].filter(f => f.type.startsWith('image'))); };
    });
    $$('[data-pfx]', r).forEach(inp => inp.oninput = () => { s.data.photoFx = { ...(s.data.photoFx || {}), [inp.dataset.pfx]: +inp.value }; changed(); });
    const bw = $('[data-pbw]', r); if (bw) bw.onchange = () => { s.data.photoFx = { ...(s.data.photoFx || {}), bw: bw.checked }; changed(); };
    $('[data-ath]', r).onchange = async e => { const a = state.athletes.find(x => x.id === e.target.value); E.setAthlete?.(a?.id || null); if (a) await fillAthlete(a); dirty(); renderRight(); redraw(); thumbs(); };
    $('[data-caption]', r).oninput = e => { D.caption = e.target.value; dirty(); };
    // layers
    $$('[data-addl]', r).forEach(b => b.onclick = async () => {
      const type = b.dataset.addl; let src = null;
      if (type === 'image') { const f = await pickMedia('image/*', false, { athleteId: P.athlete_id }); if (!f.length) return; [src] = await A.importFiles(f, D.assets); await A.image(src, D.assets); }
      const L = { id: uid(), type, x: 0.1, y: 0.1, w: type === 'text' ? 0.8 : 0.3, h: type === 'text' ? 0.1 : 0.2, text: type === 'text' ? 'Your text' : undefined, size: 0.07, color: type === 'rect' ? D.style.accent : '#ffffff', font: 'display', src, opacity: 1 };
      (s.layers ||= []).push(L); selLayer = L.id; changed(); renderRight();
    });
    $$('[data-l]', r).forEach(x => x.onclick = () => { selLayer = x.dataset.l; renderRight(); redraw(); });
    layerProps();
    $('[data-png]', r).onclick = async () => { const b = await exportPng(s, D.style, D.size, img); download(b, `${slug(P.title)}-${cur + 1}.png`); };
    const zb = $('[data-zip]', r); if (zb) zb.onclick = async () => { const b = await exportZip(D.slides, D.style, D.size, img, slug(P.title)); download(b, `${slug(P.title)}-carousel.zip`); };
    $('[data-mp4]', r).onclick = async () => {
      const bz = busy($('.stage', el), 'Making the animated video');
      try { const b = await exportMotion(s, D.style, D.size, img, { onProgress: p => bz.set(p) }); download(b, `${slug(P.title)}-${cur + 1}.mp4`); toast('Animated video saved'); }
      catch (e) { toast(e.message || 'That didn\'t work'); } finally { bz.done(); }
    };
    $('[data-arm]', r).onclick = async () => {
      if (!P.athlete_id) return toast('Pick an athlete first. Legacy ARM files every post under an athlete.');
      const bz = busy($('.stage', el), 'Sending to Legacy ARM');
      try {
        for (let i = 0; i < D.slides.length; i++) { bz.set(i / D.slides.length, `Slide ${i + 1}`); }
        const blobs = []; for (const sl of D.slides) blobs.push(await toBlob(slideCanvas(sl, D.style, D.size, null, img)));
        await sendToArm({ athleteId: P.athlete_id, blobs, ext: 'png', caption: D.caption });
        toast('In the Legacy ARM content queue as a draft');
      } catch (e) { toast(e.message); } finally { bz.done(); }
    };
  }
  function layerProps() {
    const s = D.slides[cur], L = s.layers?.find(l => l.id === selLayer), box = $('[data-lprops]', el); if (!box) return;
    if (!L) { box.innerHTML = ''; return; }
    box.innerHTML = `<div style="display:grid;gap:8px;margin-top:6px;border-top:1px solid var(--line);padding-top:10px">
      ${L.type === 'text' ? `<label class="f"><span>text</span><textarea data-lp="text" rows="2">${esc(L.text || '')}</textarea></label>
      <div class="row"><label class="f grow"><span>font</span><select data-lp="font">${[['display', 'Headline font'], ['sans', 'Inter Tight'], ['serif', 'Serif italic'], ['mono', 'Mono']].map(([k, l]) => `<option value="${k}" ${L.font === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="f"><span>align</span><select data-lp="align">${['left', 'center', 'right'].map(k => `<option ${L.align === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label></div>
      <label class="f"><span>size</span><input type="range" min="0.02" max="0.3" step="0.005" value="${L.size || 0.07}" data-lp="size"></label>
      <div class="row"><label class="f"><span>color</span><input type="color" value="${L.color || '#ffffff'}" data-lp="color"></label><label class="f"><span>box behind</span><input type="color" value="${L.bg || '#000000'}" data-lp="bg"></label><label class="row" style="font-size:12px"><input type="checkbox" data-lpbg ${L.bg ? 'checked' : ''}> use box</label></div>
      <label class="row" style="font-size:12px"><input type="checkbox" data-lpup ${L.upper === false ? '' : 'checked'}> ALL CAPS</label>` : ''}
      ${L.type === 'rect' ? `<label class="f"><span>color</span><input type="color" value="${L.color || '#ffffff'}" data-lp="color"></label>` : ''}
      <label class="f"><span>opacity</span><input type="range" min="0.05" max="1" step="0.05" value="${L.opacity ?? 1}" data-lp="opacity"></label>
      <label class="f"><span>rotate</span><input type="range" min="-45" max="45" step="1" value="${L.rot || 0}" data-lp="rot"></label>
      <div class="row"><button class="btn xs" data-lz="up">Bring forward</button><button class="btn xs" data-lz="down">Send back</button><button class="btn xs danger" data-lz="del">${ICON.trash} Delete</button></div></div>`;
    $$('[data-lp]', box).forEach(i => i.oninput = () => { const k = i.dataset.lp; L[k] = i.type === 'range' ? +i.value : i.value; if (k === 'bg') { L.bg = i.value; $('[data-lpbg]', box).checked = true; } if (k === 'text') { const ln = $(`[data-l="${L.id}"] .grow`, el); if (ln) ln.textContent = (L.text || 'Text').slice(0, 26); } changed(); });
    const ub = $('[data-lpbg]', box); if (ub) ub.onchange = () => { L.bg = ub.checked ? ($('[data-lp="bg"]', box).value) : null; changed(); };
    const up = $('[data-lpup]', box); if (up) up.onchange = () => { L.upper = up.checked; changed(); };
    $$('[data-lz]', box).forEach(b => b.onclick = () => { const i = s.layers.indexOf(L); if (b.dataset.lz === 'del') { s.layers.splice(i, 1); selLayer = null; } else if (b.dataset.lz === 'up' && i < s.layers.length - 1) [s.layers[i], s.layers[i + 1]] = [s.layers[i + 1], s.layers[i]]; else if (b.dataset.lz === 'down' && i > 0) [s.layers[i], s.layers[i - 1]] = [s.layers[i - 1], s.layers[i]]; changed(); renderRight(); });
  }
  async function fillAthlete(a) {
    const f = athleteFields(a);
    let photoId = null;
    let pb = await athletePhotoBlob(a).catch(() => null);
    if (pb) photoId = await A.importBlob(pb, `${slug(athleteName(a))}.jpg`, D.assets);
    else { const [vf] = await athleteMedia(a.id, 'image', 1); if (vf) { pb = vf; [photoId] = await A.importFiles([vf], D.assets); } }
    for (const s of D.slides) { const t = TPL[s.template]; for (const fl of t.fields) { if (f[fl.id] != null && f[fl.id] !== '') s.data[fl.id] = f[fl.id]; if (fl.id === 'photo' && photoId) s.data.photo = photoId; } }
    if (!pb) toast(`${athleteName(a)} has no photos in Legacy ARM yet, so add one here`);
  }

  /* ---------- canvas dragging ---------- */
  let drag = null;
  const pos = e => { const r = view.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
  view.onpointerdown = e => {
    const p = pos(e), s = D.slides[cur], [W, H] = SIZES[D.size];
    const L = [...(s.layers || [])].reverse().find(l => p.x >= l.x && p.x <= l.x + l.w && p.y >= l.y && p.y <= l.y + l.h);
    if (L) {
      const corner = Math.abs(p.x - (L.x + L.w)) * W < 30 && Math.abs(p.y - (L.y + L.h)) * H < 30;
      selLayer = L.id; drag = { L, p, o: { ...L }, corner }; renderRight();
    } else if (s.data.photo) { selLayer = null; drag = { photo: true, p, o: { ...(s.data.photoFx || {}) } }; renderRight(); }
    else { selLayer = null; renderRight(); }
    view.setPointerCapture(e.pointerId); redraw();
  };
  view.onpointermove = e => {
    if (!drag) return; const p = pos(e), dx = p.x - drag.p.x, dy = p.y - drag.p.y;
    if (drag.L) { if (drag.corner) { drag.L.w = Math.max(0.03, drag.o.w + dx); drag.L.h = Math.max(0.02, drag.o.h + dy); } else { drag.L.x = drag.o.x + dx; drag.L.y = drag.o.y + dy; } }
    else if (drag.photo) { const s = D.slides[cur]; s.data.photoFx = { ...drag.o, x: Math.min(1, Math.max(0, (drag.o.x ?? 0.5) - dx * 1.6)), y: Math.min(1, Math.max(0, (drag.o.y ?? 0.4) - dy * 1.6)) }; }
    redraw();
  };
  view.onpointerup = () => { if (drag) { drag = null; changed(); } };
  view.onkeydown = null;

  renderRight(); redraw(); thumbs();
  return { refresh() { cur = Math.min(cur, D.slides.length - 1); renderRight(); redraw(); thumbs(); }, destroy() { cancelAnimationFrame(raf); clearTimeout(histT); window.removeEventListener('keydown', keys); } };
}

function fieldHtml(f, d) {
  const v = d[f.id] ?? '';
  if (f.type === 'image') return `<div class="f" style="display:grid;gap:5px"><span class="mono">${esc(f.label.toLowerCase())}</span><div class="drop" data-img="${f.id}">${v ? `Photo set · <u>change</u> · <u data-clear>remove</u>` : 'Drop a photo or click to choose'}</div></div>`;
  if (f.type === 'stats' || f.type === 'list') {
    const rows = d[f.id] || []; const [a, b] = f.type === 'stats' ? ['v', 'l'] : ['t', 'v'];
    return `<div class="f" style="display:grid;gap:6px"><span class="mono">${esc(f.label.toLowerCase())}</span>${rows.map((r, i) => `<div class="row" style="flex-wrap:nowrap"><input value="${esc(r[a] || '')}" data-stat="${f.id}.${i}.${a}" placeholder="${f.type === 'stats' ? '182' : 'vs Rockwall'}" style="${f.type === 'stats' ? 'width:80px' : ''}"><input value="${esc(r[b] || '')}" data-stat="${f.id}.${i}.${b}" placeholder="${f.type === 'stats' ? 'Rush yds' : '182 yds'}"><button class="btn xs ghost" data-delrow="${f.id}.${i}">×</button></div>`).join('')}<button class="btn xs" data-addrow="${f.id}">${ICON.plus} Row</button></div>`;
  }
  if (f.type === 'shuffle') return `<div class="f" style="display:grid;gap:5px"><span class="mono">${esc(f.label.toLowerCase())}</span><div class="row" style="gap:6px"><button class="btn xs" data-shuffle="look" title="Next layout in the rotation, new fonts and details">New look</button><button class="btn xs" data-shuffle="words" title="Same look, different wording">New wording</button></div></div>`;
  if (f.type === 'textarea') return `<label class="f"><span>${esc(f.label.toLowerCase())}</span><textarea data-f="${f.id}" rows="3">${esc(v)}</textarea></label>`;
  if (f.type === 'color') return `<label class="f"><span>${esc(f.label.toLowerCase())}</span><input type="color" data-f="${f.id}" value="${esc(v || f.def || '#3d8bff')}"></label>`;
  if (f.type === 'check') return `<label class="row" style="font-size:12.5px"><input type="checkbox" data-f="${f.id}" ${v !== false ? 'checked' : ''}> ${esc(f.label)}</label>`;
  if (f.type === 'select') return `<label class="f"><span>${esc(f.label.toLowerCase())}</span><select data-f="${f.id}">${f.options.map(o => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
  return `<label class="f"><span>${esc(f.label.toLowerCase())}</span><input data-f="${f.id}" value="${esc(v)}"></label>`;
}
