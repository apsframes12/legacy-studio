// Game highlight tape: the most polished edit (from Avy's 3 references, Dec 26).
// What they do: a slow, graded opening held over the song's intro, plays that land on the beat, speed ramps
// (normal, slow at the catch or hit, then quick out), short replays of the biggest moments, black-and-white
// sections against color, a headline card with the player's name, the best play saved for last, and a
// school-color end card. Five styles rotate so a repeat only comes after four others.
import { uid } from './store.js';
import { rotate, seeded } from './rotate.js';
import { findDrop } from './tape.js';

export const GAMEHL_STYLES = [
  { id: 'feature', label: 'Cinematic feature', grade: 'cine', beatsPer: 4, ramp: 0.3, replays: 0, bw: false, headline: false, intro: 'slow', end: 'hold' },
  { id: 'broadcast', label: 'Broadcast plays', grade: 'punch', beatsPer: 6, ramp: 0.2, replays: 2, bw: false, headline: false, intro: 'cut', end: 'card' },
  { id: 'mixtape', label: 'Mixtape (black and white sections)', grade: 'punch', beatsPer: 4, ramp: 0.5, replays: 1, bw: true, headline: true, intro: 'bw', end: 'card' },
  { id: 'ramp', label: 'Speed ramps', grade: 'crisp', beatsPer: 6, ramp: 0.9, replays: 1, bw: false, headline: false, intro: 'slow', end: 'hold' },
  { id: 'chapters', label: 'Headline and chapters', grade: 'cine', beatsPer: 4, ramp: 0.5, replays: 1, bw: true, headline: true, intro: 'slow', end: 'card' }
];

