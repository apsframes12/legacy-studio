// The editor brain. It turns a plan (from the AI model, or from the built-in reader when no AI key is set up)
// into a real edit: which moments to use, where to cut, transitions, looks, text, captions and music.
import { uid, state, athleteFields, athleteName } from './store.js';
import { TPL, defaults } from './templates.js';
import { buildTape } from './tape.js';
import { matchStyle } from './styles.js';
import { buildMicd } from './micd.js';
import { buildTextPost } from './textpost.js';
import { buildGameHL } from './gamehl.js';
import { findSchool } from './letter.js';
import { layout, totalDur, clipDur, FILTERS, TRANSITIONS } from './timeline.js';

/* ---------- recipes: how each kind of sports edit is usually made ---------- */
export const RECIPES = {
  gamehl: { noun: 'game highlight tape', label: 'Game highlight tape', target: 40, pace: 'beat', beatsPerCut: 4, trans: ['cut'], filter: 'cine', zoom: 'none', slowmo: true, captions: 'none', music: 1, intro: null, outro: null, shake: false },
  textpost: { noun: 'caption post', label: 'Clips with on-screen text', target: 25, pace: 'medium', trans: ['cut'], filter: 'none', zoom: 'none', slowmo: false, captions: 'none', music: 0.9, intro: null, outro: null, shake: false },
  micd: { noun: "mic'd up video", label: "Mic'd up", target: 35, pace: 'speech', trans: ['cut'], filter: 'crisp', zoom: 'none', slowmo: true, captions: 'none', music: 0.15, intro: null, outro: null, shake: false },
  tape: { noun: 'workout tape', label: 'Workout tape (hype / cinematic)', target: 30, pace: 'beat', beatsPerCut: 2, trans: ['cut'], filter: 'turf', zoom: 'in', slowmo: true, captions: 'none', music: 1, intro: null, outro: null, shake: false },
  workout: { noun: 'workout edit', label: 'Workout / training', target: 30, pace: 'beat', beatsPerCut: 2, trans: ['cut', 'cut', 'cut', 'flash', 'cut', 'cut', 'zoom', 'cut'], filter: 'punch', zoom: 'punch', slowmo: true, captions: 'none', music: 0.9, intro: 'title', outro: null, shake: false },
  highlight: { noun: 'highlight reel', label: 'Highlight reel', target: 35, pace: 'medium', beatsPerCut: 4, trans: ['cut', 'whip', 'cut', 'flash', 'cut', 'zoom'], filter: 'punch', zoom: 'none', slowmo: true, captions: 'none', music: 0.85, intro: 'commit', outro: 'contact', statPops: true },
  hype: { noun: 'hype edit', label: 'Hype edit', target: 20, pace: 'beat', beatsPerCut: 1, trans: ['cut', 'glitch', 'cut', 'flash', 'cut', 'zoom', 'cut', 'spin'], filter: 'night', zoom: 'punch', slowmo: true, captions: 'pop', music: 1, intro: 'title', outro: null, shake: true, statPops: true },
  interview: { noun: 'interview clip', label: 'Interview / talking', target: 0, pace: 'speech', trans: ['cut'], filter: 'none', zoom: 'none', slowmo: false, captions: 'clean', music: 0.15, intro: null, outro: null, lower: true, removeSilence: true },
  recap: { noun: 'recap video', label: 'Long form recap', target: 0, pace: 'slow', beatsPerCut: 8, trans: ['fade', 'cut', 'cut', 'dip'], filter: 'none', zoom: 'in', slowmo: false, captions: 'clean', music: 0.35, intro: 'title', outro: 'contact', chapters: true },
  cinematic: { noun: 'cinematic edit', label: 'Cinematic', target: 30, pace: 'slow', beatsPerCut: 4, trans: ['fade', 'dip', 'fade', 'cut'], filter: 'film', zoom: 'in', slowmo: true, captions: 'serif', music: 0.8, intro: 'title', outro: null },
  commit: { noun: 'commitment video', label: 'Commitment video', target: 25, pace: 'medium', beatsPerCut: 4, trans: ['cut', 'flash', 'whip', 'cut'], filter: 'gold', zoom: 'punch', slowmo: true, captions: 'none', music: 0.9, intro: 'title', outro: 'commit', statPops: false },
  gameday: { noun: 'gameday promo', label: 'Gameday promo', target: 15, pace: 'beat', beatsPerCut: 2, trans: ['cut', 'flash', 'cut', 'glitch'], filter: 'night', zoom: 'punch', slowmo: false, captions: 'none', music: 1, intro: null, outro: 'gameday' }
};

