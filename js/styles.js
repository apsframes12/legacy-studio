// Style keywords for AI mode (Avy's request, Dec 26): say a style's name in a prompt and Legacy Studio makes that
// style from his references. Matching is loose: case, punctuation, apostrophes and small typos don't matter.
// A keyword picks the style family; inside it the look still rotates, so repeat requests never come out identical.
// Order matters: the more specific names come first.

export const STYLE_KEYWORDS = [
  // ---- short-form video ----
  { id: 'micd-effort', kind: 'video', label: 'Audio mic\'d up (effort sounds only, like the Christian Gonzalez clip)', say: 'audio mic\'d up style',
    words: ['audio micd up', 'audio mic up', 'effort micd up', 'micd up effort', 'effort style', 'gonzalez style', 'christian gonzalez', 'no talking micd up'], set: { recipe: 'micd', micdMode: 'effort', captions: 'none' } },
  { id: 'micd-huddle', kind: 'video', label: 'Huddle speech mic\'d up (one shot for the whole speech, then the action, like the Baylor clip)', say: 'huddle style',
    words: ['huddle style', 'huddle micd up', 'baylor style', 'speech style', 'team talk style'], set: { recipe: 'micd', micdMode: 'talk', micdStyle: 'huddle' } },
  { id: 'micd-talk', kind: 'video', label: 'Talking mic\'d up (keeps what the player says, like the DJ Lagway clip)', say: 'talking mic\'d up style',
    words: ['talking micd up', 'talk micd up', 'micd up talking', 'lagway style', 'dj lagway'], set: { recipe: 'micd', micdMode: 'talk' } },
  { id: 'micd', kind: 'video', label: 'Mic\'d up (works out from the clips whether the player talks)', say: 'mic\'d up style',
    words: ['micd up style', 'micd up', 'mic up', 'miked up', 'wired up'], set: { recipe: 'micd' } },
  { id: 'text-drill', kind: 'video', label: 'Captions drill by drill (white box, text changes each drill; split lines with |)', say: 'drill by drill style',
    words: ['drill by drill', 'drill captions', 'drill names'], set: { recipe: 'textpost', textStyle: 'whitebox', captions: 'none' } },
  { id: 'text-firstlook', kind: 'video', label: 'First look captions (school-color text box over a blurred frame, like the Miami clip)', say: 'first look style',
    words: ['first look style', 'first look'], set: { recipe: 'textpost', textStyle: 'brandbox', captions: 'none' } },
  { id: 'textpost', kind: 'video', label: 'Captions throughout (one line of text on screen the whole video, with music)', say: 'captions throughout style',
    words: ['captions throughout', 'caption throughout', 'captions all the way', 'captions the whole', 'text throughout', 'text the whole', 'text all the way', 'on screen text', 'onscreen text', 'caption post', 'text post', 'caption style video'], set: { recipe: 'textpost', captions: 'none' } },
  { id: 'game-feature', kind: 'video', label: 'Feature game tape (slow, cinematic, the player staring down the camera, like the Ohio State clip)', say: 'feature style',
    words: ['feature style', 'feature tape', 'ohio state style', 'player feature'], set: { recipe: 'gamehl', gameStyle: 'feature' } },
  { id: 'game-broadcast', kind: 'video', label: 'Broadcast game tape (whole plays, then slow replays, like the Notre Dame clip)', say: 'broadcast style',
    words: ['broadcast style', 'broadcast tape', 'notre dame style', 'replay style', 'tv style'], set: { recipe: 'gamehl', gameStyle: 'broadcast' } },
  { id: 'game-mixtape', kind: 'video', label: 'Mixtape game tape (black and white intro, newspaper headlines, color on the drop, like the Jeremiah Smith clip)', say: 'mixtape style',
    words: ['mixtape style', 'mixtape', 'newspaper style', 'headlines style', 'jeremiah smith'], set: { recipe: 'gamehl', gameStyle: 'mixtape' } },
  { id: 'game-ramp', kind: 'video', label: 'Speed ramp game tape (normal speed, slow at the catch or hit, quick out)', say: 'speed ramp style',
    words: ['speed ramp', 'speed ramps', 'ramp style'], set: { recipe: 'gamehl', gameStyle: 'ramp' } },
  { id: 'game-endcard', kind: 'video', label: 'Game tape with headline and end card in school colors', say: 'end card style',
    words: ['end card style', 'headline and end card', 'chapters style'], set: { recipe: 'gamehl', gameStyle: 'chapters' } },
  { id: 'gamehl', kind: 'video', label: 'Game highlight tape (the most polished edit; rotates feature, broadcast, mixtape, speed ramp and end card)', say: 'game tape style',
    words: ['game tape', 'game highlight', 'game highlights', 'highlight tape', 'game film', 'season tape'], set: { recipe: 'gamehl' } },
  { id: 'tape-flash', kind: 'video', label: 'Workout tape with white flash cuts and a name card at the end', say: 'flash style',
    words: ['flash style', 'white flash', 'flash cuts'], set: { recipe: 'tape', tapeStyle: 'flash' } },
  { id: 'tape-stutter', kind: 'video', label: 'Workout tape that stutters into the drop, then long slow-mo shots', say: 'stutter style',
    words: ['stutter style', 'stutter cuts', 'stutter into the drop'], set: { recipe: 'tape', tapeStyle: 'stutter' } },
  { id: 'tape', kind: 'video', label: 'Cinematic workout tape (fast cuts to the music, slow motion, no text)', say: 'cinematic style',
    words: ['cinematic style', 'cinematic workout', 'cinematic tape', 'workout tape', 'hype tape', 'training tape', 'high cuts', 'fast cuts workout'], set: { recipe: 'tape', captions: 'none' } },
  // ---- graphics ----
  { id: 'comp-lineup', kind: 'graphic', label: 'Height lineup (2 to 5 players on a height ruler)', say: 'height lineup style',
    words: ['height lineup', 'height comparison', 'by height', 'height chart'], set: { template: 'comp', layout: 'Height lineup' } },
  { id: 'comp-sundays', kind: 'graphic', label: 'Built for Sundays (our client next to college and NFL players, client highlighted)', say: 'built for sundays style',
    words: ['built for sundays', 'sundays style', 'client vs pros', 'vs the pros'], set: { template: 'comp', layout: 'Client vs pros (height)', client: true } },
  { id: 'comp-pro', kind: 'graphic', label: 'Pro comparison (X split with measurables)', say: 'pro comp style',
    words: ['pro comp', 'nfl comp', 'nfl comparison', 'x split'], set: { template: 'comp', layout: 'Pro comparison (X split)' } },
  { id: 'comp', kind: 'graphic', label: 'Player comparison (two players side by side with stats; rotates its layouts)', say: 'comparison style',
    words: ['comparison style', 'comp style', 'player comp', 'player comparison', 'side by side'], set: { template: 'comp' } },
  { id: 'stat', kind: 'graphic', label: 'Stat graphic (one or two players, season, recent games or career)', say: 'stat graphic style',
    words: ['stat graphic', 'stats graphic', 'stat style', 'stats style', 'stat card', 'career stats'], set: { template: 'statline' } },
  { id: 'letter', kind: 'graphic', label: 'Transfer portal letter (thank-you letter, rotates 5 looks)', say: 'portal letter style',
    words: ['portal letter', 'letter style', 'thank you letter', 'farewell letter', 'goodbye letter'], set: { template: 'letter' } }
];