export function buildGameHL(v, { clips, music, opt, plan, ath, athName, team }) {
  if (!clips.length) return null;
  const style = (plan.gameStyle && GAMEHL_STYLES.find(s => s.id === plan.gameStyle)) || rotate('gamehl', GAMEHL_STYLES);
  const r = seeded((plan.seed || Math.random().toString(36)) + style.id);
  const target = Math.max(12, Math.min(120, opt.target || 40));
  const bpm = music?.an?.bpm || 120; let beat = 60 / bpm; if (beat < 0.42) beat *= 2;
  let beats, musicIn = 0;
  if (music?.an?.beats?.length) {
    const drop = findDrop(music.an); const introLen = beat * 4;
    musicIn = plan.music_in != null ? +plan.music_in : Math.max(0, drop - introLen);
    beats = music.an.beats.map(b => b - musicIn).filter(b => b > 0.05);
    if (60 / bpm < 0.42) beats = beats.filter((_, i) => i % 2 === 0);
  } else beats = Array.from({ length: Math.ceil(target / beat) + 16 }, (_, i) => +(beat * (i + 1)).toFixed(3));
  const at = t => beats.reduce((best, b) => Math.abs(b - t) < Math.abs(best - t) ? b : best, beats[0]);

  // plays: each clip's best moments, weakest first so the tape builds to the best one
  const plays = [];
  clips.forEach(rec => { const dur = rec.an?.dur || rec.dur || 0; const pk = (rec.an?.peaks || []).slice(0, 3); if (!pk.length) pk.push({ t: dur * 0.55, score: 40 }); for (const p of pk) plays.push({ rec, t: p.t, score: p.score + r() * 5, dur }); });
  const seen = new Map(); const uniq = plays.sort((a, b) => b.score - a.score).filter(p => { const l = seen.get(p.rec.id) || []; if (l.some(t => Math.abs(t - p.t) < 2.5)) return false; l.push(p.t); seen.set(p.rec.id, l); return true; });
  const pick = uniq.slice(0, Math.max(3, Math.round(target / (beat * style.beatsPer)))).sort((a, b) => a.score - b.score);
  const best = pick[pick.length - 1];

  let t = 0; const push = c => { v.main.push(c); t += c.type === 'card' ? c.dur : (c.out - c.in) / (c.speed || 1); };
  const vid = (rec, a, srcLen, speed, extra = {}) => {
    const dur = rec.an?.dur || rec.dur || 0; a = Math.max(0, Math.min(dur - srcLen, a)); srcLen = Math.min(srcLen, dur - a);
    return { id: uid(), type: 'video', asset: rec.id, in: +a.toFixed(3), out: +(a + srcLen).toFixed(3), speed, volume: music ? 0 : 1, fx: { filter: style.grade, zoom: 'none' }, trans: { type: 'cut' }, speech: false, ...extra };
  };
  // opening: held over the intro until the drop
  const firstCut = beats.find(b => b >= beat * 4 - 0.05) || beat * 4;
  const opener = uniq[uniq.length - 1] || best;
  { const c = vid(opener.rec, opener.t - firstCut * 0.25, firstCut * 0.5, 0.5); c.fx = { filter: style.intro === 'bw' ? 'bw' : style.grade, zoom: 'in' }; c.trans = { type: style.intro === 'cut' ? 'cut' : 'dip', dur: 0.5 }; push(c); }
  // headline card on the drop
  if (style.headline && (athName || plan.title)) {
    const len = at(t + beat * 2) - t || beat * 2;
    push({ id: uid(), type: 'card', dur: +len.toFixed(3), card: { template: 'headline', data: { name: athName || plan.title, word: plan.title && plan.title !== athName ? plan.title : '', line: [ath?.position, team?.name || ath?.school?.short_name || ath?.school?.name].filter(Boolean).join(' · ') } }, trans: { type: 'flash', dur: 0.18 } });
  }
  let section = 0;
  for (let i = 0; i < pick.length && t < target - beat * 2; i++) {
    const p = pick[i], isBest = p === best;
    const end = at(t + beat * style.beatsPer * (isBest ? 1.5 : 1)); const len = Math.max(beat * 2, end - t);
    if (style.bw && i % 3 === 0) section++;
    const grade = style.bw && section % 2 === 0 ? 'bw' : style.grade;
    const ramp = isBest || r() < style.ramp;
    const tr = i === 0 && !style.headline ? 'flash' : (style.bw && i % 3 === 0 && i > 0) ? 'flash' : r() < 0.12 ? 'whip' : 'cut';
    if (ramp && len >= beat * 3) {
      // speed ramp: normal into the play, slow at the moment, quick out
      const aOut = Math.max(beat, Math.round(len * 0.33 / beat) * beat), bOut = Math.max(beat, Math.round(len * 0.5 / beat) * beat), cOut = Math.max(0.2, len - aOut - bOut);
      const sB = 0.35, sC = 1.35, srcB = bOut * sB;
      const peakIn = p.t - srcB * 0.45;
      const A = vid(p.rec, peakIn - aOut, aOut, 1, { fx: { filter: grade, zoom: 'none' }, trans: { type: tr, dur: tr === 'flash' ? 0.18 : 0.25 } });
      const B = vid(p.rec, A.out, srcB, sB, { fx: { filter: grade, zoom: 'in' } });
      const C = vid(p.rec, B.out, cOut * sC, sC, { fx: { filter: grade, zoom: 'none' } });
      push(A); push(B); push(C);
    } else {
      const c = vid(p.rec, p.t - len * 0.55, len, 1, { fx: { filter: grade, zoom: style.id === 'broadcast' ? 'in' : 'none' }, trans: { type: tr, dur: tr === 'flash' ? 0.18 : 0.25 } });
      push(c);
    }
    // replay of a big moment: three quick angles of the same play, slowed
    if (style.replays && !isBest && p.score >= 60 && r() < 0.5 && (style.replays--) > 0) {
      for (let k = 0; k < 3; k++) push(vid(p.rec, p.t - 0.35 + k * 0.12, beat * 0.5 * 0.5, 0.5, { fx: { filter: 'bw', zoom: 'none' }, trans: { type: k === 0 ? 'flash' : 'cut', dur: 0.15 } }));
    }
  }
  // ending
  if (style.end === 'card') push({ id: uid(), type: 'card', dur: +(beat * 4).toFixed(3), card: { template: 'endcard', data: { name: athName || '', school: team?.name || ath?.school?.short_name || ath?.school?.name || '', color: team?.c1 || '', color2: team?.c2 || '' } }, trans: { type: 'flash', dur: 0.2 } });
  else { const last = v.main[v.main.length - 1]; if (last?.type === 'video') { const hold = vid(best.rec, best.t, beat * 2 * 0.5, 0.5, { fx: { filter: style.grade, zoom: 'in' }, trans: { type: 'cut' } }); push(hold); } const fin = v.main[v.main.length - 1]; fin.trans = fin.trans || { type: 'cut' }; }
  return { style, musicIn: +musicIn.toFixed(3), total: t, plays: pick.length };
}
