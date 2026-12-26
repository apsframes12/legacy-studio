// Workout tape: the hype / cinematic training edit cut to music.
// Rebuilt Dec 26 from a frame-by-frame study of Avy's 4 reference tapes (a still every 1/4 s, cut times, beat map):
// - Almost every shot is slow motion; only the very fast bursts play at normal speed. No captions, no stat text.
// - The opening shot is held over the song's quiet intro and the first cut lands right on the drop
//   (ref 1 held 3.1 s, ref 2 1.7 s). Ref 4 instead holds a close-up, then stutters half-beat cuts into the drop.
// - After the drop most shots run about 2 beats (0.7 to 1 s at 125 to 145 BPM), with one burst of 0.2 to 0.4 s cuts
//   in the middle, then a long held slow-mo rep (about 3 s) right after the burst.
// - Calm close-ups of the player's face are dropped in between drills (ref 2 holds 3 of them for 1.5 to 2 s).
// - White flashes only in one tape (ref 3), which flashes on most cuts and ends on a small name card, white background.
// - Endings slow down: ref 1 ends on two long holds (3.2 s and 2.4 s).
// Five styles built from those patterns rotate so a team never posts the same edit twice in a row (no repeat within 4).
import { uid } from './store.js';

export const TAPE_STYLES = [
  // intro: beats held before the drop; body: beat lengths cycled after the drop; burst: half-beat burst in the middle;
  // calm: face close-ups held in the middle; flash: share of cuts with a white flash; card: name card near the end
  { id: 'clean', label: 'Clean cinematic', intro: 'hold', introBeats: 6, body: [2, 2, 2, 1, 2, 3], burst: true, holdAfterBurst: 6, calm: 1, flash: 0, ending: 'long', grade: ['turf', 'crisp'] },
  { id: 'portrait', label: 'Drills and close-ups', intro: 'hold', introBeats: 4, body: [2, 1, 2, 2, 3, 2], burst: false, calm: 3, flash: 0.08, ending: 'bookend', grade: ['crisp', 'warmpop'] },
  { id: 'flash', label: 'White flash cuts', intro: 'hold', introBeats: 2, body: [1, 2, 1, 2, 2, 1], burst: true, calm: 1, flash: 0.55, ending: 'card', grade: ['turf', 'crisp'] },
  { id: 'stutter', label: 'Stutter into the drop', intro: 'stutter', introBeats: 8, body: [3, 4, 2, 6, 3, 4], burst: false, calm: 1, flash: 0, ending: 'long', grade: ['warmpop', 'turf'] },
  { id: 'build', label: 'Slow build', intro: 'hold', introBeats: 4, body: 'build', burst: true, holdAfterBurst: 4, calm: 1, flash: 0.1, ending: 'bookend', grade: ['crisp', 'turf'] }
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
  let bpm = music?.an?.bpm || 120; let beat = 60 / bpm;
  if (beat < 0.4) beat *= 2; // very fast songs: count in half time so 2-beat cuts stay near a second
  // beat grid on the edit's own clock, shifted so the drop lands where the intro ends
  let beats, musicIn = 0;
  if (music?.an?.beats?.length) {
    const drop = findDrop(music.an);
    musicIn = plan.music_in != null ? +plan.music_in : Math.max(0, drop - beat * style.introBeats);
    beats = music.an.beats.map(b => b - musicIn).filter(b => b > 0.02);
    if (60 / bpm < 0.4) beats = beats.filter((_, i) => i % 2 === 0);
  } else beats = Array.from({ length: Math.ceil(target / beat) + 12 }, (_, i) => +(beat * (i + 1)).toFixed(3));
  const at = i => beats[i] ?? (beats[beats.length - 1] + (i - beats.length + 1) * beat);
  // 1. the shot list in beats: [{ b: length in beats, kind }]
  const shots = [];
  if (style.intro === 'stutter') {
    shots.push({ b: 3, kind: 'calm', slow: true });
    for (let k = 0; k < (style.introBeats - 3) * 2; k++) shots.push({ b: 0.5, kind: 'burst' });
  } else shots.push({ b: style.introBeats, kind: 'open', slow: true });
  const totalBeats = target / beat;
  const used = () => shots.reduce((s, x) => s + x.b, 0);
  const endBeats = style.ending === 'long' ? 11 : style.ending === 'card' ? 5 : 3;
  let burstDone = !style.burst, calmLeft = style.calm, pat = 0;
  while (used() < totalBeats - endBeats) {
    const prog = used() / totalBeats;
    if (!burstDone && prog > 0.4) {
      for (let k = 0; k < 8; k++) shots.push({ b: 0.5, kind: 'burst' });
      if (style.holdAfterBurst) shots.push({ b: style.holdAfterBurst, kind: 'best', slow: true });
      burstDone = true; continue;
    }
    if (calmLeft > 0 && prog > 0.3 + (style.calm - calmLeft) * 0.06 && r() < 0.5) { shots.push({ b: style.calm > 1 ? 3 : 2, kind: 'calm', slow: true }); calmLeft--; continue; }
    const b = style.body === 'build' ? (prog < 0.35 ? 4 : prog < 0.7 ? 2 : 1) : style.body[pat++ % style.body.length];
    shots.push({ b, kind: 'act', slow: true });
  }
  if (style.ending === 'long') shots.push({ b: 6, kind: 'best', slow: true }, { b: 5, kind: 'last', slow: true });
  else if (style.ending === 'card') shots.push(...(athName ? [{ b: 3, kind: 'card' }] : []), { b: 2, kind: 'last', slow: true });
  else shots.push({ b: 3, kind: 'last', slow: true });
  // 2. beat positions to times (bursts sit on half beats)
  let pos = 0; const times = [0];
  for (const sh of shots) {
    pos += sh.b;
    const i = Math.floor(pos) - 1, frac = pos - Math.floor(pos);
    const t = pos < 1 ? at(0) * pos : frac ? at(i) + (at(i + 1) - at(i)) * frac : at(i);
    times.push(+t.toFixed(3));
  }
  const end = times[times.length - 1];
  // 3. footage: action peaks for drills, the calmest stretches for face close-ups
  const cand = [], calm = [];
  clips.forEach((rec, ci) => {
    const dur = rec.an?.dur || rec.dur || 0; if (dur < 0.4) return;
    const peaks = rec.an?.peaks?.length ? rec.an.peaks : Array.from({ length: Math.max(1, Math.floor(dur / 1.5)) }, (_, k) => ({ t: 0.6 + k * 1.5, score: 30 }));
    for (const p of peaks) cand.push({ ci, rec, t: p.t, score: p.score + r() * 6 });
    const m = rec.an?.motion || []; const avg = m.length ? m.reduce((a, b) => a + b, 0) / m.length : 50;
    calm.push({ ci, rec, t: Math.min(dur * 0.5, 1.2), score: 100 - avg });
  });
  cand.sort((a, b) => b.score - a.score); calm.sort((a, b) => b.score - a.score);
  const usedT = new Map();
  const free = (c, len) => !(usedT.get(c.ci) || []).some(t => Math.abs(t - c.t) < Math.max(0.8, len));
  const mark = c => { const l = usedT.get(c.ci) || []; l.push(c.t); usedT.set(c.ci, l); };
  let lastClip = -1;
  const take = (len, kind) => {
    let pool = kind === 'calm' ? calm : kind === 'best' || kind === 'open' ? cand : cand.slice().sort(() => r() - 0.5);
    if (kind === 'calm' && (!calm.length || calm[0].score < 35)) pool = cand; // no calm footage: use a drill
    let c = pool.find(x => x.ci !== lastClip && free(x, len)) || pool.find(x => free(x, len)) || pool[Math.floor(r() * pool.length)];
    mark(c); lastClip = c.ci; return c;
  };
  const grade = style.grade[Math.floor(r() * style.grade.length)];
  let first = null;
  shots.forEach((sh, i) => {
    const len = +(times[i + 1] - times[i]).toFixed(3); if (len < 0.04) return;
    if (sh.kind === 'card') {
      v.main.push({ id: uid(), type: 'card', dur: len, card: { template: 'namecard', data: { name: athName.split(' ')[0], sub: plan.kicker || '' } }, trans: { type: 'cut' } });
      return;
    }
    let speed = sh.slow ? 0.5 : 1;
    const c = sh.kind === 'last' && first && style.ending !== 'long' ? first : take(len * speed, sh.kind);
    if (!first) first = c;
    const dur = c.rec.an?.dur || c.rec.dur || 0;
    if (dur < len * speed) speed = Math.max(0.3, dur / len); // a short clip plays slower so the cut still lands on the beat
    const src = Math.min(dur, len * speed);
    let a = Math.max(0, Math.min(dur - src, c.t - src * (sh.kind === 'burst' ? 0.5 : 0.4)));
    if (sh.kind === 'last' && c === first) a = Math.max(0, Math.min(dur - src, a + src * 0.6));
    const prevBurst = shots[i - 1]?.kind === 'burst';
    const tr = i > 0 && sh.kind !== 'burst' && !prevBurst && r() < style.flash ? 'flash' : 'cut';
    v.main.push({
      id: uid(), type: 'video', asset: c.rec.id, in: +a.toFixed(3), out: +(a + src).toFixed(3), speed, volume: music ? 0 : 1,
      fx: { filter: grade, zoom: sh.kind === 'calm' || sh.kind === 'open' ? 'in' : 'none' },
      trans: { type: tr, dur: 0.1 }, speech: false
    });
  });
  return { musicIn: +musicIn.toFixed(3), style, total: end };
}
