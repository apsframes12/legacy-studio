// Exports: images, carousel zips, animated graphics and full MP4 videos, all made in the browser for free.
import { Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource, Input, BlobSource, ALL_FORMATS, CanvasSink, AudioBufferSink, canEncodeAudio, getFirstEncodableVideoCodec, QUALITY_HIGH } from 'mediabunny';
import { SIZES, drawSlide, slideLength } from './templates.js';
import { layout, visible, drawFrame, srcTime, totalDur, dims } from './timeline.js';
import * as A from './assets.js';
import { decodeWhole } from './analyze.js';

let aacReady = null;
async function ensureAac() {
  if (aacReady) return aacReady;
  aacReady = (async () => {
    if (await canEncodeAudio('aac')) return 'aac';
    try { const m = await import('../vendor/mediabunny-aac-encoder.min.mjs'); globalThis[Symbol.for('@mediabunny/aac-encoder:workerUrl')] = new URL('../vendor/mediabunny-aac-encoder.worker.js', import.meta.url).href; m.registerAacEncoder(); return 'aac'; }
    catch (e) { console.warn('AAC encoder failed', e); return (await canEncodeAudio('opus')) ? 'opus' : null; }
  })();
  return aacReady;
}
export function canExportVideo() { return typeof VideoEncoder !== 'undefined'; }

export function slideCanvas(slide, style, size, t, img, scale = 1) {
  const [W, H] = SIZES[size] || SIZES['4x5'];
  const c = document.createElement('canvas'); c.width = Math.round(W * scale); c.height = Math.round(H * scale);
  const ctx = c.getContext('2d'); if (scale !== 1) ctx.scale(scale, scale);
  drawSlide(ctx, W, H, slide, style, t, img);
  return c;
}
export const toBlob = (c, type = 'image/png', q = 0.95) => new Promise(r => c.toBlob(r, type, q));
export async function exportPng(slide, style, size, img) { return toBlob(slideCanvas(slide, style, size, null, img)); }
export async function exportZip(slides, style, size, img, name) {
  const zip = new window.JSZip();
  for (let i = 0; i < slides.length; i++) zip.file(`${name}-${String(i + 1).padStart(2, '0')}.png`, await toBlob(slideCanvas(slides[i], style, size, null, img)));
  return zip.generateAsync({ type: 'blob' });
}

async function videoCodec(W, H) {
  const c = await getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width: W, height: H });
  if (!c) throw new Error('This browser can\'t make video files. Try Chrome, Edge or Safari on a computer.');
  return c;
}
/* Animated version of one graphic (the motion export). */
export async function exportMotion(slide, style, size, img, { seconds, fps = 30, onProgress } = {}) {
  const [W, H] = SIZES[size] || SIZES['4x5'];
  const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d');
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const src = new CanvasSource(c, { codec: await videoCodec(W, H), bitrate: QUALITY_HIGH });
  out.addVideoTrack(src, { frameRate: fps });
  await out.start();
  const len = seconds || Math.max(3, slideLength(slide, { ...style, motion: style.motion === 'none' ? 'full' : style.motion }) + 2.2);
  const n = Math.round(len * fps), st = { ...style, motion: style.motion === 'none' ? 'full' : style.motion };
  for (let f = 0; f < n; f++) { drawSlide(ctx, W, H, slide, st, f / fps, img); await src.add(f / fps, 1 / fps); onProgress?.(f / n); }
  await out.finalize();
  return new Blob([out.target.buffer], { type: 'video/mp4' });
}

