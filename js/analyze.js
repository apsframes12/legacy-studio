// Looks at footage and music so the AI (and the auto editor) can make real editing choices:
// where the action is, where scenes change, where someone is talking, and where the beat lands.
import { Input, BlobSource, ALL_FORMATS, CanvasSink, AudioBufferSink } from 'mediabunny';
import * as A from './assets.js';

/* Whole-file decode with Web Audio, for formats WebCodecs can't open in this browser (often MP3). */
const decoded = new Map();
export async function decodeWhole(id, manifest) {
  if (decoded.has(id)) return decoded.get(id);
  const p = (async () => { const b = await A.blob(id, manifest); if (!b) return null; const ac = new OfflineAudioContext(2, 1, 48000); try { return await ac.decodeAudioData(await b.arrayBuffer()); } catch { return null; } })();
  decoded.set(id, p); return p;
}
async function mono(id, manifest, rate = 16000, maxSec = 600) {
  const b = await A.blob(id, manifest); if (!b) return null;
  const inp = new Input({ source: new BlobSource(b), formats: ALL_FORMATS });
  const tr = await inp.getPrimaryAudioTrack().catch(() => null);
  if (!tr || !(await tr.canDecode().catch(() => false))) {
    const whole = await decodeWhole(id, manifest); if (!whole) return null;
    const dur = Math.min(maxSec, whole.duration);
    const ctx = new OfflineAudioContext(1, Math.max(1, Math.ceil(dur * rate)), rate);
    const s = ctx.createBufferSource(); s.buffer = whole; s.connect(ctx.destination); s.start(0);
    const out = await ctx.startRendering(); return { data: out.getChannelData(0), rate, dur };
  }
  const dur = Math.min(maxSec, await tr.computeDuration().catch(() => maxSec));
  const ctx = new OfflineAudioContext(1, Math.max(1, Math.ceil(dur * rate)), rate);
  for await (const { buffer, timestamp } of new AudioBufferSink(tr).buffers(0, dur)) {
    const s = ctx.createBufferSource(); s.buffer = buffer; s.connect(ctx.destination); s.start(Math.max(0, timestamp), timestamp < 0 ? -timestamp : 0);
  }
  const out = await ctx.startRendering();
  return { data: out.getChannelData(0), rate, dur };
}
export { mono as monoAudio };

