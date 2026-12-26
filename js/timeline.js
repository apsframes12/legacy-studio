// The video model and the frame compositor. The same drawing code runs for the live preview and for the MP4 export,
// so what you see while editing is what you get.
import { TPL, SIZES, drawSlide, setSpacing, fitPx, wrap, grain as grainFx } from './templates.js';

export const FILTERS = {
  none: { label: 'None', f: '' },
  punch: { label: 'Punch', f: 'contrast(1.18) saturate(1.28)' },
  bw: { label: 'Black & white', f: 'grayscale(1) contrast(1.2)' },
  warm: { label: 'Warm', f: 'sepia(.22) saturate(1.2) contrast(1.06)', tint: ['#ff9a3d', 0.10] },
  cool: { label: 'Cool', f: 'saturate(1.08) contrast(1.06)', tint: ['#2f7dff', 0.12] },
  film: { label: 'Film', f: 'contrast(1.1) saturate(.82) sepia(.12)', grain: 0.12, vignette: 0.45 },
  night: { label: 'Night game', f: 'brightness(.88) contrast(1.28) saturate(.75)', tint: ['#00c2b8', 0.10], vignette: 0.5 },
  gold: { label: 'Golden hour', f: 'sepia(.35) saturate(1.35) contrast(1.05) brightness(1.04)', vignette: 0.3 },
  turf: { label: 'Turf (bright, punchy)', f: 'contrast(1.08) saturate(1.3) brightness(1.01)', tint: ['#ffb347', 0.05] },
  crisp: { label: 'Crisp', f: 'contrast(1.16) saturate(1.22) brightness(1.02)', tint: ['#3da9ff', 0.04] },
  warmpop: { label: 'Warm pop', f: 'contrast(1.1) saturate(1.3) sepia(.08) brightness(1.03)', vignette: 0.18 },
  cine: { label: 'Cinematic game', f: 'contrast(1.12) saturate(.9) brightness(.97)', tint: ['#0f6c74', 0.09], vignette: 0.4 },
  vhs: { label: 'VHS', f: 'saturate(1.45) contrast(1.12)', rgb: 4, scan: true, grain: 0.1 }
};
export const TRANSITIONS = {
  cut: 'Cut', fade: 'Crossfade', dip: 'Dip to black', flash: 'Flash', slide: 'Push', whip: 'Whip pan', zoom: 'Zoom punch', glitch: 'Glitch', spin: 'Spin'
};
export const CAPTION_STYLES = {
  clean: 'Clean', box: 'Boxed', pop: 'Pop (word by word)', karaoke: 'Karaoke highlight', bold: 'Bold yellow', serif: 'Serif italic', chunk: 'Mic\'d up (short bold lines)'
};
export const TEXT_ANIMS = { pop: 'Pop', fade: 'Fade', slide: 'Slide up', type: 'Typewriter', none: 'None' };
export const ZOOMS = { none: 'None', in: 'Slow zoom in', out: 'Slow zoom out', punch: 'Punch on beats', shake: 'Shake' };