/* ---------- audio mix (clip audio + music) ---------- */
const inputs = new Map();
async function inputFor(id, manifest) {
  if (inputs.has(id)) return inputs.get(id);
  const b = await A.blob(id, manifest); if (!b) return null;
  const inp = new Input({ source: new BlobSource(b), formats: ALL_FORMATS });
  inputs.set(id, inp); return inp;
}
export async function mixAudio(v, manifest, { sampleRate = 48000, channels = 2, includeMusic = true, signal } = {}) {
  const dur = totalDur(v); layout(v);
  const len = Math.max(1, Math.ceil(dur * sampleRate));
  const ctx = new OfflineAudioContext(channels, len, sampleRate);
  let any = false;
  const place = (buf, when, gain, rate = 1, fadeIn = 0, fadeOut = 0, until = null) => {
    const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = gain;
    s.connect(g).connect(ctx.destination);
    if (when < 0) { s.start(0, -when * rate); } else s.start(when);
    if (until != null) s.stop(Math.max(0, until));
    if (fadeIn) { g.gain.setValueAtTime(0, Math.max(0, when)); g.gain.linearRampToValueAtTime(gain, Math.max(0, when) + fadeIn); }
    if (fadeOut && until != null) { g.gain.setValueAtTime(gain, Math.max(0, until - fadeOut)); g.gain.linearRampToValueAtTime(0, until); }
    any = true;
  };
  for (const c of v.main) {
    if (signal?.aborted) throw new Error('cancelled');
    if (c.type !== 'video' || (c.volume ?? 1) <= 0) continue;
    const inp = await inputFor(c.asset, manifest); if (!inp) continue;
    const tr = await inp.getPrimaryAudioTrack().catch(() => null); if (!tr) continue;
    const rate = c.speed || 1;
    if (!(await tr.canDecode().catch(() => false))) { const whole = await decodeWhole(c.asset, manifest); if (whole) place(whole, c._s - c.in / rate, c.volume ?? 1, rate, 0, 0, c._s + c._d); continue; }
    const sink = new AudioBufferSink(tr);
    for await (const { buffer, timestamp } of sink.buffers(c.in, c.out)) {
      const when = c._s + (timestamp - c.in) / rate;
      place(buffer, when, c.volume ?? 1, rate, 0, 0, c._s + c._d);
    }
  }
  if (includeMusic) for (const a of v.audio) {
    if (signal?.aborted) throw new Error('cancelled');
    const inp = await inputFor(a.asset, manifest); if (!inp) continue;
    const tr = await inp.getPrimaryAudioTrack().catch(() => null);
    const end = a.end ?? dur;
    const fo = a.fadeOut ?? 1.2;
    if (!tr || !(await tr.canDecode().catch(() => false))) {
      const whole = await decodeWhole(a.asset, manifest); if (!whole) continue;
      const s = ctx.createBufferSource(); s.buffer = whole; const g = ctx.createGain(); s.connect(g).connect(ctx.destination);
      const vol = a.volume ?? 0.8; g.gain.setValueAtTime(vol, 0);
      if (a.duck) for (const c of v.main) if (c.type === 'video' && (c.volume ?? 1) > 0 && c.speech) { g.gain.setValueAtTime(vol, Math.max(0, c._s - 0.2)); g.gain.linearRampToValueAtTime(vol * 0.3, c._s); g.gain.setValueAtTime(vol * 0.3, c._s + c._d); g.gain.linearRampToValueAtTime(vol, c._s + c._d + 0.2); }
      if (fo) { g.gain.setValueAtTime(vol, Math.max(0, end - fo)); g.gain.linearRampToValueAtTime(0, end); }
      s.start(a.start, a.in || 0); s.stop(end); any = true; continue;
    }
    const sink = new AudioBufferSink(tr);
    let t0 = a.start;
    const srcIn = a.in || 0;
    for await (const { buffer, timestamp } of sink.buffers(srcIn, srcIn + (end - a.start) + 0.5)) {
      const when = t0 + (timestamp - srcIn);
      if (when > end) break;
      const s = ctx.createBufferSource(); s.buffer = buffer; const g = ctx.createGain();
      s.connect(g).connect(ctx.destination); s.start(Math.max(0, when), when < 0 ? -when : 0);
      const vol = a.volume ?? 0.8;
      g.gain.setValueAtTime(vol, 0);
      if (a.duck) for (const c of v.main) if (c.type === 'video' && (c.volume ?? 1) > 0 && c.speech) { g.gain.setValueAtTime(vol, Math.max(0, c._s - 0.2)); g.gain.linearRampToValueAtTime(vol * 0.3, c._s); g.gain.setValueAtTime(vol * 0.3, c._s + c._d); g.gain.linearRampToValueAtTime(vol, c._s + c._d + 0.2); }
      if (fo) { g.gain.setValueAtTime(vol, Math.max(0, end - fo)); g.gain.linearRampToValueAtTime(0, end); }
      s.stop(end); any = true;
    }
  }
  if (!any) return null;
  return ctx.startRendering();
}

