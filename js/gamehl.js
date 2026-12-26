// Game highlight tape: the most polished edit (from Avy's 3 references, Dec 26).
// Reworked after a frame-by-frame study of the three references (a still every 1/4 s, cut times, beat map):
// - Ohio State feature (38 s): all slow motion, mostly the player standing, walking and staring down the camera,
//   1.5 to 2.5 s a shot, one big play, dark teal-and-orange grade, no text, ends on a long hold of the jersey.
// - Notre Dame broadcast (46 s): only 13 shots. Whole plays at real speed (5 to 8 s), then a slow replay of the key
//   moment from the same clip; the team's logo stays in the corner; ends on a play, no end card.
// - Jeremiah Smith mixtape (74 s): opens in color and drains to black and white, slow B&W shots over the intro and a
//   rapid run of newspaper headlines (0.17 s each, cropped in tight), then color on the drop: cuts of about 2 beats,
//   quick bursts, white flashes, moments that freeze into B&W, and it ends on an action shot.
// Five styles rotate so a repeat only comes after four others.
import { uid } from './store.js';
import { rotate, seeded } from './rotate.js';
import { findDrop } from './tape.js';

export const GAMEHL_STYLES = [
  { id: 'feature', label: 'Cinematic feature', grade: 'cine', beatsPer: 3, introBeats: 4, slowAll: true, calm: true, end: 'longhold' },
  { id: 'broadcast', label: 'Broadcast plays and replays', grade: 'crisp', beatsPer: 10, introBeats: 2, replay: true, bug: true, end: 'play' },
  { id: 'mixtape', label: 'Mixtape (B&W intro, headlines, color drop)', grade: 'punch', beatsPer: 2, introBeats: 16, bwIntro: true, headlines: true, bursts: 2, flash: 0.25, freeze: 2, end: 'play' },
  { id: 'ramp', label: 'Speed ramps', grade: 'crisp', beatsPer: 6, introBeats: 4, ramp: 0.5, freeze: 1, end: 'hold' },
  { id: 'chapters', label: 'Headline and end card', grade: 'cine', beatsPer: 4, introBeats: 4, ramp: 0.4, headline: true, freeze: 1, end: 'card' }
];

