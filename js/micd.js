// Mic'd up: the player's own sound carries the edit (from Avy's 2 references, Dec 26).
// Two modes: "talk" keeps what the player says (cut around the talking, short action shots between lines),
// "effort" has no talking, just the breathing, footwork and grunts of the reps, cut on the loudest moments.
// Captions only when someone asks for them. A song, if added, sits low underneath.
import { uid } from './store.js';
import { rotate, seeded } from './rotate.js';

export const MICD_STYLES = [
  { id: 'doc', label: 'Documentary', grade: 'crisp', insert: [1.6, 2.4], zoom: 'none', trans: 'cut', slowmo: 0 },
  { id: 'film', label: 'Film', grade: 'film', insert: [1.8, 2.8], zoom: 'in', trans: 'cut', slowmo: 2, dipEnds: true },
  { id: 'quick', label: 'Quick cuts', grade: 'turf', insert: [0.8, 1.3], zoom: 'punch', trans: 'cut', slowmo: 0, bursts: 2 },
  { id: 'bookend', label: 'Bookend', grade: 'turf', insert: [1.3, 2.0], zoom: 'in', trans: 'cut', slowmo: 1, bookend: true },
  { id: 'warm', label: 'Warm', grade: 'warmpop', insert: [1.4, 2.2], zoom: 'in', trans: 'cut', slowmo: 1, fadeIn: true }
];

function speechRuns(rec, pad = 0.2, join = 0.6) {
  const out = [];
  for (const [a, b] of rec.an?.speech || []) { const s = [Math.max(0, a - pad), b + pad]; const l = out[out.length - 1]; if (l && s[0] - l[1] < join) l[1] = s[1]; else out.push(s); }
  return out.map(([a, b]) => [a, Math.min(b, rec.an?.dur || rec.dur || b)]).filter(([a, b]) => b - a > 0.4);
}
// loudest moments of a clip's own sound (effort), every 0.25 s
function loudMoments(rec) {
  const L = rec.an?.loud || [], step = 0.25; if (!L.length) return (rec.an?.peaks || []).map(p => ({ t: p.t, score: p.score }));
  const sorted = [...L].sort((a, b) => a - b), th = sorted[Math.floor(sorted.length * 0.7)] || 0;
  const out = [];
  for (let i = 1; i < L.length - 1; i++) if (L[i] >= th && L[i] >= L[i - 1] && L[i] >= L[i + 1]) out.push({ t: i * step, score: L[i] });
  const motion = rec.an?.peaks || [];
  for (const m of out) { const near = motion.find(p => Math.abs(p.t - m.t) < 0.75); if (near) m.score += near.score * 0.5; }
  return out.sort((a, b) => b.score - a.score);
}