/* ---------- full video export ---------- */
export async function exportVideo(v, manifest, img, { onProgress, signal, fps, includeMusic = true } = {}) {
  const [W, H] = dims(v); fps = fps || v.fps || 30;
  const dur = totalDur(v); layout(v);
  const nFrames = Math.max(1, Math.round(dur * fps));
  // which clips show on each frame, and the source time each one needs
  const plan = []; const needs = new Map();
  for (let f = 0; f < nFrames; f++) {
    const t = f / fps; const vis = visible(v, t); plan.push(vis);
    for (const e of vis) if (e.c.type === 'video') { if (!needs.has(e.c.id)) needs.set(e.c.id, []); needs.get(e.c.id).push(srcTime(e.c, t)); }
  }
  const iters = new Map();
  for (const c of v.main) if (c.type === 'video' && needs.has(c.id)) {
    const inp = await inputFor(c.asset, manifest); if (!inp) continue;
    const tr = await inp.getPrimaryVideoTrack(); if (!tr) continue;
    const sw = tr.displayWidth, sh = tr.displayHeight, s = Math.min(1, Math.max(W, H) / Math.max(sw, sh) * 1.15);
    const sink = new CanvasSink(tr, { width: Math.round(sw * s), height: Math.round(sh * s), fit: 'fill', poolSize: 3 });
    iters.set(c.id, sink.canvasesAtTimestamps(needs.get(c.id))[Symbol.asyncIterator]());
  }
  onProgress?.(0.02, 'Mixing sound');
  const audio = await mixAudio(v, manifest, { signal, includeMusic });
  const acodec = audio ? await ensureAac() : null;
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const ctx = canvas.getContext('2d');
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const vsrc = new CanvasSource(canvas, { codec: await videoCodec(W, H), bitrate: QUALITY_HIGH, keyFrameInterval: 2 });
  out.addVideoTrack(vsrc, { frameRate: fps });
  let asrc = null;
  if (audio && acodec) { asrc = new AudioBufferSource({ codec: acodec, bitrate: 192000 }); out.addAudioTrack(asrc); }
  await out.start();
  if (asrc) {
    // feed the mix in 5 second pieces
    const sr = audio.sampleRate, step = sr * 5;
    for (let i = 0; i < audio.length; i += step) {
      const n = Math.min(step, audio.length - i); const piece = new AudioBuffer({ length: n, numberOfChannels: audio.numberOfChannels, sampleRate: sr });
      for (let ch = 0; ch < audio.numberOfChannels; ch++) piece.copyToChannel(audio.getChannelData(ch).subarray(i, i + n), ch);
      await asrc.add(piece);
    }
    asrc.close();
  }
  const frames = new Map();
  for (let f = 0; f < nFrames; f++) {
    if (signal?.aborted) { await out.cancel(); throw new Error('cancelled'); }
    frames.clear();
    for (const e of plan[f]) if (e.c.type === 'video') { const it = iters.get(e.c.id); if (it) { const r = await it.next(); if (r.value) frames.set(e.c.id, r.value.canvas); else if (e.c._last) frames.set(e.c.id, e.c._last); if (r.value) e.c._last = r.value.canvas; } }
    drawFrame(ctx, W, H, v, f / fps, frames, img);
    await vsrc.add(f / fps, 1 / fps);
    if (f % 5 === 0) onProgress?.(0.05 + 0.93 * f / nFrames, `Frame ${f} of ${nFrames}`);
  }
  for (const c of v.main) delete c._last;
  await out.finalize();
  onProgress?.(1, 'Done');
  return new Blob([out.target.buffer], { type: 'video/mp4' });
}
export function forgetInputs() { inputs.clear(); }