export function buildGameHL(v, { clips, music, opt, plan, ath, athName, team }) {
  if (!clips.length) return null;
  const style = (plan.gameStyle && GAMEHL_STYLES.find(s => s.id === plan.gameStyle)) || rotate('gamehl', GAMEHL_STYLES);
  const r = seeded((plan.seed || Math.random().toString(36)) + style.id);
  const target = Math.max(12, Math.min(120, opt.target || 40));
  const bpm = music?.an?.bpm || 120; let beat = 60 / bpm; if (beat < 0.42) beat *= 2;
  let beats, musicIn = 0;
  if (music?.an?.beats?.length) {
    const drop = findDrop(music.an);
    musicIn = plan.music_in != null ? +plan.music_in : Math.max(0, drop - beat * style.introBeats);
    beats = music.an.beats.map(b => b - musicIn).filter(b => b > 0.05);
    if (60 / bpm < 0.42) beats = beats.filter((_, i) => i % 2 === 0);
  } else beats = Array.from({ length: Math.ceil(target / beat) + 40 }, (_, i) => +(beat * (i + 1)).toFixed(3));
  const at = t => beats.reduce((best, b) => Math.abs(b - t) < Math.abs(best - t) ? b : best, beats[0]);

  // plays: each clip's best moments, weakest first so the tape builds to the best one
  const plays = [];
  clips.forEach(rec => { const dur = rec.an?.dur || rec.dur || 0; const pk = (rec.an?.peaks || []).slice(0, 3); if (!pk.length) pk.push({ t: dur * 0.55, score: 40 }); for (const p of pk) plays.push({ rec, t: p.t, score: p.score + r() * 5, dur }); });
  const seen = new Map(); const uniq = plays.sort((a, b) => b.score - a.score).filter(p => { const l = seen.get(p.rec.id) || []; if (l.some(t => Math.abs(t - p.t) < 2.5)) return false; l.push(p.t); seen.set(p.rec.id, l); return true; });
  // calm footage (standing, walking, staring down the camera): the feature style is built mostly from it
  const calmness = rec => { const m = rec.an?.motion || []; return m.length ? 100 - m.reduce((a, b) => a + b, 0) / m.length : 50; };
  const calmShots = clips.map(rec => ({ rec, t: Math.min((rec.an?.dur || rec.dur || 2) * 0.5, 1.5), score: calmness(rec), dur: rec.an?.dur || rec.dur || 0 })).sort((a, b) => b.score - a.score);
  const per = beat * style.beatsPer;
  const need = Math.max(3, Math.round(target / per * (style.bursts ? 0.75 : 1)));
  let pick = uniq.slice(0, need).sort((a, b) => a.score - b.score);
  if (pick.length < need) { // not enough separate big moments: fill with other stretches of the clips, before the best play
    const extra = [];
    clips.forEach(rec => { const dur = rec.an?.dur || rec.dur || 0; for (let x = 0.8; x < dur - 0.6; x += 1.6) if (!uniq.some(u => u.rec === rec && Math.abs(u.t - x) < 1.2)) extra.push({ rec, t: x, score: 20 + r() * 10, dur }); });
    extra.sort(() => r() - 0.5);
    const bestP = pick.pop(); pick = [...pick, ...extra.slice(0, need - pick.length - 1), bestP];
  }
  if (style.calm) { // mostly calm portraits with the best play near the end
    const n = Math.max(4, Math.round(target / per)); const best = uniq[0];
    const calm = []; for (let k = 0; calm.length < n - 1 && k < n * 3; k++) { const c = calmShots[k % calmShots.length]; calm.push({ ...c, t: Math.min(c.dur - 0.5, c.t + Math.floor(k / calmShots.length) * 2.2) }); }
    pick = [...calm.slice(0, n - 2), best, calm[n - 2] || calm[0]].filter(Boolean);
  }
  const best = style.calm ? uniq[0] : pick[pick.length - 1];

  let t = 0; const push = c => { v.main.push(c); t += c.type === 'card' ? c.dur : (c.out - c.in) / (c.speed || 1); };
  const vid = (rec, a, srcLen, speed, extra = {}) => {
    const dur = rec.an?.dur || rec.dur || 0; a = Math.max(0, Math.min(dur - srcLen, a)); srcLen = Math.max(0.05, Math.min(srcLen, dur - a));
    return { id: uid(), type: 'video', asset: rec.id, in: +a.toFixed(3), out: +(a + srcLen).toFixed(3), speed, volume: music ? 0 : 1, fx: { filter: style.grade, zoom: 'none' }, trans: { type: 'cut' }, speech: false, ...extra };
  };
  // opening, held over the song's intro until the drop
  const introEnd = beats.find(b => b >= beat * style.introBeats - 0.05) || beat * style.introBeats;
  if (style.bwIntro) {
    // color drains to B&W on the first shot, slow B&W shots, then a rapid run of headlines into the drop
    const hl = style.headlines && (athName || plan.title) ? 8 : 0, hlLen = hl * 0.17;
    const slowPart = Math.max(beat * 4, introEnd - hlLen); const nSlow = Math.max(2, Math.round(slowPart / (beat * 4)));
    for (let k = 0; k < nSlow; k++) {
      const c = calmShots[k % calmShots.length] || uniq[k % uniq.length]; const len = (k === nSlow - 1 ? slowPart - t : slowPart / nSlow);
      push(vid(c.rec, c.t - len * 0.25, len * 0.5, 0.5, { fx: { filter: style.grade, zoom: 'in', ...(k === 0 ? { bwRamp: 'out' } : { bw: 1 }) }, trans: { type: k === 0 ? 'cut' : 'fade', dur: 0.4 } }));
    }
    const last = (athName || '').split(' ').slice(-1)[0], school = team?.name || ath?.school?.short_name || ath?.school?.name || '';
    const words = [last, athName, plan.title && plan.title !== athName ? plan.title : '', school, ath?.position || '', last].filter(Boolean);
    const faces = ['serif', 'anton', 'italic', 'sans'];
    for (let k = 0; k < hl; k++) push({ id: uid(), type: 'card', dur: 0.17, card: { template: 'headline', data: { name: athName || plan.title, word: words[k % words.length], line: '', face: faces[Math.floor(r() * faces.length)], zoom: (1.5 + r() * 0.8).toFixed(2), ox: ((r() - 0.5) * 0.5).toFixed(2) } }, trans: { type: 'cut' } });
  } else {
    const opener = style.calm ? calmShots[0] : uniq[uniq.length - 1] || best;
    const c = vid(opener.rec, opener.t - introEnd * 0.25, introEnd * 0.5, 0.5); c.fx = { filter: style.grade, zoom: 'in' }; c.trans = { type: style.introBeats <= 2 ? 'cut' : 'dip', dur: 0.5 }; push(c);
  }
  // headline card on the drop
  if (style.headline && (athName || plan.title)) {
    const len = at(t + beat * 2) - t || beat * 2;
    push({ id: uid(), type: 'card', dur: +len.toFixed(3), card: { template: 'headline', data: { name: athName || plan.title, word: plan.title && plan.title !== athName ? plan.title : '', line: [ath?.position, team?.name || ath?.school?.short_name || ath?.school?.name].filter(Boolean).join(' · ') } }, trans: { type: 'flash', dur: 0.12 } });
  }
  let bursts = style.bursts || 0, freezes = style.freeze || 0, firstPlay = true;
  for (let i = 0; i < pick.length && t < target - beat * 2; i++) {
    const p = pick[i], isBest = p === best;
    const vary = style.slowAll ? [1, 1.34, 1, 1.67, 1.34][i % 5] : 1; // the feature reference holds 1.5 to 2.5 s, not one fixed length
    const len = Math.max(beat * (style.beatsPer >= 4 ? 2 : 1), at(t + per * vary * (isBest ? 1.5 : 1)) - t);
    let tr = firstPlay && style.bwIntro ? 'flash' : i > 0 && r() < (style.flash || 0) ? 'flash' : 'cut';
    firstPlay = false;
    const fxBase = { filter: style.grade, zoom: 'none' };
    if (style.slowAll) {
      push(vid(p.rec, p.t - len * 0.25, len * 0.5, 0.5, { fx: { ...fxBase, zoom: r() < 0.5 ? 'in' : 'none' }, trans: { type: i === 0 ? 'cut' : 'cut' } }));
    } else if (style.replay) {
      // the whole play at real speed, then the key moment again, slowed, from the same clip
      const playLen = Math.min(len, Math.max(beat * 6, p.dur - 0.2));
      push(vid(p.rec, p.t - playLen * 0.6, playLen, 1, { fx: fxBase, trans: { type: 'cut' } }));
      if (p.score >= 45 || isBest) { const rl = beat * (isBest ? 8 : 5); push(vid(p.rec, p.t - rl * 0.4 * 0.4, rl * 0.4, 0.4, { fx: { ...fxBase, zoom: 'in' }, trans: { type: 'cut' } })); }
    } else if ((isBest || r() < (style.ramp || 0)) && len >= beat * 3) {
      // speed ramp: normal into the play, slow at the moment, quick out
      const aOut = Math.max(beat, Math.round(len * 0.33 / beat) * beat), bOut = Math.max(beat, Math.round(len * 0.5 / beat) * beat), cOut = Math.max(0.2, len - aOut - bOut);
      const sB = 0.35, sC = 1.35, srcB = bOut * sB, peakIn = p.t - srcB * 0.45;
      const A = vid(p.rec, peakIn - aOut, aOut, 1, { fx: fxBase, trans: { type: tr, dur: 0.12 } });
      const B = vid(p.rec, A.out, srcB, sB, { fx: { ...fxBase, zoom: 'in' } });
      const C = vid(p.rec, B.out, cOut * sC, sC, { fx: fxBase });
      push(A); push(B); push(C);
    } else {
      // a moment that freezes into black and white (slow, then drains), or a plain beat-length cut
      const freeze = freezes > 0 && p.score >= 50 && r() < 0.6;
      if (freeze) { freezes--; push(vid(p.rec, p.t - len * 0.3 * 0.35, len * 0.35, 0.35, { fx: { ...fxBase, bwRamp: 'late' }, trans: { type: tr, dur: 0.12 } })); }
      else push(vid(p.rec, p.t - len * 0.55, len, 1, { fx: fxBase, trans: { type: tr, dur: 0.12 } }));
    }
    // a burst of very quick cuts, like the mixtape reference
    if (bursts > 0 && i >= Math.round(pick.length * (0.25 + 0.4 * ((style.bursts || 0) - bursts)))) {
      bursts--;
      for (let k = 0; k < 5; k++) { const q = uniq[Math.floor(r() * uniq.length)]; push(vid(q.rec, q.t - 0.1 + r() * 0.3, 0.17, 1, { fx: fxBase, trans: { type: 'cut' } })); }
    }
  }
  // ending
  if (style.end === 'card') push({ id: uid(), type: 'card', dur: +(beat * 4).toFixed(3), card: { template: 'endcard', data: { name: athName || '', school: team?.name || ath?.school?.short_name || ath?.school?.name || '', color: team?.c1 || '', color2: team?.c2 || '' } }, trans: { type: 'flash', dur: 0.2 } });
  else if (style.end === 'hold' || style.end === 'longhold') { const n = style.end === 'longhold' ? 6 : 3; const c = style.calm ? calmShots[1] || calmShots[0] : best; push(vid(c.rec, c.t, beat * n * 0.5, 0.5, { fx: { filter: style.grade, zoom: 'in' }, trans: { type: 'cut' } })); }
  // 'play': it simply ends on the last play, like two of the references
  // the team's logo in the corner, like broadcast footage
  if (style.bug && (team?.name || ath?.school?.short_name)) v.text.push({ id: uid(), text: (ath?.school?.short_name || team?.name || '').toUpperCase(), start: 0, dur: +t.toFixed(2), anim: 'none', y: 0.06, x: 0.84, size: 0.028, font: 'oswald', color: '#ffffff' });
  return { style, musicIn: +musicIn.toFixed(3), total: t, plays: pick.length };
}
