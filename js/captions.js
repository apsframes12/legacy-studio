// Captions. Auto captions run a speech-to-text model (Whisper) right in the browser: free, nothing leaves the
// computer, but the first run downloads the model (about 80 MB) and long videos take a while.
import { mixAudio } from './render.js';
import { speechOf } from './analyze.js';
import { layout } from './timeline.js';

const TJS = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1';
let asr = null;
async function model(onProgress) {
  if (asr) return asr;
  const { pipeline, env } = await import(/* webpackIgnore: true */ TJS);
  env.allowLocalModels = false;
  const opts = { progress_callback: p => { if (p.status === 'progress' && p.total) onProgress?.(p.loaded / p.total * 0.5, 'Getting the speech model (first time only)'); } };
  try { asr = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-base_timestamped', { ...opts, device: 'webgpu', dtype: 'fp32' }); }
  catch { asr = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-base_timestamped', { ...opts, dtype: 'q8' }); }
  return asr;
}
function to16k(buf) {
  const ch0 = buf.getChannelData(0), ch1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : null;
  const ratio = buf.sampleRate / 16000, n = Math.floor(buf.length / ratio), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const j = Math.floor(i * ratio); out[i] = ch1 ? (ch0[j] + ch1[j]) / 2 : ch0[j]; }
  return out;
}
/* Listen to the edit's own sound (not the music) and write word-timed captions. */
export async function autoCaptions(project, manifest, { onProgress, language = 'english' } = {}) {
  const v = project.data; layout(v);
  onProgress?.(0.02, 'Listening to the edit');
  const mix = await mixAudio(v, manifest, { includeMusic: false, sampleRate: 48000, channels: 1 });
  if (!mix) throw new Error('There is no talking in this edit to caption. Clip sound may be turned off.');
  const audio = to16k(mix);
  const pipe = await model(onProgress);
  onProgress?.(0.55, 'Writing captions');
  const r = await pipe(audio, { return_timestamps: 'word', chunk_length_s: 30, stride_length_s: 5, language });
  const words = [];
  for (const c of r.chunks || []) { const [t0, t1] = c.timestamp || []; const w = String(c.text || '').trim(); if (w && t0 != null) words.push({ w, t0: +t0.toFixed(2), t1: +(t1 ?? t0 + 0.3).toFixed(2) }); }
  if (!words.length && r.text) return spreadText(r.text, [[0, mix.duration]]);
  onProgress?.(1, 'Done');
  return words;
}
/* Typed or pasted words, timed across the parts where someone is talking. */
export async function timeTyped(project, manifest, text) {
  const v = project.data; layout(v);
  const mix = await mixAudio(v, manifest, { includeMusic: false, sampleRate: 16000, channels: 1 }).catch(() => null);
  let segs = [[0, Math.max(1, v.main.reduce((s, c) => s + c._d, 0))]];
  if (mix) { const sp = speechOf(mix.getChannelData(0), 16000).segs; if (sp.length) segs = sp; }
  return spreadText(text, segs);
}
export function spreadText(text, segs) {
  const words = String(text || '').split(/\s+/).filter(Boolean); if (!words.length) return [];
  const total = segs.reduce((s, [a, b]) => s + (b - a), 0); const out = [];
  const weights = words.map(w => 0.25 + w.length * 0.06); const wsum = weights.reduce((a, b) => a + b, 0);
  let si = 0, t = segs[0][0];
  for (let i = 0; i < words.length; i++) {
    const d = total * weights[i] / wsum;
    if (t + d > segs[si][1] + 0.01 && si < segs.length - 1) { si++; t = segs[si][0]; }
    out.push({ w: words[i], t0: +t.toFixed(2), t1: +(t + d).toFixed(2) }); t += d;
  }
  return out;
}
export function toSrt(words, style = 'clean') {
  const groups = []; let cur = [];
  for (const w of words) { cur.push(w); if (cur.length >= (style === 'pop' ? 3 : 7) || /[.!?]$/.test(w.w)) { groups.push(cur); cur = []; } }
  if (cur.length) groups.push(cur);
  const ts = s => { const ms = Math.round(s * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, x = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
  return groups.map((g, i) => `${i + 1}\n${ts(g[0].t0)} --> ${ts(g[g.length - 1].t1)}\n${g.map(w => w.w).join(' ')}\n`).join('\n');
}