/* ---------- reading a request without an AI model ---------- */
const COLORS = { red: '#ff3b30', orange: '#ff7a1a', yellow: '#ffd60a', gold: '#f2c14e', green: '#30d158', lime: '#c8ff3d', teal: '#00e0b8', blue: '#3d8bff', navy: '#1d3fbb', purple: '#b26bff', pink: '#ff3d7f', white: '#ffffff', maroon: '#8b1d2c', crimson: '#c8102e' };
const has = (s, re) => re.test(s);
const readCap = s => /\bpop|word by word|tiktok style\b/.test(s) ? 'pop' : /\bkaraoke|highlight(ed)? words?\b/.test(s) ? 'karaoke' : /\bbold|yellow|mrbeast\b/.test(s) ? 'bold' : /\bbox/.test(s) ? 'box' : 'chunk';
export function readRequest(text, ctx = {}) {
  const s = ' ' + String(text || '').toLowerCase() + ' ';
  const plan = { style: {}, notes: [] };
  // what kind of thing
  const vid = has(s, /\b(video|reel|edit|tiktok|short|clip|montage|mixtape|highlights?|vlog|youtube|interview|footage|trailer|hype video|workout video|tape|mixtape)\b/);
  const carousel = has(s, /\b(carousel|slides|slideshow|swipe)\b/);
  const graphic = has(s, /\b(graphic|post|poster|flyer|thumbnail|image|card|announcement)\b/);
  plan.kind = carousel ? 'carousel' : vid ? (has(s, /\b(youtube|long ?form|vlog|documentary|full game|recap video|horizontal)\b/) ? 'long' : 'short') : graphic ? 'graphic' : (ctx.kind || 'short');
  // size
  if (has(s, /\b(vertical|reel|tiktok|story|stories|shorts?)\b/)) plan.size = '9x16';
  else if (has(s, /\b(youtube|horizontal|landscape|widescreen|16:9)\b/)) plan.size = '16x9';
  else if (has(s, /\bsquare\b/)) plan.size = '1x1';
  else if (has(s, /\b(feed|4:5|portrait post)\b/)) plan.size = '4x5';
  // athlete
  const ath = (state.athletes || []).find(a => { const f = (a.first_name || '').toLowerCase(), l = (a.last_name || '').toLowerCase(), p = (a.preferred_name || '').toLowerCase(); return (l && s.includes(' ' + l)) || (f && l && s.includes(f + ' ' + l)) || (p && s.includes(' ' + p + ' ')); });
  if (ath) plan.athleteId = ath.id;
  // quoted text becomes the title
  const q = String(text || '').match(/["“]([^"”]{2,200})["”]/); if (q) { plan.title = q[1].slice(0, 60); plan.hook = q[1]; }
  plan._text = String(text || '');
  // style words
  for (const [k, v] of Object.entries(COLORS)) if (has(s, new RegExp(`\\b${k}\\b(?! ?(and white))`))) { if (!/black and white/.test(s) || k !== 'white') { plan.style.accent = v; break; } }
  if (has(s, /\b(black and white|b&w|bw|monochrome)\b/)) plan.filter = 'bw';
  else if (has(s, /\b(film|grainy|vintage|retro)\b/)) plan.filter = 'film';
  else if (has(s, /\bvhs\b/)) plan.filter = 'vhs';
  else if (has(s, /\b(warm|sunset|golden)\b/)) plan.filter = 'gold';
  else if (has(s, /\b(night|moody|dark)\b/)) plan.filter = 'night';
  else if (has(s, /\b(cool|cold|icy)\b/)) plan.filter = 'cool';
  if (has(s, /\b(clean|minimal|simple|subtle)\b/)) { plan.clean = true; plan.style.motion = 'subtle'; }
  if (has(s, /\b(serif|elegant|classy)\b/)) plan.style.font = 'serif';
  // duration
  const dm = s.match(/(\d+(?:\.\d+)?)\s*(s|sec|secs|second|seconds)\b/), mm = s.match(/(\d+(?:\.\d+)?)\s*(min|mins|minute|minutes)\b/);
  if (dm) plan.target = +dm[1]; else if (mm) plan.target = +mm[1] * 60;
  // graphics: which template
  const tplWords = [['comp', /\b(comp|comps|comparison|compare|compared|vs\.? graphic|side by side|height (lineup|comparison)|built for sundays|pro comp)\b/], ['statline', /\b(stats? graphic|stat card|stat line graphic|career stats|season stats|stat post|numbers graphic|last \d+ (weeks|games))\b/], ['letter', /\b(letter|farewell|goodbye|thank you (post|graphic|letter)|portal (announcement|letter))\b/], ['commit', /\b(commit|committed|commitment|signed with|signs with)\b/], ['portal', /\b(portal|transfer)\b/], ['offer', /\b(offer|offered)\b/], ['stats', /\b(stats?|stat line|recap|box score|game recap|yards|yds|touchdowns?)\b/], ['gameday', /\b(game ?day|matchup|kickoff|this friday|tonight)\b/], ['quote', /\b(quote|said)\b/], ['deal', /\b(nil|deal|partner|partnership|sponsor)\b/], ['news', /\b(breaking|news|announce|announcement|headline)\b/], ['list', /\b(top \d|list|ranking|best games)\b/], ['contact', /\b(contact|represented)\b/]];
  plan.template = (tplWords.find(([, re]) => has(s, re)) || [])[0] || null;
  // video recipe
  const recWords = [['gamehl', /\b(game (highlights?|tape|film|reel)|highlight tape|season (highlights?|tape|reel)|game ?day highlights?|game footage|mixtape|plays from)\b/], ['textpost', /\b(text post|caption post|captions? (all|the whole|throughout|on the whole)|text (all the way|the whole|throughout|on screen)|on-?screen (text|caption)|text overlay|hook text|with a caption)\b/], ['micd', /\b(mic'?d[- ]?up|micd|mic[- ]up|miked up|wired up|mic'?d)\b/], ['tape', /\b(tape|workout|training|gym|lift|lifting|weights|grind|off-?season|drills?|speed work|field work|conditioning)\b/], ['workout', /\b(practice)\b/], ['interview', /\b(interview|talking|podcast|presser|press conference|q&a|speech|explains)\b/], ['gameday', /\b(game ?day|hype the game|promo)\b/], ['commit', /\b(commit|committed|commitment) (video|reel|edit)\b/], ['hype', /\b(hype|aggressive|intense|crazy)\b/], ['cinematic', /\b(cinematic|movie|film look|moody)\b/], ['recap', /\b(recap|vlog|day in the life|behind the scenes|bts|long ?form|documentary)\b/], ['highlight', /\b(highlights?|mixtape|film|plays|reel)\b/]];
  plan.recipe = (recWords.find(([, re]) => has(s, re)) || [])[0] || (plan.kind === 'long' ? 'recap' : 'highlight');
  if (plan.recipe === 'gamehl' && has(s, /\b(workout|training|drills?|gym|lift)\b/)) plan.recipe = 'tape';
  // a style named by keyword (see styles.js) wins over the guesses above
  const named = matchStyle(text, ctx.kind && /video|short|long/.test(ctx.kind) ? 'video' : ctx.kind ? 'graphic' : null);
  if (named) {
    plan.styleKeyword = named.id;
    if (named.kind === 'video') { const keepCap = plan.captions && plan.captions !== 'none' && !has(s, /throughout|whole|all the way/); Object.assign(plan, named.set); if (keepCap) plan.captions = keepCap === true ? 'clean' : (readCap(s)); delete plan.segments; if (plan.kind === 'graphic' || plan.kind === 'carousel') plan.kind = 'short'; }
    else { plan.template = named.set.template; if (named.set.layout) plan.graphicLayout = named.set.layout; if (named.set.client != null) plan.client = named.set.client; if (plan.kind !== 'carousel') plan.kind = 'graphic'; }
  }
  if (has(s, /\b(remove|cut|take out)\b.*\b(silence|pauses|dead air|ums?)\b/)) plan.removeSilence = true;
  if (has(s, /\b(captions?|subtitles?|subs)\b/)) plan.captions = has(s, /\bpop|word by word|tiktok style\b/) ? 'pop' : has(s, /\bkaraoke|highlight(ed)? words?\b/) ? 'karaoke' : has(s, /\bbold|yellow|mrbeast\b/) ? 'bold' : has(s, /\bbox/) ? 'box' : 'clean';
  if (has(s, /\bno (captions?|subtitles?)\b/)) plan.captions = 'none';
  if (plan.recipe === 'textpost' && plan.styleKeyword) plan.captions = 'none'; // its text is the on-screen line, not speech captions
  if (has(s, /\b(slow ?mo|slow motion)\b/)) plan.slowmo = true;
  if (has(s, /\b(no talking|not talking|no words|effort|just (the )?sounds?|grunts?|breathing)\b/)) plan.micdMode = 'effort';
  else if (has(s, /\b(talking|talks|saying|says|what he says|what she says|conversation)\b/)) plan.micdMode = 'talk';
  if (has(s, /\bno music\b/)) plan.music = 0;
  if (has(s, /\b(fast|quick|snappy|fast-paced)\b/)) plan.pace = 'fast';
  if (has(s, /\b(slow|chill|calm|smooth)\b/) && !plan.slowmo) plan.pace = 'slow';
  // facts for graphics
  const stats = []; const re = /(\d[\d,.]*)\s*(rush(?:ing)? ?y(?:ar)?ds|rec(?:eiving)? ?y(?:ar)?ds|pass(?:ing)? ?y(?:ar)?ds|y(?:ar)?ds|yards|tds?|touchdowns?|ints?|interceptions?|tackles?|sacks?|catches|receptions|rec|carries|pbus?|points|pts|rebounds|reb|assists|ast)\b/g; let m;
  while ((m = re.exec(s)) && stats.length < 4) stats.push({ v: m[1], l: m[2].replace(/yards/, 'yds').replace(/touchdowns?/, 'TD').replace(/^tds?$/, 'TD').replace(/interceptions?|ints?/, 'INT') });
  if (stats.length) plan.stats = stats;
  const vs = String(text || '').match(/\b(?:vs\.?|versus|against)\s+([A-Z][\w.'’ -]{1,30}?)(?=[,.!]|\s+(?:on|at|this|friday|saturday|tonight|\d)|$)/i); if (vs) plan.opponent = vs[1].trim();
  const to = String(text || '').match(/\b(?:to|from|with|by)\s+([A-Z][\w.&'’ -]{1,30}?)(?=[,.!]|\s+(?:for|as|on|after|with|and)\b|$)/); if (to && /commit|offer|sign/i.test(s)) plan.school = to[1].trim();
  const score = s.match(/\b([wl])?\s*(\d{1,3})\s*[-–]\s*(\d{1,3})\b/); if (score) plan.result = `${(score[1] || (+score[2] > +score[3] ? 'W' : 'L')).toUpperCase()} ${score[2]}-${score[3]}`;
  return plan;
}

/* ---------- follow-up edits in plain words (used when there's no AI model) ---------- */
export function readEdit(text, project) {
  const s = ' ' + String(text || '').toLowerCase() + ' ', ops = [];
  const isVid = project.kind === 'short' || project.kind === 'long';
  if (/\bcaptions? (off|gone)|no captions|remove (the )?captions\b/.test(s)) ops.push({ op: 'captions', on: false });
  else if (/\b(captions?|subtitles?)\b/.test(s)) { const st = /pop|word by word/.test(s) ? 'pop' : /karaoke|highlight/.test(s) ? 'karaoke' : /bold|yellow/.test(s) ? 'bold' : /box/.test(s) ? 'box' : /serif/.test(s) ? 'serif' : /clean|simple/.test(s) ? 'clean' : null; ops.push({ op: 'captions', on: true, ...(st ? { style: st } : {}) }); }
  for (const [k, re] of [['bw', /black and white|b&w|monochrome/], ['film', /\bfilm\b|grainy|vintage/], ['vhs', /\bvhs\b/], ['gold', /golden|warm/], ['night', /night|moody|darker/], ['cool', /\bcool(er)?\b|\bcold\b/], ['punch', /punchy|more color|pop more|saturat/], ['none', /no filter|remove (the )?filter|normal colou?r/]]) if (re.test(s)) { ops.push({ op: 'filter', value: k }); break; }
  for (const [k, re] of [['flash', /flash/], ['fade', /crossfade|fades?\b|smooth transitions/], ['whip', /whip/], ['glitch', /glitch/], ['zoom', /zoom transitions?/], ['cut', /hard cuts|no transitions|just cuts/], ['dip', /dip to black/], ['spin', /spin/]]) if (re.test(s) && /transition|cuts|between/.test(s)) { ops.push({ op: 'transition', value: k }); break; }
  if (/\b(faster|quicker|speed it up|more cuts)\b/.test(s)) ops.push({ op: 'pace', value: 'fast' });
  if (/\b(slower|calmer|fewer cuts|longer clips)\b/.test(s)) ops.push({ op: 'pace', value: 'slow' });
  const dm = s.match(/(\d+(?:\.\d+)?)\s*(s|sec|second|seconds)\b/); if (dm && /\b(make it|shorter|longer|cut it to|under|only)\b/.test(s)) ops.push({ op: 'target', value: +dm[1] });
  else if (/\bshorter\b/.test(s)) ops.push({ op: 'target', value: 'shorter' }); else if (/\blonger\b/.test(s)) ops.push({ op: 'target', value: 'longer' });
  if (/\b(vertical|reel|tiktok|story)\b/.test(s)) ops.push({ op: 'size', value: isVid ? '9x16' : '9x16' });
  else if (/\b(horizontal|youtube|landscape)\b/.test(s)) ops.push({ op: 'size', value: '16x9' });
  else if (/\bsquare\b/.test(s)) ops.push({ op: 'size', value: '1x1' });
  for (const [k, v] of Object.entries(COLORS)) if (new RegExp(`\\b${k}\\b`).test(s) && /(colou?r|accent|make it|in)\b/.test(s) && !/black and white/.test(s)) { ops.push({ op: 'accent', value: v }); break; }
  if (/\b(remove|cut|take out)\b.*\b(silence|pauses|dead air)\b/.test(s)) ops.push({ op: 'remove_silence' });
  if (/\bslow ?mo|slow motion\b/.test(s)) ops.push({ op: 'slowmo', value: !/\bno slow/.test(s) });
  if (/\bno music|mute (the )?music|remove (the )?music\b/.test(s)) ops.push({ op: 'music_volume', value: 0 });
  else if (/\bmusic (up|louder)|louder music|turn up the music\b/.test(s)) ops.push({ op: 'music_volume', value: 'up' });
  else if (/\bmusic (down|quieter|lower)|quieter music|turn down the music\b/.test(s)) ops.push({ op: 'music_volume', value: 'down' });
  const tq = String(text || '').match(/(?:add|put|say|title|text)\b[^"“]*["“]([^"”]{1,80})["”]/i); if (tq) ops.push({ op: 'text', text: tq[1] });
  if (/\b(zoom|punch) (in )?on (the )?beat|beat zooms?\b/.test(s)) ops.push({ op: 'zoom', value: 'punch' });
  if (/\bshake\b/.test(s)) ops.push({ op: 'zoom', value: 'shake' });
  if (/\b(redo|rebuild|start over|try again|another version|remake)\b/.test(s)) ops.push({ op: 'rebuild' });
  if (/\b(serif)\b/.test(s)) ops.push({ op: 'font', value: 'serif' }); else if (/\banton\b/.test(s)) ops.push({ op: 'font', value: 'anton' }); else if (/\b(italic|barlow)\b/.test(s)) ops.push({ op: 'font', value: 'barlow' });
  return ops;
}

/* ---------- graphics from a plan ---------- */
export function graphicData(tid, plan, ath) {
  const base = { ...defaults(tid), ...(TPL[tid]?.sample || {}) };
  // only keep sample text when we have nothing real, and never sample names when an athlete is picked
  const real = ath ? athleteFields(ath) : {};
  const d = { ...(ath ? Object.fromEntries(Object.entries(base).filter(([k]) => !['first', 'last', 'name', 'by', 'position', 'size', 'klass', 'school', 'stats'].includes(k))) : base), ...real };
  if (plan.school) d.school = plan.school;
  if (plan.stats) d.stats = plan.stats;
  if (plan.opponent) { d.opponent = plan.opponent; d.teamB = plan.opponent; }
  if (plan.result) d.result = plan.result;
  if (plan.title) { if (['news', 'list', 'contact', 'title'].includes(tid)) d.headline = plan.title; else d.kicker = plan.title; }
  if (tid === 'news' && !plan.title && ath) d.headline = `${athleteName(ath)} ${plan.template === 'portal' ? 'enters the transfer portal' : 'makes it official'}`;
  if (tid === 'gameday' && ath?.school) d.teamA = ath.school.short_name || ath.school.name;
  if (tid === 'contact' && ath) d.name = athleteName(ath);
  return { ...d, ...(plan.data || {}) };
}

/* ---------- video from a plan ---------- */
function pickSegments(clips, n, len, { order = 'variety', slowmoTop = 0 } = {}) {
  // collect candidate moments around action peaks, then fill with even chunks
  const cand = [];
  clips.forEach((rec, ci) => {
    const dur = rec.an?.dur || rec.dur || 0; if (dur < 0.3) return;
    for (const p of rec.an?.peaks || []) cand.push({ ci, t: p.t, score: p.score, rec });
    if (!(rec.an?.peaks?.length)) for (let t = Math.min(1, dur * 0.1); t < dur - 0.3; t += Math.max(1.5, dur / 6)) cand.push({ ci, t, score: 30, rec });
  });
  if (!cand.length) return [];
  cand.sort((a, b) => b.score - a.score);
  const used = new Map(); const out = [];
  const take = c => { const list = used.get(c.ci) || []; if (list.some(x => Math.abs(x - c.t) < len * 0.9)) return false; list.push(c.t); used.set(c.ci, list); return true; };
  // round-robin over clips so every clip gets used before repeats
  const byClip = new Map(); for (const c of cand) { if (!byClip.has(c.ci)) byClip.set(c.ci, []); byClip.get(c.ci).push(c); }
  let guard = 0;
  while (out.length < n && guard++ < 500) {
    let added = false;
    for (const [, list] of byClip) { const c = list.find(x => !x._u && take(x)); if (c) { c._u = 1; out.push(c); added = true; if (out.length >= n) break; } }
    if (!added) { // allow reusing clips with shifted windows
      for (const [ci, list] of byClip) { const rec = list[0].rec, dur = rec.an?.dur || rec.dur; for (let t = 0.2; t < dur - len * 0.5 && out.length < n; t += len) { if (take({ ci, t })) out.push({ ci, t, score: 10, rec }); } }
      if (!added && out.length < n) break;
    }
  }
  if (order === 'best-last') out.sort((a, b) => a.score - b.score);
  return out.map((c, i) => ({ ...c, slowmo: i >= out.length - slowmoTop && slowmoTop > 0 }));
}
function speechSegments(rec, pad = 0.12, join = 0.35) {
  const segs = (rec.an?.speech || []).map(([a, b]) => [Math.max(0, a - pad), b + pad]);
  const out = []; for (const s of segs) { const l = out[out.length - 1]; if (l && s[0] - l[1] < join) l[1] = s[1]; else out.push([...s]); }
  return out;
}

export function buildVideo(project, plan, manifest) {
  const v = project.data;
  const R = { ...RECIPES[plan.recipe || 'highlight'] || RECIPES.highlight };
  const opt = { ...R, ...Object.fromEntries(Object.entries(plan).filter(([, x]) => x != null && x !== '')) };
  if (opt.clean) { opt.trans = ['cut']; opt.zoom = opt.zoom === 'punch' ? 'none' : opt.zoom; opt.shake = false; }
  const ath = state.athletes.find(a => a.id === (plan.athleteId || project.athlete_id));
  const clips = Object.values(manifest).filter(r => r.kind === 'video').sort((a, b) => (a.added || 0) - (b.added || 0));
  const photos = Object.values(manifest).filter(r => r.kind === 'image').sort((a, b) => (a.added || 0) - (b.added || 0));
  const music = Object.values(manifest).find(r => r.kind === 'audio' && (!plan.musicId || r.id === plan.musicId));
  const beats = music?.an?.beats?.length ? music.an.beats : null;
  if (plan.size) v.size = plan.size;
  v.style = { ...v.style, ...(plan.style || {}) };
  v.main = []; v.text = []; v.audio = []; v.beats = beats;
  const filter = opt.filter || 'none';
  const trans = (Array.isArray(opt.transitions) && opt.transitions.length ? opt.transitions : opt.trans) || ['cut'];
  const fx = () => ({ filter, zoom: opt.zoom || 'none', flashBeat: false, ...(opt.shake ? {} : {}) });
  const photoPhoto = photos[0]?.id || null;
  // intro card
  const introT = plan.intro === null ? null : (plan.intro?.template || (typeof plan.intro === 'string' ? plan.intro : opt.intro));
  if (introT && TPL[introT]) {
    const data = plan.intro?.data || (introT === 'title' ? { kicker: plan.kicker || (ath ? athleteName(ath) : R.label.split(' ')[0]), headline: plan.title || (plan.recipe === 'workout' ? 'Work never stops' : ath ? (ath.last_name || 'Legacy') : 'Legacy'), sub: plan.sub || '', dim: false } : { ...graphicData(introT, plan, ath), photo: photoPhoto });
    v.main.push({ id: uid(), type: 'card', dur: plan.intro?.dur || (introT === 'title' ? 1.8 : 2.6), card: { template: introT, data }, trans: { type: 'cut' } });
  }
  // the footage
  const explicit = Array.isArray(plan.segments) && plan.segments.length;
  let segs = [];
  // workout tape: its own builder cuts to the song's real beats and picks one of the rotating styles
  const tape = plan.recipe === 'tape' && clips.length ? buildTape(v, { clips, music, opt, plan, athName: ath ? athleteName(ath) : '' }) : null;
  const micd = !tape && plan.recipe === 'micd' && clips.length ? buildMicd(v, { clips, music, opt, plan }) : null;
  const team = findSchool(ath?.school?.name || ath?.school?.short_name || '');
  const teamAccent = team ? ([team.c2, team.c1].find(c => c && c.toUpperCase() !== '#FFFFFF') || team.c1) : null;
  const tpost = !tape && !micd && plan.recipe === 'textpost' && clips.length ? buildTextPost(v, { clips, music, opt, plan, ath, athName: ath ? athleteName(ath) : '', accent: plan.style?.accent || teamAccent || v.style?.accent }) : null;
  const ghl = !tape && !micd && !tpost && plan.recipe === 'gamehl' && clips.length ? buildGameHL(v, { clips, music, opt, plan, ath, athName: ath ? athleteName(ath) : '', team }) : null;
  if (ghl) { v.beats = beats ? beats.map(b => +(b - ghl.musicIn).toFixed(3)).filter(b => b >= 0) : null; plan.gameStyleUsed = ghl.style.id; }
  else if (tpost) { plan.textStyleUsed = tpost.style.id; }
  else if (micd) { plan.micdStyleUsed = micd.style.id; plan.micdModeUsed = micd.mode; }
  else if (tape) { v.beats = beats ? beats.map(b => +(b - tape.musicIn).toFixed(3)).filter(b => b >= 0) : null; plan.tapeStyleUsed = tape.style.id; }
  else if (explicit) {
    for (const sg of plan.segments) {
      const rec = typeof sg.clip === 'number' ? clips[sg.clip] : clips.find(c => c.id === sg.clip || c.name === sg.clip); if (!rec) continue;
      const dur = rec.an?.dur || rec.dur || 0; const a = Math.max(0, Math.min(dur - 0.1, +sg.in || 0)), b = Math.max(a + 0.1, Math.min(dur, +sg.out || a + 2));
      segs.push({ rec, in: a, out: b, speed: sg.speed || 1, trans: sg.transition, zoom: sg.zoom, filter: sg.filter, text: sg.text });
    }
  } else if (opt.removeSilence || opt.pace === 'speech') {
    for (const rec of clips) { const sp = speechSegments(rec); if (sp.length) sp.forEach(([a, b]) => segs.push({ rec, in: a, out: Math.min(b, rec.an?.dur || b), speed: 1, speech: true })); else segs.push({ rec, in: 0, out: rec.an?.dur || rec.dur || 3, speed: 1 }); }
  } else if (opt.pace === 'slow' && (plan.recipe === 'recap' || !opt.target)) {
    for (const rec of clips) segs.push({ rec, in: 0, out: rec.an?.dur || rec.dur || 3, speed: 1, chapter: true });
  } else if (clips.length) {
    const bpm = music?.an?.bpm || 120, beat = 60 / bpm;
    let cut;
    if (beats && (opt.pace === 'beat' || opt.pace === 'fast' || opt.pace === 'medium')) { const k = opt.pace === 'fast' ? Math.max(1, (opt.beatsPerCut || 2) / 2) : (opt.beatsPerCut || 2); cut = beat * k; if (cut < 0.42) cut *= 2; }
    else cut = opt.pace === 'fast' ? 0.9 : opt.pace === 'slow' ? 3 : 1.8;
    const introDur = v.main.reduce((s, c) => s + clipDur(c), 0);
    const target = Math.max(4, (opt.target || 30) - introDur - (opt.outro ? 2.5 : 0));
    const n = Math.max(1, Math.round(target / cut));
    const picks = pickSegments(clips, n, cut, { order: plan.recipe === 'highlight' || plan.recipe === 'commit' ? 'best-last' : 'variety', slowmoTop: opt.slowmo ? Math.min(2, Math.floor(n / 6)) : 0 });
    for (const p of picks) {
      const dur = p.rec.an?.dur || p.rec.dur || 0;
      const speed = p.slowmo ? 0.5 : 1; const segLen = p.slowmo ? cut * 2 : cut; const srcLen = segLen * speed;
      const a = Math.max(0, Math.min(dur - srcLen, p.t - srcLen * 0.45));
      segs.push({ rec: p.rec, in: +a.toFixed(3), out: +Math.min(dur, a + srcLen).toFixed(3), speed });
    }
  } else if (photos.length) {
    const each = (opt.target || 15) / photos.length;
    photos.forEach(p => v.main.push({ id: uid(), type: 'image', asset: p.id, dur: Math.max(1.2, Math.min(4, each)), fx: { filter, zoom: 'in' }, trans: { type: trans[v.main.length % trans.length] } }));
  }
  segs.forEach((sg, i) => {
    let t = sg.trans || trans[i % trans.length];
    if (i === 0 && !v.main.length) t = 'cut';
    if (t === 'flash' && beats && trans.includes('flash')) t = 'flash';
    const c = { id: uid(), type: 'video', asset: sg.rec.id, in: sg.in, out: sg.out, speed: sg.speed || 1, volume: (opt.music > 0.6 && !sg.speech && !sg.rec.an?.speech?.length) ? 0 : 1, fx: { ...fx(), ...(sg.zoom ? { zoom: sg.zoom } : {}), ...(sg.filter ? { filter: sg.filter } : {}) }, trans: { type: t, dur: t === 'fade' || t === 'dip' ? 0.5 : 0.3 }, speech: !!sg.speech || (sg.rec.an?.talk || 0) > 0.3 };
    if (opt.shake && i % 5 === 3) c.fx.zoom = 'shake';
    if (sg.speed < 1) c.fx.zoom = 'in';
    if (v.size === '9x16' && (sg.rec.w || sg.rec.an?.w || 0) > (sg.rec.h || sg.rec.an?.h || 1)) c.fx.fit = opt.fit || 'cover';
    v.main.push(c);
    if (sg.text) v.text.push({ id: uid(), text: sg.text, start: 0, dur: 1.6, anim: 'pop', y: 0.5, size: 0.1, _anchor: c.id });
    if (sg.chapter && opt.chapters) v.text.push({ id: uid(), template: 'title', data: { kicker: 'Chapter ' + (i + 1), headline: sg.rec.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').slice(0, 28), dim: true }, start: 0, dur: 2, _anchor: c.id });
  });
  // outro card
  const outroT = plan.outro === null ? null : (plan.outro?.template || (typeof plan.outro === 'string' ? plan.outro : opt.outro));
  if (outroT && TPL[outroT]) v.main.push({ id: uid(), type: 'card', dur: plan.outro?.dur || 2.6, card: { template: outroT, data: plan.outro?.data || { ...graphicData(outroT, plan, ath), photo: photoPhoto } }, trans: { type: v.main.length ? 'flash' : 'cut', dur: 0.3 } });
  layout(v);
  // pin anchored text to their clip's start
  for (const x of v.text) if (x._anchor) { const c = v.main.find(m => m.id === x._anchor); if (c) x.start = +c._s.toFixed(2); delete x._anchor; }
  // extra text the plan asked for
  for (const x of plan.texts || []) v.text.push({ id: uid(), text: x.text, start: +x.at || 0, dur: +x.dur || 1.8, anim: x.anim || 'pop', y: x.y ?? 0.5, size: x.size || 0.1, font: x.font, color: x.color, bg: x.bg });
  // stat pops from the athlete's numbers
  const pops = plan.stat_pops || (opt.statPops && ath?.stats?.stats ? Object.entries(ath.stats.stats).slice(0, 2).map(([l, val]) => ({ value: String(val), label: l.replace(/_/g, ' ') })) : []);
  const vids = v.main.filter(c => c.type === 'video');
  pops.forEach((p, i) => { const c = vids[Math.min(vids.length - 1, Math.floor((i + 1) * vids.length / (pops.length + 1)))]; if (c) v.text.push({ id: uid(), template: 'statpop', data: { value: p.value, label: p.label, pos: 'center' }, start: +(p.at ?? c._s).toFixed(2), dur: 1.6 }); });
  if (opt.lower || plan.lower) { const first = vids[0]; const L = plan.lower || {}; if (first) v.text.push({ id: uid(), template: 'lower', data: { name: L.name || (ath ? athleteName(ath) : 'Name'), role: L.role || [ath?.position, ath?.school?.short_name].filter(Boolean).join(' · ') }, start: +(first._s + 0.4).toFixed(2), dur: 4 }); }
  // music
  const total = totalDur(v);
  const mv = plan.music_volume ?? (micd ? micd.musicVolume : opt.music);
  if (music && mv > 0) v.audio.push({ id: uid(), asset: music.id, start: 0, in: tape ? tape.musicIn : ghl ? ghl.musicIn : (plan.music_in ?? firstStrongBeat(music)), volume: Math.min(1, mv), fadeOut: 1.2, duck: vids.some(c => c.speech), end: total });
  // captions
  let cap = plan.captions ?? opt.captions;
  if (micd && cap && cap !== 'none' && (cap === 'clean' || !plan.captions)) cap = 'chunk';
  if (tpost && !/subtitle|word by word/i.test(plan._text || '')) cap = 'none'; // the on-screen text is the caption // mic'd up captions only when asked, in the short bold style
  v.captions = { ...(v.captions || {}), style: cap && cap !== 'none' ? cap : (v.captions?.style || 'clean'), on: !!(cap && cap !== 'none') };
  v.captions.words = v.captions.words || [];
  return { needsCaptions: v.captions.on && vids.some(c => c.speech), clips: clips.length, music: !!music, total, tape: tape?.style.label || null, gamehl: ghl ? `${ghl.style.label}, ${ghl.plays} plays, best one last` : null, textpost: tpost ? `${tpost.style.label}${tpost.lines > 1 ? `, ${tpost.lines} lines of text` : ''}` : null, micd: micd ? `${micd.style.label}, ${micd.mode === 'talk' ? 'keeping what the player says' : 'effort sounds only'}` : null };
}
function firstStrongBeat(music) { const d = music?.an?.downbeats; return d?.length ? Math.max(0, d[0] - 0.02) : 0; }

/* ---------- applying follow-up edits ---------- */
export function applyOps(project, ops, manifest, lastPlan) {
  const v = project.data, done = [];
  const isVid = project.kind === 'short' || project.kind === 'long';
  let rebuild = null;
  const vids = () => v.main?.filter(c => c.type === 'video') || [];
  const clipAt = i => (typeof i === 'number' ? (v.main || [])[i] : null);
  for (const o of ops || []) {
    switch (o.op) {
      case 'captions': if (!isVid) break; v.captions.on = o.on !== false; if (o.style) v.captions.style = o.style; if (o.color) v.captions.color = o.color; if (o.highlight) v.captions.hi = o.highlight; if (o.y != null) v.captions.y = o.y; done.push(v.captions.on ? `Captions on (${v.captions.style})` : 'Captions off'); break;
      case 'filter': if (!isVid) break; for (const c of (o.clip != null ? [clipAt(o.clip)] : v.main)) if (c && c.type !== 'card') { c.fx = { ...(c.fx || {}), filter: o.value }; } done.push('Look: ' + (FILTERS[o.value]?.label || o.value).toLowerCase()); break;
      case 'transition': if (!isVid) break; (o.clip != null ? [clipAt(o.clip)] : v.main.slice(1)).forEach(c => { if (c) c.trans = { type: o.value, dur: o.value === 'fade' || o.value === 'dip' ? 0.5 : 0.3 }; }); done.push('Transitions: ' + (TRANSITIONS[o.value] || o.value).toLowerCase()); break;
      case 'speed': { const c = clipAt(o.clip); if (c?.type === 'video') { c.speed = Math.max(0.25, Math.min(4, +o.value || 1)); done.push(`Clip ${o.clip + 1} at ${c.speed}x`); } break; }
      case 'trim': { const c = clipAt(o.clip); if (c?.type === 'video') { if (o.in != null) c.in = Math.max(0, +o.in); if (o.out != null) c.out = Math.max(c.in + 0.1, +o.out); done.push(`Trimmed clip ${o.clip + 1}`); } break; }
      case 'remove': { const c = clipAt(o.clip); if (c) { v.main.splice(o.clip, 1); done.push(`Removed clip ${o.clip + 1}`); } break; }
      case 'move': { const c = clipAt(o.clip); if (c) { v.main.splice(o.clip, 1); v.main.splice(Math.max(0, Math.min(v.main.length, o.to)), 0, c); done.push(`Moved clip ${o.clip + 1}`); } break; }
      case 'zoom': if (!isVid) break; (o.clip != null ? [clipAt(o.clip)] : vids()).forEach(c => { if (c) c.fx = { ...(c.fx || {}), zoom: o.value }; }); done.push('Zoom: ' + o.value); break;
      case 'text': if (isVid) { layout(v); v.text.push({ id: uid(), text: o.text, start: +(o.at ?? 0), dur: +(o.dur ?? 2), anim: o.anim || 'pop', y: o.y ?? 0.5, size: o.size || 0.1, font: o.font, color: o.color, bg: o.bg }); done.push(`Added "${o.text}"`); } else { const sl = v.slides[o.slide ?? 0]; if (sl) { sl.layers = sl.layers || []; sl.layers.push({ id: uid(), type: 'text', text: o.text, x: 0.08, y: o.y ?? 0.08, w: 0.84, h: 0.12, size: 0.07, color: o.color || '#fff', font: 'display' }); done.push(`Added "${o.text}"`); } } break;
      case 'remove_text': if (isVid && v.text[o.index]) { v.text.splice(o.index, 1); done.push('Removed a text'); } break;
      case 'accent': v.style = { ...v.style, accent: o.value }; done.push('Color: ' + o.value); break;
      case 'font': v.style = { ...v.style, font: o.value }; done.push('Font: ' + o.value); break;
      case 'motion': v.style = { ...v.style, motion: o.value }; done.push('Motion: ' + o.value); break;
      case 'music_volume': for (const a of v.audio || []) a.volume = o.value === 'up' ? Math.min(1, a.volume + 0.2) : o.value === 'down' ? Math.max(0.05, a.volume - 0.2) : +o.value; done.push(o.value === 0 ? 'Music off' : 'Music ' + (o.value === 'up' ? 'louder' : o.value === 'down' ? 'quieter' : 'set')); break;
      case 'size': v.size = o.value; done.push('Size: ' + o.value); break;
      case 'field': { const sl = v.slides?.[o.slide ?? 0]; if (sl) { sl.data = { ...sl.data, [o.key]: o.value }; done.push(`Changed ${o.key}`); } break; }
      case 'template': { const sl = v.slides?.[o.slide ?? 0]; if (sl && TPL[o.value]) { sl.template = o.value; done.push('Template: ' + TPL[o.value].name); } break; }
      case 'add_slide': if (v.slides && TPL[o.template]) { v.slides.push({ id: uid(), template: o.template, data: { ...defaults(o.template), ...(o.data || {}) }, layers: [] }); done.push('Added a slide'); } break;
      case 'remove_slide': if (v.slides?.length > 1 && v.slides[o.slide]) { v.slides.splice(o.slide, 1); done.push('Removed a slide'); } break;
      case 'pace': case 'target': case 'slowmo': case 'remove_silence': case 'rebuild': {
        if (!isVid) break;
        rebuild = rebuild || { ...(lastPlan || { recipe: 'highlight' }) };
        if (o.op === 'pace') rebuild.pace = o.value === 'fast' ? 'fast' : 'slow';
        if (o.op === 'target') { const cur = totalDur(v); rebuild.target = o.value === 'shorter' ? Math.max(6, cur * 0.65) : o.value === 'longer' ? cur * 1.5 : o.value; }
        if (o.op === 'slowmo') rebuild.slowmo = o.value;
        if (o.op === 'remove_silence') rebuild.removeSilence = true;
        break;
      }
    }
  }
  if (rebuild) { const r = buildVideo(project, rebuild, manifest); done.push(`Re-cut it: ${r.total.toFixed(1)}s`); return { done, plan: rebuild, needsCaptions: r.needsCaptions }; }
  if (isVid) layout(v);
  return { done };
}