const norm = s => ' ' + String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
function close(a, b) { // one typo allowed in words of 5+ letters (an extra, missing or swapped letter)
  if (a === b) return true; if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, e = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++e > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else if (a[i + 1] === b[j] && a[i] === b[j + 1]) { i += 2; j += 2; } else { i++; j++; }
  }
  return e + (a.length - i) + (b.length - j) <= 1;
}
function hasPhrase(words, phrase) {
  const p = phrase.split(' ');
  for (let i = 0; i + p.length <= words.length; i++) if (p.every((w, k) => close(words[i + k], w) || (w === 'micd' && /^(micd|mic|miced|micdup)$/.test(words[i + k])))) return true;
  return false;
}
/** Finds the style a prompt names. Returns the entry or null. kind: 'video' or 'graphic' to prefer one family. */
export function matchStyle(text, kind) {
  const t = norm(text).replace(/ mic d /g, ' micd ').replace(/ mic ed /g, ' micd ').replace(/ micd up /g, ' micd up ');
  const words = t.trim().split(' ');
  const hits = STYLE_KEYWORDS.filter(s => s.words.some(w => hasPhrase(words, norm(w).trim())));
  if (!hits.length) return null;
  return (kind && hits.find(h => h.kind === kind)) || hits[0];
}
/** The list for the chat: one line per style, the words to say first. */
const SHOW = ['tape', 'tape-flash', 'tape-stutter', 'micd-effort', 'micd-talk', 'micd-huddle', 'micd', 'textpost', 'text-drill', 'text-firstlook', 'gamehl', 'game-feature', 'game-broadcast', 'game-mixtape', 'game-ramp', 'game-endcard', 'letter', 'stat', 'comp', 'comp-lineup', 'comp-sundays', 'comp-pro'];
export function styleList(kind) {
  return SHOW.map(id => STYLE_KEYWORDS.find(s => s.id === id)).filter(s => s && (!kind || s.kind === kind)).map(s => `"${s.say}": ${s.label}`);
}
