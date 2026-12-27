// Video now runs in Cutroom (Dec 27, Avy). Legacy Studio still plans the edit (style, captions, hook, athlete) and keeps
// the clips; it hands them to Cutroom, which builds the video in a new tab. Graphics stay in Legacy Studio.
// Cutroom's handoff file is loaded once when Legacy Studio opens, so the click that sends a job can open the tab
// right away (browsers block a tab that opens after a wait). The old in-app video builder is on branch v-before-cutroom-handoff.
import { findSchool } from './letter.js';
import * as A from './assets.js';

let HANDOFF = null, LOADING = null;
export function loadHandoff() {
  if (HANDOFF) return Promise.resolve(HANDOFF);
  if (!LOADING) LOADING = import(new URL('/cutroom/js/handoff.js', location.origin).href).then(m => (HANDOFF = m)).catch(e => { console.warn('Cutroom handoff not reachable', e); LOADING = null; return null; });
  return LOADING;
}
loadHandoff();
export const cutroomReady = () => !!HANDOFF;

// Legacy Studio's style keyword or recipe -> the style name Cutroom takes
const BY_KEYWORD = {
  'micd-effort': "audio mic'd up", micd: "audio mic'd up", 'micd-talk': "talking mic'd up", 'micd-huddle': 'huddle',
  'text-drill': 'captions throughout', 'text-firstlook': 'captions throughout', textpost: 'captions throughout',
  'game-feature': 'game tape feature', 'game-broadcast': 'broadcast', 'game-mixtape': 'mixtape', 'game-ramp': 'game tape feature', 'game-endcard': 'game tape feature', gamehl: 'game tape feature',
  'tape-flash': 'cinematic', 'tape-stutter': 'cinematic', tape: 'cinematic'
};
export function cutroomStyle(plan = {}) {
  if (plan.styleKeyword && BY_KEYWORD[plan.styleKeyword]) return BY_KEYWORD[plan.styleKeyword];
  const r = plan.recipe;
  if (r === 'micd') return plan.micdStyle === 'huddle' ? 'huddle' : plan.micdMode === 'talk' ? "talking mic'd up" : "audio mic'd up";
  if (r === 'textpost') return 'captions throughout';
  if (r === 'gamehl' || r === 'highlight' || r === 'gameday') return plan.gameStyle === 'broadcast' ? 'broadcast' : plan.gameStyle === 'mixtape' ? 'mixtape' : 'game tape feature';
  if (r === 'interview') return "talking mic'd up";
  return 'cinematic';
}
const ASPECT = { '9x16': '9:16', '16x9': '16:9', '1x1': '1:1', '4x5': '4:5' };

// Build the job from what this project holds. Uses files already loaded in this browser, so the click can send it at once.
export function cutroomJob({ project, plan = {}, athlete = null, athleteName = '' }) {
  const D = project.data, recs = Object.values(D.assets || {}).sort((a, b) => (a.added || 0) - (b.added || 0));
  const clipRecs = recs.filter(r => r.kind === 'video' || r.kind === 'image');
  const songRec = D.audio?.[0] ? D.assets[D.audio[0].asset] : recs.find(r => r.kind === 'audio');
  const clips = clipRecs.map(r => A.cached(r.id)).filter(Boolean);
  const music = songRec ? A.cached(songRec.id) : null;
  const team = athlete?.school ? findSchool(athlete.school.short_name || athlete.school.name) : null;
  const caps = plan.captions && plan.captions !== 'none';
  const job = {
    clips, style: cutroomStyle(plan), music: music || null, noMusic: !music, captions: !!caps,
    hook: plan.hook || plan.title || undefined, athlete: athleteName || undefined, position: athlete?.position || undefined,
    school: athlete?.school?.short_name || athlete?.school?.name || undefined, colors: team ? [team.c1, team.c2] : undefined,
    length: plan.target || undefined, aspect: ASPECT[plan.size || D.size] || '9:16'
  };
  return { job, missing: clipRecs.length - clips.length, total: clipRecs.length };
}
// Call straight from a click.
export function sendToCutroom(job) {
  if (!HANDOFF) return Promise.reject(new Error('Cutroom isn\'t reachable right now. Try again in a moment.'));
  return HANDOFF.sendToCutroom(job);
}
