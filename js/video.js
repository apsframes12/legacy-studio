// Manual mode for videos: a real timeline with cutting, trimming, text, captions, music, looks and transitions.
import { TPL, OVERLAY_TEMPLATES, GRAPHIC_TEMPLATES, SIZES, SIZE_LABEL, FONTS, ACCENTS, defaults } from './templates.js';
import { FILTERS, TRANSITIONS, CAPTION_STYLES, TEXT_ANIMS, ZOOMS, layout, totalDur, visible, srcTime, drawFrame, dims, clipDur, blankVideo } from './timeline.js';
import { $, $$, esc, toast, ICON, busy, download, slug, pickFiles, fmtTime, form } from './ui.js';
import { uid, state, athleteName, athleteFields, sendToArm } from './store.js';
import { pickMedia } from './vault.js';
import * as A from './assets.js';
import { exportVideo, canExportVideo, forgetInputs } from './render.js';
import { autoCaptions, timeTyped, toSrt } from './captions.js';
import { analyzeAsset } from './analyze.js';
import { graphicData } from './director.js';

/* ---------- live preview player ---------- */
export class Player {
  constructor(canvas, E, onTime) { this.cv = canvas; this.ctx = canvas.getContext('2d'); this.E = E; this.t = 0; this.playing = false; this.vids = new Map(); this.auds = new Map(); this.onTime = onTime || (() => { }); this.raf = 0; this.need = true; this.loop(); }
  get v() { return this.E.project.data; }
  async el(c, kind = 'video') {
    const pool = kind === 'video' ? this.vids : this.auds; let e = pool.get(c.id);
    if (e && e._asset === c.asset) return e;
    if (e) { e.pause(); e.removeAttribute('src'); e.load(); }
    e = document.createElement(kind); e.preload = 'auto'; e.playsInline = true; e.crossOrigin = 'anonymous'; e._asset = c.asset;
    const u = await A.url(c.asset, this.v.assets); if (u) e.src = u;
    e.addEventListener('seeked', () => { this.need = true; }); e.addEventListener('loadeddata', () => { this.need = true; });
    pool.set(c.id, e); return e;
  }
  play() { if (this.playing) return; const T = totalDur(this.v); if (this.t >= T - 0.05) this.t = 0; this.playing = true; this.p0 = performance.now(); this.t0 = this.t; }
  pause() { this.playing = false; for (const e of [...this.vids.values(), ...this.auds.values()]) e.pause(); this.need = true; }
  toggle() { this.playing ? this.pause() : this.play(); }
  seek(t) { this.t = Math.max(0, Math.min(totalDur(this.v), t)); if (this.playing) { this.p0 = performance.now(); this.t0 = this.t; } this.need = true; this.onTime(this.t); }
  redraw() { this.need = true; }
  loop() {
    this.raf = requestAnimationFrame(() => this.loop());
    const v = this.v; if (!v) return;
    layout(v);
    const T = totalDur(v);
    if (this.playing) { this.t = this.t0 + (performance.now() - this.p0) / 1000; if (this.t >= T) { this.t = T; this.pause(); } this.onTime(this.t); }
    else if (!this.need) return;
    this.need = false;
    const t = this.t, vis = visible(v, t), frames = new Map(), active = new Set();
    for (const e of vis) {
      if (e.c.type !== 'video') continue; active.add(e.c.id);
      const el = this.vids.get(e.c.id); if (!el || el._asset !== e.c.asset) { this.el(e.c); continue; }
      const target = srcTime(e.c, t);
      el.volume = Math.min(1, e.c.volume ?? 1); el.muted = (e.c.volume ?? 1) <= 0;
      if (this.playing) { el.playbackRate = e.c.speed || 1; if (el.paused) { el.currentTime = target; el.play().catch(() => { }); } else if (Math.abs(el.currentTime - target) > 0.3) el.currentTime = target; }
      else { if (!el.paused) el.pause(); if (Math.abs(el.currentTime - target) > 0.04 && !el.seeking) el.currentTime = target; }
      if (el.readyState >= 2) frames.set(e.c.id, el);
    }
    for (const [id, el] of this.vids) if (!active.has(id) && !el.paused) el.pause();
    for (const a of v.audio) {
      const end = a.end ?? T; const on = this.playing && t >= a.start && t < end;
      const el = this.auds.get(a.id); if (!el || el._asset !== a.asset) { this.el(a, 'audio'); continue; }
      const target = (a.in || 0) + (t - a.start);
      el.volume = Math.max(0, Math.min(1, a.volume ?? 0.8));
      if (on) { if (el.paused) { el.currentTime = target; el.play().catch(() => { }); } else if (Math.abs(el.currentTime - target) > 0.3) el.currentTime = target; } else if (!el.paused) el.pause();
    }
    const [W, H] = dims(v), s = Math.min(1, 1100 / Math.max(W, H));
    const cw = Math.round(W * s), ch = Math.round(H * s);
    if (this.cv.width !== cw || this.cv.height !== ch) { this.cv.width = cw; this.cv.height = ch; }
    this.ctx.setTransform(s, 0, 0, s, 0, 0);
    drawFrame(this.ctx, W, H, v, t, frames, A.img(v.assets));
    if (vis.some(e => e.c.type === 'video' && !frames.has(e.c.id))) this.need = true;
  }
  destroy() { cancelAnimationFrame(this.raf); this.pause(); for (const e of [...this.vids.values(), ...this.auds.values()]) { e.removeAttribute('src'); e.load(); } }
}

