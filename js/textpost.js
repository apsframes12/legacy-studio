// Caption post: real training clips with a line of on-screen text the whole way through, plus a song
// (from Avy's 3 references, Dec 26). Longer takes, few cuts, phone-native text: outline, white box,
// school-color box with the video framed over a blurred fill, black box, or a small tag above a line.
// The text can change per drill: lines split with "|" or new lines go to the clips in order.
import { uid } from './store.js';
import { rotate, seeded } from './rotate.js';

export const TEXTPOST_STYLES = [
  { id: 'outline', label: 'White outline text', look: 'outline', y: 0.74, fit: 'cover', take: [3.5, 5.5], grade: 'none' },
  { id: 'whitebox', label: 'White box', look: 'whitebox', y: 0.6, fit: 'cover', take: [3, 4.5], grade: 'crisp' },
  { id: 'brandbox', label: 'School-color box over a blurred frame', look: 'brandbox', y: 0.72, fit: 'blur', take: [2.5, 4], grade: 'punch' },
  { id: 'blackbox', label: 'Black box', look: 'blackbox', y: 0.8, fit: 'cover', take: [3, 5], grade: 'crisp' },
  { id: 'tag', label: 'Tag and headline', look: 'tag', y: 0.2, fit: 'cover', take: [2.5, 4], grade: 'turf' }
];

export function buildTextPost(v, { clips, music, opt, plan, ath, athName, accent }) {
  if (!clips.length) return null;
  const style = (plan.textStyle && TEXTPOST_STYLES.find(s => s.id === plan.textStyle)) || rotate('textpost', TEXTPOST_STYLES);
  const r = seeded((plan.seed || Math.random().toString(36)) + style.id);
  const target = Math.max(8, Math.min(90, opt.target || 25));
  // the words: what they typed in quotes, or what the AI wrote, or a plain line about the player
  const raw = plan.hook || plan.title || plan.caption_text || '';
  const lines = String(raw).split(/\s*\|\s*|\n+/).map(x => x.trim()).filter(Boolean);
  if (!lines.length) lines.push(athName ? `${athName} putting in the work` : 'Putting in the work');
  // takes: each clip's best window, in the order they were added, until the target length
  const segs = []; let total = 0, guard = 0;
  while (total < target && guard++ < 60) {
    for (const rec of clips) {
      if (total >= target) break;
      const dur = rec.an?.dur || rec.dur || 0; if (dur < 0.5) continue;
      const len = Math.min(dur, style.take[0] + r() * (style.take[1] - style.take[0]));
      const used = segs.filter(s => s.rec === rec);
      const peak = (rec.an?.peaks || [])[used.length] || { t: dur * (0.3 + 0.4 * r()) };
      let a = Math.max(0, Math.min(dur - len, peak.t - len * 0.4));
      if (used.some(s => Math.abs(s.in - a) < len * 0.8)) { if (used.length > 2) continue; a = Math.max(0, Math.min(dur - len, a + len)); }
      segs.push({ rec, in: +a.toFixed(3), out: +(a + len).toFixed(3) }); total += len;
    }
    if (segs.length >= clips.length * 3) break;
  }
  const quiet = !!music;
  segs.forEach(sg => v.main.push({
    id: uid(), type: 'video', asset: sg.rec.id, in: sg.in, out: sg.out, speed: 1, volume: quiet ? 0 : 1,
    fx: { filter: style.grade, zoom: 'none', fit: style.fit }, trans: { type: 'cut' }, speech: false
  }));
  // text: one line the whole way, or one line per group of clips
  let t = 0; const per = Math.ceil(v.main.length / lines.length);
  for (let i = 0; i < lines.length; i++) {
    const group = v.main.slice(i * per, (i + 1) * per); if (!group.length) break;
    const dur = group.reduce((s, c) => s + Math.max(0.05, (c.out - c.in) / (c.speed || 1)), 0);
    v.text.push({ id: uid(), template: 'hook', data: { text: lines[i], look: style.look, y: String(style.y), kicker: style.look === 'tag' ? (plan.kicker || (ath?.position ? ath.position : 'Legacy')) : '', color: accent }, start: +t.toFixed(2), dur: +dur.toFixed(2) });
    t += dur;
  }
  return { style, lines: lines.length };
}