export function buildMicd(v, { clips, music, opt, plan }) {
  if (!clips.length) return null;
  const style = (plan.micdStyle && MICD_STYLES.find(s => s.id === plan.micdStyle)) || rotate('micd', MICD_STYLES);
  const r = seeded((plan.seed || Math.random().toString(36)) + style.id);
  const talkClips = clips.filter(c => speechRuns(c).length && (c.an?.talk || 0) > 0.08);
  const mode = plan.micdMode || (talkClips.length ? 'talk' : 'effort');
  const target = Math.max(10, Math.min(90, opt.target || 35));
  const segs = [];
  const insertLen = () => style.insert[0] + r() * (style.insert[1] - style.insert[0]);
  const usedAt = new Map(); const free = (rec, t, len) => !(usedAt.get(rec.id) || []).some(x => Math.abs(x - t) < len); const mark = (rec, t) => { const l = usedAt.get(rec.id) || []; l.push(t); usedAt.set(rec.id, l); };
  const actionPool = [];
  for (const rec of clips) for (const m of loudMoments(rec)) actionPool.push({ rec, ...m });
  actionPool.sort((a, b) => b.score - a.score);
  let ai = 0;
  const nextAction = (len, notRec) => {
    for (let k = 0; k < actionPool.length; k++) { const c = actionPool[(ai + k) % actionPool.length]; if (c.rec.id !== notRec && free(c.rec, c.t, len)) { ai = (ai + k + 1) % actionPool.length; mark(c.rec, c.t); return c; } }
    return actionPool.length ? actionPool[(ai++) % actionPool.length] : null;
  };
  const cut = (rec, t, len, extra = {}) => { const dur = rec.an?.dur || rec.dur || 0; const a = Math.max(0, Math.min(dur - len, t - len * 0.4)); return { rec, in: +a.toFixed(3), out: +Math.min(dur, a + len).toFixed(3), ...extra }; };

  if (mode === 'talk') {
    // every line the player says, in order, with a short action shot between lines
    let total = 0, lines = 0;
    for (const rec of clips) {
      for (const [a, b] of speechRuns(rec)) {
        segs.push({ rec, in: +a.toFixed(3), out: +b.toFixed(3), speech: true }); total += b - a; lines++;
        if (lines % (r() < 0.5 ? 1 : 2) === 0) { const len = insertLen(); const c = nextAction(len, rec.id); if (c) { segs.push(cut(c.rec, c.t, len)); total += len; } }
        if (total > 75) break;
      }
      if (total > 75) break;
    }
  } else {
    // effort: the loudest reps, natural sound
    let total = 0, n = 0, bursts = style.bursts || 0;
    while (total < target && n < 80) {
      n++;
      if (bursts && n > 4 && n % 7 === 0) { // a burst of very quick cuts
        bursts--; for (let k = 0; k < 4; k++) { const c = nextAction(0.35); if (c) { segs.push(cut(c.rec, c.t, 0.35)); total += 0.35; } }
        continue;
      }
      const len = insertLen(); const c = nextAction(len); if (!c) break;
      segs.push(cut(c.rec, c.t, len)); total += len;
    }
  }
  if (!segs.length) return null;
  // bookend: open and close on the calmest shot (often a portrait of the player)
  if (style.bookend) {
    const calm = clips.map(rec => ({ rec, m: (rec.an?.motion || [50]).slice(0, 12).reduce((s, x) => s + x, 0) / Math.max(1, Math.min(12, (rec.an?.motion || [1]).length)) })).sort((a, b) => a.m - b.m)[0].rec;
    const d = calm.an?.dur || calm.dur || 2;
    segs.unshift({ rec: calm, in: 0, out: +Math.min(d, 1.8).toFixed(3) });
    segs.push({ rec: calm, in: +Math.max(0, d - 1.8).toFixed(3), out: +d.toFixed(3), last: true });
  }
  // slow motion on a couple of action shots (never on talking)
  const actionIdx = segs.map((s, i) => [s, i]).filter(([s]) => !s.speech && !s.last && s.out - s.in > 1.2).map(([, i]) => i);
  for (let k = 0; k < style.slowmo && actionIdx.length; k++) { const i = actionIdx.splice(Math.floor(r() * actionIdx.length), 1)[0]; segs[i].speed = 0.5; segs[i].out = +(segs[i].in + (segs[i].out - segs[i].in) * 0.55).toFixed(3); }
  segs.forEach((sg, i) => {
    let tr = style.trans;
    if (style.dipEnds && (i === 0 || i === segs.length - 1)) tr = 'dip';
    if (style.fadeIn && i === 0) tr = 'dip';
    v.main.push({
      id: uid(), type: 'video', asset: sg.rec.id, in: sg.in, out: sg.out, speed: sg.speed || 1, volume: 1,
      fx: { filter: style.grade, zoom: sg.speed < 1 ? 'in' : sg.speech ? (style.zoom === 'punch' ? 'none' : style.zoom) : style.zoom === 'punch' ? 'punch' : 'none' },
      trans: { type: i === 0 && !style.fadeIn && !style.dipEnds ? 'cut' : tr, dur: tr === 'dip' ? 0.5 : 0.3 }, speech: !!sg.speech
    });
  });
  return { style, mode, musicVolume: music ? (mode === 'talk' ? 0.14 : 0.22) : 0 };
}
