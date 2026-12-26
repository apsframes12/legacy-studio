// Workout tape: the hype / cinematic training edit cut to music (from Avy's 4 reference tapes, Dec 26).
// What the references do: a calm opening shot held over the song's intro, then hard cuts that land on the beat
// (mostly every 2 beats), short bursts of very fast cuts at the big moments, a slow-motion rep or two,
// bright punchy color (green turf, warm skin), and the tape ends on the shot it opened with.
// Five "cuts" of that style rotate so a team never posts the same edit twice in a row (no repeat within 4).
import { uid } from './store.js';

export const TAPE_STYLES = [
  { id: 'clean', label: 'Clean cinematic', beats: [2, 2, 2, 4], bursts: 0, slowmo: 2, flash: 0.0, zoom: 'in', grade: ['turf', 'crisp'], introBeats: 4 },
  { id: 'bursts', label: 'Hype bursts', beats: [2, 2, 1, 2], bursts: 3, slowmo: 1, flash: 0.35, zoom: 'punch', grade: ['turf', 'punch'], introBeats: 4 },
  { id: 'namecard', label: 'Name card drop', beats: [2, 1, 2, 2], bursts: 1, slowmo: 1, flash: 0.2, zoom: 'none', grade: ['crisp', 'turf'], introBeats: 3, card: true },
  { id: 'build', label: 'Slow build', beats: 'build', bursts: 1, slowmo: 2, flash: 0.15, zoom: 'in', grade: ['warmpop', 'turf'], introBeats: 4 },
  { id: 'rapid', label: 'Rapid fire', beats: [1, 1, 2, 1], bursts: 2, slowmo: 1, flash: 0.25, zoom: 'punch', grade: ['punch', 'crisp'], introBeats: 2 }
];
const KEY = 'lcs.tape.recent';
let last = { at: 0, id: null };
export function nextTapeStyle(force = false) {
  if (!force && Date.now() - last.at < 1500 && last.id) return TAPE_STYLES.find(s => s.id === last.id);
  let recent = []; try { recent = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { }
  const open = TAPE_STYLES.filter(s => !recent.includes(s.id));
  const pick = (open.length ? open : TAPE_STYLES)[Math.floor(Math.random() * (open.length || TAPE_STYLES.length))];
  try { localStorage.setItem(KEY, JSON.stringify([pick.id, ...recent.filter(x => x !== pick.id)].slice(0, 4))); } catch { }
  last = { at: Date.now(), id: pick.id };
  return pick;
}

function rng(seed) { let a = 0; for (const c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// The drop: the first place the song gets loud after a quieter start. loud = 0..100 every 0.25 s.
export function findDrop(an) {
  const L = an?.loud || [], step = 0.25;
  if (L.length < 12) return 0;
  const avg = (a, b) => { let s = 0, n = 0; for (let i = Math.max(0, a); i < Math.min(L.length, b); i++) { s += L[i]; n++; } return n ? s / n : 0; };
  const top = [...L].sort((x, y) => x - y)[Math.floor(L.length * 0.9)] || 1;
  for (let i = 8; i < Math.min(L.length - 4, 120); i++) if (avg(i, i + 4) > top * 0.72 && avg(i - 8, i) < top * 0.5) return i * step;
  return 0;
}

/**
 * Builds the tape into v.main. Returns { musicIn, style, total } or null when there's no footage.
 * clips: analysed video records; music: analysed audio record or null; opt.target: seconds wanted.
 */
export function buildTape(v, { clips, music, opt, plan, athName }) {
  if (!clips.length) return null;
  const style = (plan.tapeStyle && TAPE_STYLES.find(s => s.id === plan.tapeStyle)) || nextTapeStyle();
  const r = rng((plan.seed || Math.random().toString(36)) + style.id);
  const target = Math.max(8, Math.min(90, opt.target || 30));
  // beat grid on the edit's own clock
  let beats = music?.an?.beats?.length ? music.an.beats : null, musicIn = 0;
  const bpm = music?.an?.bpm || 120, beat = 60 / bpm;
  if (beats) {
    const drop = findDrop(music.an);
    const introLen = beat * style.introBeats;
    musicIn = plan.music_in != null ? +plan.music_in : Math.max(0, drop - introLen);
    beats = beats.map(b => b - musicIn).filter(b => b > 0.05);
  } else beats = Array.from({ length: Math.ceil(target / 0.5) + 8 }, (_, i) => +(0.5 * (i + 1)).toFixed(3));
  if (beat * 2 < 0.45) beats = beats.filter((_, i) => i % 2 === 0); // very fast songs: count half time
  // cut points
  const cuts = [0];
  let bi = Math.max(0, beats.findIndex(b => b >= beat * style.introBeats - 0.05));
  if (bi < 0) bi = 0;
  cuts.push(beats[bi] ?? beat * style.introBeats);
  const burstAt = new Set();
  const nBeats = beats.filter(b => b < target).length;
  for (let k = 0; k < style.bursts; k++) burstAt.add(Math.floor(nBeats * (0.3 + 0.55 * (k + 1) / (style.bursts + 1) + (r() - 0.5) * 0.08)));
  let pat = 0;
  while (true) {
    const cur = cuts[cuts.length - 1]; if (cur >= target - beat * 1.5) break;
    let step;
    if (style.beats === 'build') step = cur < target * 0.35 ? 4 : cur < target * 0.7 ? 2 : 1;
    else step = style.beats[pat++ % style.beats.length];
    if (burstAt.has(bi)) { // a burst: half-beat cuts for two beats
      const a = beats[bi], b = beats[Math.min(beats.length - 1, bi + 2)];
      for (let t = a + (b - a) / 4; t < b - 0.05; t += (b - a) / 4) cuts.push(+t.toFixed(3));
      bi += 2; cuts.push(beats[bi]); burstAt.delete(bi - 2); continue;
    }
    bi += step; if (bi >= beats.length) break;
    cuts.push(beats[bi]);
  }
  // end on a beat with the closing shot lasting about 2 beats
  let end = cuts[cuts.length - 1] + beat * 2;
  if (end > target + beat * 2) end = cuts[cuts.length - 1] + beat;
  const lens = cuts.map((c, i) => +((cuts[i + 1] ?? end) - c).toFixed(3)).filter(x => x > 0.04);
  const n = lens.length;
  // pick moments: best action spread over clips; the slow-motion shots get the very best ones
  const cand = [];
  clips.forEach((rec, ci) => {
    const dur = rec.an?.dur || rec.dur || 0; if (dur < 0.4) return;
    const peaks = rec.an?.peaks?.length ? rec.an.peaks : Array.from({ length: Math.max(1, Math.floor(dur / 1.5)) }, (_, k) => ({ t: 0.6 + k * 1.5, score: 30 }));
    for (const p of peaks) cand.push({ ci, rec, t: p.t, score: p.score + r() * 6 });
  });
  cand.sort((a, b) => b.score - a.score);
  const used = new Map();
  const free = (c, len) => !(used.get(c.ci) || []).some(t => Math.abs(t - c.t) < Math.max(0.8, len));
  const mark = c => { const l = used.get(c.ci) || []; l.push(c.t); used.set(c.ci, l); };
  let lastClip = -1;
  const take = (len, best) => {
    const pool = best ? cand : cand.slice().sort(() => r() - 0.5).sort((a, b) => (b.score > 60) - (a.score > 60));
    let c = pool.find(x => x.ci !== lastClip && free(x, len)) || pool.find(x => free(x, len)) || pool[Math.floor(r() * pool.length)];
    mark(c); lastClip = c.ci; return c;
  };
  // which cuts are slow motion: the longer ones away from bursts, never the very first or last
  const slowIdx = new Set(lens.map((l, i) => [l, i]).filter(([l, i]) => i > 0 && i < n - 1 && l >= beat * 1.9).sort((a, b) => b[0] - a[0]).slice(0, style.slowmo).map(([, i]) => i));
  const grade = style.grade[Math.floor(r() * style.grade.length)];
  const first = { ...take(lens[0], true) };
  let cardDone = !style.card;
  lens.forEach((len, i) => {
    const isLast = i === n - 1;
    const slow = slowIdx.has(i) || i === 0;
    let speed = slow ? 0.5 : 1;
    // the name card lands on the drop
    if (!cardDone && i === 1 && athName) {
      v.main.push({ id: uid(), type: 'card', dur: len, card: { template: 'namecard', data: { name: r() < 0.55 ? athName.split(' ')[0] : athName, sub: plan.kicker || '' } }, trans: { type: 'cut' } });
      cardDone = true; return;
    }
    const c = isLast || i === 0 ? first : take(len * speed, slow);
    const dur = c.rec.an?.dur || c.rec.dur || 0;
    if (dur < len * speed) speed = Math.max(0.35, dur / len); // a short clip plays slower so the cut still lands on the beat
    const src = Math.min(dur, len * speed);
    let a = Math.max(0, Math.min(dur - src, c.t - src * (isLast ? 0.2 : 0.45)));
    if (isLast) a = Math.max(0, Math.min(dur - src, a + src * 0.6));
    const burst = len < beat * 0.75;
    let tr = 'cut';
    if (i === 1 && style.id !== 'clean') tr = 'flash';
    else if (i > 1 && !burst && lens[i - 1] >= beat * 0.9 && r() < style.flash) tr = 'flash';
    v.main.push({
      id: uid(), type: 'video', asset: c.rec.id, in: +a.toFixed(3), out: +(a + src).toFixed(3), speed, volume: music ? 0 : 1,
      fx: { filter: grade, zoom: slow ? 'in' : burst ? 'none' : style.zoom === 'punch' && i % 2 === 0 ? 'punch' : style.zoom === 'in' ? 'in' : 'none' },
      trans: { type: tr, dur: tr === 'flash' ? 0.18 : 0.3 }, speech: false
    });
  });
  return { musicIn: +musicIn.toFixed(3), style, total: end };
}