function envelope(data, rate, hopSec) {
  const hop = Math.max(1, Math.round(rate * hopSec)), n = Math.floor(data.length / hop), env = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = i * hop, e = j + hop; j < e; j++) s += data[j] * data[j]; env[i] = Math.sqrt(s / hop); }
  return env;
}
/* Beats and tempo for a music track. */
export function beatsOf(data, rate) {
  const hopSec = 0.01, env = envelope(data, rate, hopSec);
  const on = new Float32Array(env.length);
  for (let i = 1; i < env.length; i++) on[i] = Math.max(0, Math.log1p(env[i] * 100) - Math.log1p(env[i - 1] * 100));
  // smooth a little
  for (let i = 1; i < on.length - 1; i++) on[i] = (on[i - 1] + 2 * on[i] + on[i + 1]) / 4;
  let best = 0, bestLag = 50;
  for (let lag = 30; lag <= 100; lag++) { let s = 0; for (let i = lag; i < on.length; i++) s += on[i] * on[i - lag]; s /= (on.length - lag); const pref = Math.exp(-Math.pow(Math.log2((lag * hopSec) / 0.5), 2) / 0.6); if (s * pref > best) { best = s * pref; bestLag = lag; } }
  let bestOff = 0, bestSum = -1;
  for (let off = 0; off < bestLag; off++) { let s = 0; for (let i = off; i < on.length; i += bestLag) s += on[i]; if (s > bestSum) { bestSum = s; bestOff = off; } }
  const beats = []; for (let i = bestOff; i < on.length; i += bestLag) beats.push(+(i * hopSec).toFixed(3));
  // find the strongest of the four beat positions for downbeats
  let dStart = 0, dBest = -1; for (let k = 0; k < 4; k++) { let s = 0; for (let i = k; i < beats.length; i += 4) s += on[Math.round(beats[i] / hopSec)] || 0; if (s > dBest) { dBest = s; dStart = k; } }
  return { bpm: Math.round(60 / (bestLag * hopSec)), beats, downbeats: beats.filter((_, i) => (i - dStart) % 4 === 0) };
}
/* Talking parts: stretches where the voice band is loud enough for long enough. */
export function speechOf(data, rate) {
  const hopSec = 0.05, env = envelope(data, rate, hopSec);
  const sorted = [...env].sort((a, b) => a - b); const floor = sorted[Math.floor(sorted.length * 0.2)] || 0, top = sorted[Math.floor(sorted.length * 0.95)] || 0;
  const th = floor + (top - floor) * 0.22;
  const segs = []; let s = -1, quiet = 0;
  for (let i = 0; i < env.length; i++) {
    if (env[i] > th) { if (s < 0) s = i; quiet = 0; }
    else if (s >= 0 && ++quiet > 8) { const e = i - quiet; if ((e - s) * hopSec > 0.35) segs.push([+(s * hopSec).toFixed(2), +((e + 2) * hopSec).toFixed(2)]); s = -1; quiet = 0; }
  }
  if (s >= 0) segs.push([+(s * hopSec).toFixed(2), +(env.length * hopSec).toFixed(2)]);
  const loud = Array.from(envelope(data, rate, 0.25), x => Math.round(Math.min(1, x / (top || 1)) * 100));
  return { segs, loud };
}

/* Footage: motion energy every 1/4 second, scene changes, brightness, and a few small frames for the AI to look at. */
export async function videoOf(id, manifest, { onProgress, frames = 4 } = {}) {
  const b = await A.blob(id, manifest); if (!b) return null;
  const inp = new Input({ source: new BlobSource(b), formats: ALL_FORMATS });
  const tr = await inp.getPrimaryVideoTrack(); if (!tr || !(await tr.canDecode())) return null;
  const dur = await tr.computeDuration();
  const step = dur > 240 ? 1 : dur > 60 ? 0.5 : 0.25;
  const ts = []; for (let t = 0; t < dur; t += step) ts.push(t);
  const sink = new CanvasSink(tr, { width: 48, height: 27, fit: 'fill', poolSize: 2 });
  const motion = [], bright = [], scenes = []; let prev = null, i = 0;
  const tmp = document.createElement('canvas'); tmp.width = 48; tmp.height = 27; const tc = tmp.getContext('2d', { willReadFrequently: true });
  for await (const w of sink.canvasesAtTimestamps(ts)) {
    if (!w) { motion.push(0); bright.push(0); i++; continue; }
    tc.drawImage(w.canvas, 0, 0); const d = tc.getImageData(0, 0, 48, 27).data;
    const g = new Uint8Array(48 * 27); let br = 0;
    for (let k = 0, p = 0; k < d.length; k += 4, p++) { g[p] = (d[k] * 3 + d[k + 1] * 6 + d[k + 2]) / 10; br += g[p]; }
    let m = 0; if (prev) { for (let p = 0; p < g.length; p++) m += Math.abs(g[p] - prev[p]); m /= g.length; }
    motion.push(Math.round(m * 10) / 10); bright.push(Math.round(br / g.length)); prev = g;
    if (m > 38 && i > 0) scenes.push(+ts[i].toFixed(2));
    i++; if (i % 20 === 0) onProgress?.(i / ts.length);
  }
  // peaks: windows with the most action, at least 2 seconds apart
  const win = Math.max(1, Math.round(1.5 / step)); const sm = motion.map((_, k) => { let s = 0, n = 0; for (let j = Math.max(0, k - win); j <= Math.min(motion.length - 1, k + win); j++) { s += motion[j]; n++; } return s / n; });
  const order = sm.map((v, k) => [v, k]).sort((a, b) => b[0] - a[0]); const peaks = [];
  for (const [v, k] of order) { const t = k * step; if (peaks.every(p => Math.abs(p.t - t) > 2.2)) peaks.push({ t: +t.toFixed(2), score: Math.round(v * 10) / 10 }); if (peaks.length >= 8) break; }
  const maxM = Math.max(1, ...sm);
  // a few frames for the AI, around the best moments
  const pick = [...new Set([...peaks.slice(0, frames - 1).map(p => p.t), dur * 0.1].map(t => +Math.min(dur - 0.05, Math.max(0, t)).toFixed(2)))].sort((a, b) => a - b).slice(0, frames);
  const keyframes = [];
  const big = new CanvasSink(tr, { width: 384, height: Math.round(384 * tr.displayHeight / tr.displayWidth), fit: 'fill' });
  for await (const w of big.canvasesAtTimestamps(pick)) if (w) keyframes.push({ t: +w.timestamp.toFixed(2), src: w.canvas.toDataURL('image/jpeg', 0.7) });
  return { dur, step, motion: sm.map(x => Math.round(x / maxM * 100)), bright, scenes, peaks: peaks.map(p => ({ t: p.t, score: Math.round(p.score / maxM * 100) })), keyframes, w: tr.displayWidth, h: tr.displayHeight };
}