export function blankVideo(size = '9x16') {
  return { size, fps: 30, style: { accent: '#c8ff3d', font: 'anton', motion: 'full' }, main: [], text: [], audio: [], captions: { on: false, style: 'clean', words: [], y: 0.72, size: 1, color: '#ffffff', hi: null }, beats: null, assets: {} };
}
export const clipDur = c => c.type === 'video' ? Math.max(0.05, (c.out - c.in) / (c.speed || 1)) : Math.max(0.1, c.dur || 2.5);
export function layout(v) {
  let t = 0;
  for (const c of v.main) { c._s = t; c._d = clipDur(c); t += c._d; }
  return t;
}
export function totalDur(v) { const m = layout(v); let e = m; for (const x of v.text) e = Math.max(e, x.start + x.dur); for (const a of v.audio) if (a.loop === false) e = Math.max(e, a.start); return Math.max(m, 0.1); }
export function srcTime(c, t) { const local = t - c._s; return c.type === 'video' ? Math.max(0, c.in + local * (c.speed || 1)) : local; }
/* Which clips are on screen at time t, and how far through a transition we are. */
export function visible(v, t) {
  const m = v.main; if (!m.length) return [];
  let i = m.findIndex(c => t >= c._s && t < c._s + c._d);
  if (i < 0) i = t < 0 ? 0 : m.length - 1;
  const cur = m[i];
  const tr = cur.trans && cur.trans.type !== 'cut' && i > 0 ? cur.trans : null;
  if (tr) { const d = Math.min(tr.dur || 0.35, cur._d * 0.9, m[i - 1]._d * 0.9); if (t < cur._s + d / 2 && t >= cur._s - d / 2) return [{ c: m[i - 1], role: 'a', p: (t - (cur._s - d / 2)) / d, type: tr.type }, { c: cur, role: 'b', p: (t - (cur._s - d / 2)) / d, type: tr.type }]; }
  const nx = m[i + 1];
  if (nx?.trans && nx.trans.type !== 'cut') { const d = Math.min(nx.trans.dur || 0.35, nx._d * 0.9, cur._d * 0.9); if (t >= nx._s - d / 2) return [{ c: cur, role: 'a', p: (t - (nx._s - d / 2)) / d, type: nx.trans.type }, { c: nx, role: 'b', p: (t - (nx._s - d / 2)) / d, type: nx.trans.type }]; }
  return [{ c: cur, role: 'only', p: 1 }];
}

/* ---------- drawing ---------- */
const easeIO = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
function hexA(hex, a) { const h = String(hex || '#ffffff').replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }

function fitDraw(ctx, src, W, H, fit = 'cover', scale = 1, ox = 0, oy = 0, fx = 0.5, fy = 0.5) {
  const iw = src.videoWidth || src.naturalWidth || src.width, ih = src.videoHeight || src.naturalHeight || src.height;
  if (!iw || !ih) return;
  let sc = fit === 'contain' ? Math.min(W / iw, H / ih) : Math.max(W / iw, H / ih);
  if (fit === 'blur') {
    // blurred fill behind a contained frame, the usual look for a horizontal clip in a vertical edit
    const sb = Math.max(W / iw, H / ih) * 1.1; ctx.save(); ctx.filter = (ctx.filter && ctx.filter !== 'none' ? ctx.filter + ' ' : '') + 'blur(28px) brightness(.6)'; ctx.drawImage(src, (W - iw * sb) / 2, (H - ih * sb) / 2, iw * sb, ih * sb); ctx.restore();
    sc = Math.min(W / iw, H / ih);
  }
  sc *= scale;
  const dw = iw * sc, dh = ih * sc;
  ctx.drawImage(src, (W - dw) * fx + ox, (H - dh) * fy + oy, dw, dh);
}
export function beatPulse(beats, t, window = 0.18) {
  if (!beats?.length) return 0;
  let lo = 0, hi = beats.length - 1, best = Infinity;
  while (lo <= hi) { const mid = (lo + hi) >> 1; const d = t - beats[mid]; if (d >= 0 && d < best) best = d; if (beats[mid] <= t) lo = mid + 1; else hi = mid - 1; }
  return best < window ? 1 - best / window : 0;
}
/* Draws one clip's picture (video frame, photo or animated card) with its zoom and look. */
export function drawClip(ctx, W, H, v, c, src, t, img) {
  const local = t - c._s, fx = c.fx || {};
  ctx.save();
  if (c.type === 'card') {
    const slide = { template: c.card?.template || 'title', data: c.card?.data || {}, style: c.card?.style };
    if (TPL[slide.template]?.group === 'overlay') { ctx.fillStyle = c.card?.bg || '#0b0b0c'; ctx.fillRect(0, 0, W, H); TPL[slide.template].draw(ctx, W, H, { dim: false, ...slide.data }, { accent: '#c8ff3d', font: 'anton', motion: 'full', ...v.style, ...(slide.style || {}) }, Math.max(0, local), img); }
    else drawSlide(ctx, W, H, slide, v.style, Math.max(0, local), img);
    ctx.restore(); return;
  }
  if (!src) { ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H); ctx.restore(); return; }
  const look = FILTERS[fx.filter || 'none'] || FILTERS.none;
  const adj = [look.f];
  if (fx.bright) adj.push(`brightness(${1 + fx.bright / 100})`);
  if (fx.contrast) adj.push(`contrast(${1 + fx.contrast / 100})`);
  if (fx.sat) adj.push(`saturate(${1 + fx.sat / 100})`);
  if (fx.blur) adj.push(`blur(${fx.blur}px)`);
  // black & white moves (from the game tape references): a fixed amount, or a ramp over the clip
  //   bwRamp 'out' = color drains to B&W, 'in' = B&W comes back to color, 'late' = holds color, then drains (replay feel)
  { const pp = Math.min(1, Math.max(0, (t - c._s) / (c._d || 1)));
    const g = fx.bwRamp === 'out' ? easeIO(pp) : fx.bwRamp === 'in' ? 1 - easeIO(pp) : fx.bwRamp === 'late' ? easeIO(Math.max(0, (pp - 0.45) / 0.4)) : (fx.bw || 0);
    if (g > 0.01) adj.push(`grayscale(${Math.min(1, g).toFixed(3)}) contrast(${(1 + 0.15 * g).toFixed(3)})`); }
  const filt = adj.filter(Boolean).join(' ');
  let scale = fx.scale || 1, ox = 0, oy = 0;
  const z = fx.zoom || (c.type === 'image' ? 'in' : 'none'), dur = c._d || 1, p = Math.min(1, Math.max(0, local / dur));
  if (z === 'in') scale *= 1 + 0.12 * p;
  else if (z === 'out') scale *= 1.12 - 0.12 * p;
  else if (z === 'punch') scale *= 1 + 0.09 * beatPulse(v.beats, t);
  else if (z === 'shake') { const k = (fx.shakeAmt || 1) * W * 0.008; ox = Math.sin(t * 47) * k; oy = Math.cos(t * 39) * k; scale *= 1.04; }
  if (filt) ctx.filter = filt;
  const fit = fx.fit || v.fit || (c.type === 'image' ? 'cover' : 'cover');
  fitDraw(ctx, src, W, H, fit, scale, ox, oy, fx.x ?? 0.5, fx.y ?? 0.5);
  ctx.filter = 'none';
  if (look.rgb) { ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.35; ctx.filter = 'hue-rotate(90deg)'; fitDraw(ctx, src, W, H, fit, scale, ox + look.rgb, oy, fx.x ?? 0.5, fx.y ?? 0.5); ctx.filter = 'none'; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  if (look.tint) { ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = hexA(look.tint[0], look.tint[1] * 3); ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
  const vig = fx.vignette ?? look.vignette;
  if (vig) { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${vig})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (look.scan) { ctx.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2); }
  const gr = fx.grain ?? look.grain; if (gr) grainFx(ctx, W, H, gr);
  if (fx.flashBeat && v.beats) { const bp = beatPulse(v.beats, t, 0.12); if (bp) { ctx.fillStyle = `rgba(255,255,255,${0.35 * bp})`; ctx.fillRect(0, 0, W, H); } }
  ctx.restore();
}
function withTransition(ctx, W, H, type, p, drawA, drawB) {
  p = Math.min(1, Math.max(0, p)); const e = easeIO(p);
  switch (type) {
    case 'fade': drawA(); ctx.globalAlpha = e; drawB(); ctx.globalAlpha = 1; break;
    case 'dip': if (p < 0.5) { drawA(); ctx.fillStyle = `rgba(0,0,0,${Math.min(1, p * 2)})`; ctx.fillRect(0, 0, W, H); } else { drawB(); ctx.fillStyle = `rgba(0,0,0,${Math.min(1, (1 - p) * 2)})`; ctx.fillRect(0, 0, W, H); } break;
    case 'flash': (p < 0.5 ? drawA : drawB)(); ctx.fillStyle = `rgba(255,255,255,${Math.pow(1 - Math.abs(2 * p - 1), 1.5)})`; ctx.fillRect(0, 0, W, H); break;
    case 'slide': ctx.save(); ctx.translate(-W * e, 0); drawA(); ctx.restore(); ctx.save(); ctx.translate(W * (1 - e), 0); drawB(); ctx.restore(); break;
    case 'whip': {
      const n = 5, sp = W * 0.06;
      for (let k = 0; k < n; k++) { const o = (k - n / 2) * sp * Math.sin(Math.PI * p); ctx.save(); ctx.globalAlpha = k === 0 ? 1 : 0.35; ctx.translate(-W * e + o, 0); drawA(); ctx.restore(); }
      for (let k = 0; k < n; k++) { const o = (k - n / 2) * sp * Math.sin(Math.PI * p); ctx.save(); ctx.globalAlpha = k === 0 ? 1 : 0.35; ctx.translate(W * (1 - e) + o, 0); drawB(); ctx.restore(); }
      break;
    }
    case 'zoom': { ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(1 + e * 0.5, 1 + e * 0.5); ctx.translate(-W / 2, -H / 2); drawA(); ctx.restore(); ctx.save(); ctx.globalAlpha = e; ctx.translate(W / 2, H / 2); const s = 1.35 - 0.35 * e; ctx.scale(s, s); ctx.translate(-W / 2, -H / 2); drawB(); ctx.restore(); break; }
    case 'spin': { const a = (p < 0.5 ? e : e - 1) * Math.PI * 0.5; ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(a); const s = 1 + Math.sin(Math.PI * p) * 0.6; ctx.scale(s, s); ctx.translate(-W / 2, -H / 2); (p < 0.5 ? drawA : drawB)(); ctx.restore(); break; }
    case 'glitch': {
      (p < 0.5 ? drawA : drawB)();
      const k = Math.sin(Math.PI * p);
      const snap = ctx.getImageData ? null : null; // keep it cheap: slice shifts
      for (let i = 0; i < 7; i++) { const y = ((i * 97 + Math.floor(p * 30) * 53) % 100) / 100 * H, h = H * (0.02 + ((i * 31) % 7) / 100); const dx = (((i * 71 + Math.floor(p * 40) * 13) % 21) - 10) / 10 * W * 0.08 * k; ctx.drawImage(ctx.canvas, 0, y, W, h, dx, y, W, h); }
      ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(255,0,80,${0.18 * k})`; ctx.fillRect(0, 0, W, H); ctx.fillStyle = `rgba(0,200,255,${0.12 * k})`; ctx.fillRect(W * 0.01 * k, 0, W, H); ctx.globalCompositeOperation = 'source-over';
      void snap; break;
    }
    default: (p < 0.5 ? drawA : drawB)();
  }
}

/* ---------- captions ---------- */
export function phrases(words, style) {
  const max = style === 'pop' || style === 'bold' || style === 'chunk' ? 3 : style === 'karaoke' ? 6 : 7;
  const out = []; let cur = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i]; cur.push(w);
    const gap = words[i + 1] ? words[i + 1].t0 - w.t1 : 9;
    if (cur.length >= max || /[.!?,]$/.test(w.w) || gap > 0.6) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out.map(ws => ({ t0: ws[0].t0, t1: ws[ws.length - 1].t1, words: ws }));
}
export function drawCaptions(ctx, W, H, v, t) {
  const cap = v.captions; if (!cap?.on || !cap.words?.length) return;
  const style = cap.style || 'clean';
  if (!cap._ph || cap._phKey !== cap.words.length + style) { cap._ph = phrases(cap.words, style); cap._phKey = cap.words.length + style; }
  const ph = cap._ph.find(p => t >= p.t0 && t < p.t1 + 0.15); if (!ph) return;
  const u = Math.min(W, H) / 1080 * (cap.size || 1), y = H * (cap.y ?? 0.72), maxW = W * 0.84;
  const accent = cap.hi || v.style?.accent || '#c8ff3d';
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const words = ph.words.map(w => w.w);
  if (style === 'chunk') {
    // mic'd up: two or three words at a time, condensed bold caps, the team accent on sounds like *laughs*
    const raw = words.join(' '), txt = raw.toUpperCase();
    const font = px => `700 ${px}px Oswald,"Barlow Condensed",Impact,sans-serif`;
    const px = fitPx(ctx, txt, font, maxW, 64 * u); ctx.font = font(px);
    const sound = /^\*.*\*$/.test(raw.trim()) || /\b(laughs?|yells?|screams?)\b/i.test(raw);
    ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = px * 0.25; ctx.shadowOffsetY = px * 0.05;
    ctx.fillStyle = sound ? accent : (cap.color || '#fff'); ctx.fillText(txt, W / 2, H * (cap.chunkY ?? 0.87)); // the reference sits it low, under the action
    ctx.restore(); return;
  }
  if (style === 'pop' || style === 'bold') {
    const cur = ph.words.findIndex(w => t >= w.t0 && t < w.t1 + 0.05);
    const font = style === 'bold' ? px => `italic 900 ${px}px "Barlow Condensed",Impact,sans-serif` : px => `400 ${px}px Anton,Impact,sans-serif`;
    const txt = words.join(' ').toUpperCase();
    const px = fitPx(ctx, txt, font, maxW, 112 * u);
    ctx.font = font(px);
    const sp = ctx.measureText(' ').width; const widths = words.map(w => ctx.measureText(w.toUpperCase()).width);
    let x = W / 2 - (widths.reduce((a, b) => a + b, 0) + sp * (words.length - 1)) / 2;
    words.forEach((w, i) => {
      const on = i === cur, wt = ph.words[i];
      const pop = on ? 1 + 0.18 * Math.max(0, 1 - (t - wt.t0) / 0.12) : 1;
      ctx.save(); ctx.translate(x + widths[i] / 2, y); ctx.scale(pop, pop);
      ctx.lineWidth = px * 0.16; ctx.strokeStyle = '#000'; ctx.strokeText(w.toUpperCase(), 0, 0);
      ctx.fillStyle = style === 'bold' ? (on ? '#fff' : '#ffe14d') : (on ? accent : (cap.color || '#fff')); ctx.fillText(w.toUpperCase(), 0, 0);
      ctx.restore(); x += widths[i] + sp;
    });
  } else {
    const font = style === 'serif' ? px => `italic 400 ${px}px "Instrument Serif",Georgia,serif` : px => `700 ${px}px "Inter Tight",Arial,sans-serif`;
    const px = (style === 'serif' ? 66 : 54) * u; ctx.font = font(px);
    const lines = wrap(ctx, words.join(' '), maxW).slice(0, 2);
    const lh = px * 1.22, top = y - (lines.length - 1) * lh / 2;
    let wi = 0;
    lines.forEach((ln, li) => {
      const ly = top + li * lh, lw = ctx.measureText(ln).width;
      if (style === 'box') { ctx.fillStyle = 'rgba(11,11,12,.86)'; ctx.fillRect(W / 2 - lw / 2 - px * 0.35, ly - px * 0.66, lw + px * 0.7, px * 1.3); }
      if (style === 'karaoke') {
        let x = W / 2 - lw / 2; const sp = ctx.measureText(' ').width;
        for (const w of ln.split(' ')) { const wt = ph.words[wi++]; const on = wt && t >= wt.t0; const ww = ctx.measureText(w).width; ctx.textAlign = 'left'; ctx.lineWidth = px * 0.14; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(w, x, ly); ctx.fillStyle = on ? accent : 'rgba(255,255,255,.92)'; ctx.fillText(w, x, ly); x += ww + sp; }
        ctx.textAlign = 'center';
      } else {
        if (style !== 'box') { ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = px * 0.35; ctx.shadowOffsetY = px * 0.04; }
        ctx.fillStyle = cap.color || '#fff'; ctx.fillText(ln, W / 2, ly); ctx.shadowColor = 'transparent';
      }
    });
  }
  ctx.restore();
}

/* ---------- text layers ---------- */
export function drawText(ctx, W, H, v, x, t) {
  const local = t - x.start; if (local < 0 || local > x.dur) return;
  const outP = Math.min(1, Math.max(0, (x.dur - local) / 0.25));
  ctx.save(); ctx.globalAlpha = outP;
  if (x.template && TPL[x.template]) { TPL[x.template].draw(ctx, W, H, { ...x.data }, { accent: '#c8ff3d', font: 'anton', motion: 'full', ...v.style, ...(x.style || {}) }, local, () => null); ctx.restore(); return; }
  const u = Math.min(W, H) / 1080; const fam = x.font || 'display';
  const fnt = px => fam === 'display' ? `400 ${px}px Anton,Impact,sans-serif` : fam === 'barlow' ? `italic 900 ${px}px "Barlow Condensed",Impact,sans-serif` : fam === 'serif' ? `italic 400 ${px}px "Instrument Serif",Georgia,serif` : fam === 'mono' ? `700 ${px}px "JetBrains Mono",monospace` : `800 ${px}px "Inter Tight",Arial,sans-serif`;
  const raw = x.upper === false || fam === 'serif' ? String(x.text || '') : String(x.text || '').toUpperCase();
  const a = x.anim || 'pop';
  let shown = raw; if (a === 'type') shown = raw.slice(0, Math.ceil(raw.length * Math.min(1, local / Math.max(0.3, Math.min(1.2, x.dur * 0.5)))));
  const px = (x.size || 0.09) * Math.min(W, H) * (W > H ? 1 : 1) / 1;
  ctx.font = fnt(px); const lines = wrap(ctx, shown, W * 0.86);
  const lh = px * 1.02, cx = (x.x ?? 0.5) * W, cy = (x.y ?? 0.5) * H - (lines.length - 1) * lh / 2;
  let s = 1, dy = 0, al = 1;
  const inP = Math.min(1, local / 0.3);
  if (a === 'pop') { const k = inP; s = k < 1 ? 0.6 + 0.4 * (1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2)) : 1; al = Math.min(1, local / 0.08); }
  if (a === 'fade') al = inP;
  if (a === 'slide') { dy = (1 - (1 - Math.pow(1 - inP, 3))) * 60 * u; al = inP; }
  ctx.globalAlpha = outP * al; ctx.translate(cx, cy + dy); ctx.scale(s, s);
  ctx.textAlign = x.align || 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  lines.forEach((ln, i) => {
    const ly = i * lh;
    if (x.bg) { const lw = ctx.measureText(ln).width; const bx = ctx.textAlign === 'center' ? -lw / 2 : ctx.textAlign === 'right' ? -lw : 0; ctx.fillStyle = x.bg; ctx.fillRect(bx - px * 0.25, ly - px * 0.6, lw + px * 0.5, px * 1.16); }
    if (x.stroke) { ctx.lineWidth = px * 0.12; ctx.strokeStyle = x.stroke; ctx.strokeText(ln, 0, ly); }
    else if (!x.bg) { ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = px * 0.25; }
    ctx.fillStyle = x.color || '#fff'; ctx.fillText(ln, 0, ly); ctx.shadowColor = 'transparent';
  });
  ctx.restore();
  void setSpacing;
}

/* ---------- the whole frame ---------- */
// frames: Map clipId -> drawable (video element, frame canvas or image)
export function drawFrame(ctx, W, H, v, t, frames, img) {
  ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const vis = visible(v, t);
  const draw = e => () => drawClip(ctx, W, H, v, e.c, e.c.type === 'image' ? img(e.c.asset) : frames.get(e.c.id), t, img);
  if (vis.length === 2) withTransition(ctx, W, H, vis[0].type, vis[0].p, draw(vis[0]), draw(vis[1]));
  else if (vis.length === 1) draw(vis[0])();
  for (const x of v.text) if (!x.hidden) drawText(ctx, W, H, v, x, t);
  drawCaptions(ctx, W, H, v, t);
  ctx.restore();
}
export const dims = v => SIZES[v.size] || SIZES['9x16'];