/* ---------- the manual editor ---------- */
export function videoManual(el, E) {
  const P = E.project, V = P.data;
  V.assets ||= {}; V.text ||= []; V.audio ||= []; V.main ||= []; V.captions ||= blankVideo().captions;
  let sel = null, pps = 60, snap = true;
  const hist = { past: [], future: [] };
  const snapState = () => JSON.stringify({ main: V.main, text: V.text, audio: V.audio, captions: { ...V.captions, _ph: undefined }, size: V.size, style: V.style });
  let lastSnap = snapState();
  function commit() { const s = snapState(); if (s !== lastSnap) { hist.past.push(lastSnap); if (hist.past.length > 80) hist.past.shift(); hist.future = []; lastSnap = s; } E.dirty(); }
  function restore(s) { const o = JSON.parse(s); Object.assign(V, o); V.captions._ph = null; lastSnap = s; sel = null; E.dirty(); renderAll(); }
  const undo = () => { if (!hist.past.length) return; hist.future.push(snapState()); restore(hist.past.pop()); };
  const redo = () => { if (!hist.future.length) return; hist.past.push(snapState()); restore(hist.future.pop()); };

  el.className = 'ed video';
  el.innerHTML = `
  <aside class="l">
    <div class="panel"><h3>media <span class="row" style="gap:4px"><button class="btn xs" data-import>${ICON.plus} Add files</button><button class="btn xs" data-song title="An MP3, or a video to take its sound from">♪ Add song</button></span></h3>
      <div class="drop" data-drop>Drop clips, photos or music here</div>
      <div class="layers" data-bin></div></div>
    <div class="panel"><h3>add to the edit</h3>
      <div class="row"><button class="btn xs" data-add-text>Text</button>${OVERLAY_TEMPLATES.map(t => `<button class="btn xs" data-add-ov="${t.id}">${esc(t.name)}</button>`).join('')}</div>
      <span class="mono">full-screen cards</span>
      <div class="row">${['title', ...GRAPHIC_TEMPLATES.map(t => t.id)].map(id => `<button class="btn xs" data-add-card="${id}">${esc(TPL[id].name)}</button>`).join('')}</div></div>
    <div class="panel"><h3>whole video</h3>
      <label class="f"><span>size</span><select data-vsize>${Object.entries(SIZE_LABEL).map(([k, l]) => `<option value="${k}" ${V.size === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="f"><span>accent</span><div class="swatches" data-sw>${ACCENTS.map(c => `<button class="sw ${V.style?.accent === c ? 'on' : ''}" style="background:${c}" data-c="${c}"></button>`).join('')}</div></label>
      <label class="f"><span>headline font</span><select data-vfont>${Object.entries(FONTS).map(([k, f]) => `<option value="${k}" ${V.style?.font === k ? 'selected' : ''}>${f.label}</option>`).join('')}</select></label>
      <label class="f"><span>look on every clip</span><select data-alllook><option value="">Choose a look</option>${Object.entries(FILTERS).map(([k, f]) => `<option value="${k}">${f.label}</option>`).join('')}</select></label>
    </div>
  </aside>
  <section class="stage">
    <div class="canvaswrap"><canvas class="view" data-view></canvas></div>
  </section>
  <aside class="r" data-right></aside>
  <div class="tl">
    <div class="tlbar">
      <button class="btn sm iconbtn" data-play title="Play (space)">${ICON.play}</button>
      <span class="time" data-time>0:00.0 / 0:00.0</span>
      <button class="btn sm" data-split title="Cut at the playhead (S)">${ICON.cut} Cut</button>
      <button class="btn sm ghost" data-del title="Delete (Backspace)">${ICON.trash}</button>
      <button class="btn sm ghost" data-undo title="Undo">Undo</button><button class="btn sm ghost" data-redo title="Redo">Redo</button>
      <button class="btn sm ghost" data-beatsnap title="Move every cut onto the nearest beat of the music">Cuts on the beat</button>
      <label class="row" style="font-size:12px;margin-left:6px"><input type="checkbox" data-snap checked> Snap</label>
      <span class="grow"></span>
      <span class="mono">zoom</span><input type="range" min="10" max="240" value="${pps}" data-zoom style="width:120px">
    </div>
    <div class="tlbody" data-tlbody><div class="tlinner" data-tl></div></div>
  </div>`;

  const view = $('[data-view]', el);
  const player = new Player(view, E, t => { const T = totalDur(V); $('[data-time]', el).textContent = `${fmtTime(t)} / ${fmtTime(T)}`; const ph = $('.playhead', el); if (ph) ph.style.left = (84 + t * pps) + 'px'; });
  A.setOnLoaded(() => player.redraw());
  E.player = player;

  /* ---------- media bin ---------- */
  async function renderBin() {
    const recs = Object.values(V.assets).sort((a, b) => (a.added || 0) - (b.added || 0));
    $('[data-bin]', el).innerHTML = recs.map(r => `<div class="layer" data-asset="${r.id}" style="cursor:default">
      ${r.kind === 'video' ? `<img src="${r.thumb || ''}" style="width:42px;height:28px;object-fit:cover;border-radius:4px;background:#000">` : r.kind === 'image' ? `<span style="width:42px;height:28px;border-radius:4px;background:#000 center/cover" data-thumb="${r.id}"></span>` : '<span style="width:42px;height:28px;border-radius:4px;background:#16271d;display:grid;place-items:center">♪</span>'}
      <span class="grow" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(r.name)}">${esc(r.name)}<br><span class="mono">${r.kind}${r.dur ? ' · ' + r.dur.toFixed(1) + 's' : ''}${r.an?.bpm ? ' · ' + r.an.bpm + ' bpm' : ''}</span></span>
      <button class="btn xs" data-add-asset="${r.id}" title="Add to the end">+</button></div>`).join('') || '<p class="hint">Nothing here yet. Add clips, photos, logos or a song.</p>';
    for (const r of recs) {
      if (r.kind === 'video' && !r.thumb) A.videoThumb(r.id, V.assets).then(t => { if (t) { const i = $(`[data-asset="${r.id}"] img`, el); if (i) i.src = t; E.dirty(); } });
      if (r.kind === 'image') A.url(r.id, V.assets).then(u => { const s = $(`[data-thumb="${r.id}"]`, el); if (s && u) s.style.backgroundImage = `url(${u})`; });
    }
    $$('[data-add-asset]', el).forEach(b => b.onclick = () => addAsset(V.assets[b.dataset.addAsset]));
  }
  async function importAndAdd(files, add = false) {
    if (!files.length) return;
    const bz = busy($('.stage', el), 'Adding files');
    try {
      const ids = await A.importFiles(files, V.assets, { onProgress: (i, n, name) => bz.set(i / n, name) });
      for (const id of ids) { const r = V.assets[id]; if (r.kind === 'audio') analyzeAsset(id, V.assets).then(() => { if (!V.beats && r.an?.beats) V.beats = r.an.beats; renderBin(); renderTl(); }); if (add) addAsset(r, true); }
      E.dirty(); renderBin(); renderTl(); player.redraw();
    } catch (e) { toast(e.message); } finally { bz.done(); }
  }
  function addAsset(r, quiet) {
    if (!r) return;
    if (r.kind === 'video') V.main.push({ id: uid(), type: 'video', asset: r.id, in: 0, out: r.dur || 5, speed: 1, volume: 1, fx: { filter: 'none', zoom: 'none' }, trans: { type: 'cut' } });
    else if (r.kind === 'image') V.main.push({ id: uid(), type: 'image', asset: r.id, dur: 3, fx: { zoom: 'in' }, trans: { type: 'cut' } });
    else if (r.kind === 'audio') { layout(V); const T = Math.max(totalDur(V), 1); V.audio.push({ id: uid(), asset: r.id, start: 0, in: 0, volume: 0.8, fadeOut: 1.2, end: Math.min(T, r.dur || T) }); if (r.an?.beats) V.beats = r.an.beats; }
    commit(); renderTl(); player.redraw(); if (!quiet) toast('Added to the timeline');
  }
  $('[data-song]', el).onclick = async () => {
    const files = await pickMedia('audio/*,video/*', false, { athleteId: P.athlete_id }); if (!files.length) return;
    const bz = busy($('.stage', el), files.some(f => !/^audio/.test(f.type)) ? 'Taking the sound out of the video' : 'Adding the song');
    try {
      const [id] = await A.importSongs(files, V.assets); const r = V.assets[id];
      await analyzeAsset(id, V.assets).catch(() => { }); if (r.an?.beats) V.beats = r.an.beats;
      V.audio = []; addAsset(r, true); E.dirty(); renderBin(); renderTl(); toast(r.an?.bpm ? `Song added, about ${r.an.bpm} BPM` : 'Song added');
    } catch (e) { toast(e.message); } finally { bz.done(); }
  };
  $('[data-import]', el).onclick = async () => importAndAdd(await pickMedia('video/*,image/*,audio/*', true, { athleteId: P.athlete_id }), false);
  const dz = $('[data-drop]', el);
  dz.onclick = async () => importAndAdd(await pickMedia('video/*,image/*,audio/*', true, { athleteId: P.athlete_id }), true);
  el.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('over'); });
  el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) dz.classList.remove('over'); });
  el.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('over'); importAndAdd([...e.dataTransfer.files], true); });

  $('[data-add-text]', el).onclick = () => { V.text.push({ id: uid(), text: 'Your text', start: player.t, dur: 2, anim: 'pop', y: 0.5, x: 0.5, size: 0.1, font: 'display', color: '#ffffff' }); sel = { k: 'text', id: V.text.at(-1).id }; commit(); renderAll(); };
  $$('[data-add-ov]', el).forEach(b => b.onclick = () => { const t = b.dataset.addOv; const ath = state.athletes.find(a => a.id === P.athlete_id); const af = athleteFields(ath); V.text.push({ id: uid(), template: t, data: { ...defaults(t), ...TPL[t].sample, ...(ath ? { name: af.name, role: [af.position, af.school].filter(Boolean).join(' · ') } : {}) }, start: player.t, dur: t === 'lower' ? 4 : 2 }); sel = { k: 'text', id: V.text.at(-1).id }; commit(); renderAll(); });
  $$('[data-add-card]', el).forEach(b => b.onclick = () => { const t = b.dataset.addCard; const ath = state.athletes.find(a => a.id === P.athlete_id); const data = t === 'title' ? { kicker: 'Legacy', headline: 'Title', dim: false } : graphicData(t, {}, ath); const c = { id: uid(), type: 'card', dur: 2.5, card: { template: t, data }, trans: { type: 'cut' } }; const i = insertIndex(); V.main.splice(i, 0, c); sel = { k: 'main', id: c.id }; commit(); renderAll(); });
  function insertIndex() { layout(V); const i = V.main.findIndex(c => player.t < c._s + c._d / 2); return i < 0 ? V.main.length : i; }
  $('[data-vsize]', el).onchange = e => { V.size = e.target.value; commit(); player.redraw(); };
  $('[data-sw]', el).onclick = e => { const c = e.target.dataset.c; if (!c) return; V.style = { ...V.style, accent: c }; $$('.sw', el).forEach(s => s.classList.toggle('on', s.dataset.c === c)); commit(); player.redraw(); };
  $('[data-vfont]', el).onchange = e => { V.style = { ...V.style, font: e.target.value }; commit(); player.redraw(); };
  $('[data-alllook]', el).onchange = e => { if (!e.target.value) return; for (const c of V.main) if (c.type !== 'card') c.fx = { ...(c.fx || {}), filter: e.target.value }; e.target.value = ''; commit(); player.redraw(); renderRight(); };

  /* ---------- timeline ---------- */
  function lanes() { const L = []; const out = new Map(); for (const x of [...V.text].sort((a, b) => a.start - b.start)) { let i = L.findIndex(end => end <= x.start + 0.01); if (i < 0) { i = L.length; L.push(0); } L[i] = x.start + x.dur; out.set(x.id, i); } return { n: Math.max(1, L.length), of: out }; }
  function renderTl() {
    layout(V); const T = totalDur(V), w = Math.max(T + 4, 20) * pps; const ln = lanes();
    const tl = $('[data-tl]', el); tl.style.width = (w + 84) + 'px';
    let ruler = ''; const step = pps > 120 ? 0.5 : pps > 40 ? 1 : pps > 18 ? 5 : 10;
    for (let s = 0; s <= T + 4; s += step) ruler += `<i style="left:${s * pps}px">${s % 1 ? '' : fmtTime(s).replace('.0', '')}</i>`;
    const beats = (V.beats || []).filter(b => b <= T).map(b => `<span class="beat" style="left:${84 + b * pps}px"></span>`).join('');
    tl.innerHTML = `<div class="ruler" data-ruler>${ruler}</div>
      ${Array.from({ length: ln.n }, (_, i) => `<div class="track thin" data-lane="${i}"><span class="trlabel">${i === 0 ? 'TEXT' : ''}</span>${V.text.filter(x => ln.of.get(x.id) === i).map(x => `<div class="clip txt ${sel?.id === x.id ? 'on' : ''}" data-k="text" data-id="${x.id}" style="left:${x.start * pps}px;width:${Math.max(6, x.dur * pps)}px"><i class="hl"></i><span>${esc(x.template ? TPL[x.template]?.name + ': ' + (x.data?.headline || x.data?.name || x.data?.value || x.data?.text || '') : x.text)}</span><i class="hr"></i></div>`).join('')}</div>`).join('')}
      <div class="track" data-main><span class="trlabel">VIDEO</span>${V.main.map((c, i) => { const r = V.assets[c.asset]; const name = c.type === 'card' ? TPL[c.card?.template]?.name || 'Card' : (r?.name || 'missing file'); return `<div class="clip ${c.type === 'card' ? 'card' : c.type === 'image' ? 'img' : ''} ${sel?.id === c.id ? 'on' : ''}" data-k="main" data-id="${c.id}" style="left:${c._s * pps}px;width:${Math.max(6, c._d * pps)}px;${r?.thumb ? `background-image:url(${r.thumb})` : ''}"><i class="hl"></i><span>${esc(name)}${c.speed && c.speed !== 1 ? ' · ' + c.speed + 'x' : ''}</span>${i > 0 && c.trans?.type && c.trans.type !== 'cut' ? `<b class="tr" title="${esc(TRANSITIONS[c.trans.type])}">◆</b>` : ''}<i class="hr"></i></div>`; }).join('')}</div>
      <div class="track thin" data-aud><span class="trlabel">AUDIO</span>${V.audio.map(a => `<div class="clip aud ${sel?.id === a.id ? 'on' : ''}" data-k="audio" data-id="${a.id}" style="left:${a.start * pps}px;width:${Math.max(6, ((a.end ?? T) - a.start) * pps)}px"><i class="hl"></i><span>♪ ${esc(V.assets[a.asset]?.name || 'music')}</span><i class="hr"></i></div>`).join('')}</div>
      ${beats}<div class="playhead" style="left:${84 + player.t * pps}px"></div>`;
    $('[data-ruler]', el).onpointerdown = e => { const r = e.currentTarget.getBoundingClientRect(); const move = ev => player.seek((ev.clientX - r.left) / pps); move(e); const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); }; addEventListener('pointermove', move); addEventListener('pointerup', up); };
    $$('.clip', tl).forEach(cl => cl.onpointerdown = e => startDrag(e, cl));
    $$('.tr', tl).forEach(b => b.onpointerdown = e => { e.stopPropagation(); const id = b.closest('.clip').dataset.id; sel = { k: 'main', id }; renderAll(); setTimeout(() => $('[data-trans]', el)?.focus(), 30); });
    player.onTime(player.t);
  }
  function snapT(t, ignoreId) {
    if (!snap) return t; const th = 8 / pps; const pts = [0, player.t];
    for (const c of V.main) if (c.id !== ignoreId) pts.push(c._s, c._s + c._d);
    for (const x of V.text) if (x.id !== ignoreId) pts.push(x.start, x.start + x.dur);
    for (const b of V.beats || []) pts.push(b);
    let best = t, d = th; for (const p of pts) if (Math.abs(p - t) < d) { d = Math.abs(p - t); best = p; } return best;
  }
  function startDrag(e, cl) {
    e.preventDefault(); const k = cl.dataset.k, id = cl.dataset.id; sel = { k, id };
    const edge = e.target.classList.contains('hl') ? 'l' : e.target.classList.contains('hr') ? 'r' : 'body';
    const item = k === 'main' ? V.main.find(c => c.id === id) : k === 'text' ? V.text.find(x => x.id === id) : V.audio.find(a => a.id === id);
    const o = structuredClone({ ...item, fx: undefined, card: undefined }); const x0 = e.clientX; let moved = false;
    const T0 = totalDur(V);
    const move = ev => {
      const dt = (ev.clientX - x0) / pps; if (Math.abs(ev.clientX - x0) > 3) moved = true; if (!moved) return;
      if (k === 'main') {
        if (edge === 'r') { if (item.type === 'video') { const dur = V.assets[item.asset]?.dur || 9e9; const nd = snapT(item._s + (o.out - o.in) / (o.speed || 1) + dt, id) - item._s; item.out = Math.max(item.in + 0.1, Math.min(dur, item.in + nd * (item.speed || 1))); } else item.dur = Math.max(0.2, (o.dur || 2.5) + dt); }
        else if (edge === 'l') { if (item.type === 'video') item.in = Math.max(0, Math.min(item.out - 0.1, o.in + dt * (item.speed || 1))); else item.dur = Math.max(0.2, (o.dur || 2.5) - dt); }
        else { cl.style.transform = `translateX(${ev.clientX - x0}px)`; cl.style.zIndex = 4; cl.style.opacity = 0.85; return; }
      } else if (k === 'text') {
        if (edge === 'body') item.start = Math.max(0, snapT(o.start + dt, id));
        else if (edge === 'r') item.dur = Math.max(0.2, snapT(o.start + o.dur + dt, id) - item.start);
        else { const ns = Math.max(0, Math.min(o.start + o.dur - 0.2, snapT(o.start + dt, id))); item.dur = o.start + o.dur - ns; item.start = ns; }
      } else {
        if (edge === 'body') { const len = (o.end ?? T0) - o.start; item.start = Math.max(0, snapT(o.start + dt, id)); item.end = item.start + len; }
        else if (edge === 'r') item.end = Math.max(item.start + 0.3, snapT((o.end ?? T0) + dt, id));
        else { const ns = Math.max(0, Math.min((o.end ?? T0) - 0.3, o.start + dt)); item.in = Math.max(0, (o.in || 0) + (ns - o.start)); item.start = ns; }
      }
      renderTl(); player.redraw();
    };
    const up = ev => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      if (k === 'main' && edge === 'body' && moved) {
        // reorder: drop before the clip whose middle is right of the pointer
        const tl = $('[data-tl]', el).getBoundingClientRect(); const tt = (ev.clientX - tl.left - 84) / pps;
        const from = V.main.indexOf(item); V.main.splice(from, 1); layout(V);
        let to = V.main.findIndex(c => tt < c._s + c._d / 2); if (to < 0) to = V.main.length; V.main.splice(to, 0, item);
      }
      if (!moved && k !== 'audio') { const it = k === 'main' ? item : null; if (it) player.seek(Math.max(it._s, Math.min(it._s + it._d - 0.01, (e.clientX - $('[data-tl]', el).getBoundingClientRect().left - 84) / pps))); }
      if (moved) commit();
      renderAll();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }
  function split() {
    layout(V); const t = player.t;
    if (sel?.k === 'text') { const x = V.text.find(z => z.id === sel.id); if (x && t > x.start + 0.1 && t < x.start + x.dur - 0.1) { const b = { ...structuredClone(x), id: uid(), start: t, dur: x.start + x.dur - t }; x.dur = t - x.start; V.text.push(b); commit(); renderAll(); return; } }
    const i = V.main.findIndex(c => t > c._s + 0.05 && t < c._s + c._d - 0.05); if (i < 0) return toast('Move the playhead onto a clip to cut it');
    const c = V.main[i], b = structuredClone(c); b.id = uid(); b.trans = { type: 'cut' };
    if (c.type === 'video') { const at = srcTime(c, t); b.in = at; c.out = at; } else { const d = t - c._s; b.dur = c._d - d; c.dur = d; }
    V.main.splice(i + 1, 0, b); sel = { k: 'main', id: b.id }; commit(); renderAll(); toast('Cut');
  }
  function del() {
    if (!sel) return;
    if (sel.k === 'main') V.main = V.main.filter(c => c.id !== sel.id); else if (sel.k === 'text') V.text = V.text.filter(x => x.id !== sel.id); else V.audio = V.audio.filter(a => a.id !== sel.id);
    sel = null; commit(); renderAll();
  }
  function beatSnap() {
    const beats = V.beats; if (!beats?.length) return toast('Add a song first so there are beats to cut on');
    layout(V); let moved = 0;
    for (let i = 0; i < V.main.length; i++) {
      const c = V.main[i]; const end = c._s + c._d; let best = null, d = 0.5;
      for (const b of beats) if (Math.abs(b - end) < d && b > c._s + 0.2) { d = Math.abs(b - end); best = b; }
      if (best == null) { layout(V); continue; }
      const nd = best - c._s;
      if (c.type === 'video') { const dur = V.assets[c.asset]?.dur || 9e9; c.out = Math.min(dur, c.in + nd * (c.speed || 1)); } else c.dur = nd;
      moved++; layout(V);
    }
    commit(); renderAll(); toast(moved ? `Moved ${moved} cuts onto the beat` : 'The cuts were already on the beat');
  }
  $('[data-play]', el).onclick = () => { player.toggle(); updPlay(); };
  const updPlay = () => { $('[data-play]', el).innerHTML = player.playing ? ICON.pause : ICON.play; };
  setInterval(updPlay, 300);
  $('[data-split]', el).onclick = split; $('[data-del]', el).onclick = del; $('[data-undo]', el).onclick = undo; $('[data-redo]', el).onclick = redo; $('[data-beatsnap]', el).onclick = beatSnap;
  $('[data-snap]', el).onchange = e => snap = e.target.checked;
  $('[data-zoom]', el).oninput = e => { pps = +e.target.value; renderTl(); };
  const keys = e => {
    if (!el.isConnected) return removeEventListener('keydown', keys);
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); player.toggle(); updPlay(); }
    else if (e.key === 's' || e.key === 'S') { if (!e.metaKey && !e.ctrlKey) split(); }
    else if (e.key === 'Backspace' || e.key === 'Delete') del();
    else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (e.key === 'ArrowLeft') player.seek(player.t - (e.shiftKey ? 1 : 1 / 30));
    else if (e.key === 'ArrowRight') player.seek(player.t + (e.shiftKey ? 1 : 1 / 30));
  };
  addEventListener('keydown', keys);

  /* ---------- right panel: selected item, captions, export ---------- */
  function renderRight() {
    const r = $('[data-right]', el); let html = '';
    const item = sel?.k === 'main' ? V.main.find(c => c.id === sel.id) : sel?.k === 'text' ? V.text.find(x => x.id === sel.id) : sel?.k === 'audio' ? V.audio.find(a => a.id === sel.id) : null;
    if (item && sel.k === 'main') {
      const c = item, fx = c.fx || {}, idx = V.main.indexOf(c);
      html += `<div class="panel"><h3>${c.type === 'card' ? 'card' : c.type === 'image' ? 'photo' : 'clip'} ${idx + 1}</h3>
        ${c.type === 'video' ? `<div class="row"><label class="f grow"><span>starts at (s)</span><input type="number" step="0.05" min="0" value="${(+c.in).toFixed(2)}" data-c="in"></label><label class="f grow"><span>ends at (s)</span><input type="number" step="0.05" value="${(+c.out).toFixed(2)}" data-c="out"></label></div>
        <label class="f"><span>speed · ${c.speed || 1}x</span><select data-c="speed">${[0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3].map(s => `<option ${+(c.speed || 1) === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        <label class="f"><span>clip sound</span><input type="range" min="0" max="1.5" step="0.05" value="${c.volume ?? 1}" data-c="volume"></label>` : `<label class="f"><span>length (s)</span><input type="number" step="0.1" min="0.2" value="${(+c.dur || 2.5).toFixed(1)}" data-c="dur"></label>`}
        ${c.type !== 'card' ? `<label class="f"><span>look</span><select data-fx="filter">${Object.entries(FILTERS).map(([k, f]) => `<option value="${k}" ${(fx.filter || 'none') === k ? 'selected' : ''}>${f.label}</option>`).join('')}</select></label>
        <label class="f"><span>movement</span><select data-fx="zoom">${Object.entries(ZOOMS).map(([k, l]) => `<option value="${k}" ${(fx.zoom || 'none') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="f"><span>framing</span><select data-fx="fit">${[['cover', 'Fill the frame'], ['contain', 'Fit, black bars'], ['blur', 'Fit, blurred fill']].map(([k, l]) => `<option value="${k}" ${(fx.fit || 'cover') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="f"><span>brightness</span><input type="range" min="-50" max="50" value="${fx.bright || 0}" data-fxn="bright"></label>
        <label class="f"><span>contrast</span><input type="range" min="-50" max="50" value="${fx.contrast || 0}" data-fxn="contrast"></label>
        <label class="f"><span>color</span><input type="range" min="-100" max="80" value="${fx.sat || 0}" data-fxn="sat"></label>
        <label class="f"><span>frame position (left to right)</span><input type="range" min="0" max="1" step="0.01" value="${fx.x ?? 0.5}" data-fxn="x"></label>
        <label class="row" style="font-size:12px"><input type="checkbox" data-fxb="flashBeat" ${fx.flashBeat ? 'checked' : ''}> Flash on the beat</label>` : ''}
        ${idx > 0 ? `<label class="f"><span>transition into this</span><select data-trans>${Object.entries(TRANSITIONS).map(([k, l]) => `<option value="${k}" ${(c.trans?.type || 'cut') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
        ${c.type === 'card' ? cardFields(c) : ''}
        <div class="row"><button class="btn xs" data-dupclip>Duplicate</button><button class="btn xs danger" data-delsel>${ICON.trash} Delete</button></div></div>`;
    } else if (item && sel.k === 'text') {
      const x = item;
      html += `<div class="panel"><h3>${x.template ? esc(TPL[x.template].name.toLowerCase()) : 'text'}</h3>
        ${x.template ? TPL[x.template].fields.map(f => f.type === 'select' ? `<label class="f"><span>${esc(f.label.toLowerCase())}</span><select data-td="${f.id}">${f.options.map(o => `<option ${x.data?.[f.id] === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>` : f.type === 'check' ? `<label class="row" style="font-size:12px"><input type="checkbox" data-td="${f.id}" ${x.data?.[f.id] !== false ? 'checked' : ''}> ${esc(f.label)}</label>` : `<label class="f"><span>${esc(f.label.toLowerCase())}</span><input data-td="${f.id}" value="${esc(x.data?.[f.id] ?? '')}"></label>`).join('') : `
        <label class="f"><span>text</span><textarea data-t="text" rows="2">${esc(x.text || '')}</textarea></label>
        <div class="row"><label class="f grow"><span>font</span><select data-t="font">${[['display', 'Anton'], ['barlow', 'Barlow italic'], ['sans', 'Inter Tight'], ['serif', 'Serif italic'], ['mono', 'Mono']].map(([k, l]) => `<option value="${k}" ${(x.font || 'display') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="f grow"><span>animation</span><select data-t="anim">${Object.entries(TEXT_ANIMS).map(([k, l]) => `<option value="${k}" ${(x.anim || 'pop') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
        <label class="f"><span>size</span><input type="range" min="0.03" max="0.3" step="0.005" value="${x.size || 0.1}" data-tn="size"></label>
        <label class="f"><span>height on screen</span><input type="range" min="0.05" max="0.95" step="0.01" value="${x.y ?? 0.5}" data-tn="y"></label>
        <div class="row"><label class="f"><span>color</span><input type="color" value="${x.color || '#ffffff'}" data-t="color"></label><label class="f"><span>outline</span><input type="color" value="${x.stroke || '#000000'}" data-t="stroke"></label><label class="f"><span>box</span><input type="color" value="${x.bg || '#000000'}" data-t="bg"></label></div>
        <div class="row" style="font-size:12px"><label class="row"><input type="checkbox" data-tb="stroke" ${x.stroke ? 'checked' : ''}> outline</label><label class="row"><input type="checkbox" data-tb="bg" ${x.bg ? 'checked' : ''}> box</label><label class="row"><input type="checkbox" data-tb="upper" ${x.upper === false ? '' : 'checked'}> ALL CAPS</label></div>`}
        <div class="row"><label class="f grow"><span>starts (s)</span><input type="number" step="0.1" min="0" value="${x.start.toFixed(1)}" data-tn="start"></label><label class="f grow"><span>length (s)</span><input type="number" step="0.1" min="0.2" value="${x.dur.toFixed(1)}" data-tn="dur"></label></div>
        <button class="btn xs danger" data-delsel>${ICON.trash} Delete</button></div>`;
    } else if (item && sel.k === 'audio') {
      const a = item;
      html += `<div class="panel"><h3>music</h3>
        <label class="f"><span>volume</span><input type="range" min="0" max="1" step="0.05" value="${a.volume ?? 0.8}" data-a="volume"></label>
        <label class="f"><span>start the song from (s)</span><input type="number" step="0.1" min="0" value="${(a.in || 0).toFixed(1)}" data-a="in"></label>
        <label class="f"><span>fade out (s)</span><input type="number" step="0.1" min="0" value="${(a.fadeOut ?? 1.2).toFixed(1)}" data-a="fadeOut"></label>
        <label class="row" style="font-size:12px"><input type="checkbox" data-aduck ${a.duck ? 'checked' : ''}> Lower the music when someone talks</label>
        <button class="btn xs danger" data-delsel>${ICON.trash} Remove</button></div>`;
    } else html += `<div class="panel"><h3>tip</h3><p class="hint">Click a clip to trim it, change its speed, look or transition. Drag clips to reorder, drag their edges to trim, and press S to cut at the playhead.</p></div>`;
    const cap = V.captions;
    html += `<div class="panel"><h3>captions <label class="row" style="font-size:12px;color:var(--mute)"><input type="checkbox" data-capon ${cap.on ? 'checked' : ''}> on</label></h3>
      <label class="f"><span>style</span><select data-cap="style">${Object.entries(CAPTION_STYLES).map(([k, l]) => `<option value="${k}" ${cap.style === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="row"><label class="f"><span>text color</span><input type="color" value="${cap.color || '#ffffff'}" data-cap="color"></label><label class="f"><span>highlight</span><input type="color" value="${cap.hi || V.style?.accent || '#c8ff3d'}" data-cap="hi"></label><label class="f grow"><span>height on screen</span><input type="range" min="0.1" max="0.92" step="0.01" value="${cap.y ?? 0.72}" data-capn="y"></label></div>
      <label class="f"><span>size</span><input type="range" min="0.6" max="1.6" step="0.05" value="${cap.size || 1}" data-capn="size"></label>
      <button class="btn sm go" data-autocap>${ICON.spark} Auto captions from the audio</button>
      <button class="btn sm" data-typecap>Type or paste the words</button>
      ${cap.words?.length ? `<p class="hint">${cap.words.length} words. <a href="#" data-editwords style="text-decoration:underline">Fix words</a> · <a href="#" data-srt style="text-decoration:underline">Download .srt</a></p>` : ''}</div>`;
    html += `<div class="panel"><h3>export</h3>
      <button class="btn hot" data-export ${canExportVideo() ? '' : 'disabled'}>${ICON.down} Export MP4</button>
      ${V.audio.length ? `<button class="btn" data-export-nomusic ${canExportVideo() ? '' : 'disabled'} title="Same cuts, without the song, so you can add a trending sound in Instagram">${ICON.down} Export without the song</button>` : ''}
      ${canExportVideo() ? '' : '<p class="hint">Exporting needs Chrome, Edge or Safari on a computer.</p>'}
      <button class="btn" data-armv>Send to Legacy ARM content queue</button>
      <button class="btn sm ghost" data-backup>Back up clips to the cloud (under 50 MB each)</button></div>`;
    r.innerHTML = html;
    wireRight(item);
  }
  function cardFields(c) {
    const t = TPL[c.card?.template]; if (!t) return '';
    return `<label class="f"><span>card design</span><select data-cardt>${['title', ...GRAPHIC_TEMPLATES.map(g => g.id)].map(id => `<option value="${id}" ${c.card.template === id ? 'selected' : ''}>${TPL[id].name}</option>`).join('')}</select></label>` +
      t.fields.filter(f => ['text', 'textarea'].includes(f.type)).map(f => `<label class="f"><span>${esc(f.label.toLowerCase())}</span><input data-cardf="${f.id}" value="${esc(c.card.data?.[f.id] ?? '')}"></label>`).join('') +
      (t.fields.some(f => f.id === 'photo') ? `<div class="drop" data-cardphoto>${c.card.data?.photo ? 'Photo set · click to change' : 'Add a photo to this card'}</div>` : '');
  }
  function wireRight(item) {
    const r = $('[data-right]', el);
    const ch = (fn, full) => e => { fn(e.target); if (full) { commit(); renderAll(); } else { commit(); renderTl(); player.redraw(); } };
    $$('[data-c]', r).forEach(i => i.onchange = ch(t => { const k = t.dataset.c; item[k] = +t.value; if (k === 'in') item.in = Math.max(0, Math.min(item.out - 0.05, item.in)); if (k === 'out') item.out = Math.max(item.in + 0.05, Math.min(V.assets[item.asset]?.dur || 9e9, item.out)); }));
    $$('[data-c="volume"]', r).forEach(i => i.oninput = () => { item.volume = +i.value; E.dirty(); });
    $$('[data-fx]', r).forEach(i => i.onchange = ch(t => { item.fx = { ...(item.fx || {}), [t.dataset.fx]: t.value }; }));
    $$('[data-fxn]', r).forEach(i => i.oninput = () => { item.fx = { ...(item.fx || {}), [i.dataset.fxn]: +i.value }; E.dirty(); player.redraw(); });
    $$('[data-fxn]', r).forEach(i => i.onchange = () => commit());
    $$('[data-fxb]', r).forEach(i => i.onchange = ch(t => { item.fx = { ...(item.fx || {}), [t.dataset.fxb]: t.checked }; }));
    const tr = $('[data-trans]', r); if (tr) tr.onchange = ch(t => { item.trans = { type: t.value, dur: t.value === 'fade' || t.value === 'dip' ? 0.5 : 0.3 }; }, true);
    const ct = $('[data-cardt]', r); if (ct) ct.onchange = ch(t => { const ath = state.athletes.find(a => a.id === P.athlete_id); item.card = { template: t.value, data: t.value === 'title' ? { kicker: item.card.data?.kicker || '', headline: item.card.data?.headline || 'Title', dim: false } : { ...graphicData(t.value, {}, ath), photo: item.card.data?.photo } }; }, true);
    $$('[data-cardf]', r).forEach(i => i.oninput = () => { item.card.data = { ...item.card.data, [i.dataset.cardf]: i.value }; E.dirty(); player.redraw(); });
    $$('[data-cardf]', r).forEach(i => i.onchange = () => commit());
    const cp = $('[data-cardphoto]', r); if (cp) cp.onclick = async () => { const f = await pickMedia('image/*', false, { athleteId: P.athlete_id }); if (!f.length) return; const [id] = await A.importFiles(f, V.assets); item.card.data = { ...item.card.data, photo: id }; await A.image(id, V.assets); commit(); renderAll(); };
    $$('[data-t]', r).forEach(i => i.oninput = () => { const k = i.dataset.t; item[k] = i.value; if (k === 'stroke' || k === 'bg') { const b = $(`[data-tb="${k}"]`, r); if (b) b.checked = true; } E.dirty(); player.redraw(); });
    $$('[data-t]', r).forEach(i => i.onchange = () => { commit(); renderTl(); });
    $$('[data-tb]', r).forEach(i => i.onchange = ch(t => { const k = t.dataset.tb; if (k === 'upper') item.upper = t.checked; else item[k] = t.checked ? $(`[data-t="${k}"]`, r).value : null; }));
    $$('[data-tn]', r).forEach(i => i.oninput = () => { item[i.dataset.tn] = +i.value; E.dirty(); player.redraw(); });
    $$('[data-tn]', r).forEach(i => i.onchange = () => { commit(); renderTl(); });
    $$('[data-td]', r).forEach(i => { i.oninput = () => { item.data = { ...item.data, [i.dataset.td]: i.type === 'checkbox' ? i.checked : i.value }; E.dirty(); player.redraw(); }; i.onchange = () => { commit(); renderTl(); }; });
    $$('[data-a]', r).forEach(i => i.onchange = ch(t => { item[t.dataset.a] = +t.value; }));
    const du = $('[data-aduck]', r); if (du) du.onchange = ch(t => { item.duck = t.checked; });
    $$('[data-delsel]', r).forEach(b => b.onclick = del);
    const dc = $('[data-dupclip]', r); if (dc) dc.onclick = () => { const i = V.main.indexOf(item); const b = structuredClone(item); b.id = uid(); V.main.splice(i + 1, 0, b); commit(); renderAll(); };
    // captions
    const cap = V.captions;
    $('[data-capon]', r).onchange = e => { cap.on = e.target.checked; commit(); player.redraw(); if (cap.on && !cap.words?.length) toast('Captions are on. Make them with Auto captions, or type the words.'); };
    $$('[data-cap]', r).forEach(i => i.oninput = () => { cap[i.dataset.cap] = i.value; cap._ph = null; E.dirty(); player.redraw(); });
    $$('[data-cap]', r).forEach(i => i.onchange = () => commit());
    $$('[data-capn]', r).forEach(i => i.oninput = () => { cap[i.dataset.capn] = +i.value; E.dirty(); player.redraw(); });
    $('[data-autocap]', r).onclick = () => runAutoCaptions();
    $('[data-typecap]', r).onclick = async () => { const v = await form('Type the words', [{ id: 't', label: 'What is said in the video', type: 'textarea', rows: 6, value: (cap.words || []).map(w => w.w).join(' ') }], { ok: 'Time them' }); if (!v?.t) return; cap.words = await timeTyped(P, V.assets, v.t); cap.on = true; cap._ph = null; commit(); renderRight(); player.redraw(); toast('Timed to where people are talking. Fix any word under "Fix words".'); };
    const ew = $('[data-editwords]', r); if (ew) ew.onclick = async e => { e.preventDefault(); const v = await form('Fix caption words', [{ id: 't', label: 'One word per line keeps the timing. Change spellings, names and slang here.', type: 'textarea', rows: 12, value: cap.words.map(w => w.w).join('\n') }]); if (!v) return; const ws = v.t.split('\n'); cap.words = cap.words.map((w, i) => ({ ...w, w: (ws[i] ?? w.w).trim() })).filter(w => w.w); cap._ph = null; commit(); player.redraw(); };
    const sr = $('[data-srt]', r); if (sr) sr.onclick = e => { e.preventDefault(); download(new Blob([toSrt(cap.words, cap.style)], { type: 'text/plain' }), slug(P.title) + '.srt'); };
    $('[data-export]', r).onclick = () => runExport();
    const nm = $('[data-export-nomusic]', r); if (nm) nm.onclick = () => runExport(false, { noMusic: true });
    $('[data-armv]', r).onclick = async () => {
      if (!P.athlete_id) return toast('Pick an athlete for this project first (top bar). Legacy ARM files posts under an athlete.');
      const b = E.lastExport || await runExport(true); if (!b) return;
      const bz = busy($('.stage', el), 'Sending to Legacy ARM');
      try { await sendToArm({ athleteId: P.athlete_id, blobs: [b], ext: 'mp4', caption: V.caption || '' }); toast('In the Legacy ARM content queue as a draft'); } catch (e) { toast(e.message); } finally { bz.done(); }
    };
    $('[data-backup]', r).onclick = async () => { const bz = busy($('.stage', el), 'Backing up clips'); try { const r2 = await A.backupVideos(V.assets, n => bz.set(0.5, n + ' saved')); E.dirty(); toast(`${r2.done} clips backed up${r2.skipped ? `, ${r2.skipped} were over 50 MB and stay on this computer` : ''}`); } finally { bz.done(); } };
  }
  async function runAutoCaptions() {
    const bz = busy($('.stage', el), 'Making captions');
    try { V.captions.words = await autoCaptions(P, V.assets, { onProgress: (p, m) => { bz.set(p, m); } }); V.captions.on = true; V.captions._ph = null; commit(); renderRight(); player.redraw(); toast(V.captions.words.length ? `${V.captions.words.length} words captioned` : 'No talking found'); }
    catch (e) { console.warn(e); toast(e.message?.includes('fetch') || e.message?.includes('import') ? 'Couldn\'t get the speech model. Check the connection, or type the words instead.' : e.message); }
    finally { bz.done(); }
  }
  E.autoCaptions = runAutoCaptions;
  async function runExport(quiet, { noMusic = false } = {}) {
    if (!V.main.length) { toast('Add a clip first'); return null; }
    const miss = await A.preload(V.assets); if (miss.length) { toast(`Can't find ${miss[0].name} on this computer. Add it again from the media list.`); return null; }
    player.pause();
    const ctl = new AbortController(); const bz = busy($('.stage', el), 'Exporting your video'); bz.cancel(() => ctl.abort());
    try {
      const b = await exportVideo(V, V.assets, A.img(V.assets), { signal: ctl.signal, includeMusic: !noMusic, onProgress: (p, m) => bz.set(p, m) });
      E.lastExport = b; forgetInputs();
      if (!quiet) download(b, slug(P.title) + (noMusic ? '-no-music' : '') + '.mp4');
      toast(`Exported ${(b.size / 1048576).toFixed(1)} MB`); return b;
    } catch (e) { if (e.message !== 'cancelled') { console.error(e); toast('Export stopped: ' + (e.message || e)); } return null; }
    finally { bz.done(); }
  }
  E.exportVideo = runExport;
  function renderAll() { renderTl(); renderRight(); player.redraw(); }
  renderBin(); renderAll();
  return { refresh() { renderBin(); renderAll(); }, destroy() { player.destroy(); removeEventListener('keydown', keys); } };
}