/* Runs everything a clip or song needs and stores the result on the asset record. */
export async function analyzeAsset(id, manifest, { onProgress } = {}) {
  const rec = manifest[id]; if (!rec) return null;
  if (rec.an?.v === 2 && (rec.kind !== 'video' || rec._kf)) return rec.an;
  const an = { v: 2 };
  if (rec.kind === 'video') {
    const vv = await videoOf(id, manifest, { onProgress }).catch(e => { console.warn(e); return null; });
    if (vv) { Object.assign(an, { dur: vv.dur, step: vv.step, motion: vv.motion, scenes: vv.scenes, peaks: vv.peaks, w: vv.w, h: vv.h }); rec._kf = vv.keyframes; }
    const au = await mono(id, manifest, 16000, 600).catch(() => null);
    if (au) { const sp = speechOf(au.data, au.rate); an.speech = sp.segs; an.loud = sp.loud; an.talk = sp.segs.reduce((s, [a, b]) => s + b - a, 0) / Math.max(1, au.dur); }
  } else if (rec.kind === 'audio') {
    const au = await mono(id, manifest, 22050, 600).catch(() => null);
    if (au) { Object.assign(an, beatsOf(au.data, au.rate)); an.dur = au.dur; const sp = speechOf(au.data, au.rate); an.loud = sp.loud; }
  }
  rec.an = an; return an;
}
/* A short text summary of a clip that a language model can read. */
export function describe(rec, idx) {
  const an = rec.an || {};
  const parts = [`clip ${idx} "${rec.name}" (${rec.kind}${an.dur || rec.dur ? ', ' + (an.dur || rec.dur).toFixed(1) + 's' : ''}${rec.w ? `, ${rec.w}x${rec.h}` : ''})`];
  if (rec.kind === 'video') {
    if (an.peaks?.length) parts.push('best action at ' + an.peaks.slice(0, 5).map(p => `${p.t}s (${p.score})`).join(', '));
    if (an.scenes?.length) parts.push('scene changes at ' + an.scenes.slice(0, 8).join(', ') + 's');
    if (an.speech?.length) parts.push(`talking ${Math.round((an.talk || 0) * 100)}% of the time, e.g. ` + an.speech.slice(0, 4).map(s => s.join('-') + 's').join(', '));
    else parts.push('no talking detected');
    if (rec.look) parts.push('looks like: ' + rec.look);
  }
  if (rec.kind === 'audio' && an.bpm) parts.push(`${an.bpm} BPM, ${an.beats?.length || 0} beats`);
  return parts.join('; ');
}
