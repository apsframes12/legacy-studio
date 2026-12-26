// AI mode: describe what you want and the Studio makes it. With a free AI key set up, a real language model
// (Groq or Gemini, through the studio-ai Edge Function) plans the edit, looks at frames of your clips and
// writes the text. Without a key, the built-in editor still cuts the video from the footage and music analysis,
// but it only understands simple requests.
import { $, $$, esc, toast, ICON, busy, slug } from './ui.js';
import { state, ai, athleteName, athleteFields, athletePhotoBlob, loadRefs, uid } from './store.js';
import { pickMedia, athleteMedia } from './vault.js';
import * as A from './assets.js';
import { TPL, GRAPHIC_TEMPLATES, SIZES, drawSlide, defaults, TEMPLATES } from './templates.js';
// the portal letter picks its own layout and wording in a rotation, so a model's values never replace those
const noRotation = d => Object.fromEntries(Object.entries(d || {}).filter(([k, v]) => !['layout', 'seed', 'words', 'pair'].includes(k) && v !== '' && v != null));
import { analyzeAsset, describe } from './analyze.js';
import { readRequest, readEdit, buildVideo, applyOps, graphicData, RECIPES } from './director.js';
import { matchStyle, styleList, STYLE_KEYWORDS } from './styles.js';
const STYLE_NAME = Object.fromEntries(STYLE_KEYWORDS.map(k => [k.id, k.label.split(' (')[0]]));
import { Player } from './video.js';
import { totalDur, layout, FILTERS, TRANSITIONS, CAPTION_STYLES } from './timeline.js';
import { autoCaptions } from './captions.js';

let AI_STATE = null; // {provider} or {error}
export async function aiStatus(force) {
  if (AI_STATE && !force) return AI_STATE;
  AI_STATE = await ai({ mode: 'ping' });
  return AI_STATE;
}
const CAROUSELS = { portal: ['portal', 'stats', 'quote', 'contact'], stats: ['news', 'stats', 'list', 'contact'], commit: ['commit', 'stats', 'quote', 'contact'], offer: ['offer', 'stats', 'contact'], deal: ['deal', 'quote', 'contact'], gameday: ['gameday', 'stats', 'contact'], news: ['news', 'stats', 'quote', 'contact'] };
const isVideo = k => k === 'short' || k === 'long';

export function aiView(el, E) {
  const P = E.project, D = P.data; D.chat ||= []; D.assets ||= {};
  const vid = isVideo(P.kind);
  el.className = 'ed';
  el.style.gridTemplateColumns = 'minmax(0,1fr) minmax(340px,480px)';
  el.innerHTML = `
    <section class="stage">
      <div class="canvaswrap"><canvas class="view" data-view></canvas></div>
      ${vid ? `<div class="tlbar" style="border-top:1px solid var(--line);justify-content:center"><button class="btn sm iconbtn" data-play>${ICON.play}</button><span class="time mono" data-time></span><input type="range" min="0" max="1000" value="0" data-scrub style="max-width:420px"></div>` : '<div class="slides" data-slides></div>'}
    </section>
    <aside class="r" style="padding:0;gap:0">
      <div class="chat">
        <div style="padding:12px 14px;border-bottom:1px solid var(--line)" data-aistate><div class="aistate"><span class="dot" style="background:var(--dim)"></span>Checking the AI…</div></div>
        <div class="msgs" data-msgs></div>
        <div class="composer">
          <div class="assets" data-assets></div>
          <div class="box"><textarea rows="1" data-in placeholder="${vid ? 'e.g. make a 30 second workout edit, fast cuts on the beat, punchy colors' : P.kind === 'carousel' ? 'e.g. portal profile carousel for this athlete, red accent' : 'e.g. commitment graphic to Texas Tech, gold accent'}"></textarea>
            ${vid ? `<button class="btn ghost iconbtn" data-song title="Add a song: an MP3, or a video to take its sound from" style="font-size:17px">♪</button>` : ''}
            <button class="btn ghost iconbtn" data-attach title="Add clips, photos or music">${ICON.clip}</button>
            <button class="btn hot iconbtn" data-send title="Send">${ICON.send}</button></div>
          <div class="row" data-sugg></div>
        </div>
      </div>
    </aside>`;
  const view = $('[data-view]', el); let player = null, slide = 0;
  const img = A.img(D.assets);
  if (vid) {
    player = new Player(view, E, t => { const T = totalDur(D) || 1; $('[data-time]', el).textContent = `${t.toFixed(1)}s / ${T.toFixed(1)}s`; const s = $('[data-scrub]', el); if (s && document.activeElement !== s) s.value = Math.round(t / T * 1000); });
    $('[data-play]', el).onclick = () => { player.toggle(); upd(); }; const upd = () => { const b = $('[data-play]', el); if (b) b.innerHTML = player.playing ? ICON.pause : ICON.play; };
    setInterval(upd, 300);
    $('[data-scrub]', el).oninput = e => player.seek(e.target.value / 1000 * totalDur(D));
    A.setOnLoaded(() => player.redraw()); E.player = player;
  } else {
    A.setOnLoaded(() => paint());
  }
  function paint() {
    if (vid) return player.redraw();
    const s = D.slides[Math.min(slide, D.slides.length - 1)]; const [W, H] = SIZES[D.size] || SIZES['4x5'];
    view.width = W; view.height = H; drawSlide(view.getContext('2d'), W, H, s, D.style, null, img);
    const box = $('[data-slides]', el); if (!box) return;
    box.innerHTML = D.slides.length > 1 ? D.slides.map((x, i) => `<div class="slide ${i === slide ? 'on' : ''}" data-i="${i}" style="aspect-ratio:${W}/${H}"><canvas width="128" height="${Math.round(128 * H / W)}"></canvas><i>${i + 1}</i></div>`).join('') : '';
    $$('.slide', box).forEach((d, i) => { const x = d.querySelector('canvas').getContext('2d'); x.scale(128 / W, 128 / W); drawSlide(x, W, H, D.slides[i], D.style, null, img); d.onclick = () => { slide = i; E.slide = i; paint(); }; });
  }

  /* ---------- chat rendering ---------- */
  const msgs = $('[data-msgs]', el);
  function renderMsgs() {
    msgs.innerHTML = (D.chat.length ? '' : `<div class="msg ai"><span class="aimark">${ICON.spark}</span><div class="bub"><p><b>What should we make?</b></p><p style="color:var(--mute)">${vid ? 'Add your clips (and a song if you want it cut to the beat), then tell me the kind of edit. I watch the footage for the best moments, cut it, add the look, text, transitions and captions. You can fix anything after in Timeline mode.' : 'Tell me the post: who it\'s for, what happened, and the vibe. I pick the template, fill it in from Legacy ARM and style it. Switch to Manual mode to fine-tune.'}</p><p style="color:var(--mute)">Name a style to get it, like ${vid ? '"cinematic style", "audio mic\'d up style" or "captions throughout style"' : '"portal letter style", "stat graphic style" or "height lineup style"'}.</p><div class="acts"><button class="btn sm" data-act="styles">See all style keywords</button></div></div></div>`) +
      D.chat.map(m => m.role === 'user' ? `<div class="msg me">${esc(m.text)}</div>` : `<div class="msg ai"><span class="aimark">${ICON.spark}</span><div class="bub">${m.text.split('\n').filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('')}${m.steps?.length ? `<div class="steps">${m.steps.map(s => `<span>✓ ${esc(s)}</span>`).join('')}</div>` : ''}${m.acts ? `<div class="acts">${m.acts.map(a => `<button class="btn xs" data-act="${a[0]}">${esc(a[1])}</button>`).join('')}</div>` : ''}</div></div>`).join('');
    msgs.scrollTop = msgs.scrollHeight;
    $$('[data-act]', msgs).forEach(b => b.onclick = () => act(b.dataset.act));
  }
  function act(a) {
    if (a === 'manual') E.setMode('manual');
    else if (a === 'attach') attach();
    else if (a === 'export') { E.setMode('manual'); setTimeout(() => vid ? E.exportVideo?.() : $('[data-png]')?.click(), 400); }
    else if (a === 'export_nomusic') { E.setMode('manual'); setTimeout(() => E.exportVideo?.(false, { noMusic: true }), 400); }
    else if (a === 'play') { player?.seek(0); player?.play(); }
    else if (a === 'captions') runCaptions();
    else if (a === 'keyhelp') keyHelp();
    else if (a === 'styles') showStyles();
  }
  function showStyles() {
    const mine = styleList(vid ? 'video' : 'graphic'), other = styleList(vid ? 'graphic' : 'video');
    say(`Say one of these in your request and I'll make that style. Small typos are fine, and the look still changes a little each time so posts don't repeat.\n${mine.join('\n')}\n${vid ? 'For graphics (start a graphic project): ' : 'For videos (start a video project): '}${other.map(x => x.split(':')[0]).join(', ')}.`, [], [['manual', vid ? 'Open Timeline' : 'Open Manual mode']]);
  }
  function say(text, steps, acts) { D.chat.push({ role: 'ai', text, steps, acts, at: Date.now() }); renderMsgs(); E.dirty(); }
  function typing(on) { let t = $('.typing', msgs); if (on && !t) { msgs.insertAdjacentHTML('beforeend', `<div class="msg ai typing-wrap"><span class="aimark">${ICON.spark}</span><div class="bub"><div class="typing"><i></i><i></i><i></i></div><span class="mono" data-tstat></span></div></div>`); msgs.scrollTop = msgs.scrollHeight; } if (!on) $('.typing-wrap', msgs)?.remove(); }
  const tstat = s => { const t = $('[data-tstat]', msgs); if (t) t.textContent = s; };

  /* ---------- attachments ---------- */
  function renderAssets() {
    const recs = Object.values(D.assets).sort((a, b) => (a.added || 0) - (b.added || 0));
    $('[data-assets]', el).innerHTML = recs.slice(-8).map(r => `<span class="asset">${r.kind === 'video' ? `<img src="${r.thumb || ''}">` : r.kind === 'image' ? `<img data-ai-thumb="${r.id}">` : '<span style="width:34px;height:34px;display:grid;place-items:center;background:#16271d;border-radius:5px">♪</span>'}${esc(r.name.slice(0, 18))}</span>`).join('') + (recs.length > 8 ? `<span class="mono">+${recs.length - 8} more</span>` : '');
    for (const r of recs) { if (r.kind === 'video' && !r.thumb) A.videoThumb(r.id, D.assets).then(() => renderAssets()); if (r.kind === 'image') A.url(r.id, D.assets).then(u => { const i = $(`[data-ai-thumb="${r.id}"]`, el); if (i && u) i.src = u; }); }
  }
  async function attach(files) {
    files = files || await pickMedia(vid ? 'video/*,image/*,audio/*' : 'image/*', true, { athleteId: P.athlete_id }); if (!files.length) return;
    const bz = busy($('.stage', el), 'Adding files');
    try { await A.importFiles(files, D.assets, { onProgress: (i, n, name) => bz.set(i / n, name) }); E.dirty(); renderAssets(); toast(`${files.length} file${files.length > 1 ? 's' : ''} added`); }
    catch (e) { toast(e.message); } finally { bz.done(); }
  }
  $('[data-attach]', el).onclick = () => attach();
  const songBtn = $('[data-song]', el);
  if (songBtn) songBtn.onclick = async () => {
    const files = await pickMedia('audio/*,video/*', false, { athleteId: P.athlete_id }); if (!files.length) return;
    const bz = busy($('.stage', el), files.some(f => !/^audio/.test(f.type)) ? 'Taking the sound out of the video' : 'Adding the song');
    try { for (const r of Object.values(D.assets)) if (r.kind === 'audio') delete D.assets[r.id]; const [sid] = await A.importSongs(files, D.assets); (D.audio || []).forEach(a => { a.asset = sid; a.in = 0; }); E.dirty(); renderAssets(); toast('Song added. Tell me the edit and I\'ll cut it to the beat.'); }
    catch (e) { toast(e.message); } finally { bz.done(); }
  };
  el.addEventListener('dragover', e => e.preventDefault());
  el.addEventListener('drop', e => { e.preventDefault(); attach([...e.dataTransfer.files]); });

  /* ---------- AI status ---------- */
  async function showStatus() {
    const st = await aiStatus(); const box = $('[data-aistate]', el);
    const on = st?.provider;
    box.innerHTML = `<div class="aistate"><span class="dot" style="background:${on ? 'var(--green)' : 'var(--amber)'}"></span><span class="grow">${on ? (st.provider === 'Groq + Gemini' ? 'Smart AI is on: Gemini watches the clips, Groq plans and writes' : `Smart AI is on (${esc(st.provider)} only)`) : 'Built-in editor. Simple requests only until the free AI keys are added.'}</span>${on && st.provider === 'Groq + Gemini' ? '' : `<button class="btn xs" data-kh>${on ? 'Add the other key' : 'How to turn on'}</button>`}</div>`;
    const kh = $('[data-kh]', box); if (kh) kh.onclick = keyHelp;
  }
  function keyHelp() {
    say('The smart AI uses two free services, each for what it does best. Someone 18 or older makes the keys and adds them to your Supabase, about five minutes each, at no cost.\nGroq does the thinking: it plans the edit, writes the text and captions, and handles athlete names and details, since it doesn\'t keep what you send. Sign in at console.groq.com, open API Keys and create one. In Supabase, open the legacy-crm project, then Edge Functions, then Secrets, and save it with the name GROQ_API_KEY.\nGemini watches the footage: it finds the best moments and only ever sees frames from your clips, never names or athlete info. Make a key at aistudio.google.com and save it in the same place with the name GEMINI_API_KEY. On Gemini\'s free plan, Google can use what you send to improve its models, which is why it only gets the clips.\nEither key works alone, but with only the Gemini key, Gemini also gets athlete details, so add Groq first. The Studio starts using a key as soon as it\'s saved. The keys stay hidden in Supabase, so nobody using the Studio can see them.', [], [['manual', 'Keep editing in Manual mode']]);
  }

  /* ---------- the main loop ---------- */
  async function send(text) {
    text = String(text || '').trim(); if (!text) return;
    if (/^(what |which |show |list |see )?(all )?(the )?(styles?|style keywords?|keywords?|style list)( (are there|can i (use|say)|do you know))?\??$/i.test(text)) { D.chat.push({ role: 'user', text, at: Date.now() }); $('[data-in]', el).value = ''; showStyles(); return; }
    D.chat.push({ role: 'user', text, at: Date.now() }); renderMsgs(); typing(true);
    $('[data-in]', el).value = '';
    const named = matchStyle(text, vid ? 'video' : 'graphic');
    try {
      const st = await aiStatus();
      await autoMedia(text).catch(e => console.warn('vault media', e));
      // watch the footage first
      if (vid) {
        const recs = Object.values(D.assets).filter(r => (r.kind === 'video' || r.kind === 'audio') && (!r.an || r.an.v !== 2 || (r.kind === 'video' && !r._kf)));
        let i = 0; for (const r of recs) { i++; tstat(`${r.kind === 'video' ? 'Watching' : 'Listening to'} ${r.name} (${i} of ${recs.length})`); await analyzeAsset(r.id, D.assets, { onProgress: p => tstat(`Watching ${r.name} · ${Math.round(p * 100)}%`) }).catch(e => console.warn(e)); }
        if (st?.provider) {
          const need = Object.values(D.assets).filter(r => r.kind === 'video' && !r.look && r._kf?.length);
          if (need.length) { tstat('Looking at your clips'); const res = await ai({ mode: 'look', clips: need.slice(0, 8).map(r => ({ id: r.id, frames: r._kf.slice(0, 4).map(k => k.src) })) }); for (const [id, look] of Object.entries(res?.looks || {})) if (D.assets[id]) D.assets[id].look = String(look).slice(0, 300); }
        }
      }
      let result;
      if (st?.provider) { tstat('Planning the edit'); result = await askModel(text, named); if (result?.error) { console.warn('AI error', result.error); result = null; } }
      if (!result) result = localBrain(text);
      // a style the person named by keyword always wins over the AI's own pick (the look inside it still rotates)
      if (named && result?.plan) {
        const pl = result.plan, v = pl.video || pl, set = named.set;
        if (named.kind === 'video' && vid) { for (const k of ['recipe', 'micdMode', 'micdStyle', 'textStyle', 'gameStyle', 'tapeStyle', 'captions']) if (set[k] != null && !(k === 'captions' && /\bcaptions?\b/i.test(text) && !/throughout|whole|all the way/i.test(text))) v[k] = set[k]; delete v.segments; v.styleKeyword = named.id; }
        if (named.kind === 'graphic' && !vid) { pl.template = set.template; if (pl.graphic) pl.graphic.template = set.template; if (set.layout) pl.graphicLayout = set.layout; if (set.client != null) pl.client = set.client; pl.styleKeyword = named.id; }
      }
      typing(false);
      await apply(result, text);
    } catch (e) { console.error(e); typing(false); say('Something went wrong on my side: ' + (e.message || e) + '. Your project is safe. Try again, or switch to Manual mode.'); }
  }
  /* When an athlete is named (or picked) and nothing is attached, use their media from Legacy ARM. */
  async function autoMedia(text) {
    const low = text.toLowerCase(), rx = w => new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
    const named = state.athletes.find(a => { const n = athleteName(a).toLowerCase(), l = (a.last_name || '').toLowerCase(); return (n && low.includes(n)) || (l.length > 3 && rx(l).test(text)); });
    const ath = named || state.athletes.find(a => a.id === P.athlete_id);
    if (!ath) return;
    const has = k => Object.values(D.assets).some(r => r.kind === k);
    const kind = vid ? 'video' : 'image';
    if (has(kind)) return;
    tstat(`Getting ${athleteName(ath)}'s ${vid ? 'clips' : 'photos'} from Legacy ARM`);
    const files = await athleteMedia(ath.id, kind, vid ? 6 : 1);
    if (!files.length && !vid) { const pb = await athletePhotoBlob(ath).catch(() => null); if (pb) files.push(new File([pb], slug(athleteName(ath)) + '.jpg', { type: pb.type || 'image/jpeg' })); }
    if (vid && files.length && !has('image')) files.push(...await athleteMedia(ath.id, 'image', 2));
    if (!files.length) return;
    await A.importFiles(files, D.assets); renderAssets(); E.dirty();
    const v = files.filter(f => /^video/.test(f.type)).length, ph = files.length - v;
    D._autoNote = `Used ${[v && `${v} clip${v > 1 ? 's' : ''}`, ph && `${ph} photo${ph > 1 ? 's' : ''}`].filter(Boolean).join(' and ')} of ${athleteName(ath)} from Legacy ARM`;
  }
  async function askModel(text, named) {
    const ath = state.athletes.find(a => a.id === P.athlete_id);
    const refs = await loadRefs().catch(() => []);
    const clips = Object.values(D.assets).filter(r => r.kind !== 'file').sort((a, b) => (a.added || 0) - (b.added || 0));
    const vids = clips.filter(r => r.kind === 'video');
    const body = {
      mode: 'chat', message: text,
      project: { kind: P.kind, size: D.size, title: P.title, athlete: ath ? { name: athleteName(ath), ...athleteFields(ath), level: ath.level, status: ath.status } : null, now: summary() },
      clips: vids.map((r, i) => describe(r, i)), photos: clips.filter(r => r.kind === 'image').map(r => r.name), music: clips.filter(r => r.kind === 'audio').map(r => describe(r, 0)),
      athletes: state.athletes.slice(0, 40).map(a => ({ id: a.id, name: athleteName(a), position: a.position, school: a.school?.short_name || a.school?.name, grad: a.grad_year, status: a.status, stats: a.stats?.stats || null })),
      presets: state.presets.filter(p => (vid ? isVideo(p.kind) : !isVideo(p.kind))).map(p => ({ name: p.name, type: p.post_type, kind: p.kind, template: p.template_id, style: p.style, notes: p.notes })),
      references: refs.slice(0, 30).map(r => ({ type: r.post_type, title: r.title, notes: r.notes, look: r.ai_notes, colors: r.palette })),
      templates: (vid ? TEMPLATES : GRAPHIC_TEMPLATES).map(t => ({ id: t.id, name: t.name, group: t.group, fields: t.fields.map(f => f.id) })),
      options: { recipes: Object.keys(RECIPES), filters: Object.keys(FILTERS), transitions: Object.keys(TRANSITIONS), captions: Object.keys(CAPTION_STYLES) },
      history: D.chat.slice(-12, -1).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', text: m.text })),
      styles: styleList(vid ? 'video' : 'graphic'),
      named_style: named ? { id: named.id, style: named.label, use: named.set } : null
    };
    return ai(body);
  }
  function summary() {
    if (vid) { layout(D); return { size: D.size, seconds: +totalDur(D).toFixed(1), clips: D.main.map((c, i) => ({ i, type: c.type, file: D.assets[c.asset]?.name, in: c.in, out: c.out, speed: c.speed, look: c.fx?.filter, transition: c.trans?.type, card: c.card?.template })), texts: D.text.map((x, i) => ({ i, text: x.text || x.data?.headline || x.data?.name, at: x.start, dur: x.dur })), captions: { on: D.captions?.on, style: D.captions?.style, words: D.captions?.words?.length || 0 }, music: D.audio.map(a => D.assets[a.asset]?.name), style: D.style, lastPlan: D.lastPlan || null }; }
    return { size: D.size, style: D.style, slides: D.slides.map(s => ({ template: s.template, data: Object.fromEntries(Object.entries(s.data).filter(([k]) => k !== 'photoFx')) })), caption: D.caption };
  }
  /* What the built-in editor can do without a model. */
  function localBrain(text) {
    const fresh = vid ? !D.main?.length : !D.aiTouched;
    const creating = /\b(make|create|build|edit (me|this|a|an)|turn (this|these|it)|put together|cut (me|a|an|this)|design|new)\b/i.test(text);
    if (fresh || (creating && !readEdit(text, P).length)) return { plan: readRequest(text, { kind: P.kind }), local: true };
    const ops = readEdit(text, P);
    if (ops.length) return { ops, local: true };
    return { reply: `I can't follow that one yet without the smart AI. Right now I understand things like "make a 30 second workout edit", "captions on, pop style", "black and white", "faster", "make it 15 seconds", "add text "Day 1"", "cut out the pauses", or "red accent". Or switch to Manual mode and change it directly.`, local: true, acts: [['manual', 'Open Manual mode'], ['keyhelp', 'Turn on smart AI']] };
  }
  async function apply(res, text) {
    const steps = [];
    if (D._autoNote) { steps.push(D._autoNote); delete D._autoNote; }
    let reply = res.reply || '';
    const plan = res.plan || null;
    if (plan?.athleteId || plan?.athlete) { const a = state.athletes.find(x => x.id === plan.athleteId || athleteName(x).toLowerCase() === String(plan.athlete || '').toLowerCase()); if (a) { P.athlete_id = a.id; plan.athleteId = a.id; E.setAthlete?.(a.id); steps.push('For ' + athleteName(a)); } }
    if (plan && plan.kind && plan.kind !== P.kind && !(isVideo(plan.kind) && vid) && !(!isVideo(plan.kind) && !vid)) {
      say(reply || `That sounds like a ${plan.kind === 'carousel' ? 'carousel' : isVideo(plan.kind) ? 'video' : 'graphic'}, and this project is a ${vid ? 'video' : 'graphic'}. Start a new one from Make and paste the same request.`, [], [['manual', 'Stay here']]); return;
    }
    if (plan && vid) {
      const v = plan.video || plan;
      const hasFootage = Object.values(D.assets).some(r => r.kind === 'video' || r.kind === 'image');
      if (!hasFootage) { say(reply || 'Add your clips first, from this device or the Legacy ARM vault (and a song if you want it cut to the beat), then send that again. I\'ll watch them for the best moments.', [], [['attach', 'Add clips']]); D.pending = text; return; }
      const b = buildVideo(P, { ...v, size: plan.size || v.size, style: plan.style || v.style, athleteId: plan.athleteId }, D.assets);
      D.lastPlan = { ...v, size: D.size }; D.aiTouched = true;
      const R = RECIPES[v.recipe] || RECIPES.highlight;
      const vids = D.main.filter(c => c.type === 'video'), cards = D.main.filter(c => c.type === 'card');
      const music = D.audio[0] ? D.assets[D.audio[0].asset] : null;
      steps.push(`${R.label}: ${b.total.toFixed(1)}s long, ${D.size === '9x16' ? 'vertical' : D.size === '16x9' ? 'horizontal' : D.size}`);
      if (b.gamehl) steps.push(`Highlight tape style: ${b.gamehl}`);
      if (b.textpost) steps.push(`On-screen text style: ${b.textpost}`);
      if (b.micd) steps.push(`Mic'd up style: ${b.micd}`);
      if (b.tape) steps.push(`Workout tape style: ${b.tape} (the next tape gets a different one)`);
      steps.push(`${vids.length} shots from ${b.clips} clip${b.clips === 1 ? '' : 's'}${music?.an?.bpm ? `, cut to ${music.name} at ${music.an.bpm} BPM` : ''}`);
      const tset = [...new Set(D.main.slice(1).map(c => c.trans?.type).filter(t => t && t !== 'cut'))]; if (tset.length) steps.push('Transitions: ' + tset.map(t => TRANSITIONS[t].toLowerCase()).join(', '));
      const look = vids[0]?.fx?.filter; if (look && look !== 'none') steps.push('Look: ' + FILTERS[look].label.toLowerCase());
      const slow = vids.filter(c => c.speed < 1).length; if (slow) steps.push(`Slow motion on ${slow} big moment${slow > 1 ? 's' : ''}`);
      if (cards.length) steps.push('Cards: ' + cards.map(c => TPL[c.card.template]?.name).join(', '));
      if (D.text.length) steps.push(`${D.text.length} text callout${D.text.length > 1 ? 's' : ''}`);
      if (!b.music) steps.push('No song added, so cuts follow the action instead of a beat');
      if (b.needsCaptions) { steps.push('Writing captions'); renderMsgs(); await runCaptions(true).then(n => { steps[steps.length - 1] = n ? `Captions: ${n} words, ${CAPTION_STYLES[D.captions.style].toLowerCase()} style` : 'No clear talking found for captions'; }).catch(() => { steps[steps.length - 1] = 'Captions need the speech model, which didn\'t load. Use "Type the words" in Manual mode.'; }); }
      if (v.styleKeyword) steps.unshift('Style you asked for: ' + (STYLE_NAME[v.styleKeyword] || v.styleKeyword));
      if (!reply) reply = res.local ? `Here's your ${R.noun}. Press play. Tell me what to change, like "faster", "black and white" or "add text "Day 1"", or fix it by hand in Timeline mode.` : 'Done. Press play and tell me what to change.';
      player.seek(0); setTimeout(() => player.play(), 300);
    } else if (plan && !vid) {
      const ath = state.athletes.find(a => a.id === (plan.athleteId || P.athlete_id));
      if (plan.size && plan.size !== D.size) D.size = plan.size;
      D.style = { ...D.style, ...(plan.style || {}) };
      const keepPhoto = D.slides[0]?.data?.photo;
      if (P.kind === 'carousel') {
        const list = plan.slides?.length ? plan.slides : (CAROUSELS[plan.template] || D.slides.map(s => s.template)).map(t => ({ template: t }));
        D.slides = list.filter(s => TPL[s.template]).map((s, i) => ({ id: D.slides[i]?.id || uid(), template: s.template, data: { ...graphicData(s.template, plan, ath), ...noRotation(s.data), ...(keepPhoto && TPL[s.template].fields.some(f => f.id === 'photo') ? { photo: s.data?.photo || keepPhoto } : {}) }, layers: [] }));
      } else {
        const tid = plan.graphic?.template || plan.template || D.slides[0].template;
        D.slides[0] = { ...D.slides[0], template: TPL[tid] ? tid : D.slides[0].template, data: { ...graphicData(TPL[tid] ? tid : D.slides[0].template, plan, ath), ...noRotation(plan.graphic?.data), ...(keepPhoto ? { photo: keepPhoto } : {}) } };
      }
      if (plan.graphicLayout && D.slides[0]) D.slides[0].data.layout = plan.graphicLayout;
      if (plan.client != null && D.slides[0]) D.slides[0].data.client = !!plan.client;
      // use an attached photo if the slides have none
      const photo = Object.values(D.assets).filter(r => r.kind === 'image').sort((a, b) => (b.added || 0) - (a.added || 0))[0];
      if (photo) for (const s of D.slides) if (TPL[s.template].fields.some(f => f.id === 'photo') && !s.data.photo) s.data.photo = photo.id;
      if (plan.caption) D.caption = plan.caption; else if (!D.caption && ath) D.caption = autoCaption(plan, ath);
      D.aiTouched = true; slide = 0;
      steps.push(P.kind === 'carousel' ? `${D.slides.length} slides: ${D.slides.map(s => TPL[s.template].name).join(', ')}` : `Template: ${TPL[D.slides[0].template].name}`);
      steps.push(`${{ '4x5': 'Feed size (4:5)', '1x1': 'Square', '9x16': 'Story size (9:16)', '16x9': 'Wide (16:9)' }[D.size] || D.size}, accent color ${D.style.accent}`);
      if (!D.slides.some(s => s.data.photo) && D.slides.some(s => TPL[s.template].fields.some(f => f.id === 'photo'))) steps.push('No photo yet. Attach one, or add photos for this athlete in Legacy ARM');
      if (D.caption) steps.push('Wrote a caption for the post');
      if (!reply) reply = res.local ? 'Here it is. Tell me what to change, or open Manual mode to edit any text, photo or color.' : 'Here it is. Tell me what to change.';
      paint();
    }
    if (res.ops?.length) {
      const r = applyOps(P, res.ops, D.assets, D.lastPlan);
      steps.push(...r.done); if (r.plan) D.lastPlan = r.plan;
      const talk = Object.values(D.assets).some(x => x.kind === 'video' && x.an?.speech?.length);
      if ((r.needsCaptions || (vid && D.captions?.on && talk)) && !D.captions.words?.length) { const n = await runCaptions(true).catch(() => null); steps.push(n ? `Captions: ${n} words` : n === 0 ? 'No clear talking found for captions' : 'Captions need the speech model, which didn\'t load. Use "Type the words" in Timeline mode.'); }
      if (!reply) reply = r.done.length ? 'Done.' : 'I couldn\'t make that change. Try Manual mode.';
      if (vid) { player.redraw(); if (r.plan) { player.seek(0); setTimeout(() => player.play(), 300); } } else paint();
    }
    E.dirty();
    const acts = res.acts || (vid ? [['play', 'Play from the start'], ['manual', 'Fine-tune in Timeline'], ['export', 'Export MP4'], ...(D.audio?.length ? [['export_nomusic', 'Export without the song']] : [])] : [['manual', 'Fine-tune in Manual'], ['export', 'Download']]);
    say(reply, steps, acts); suggs();
  }
  async function runCaptions(quiet) {
    const bz = quiet ? null : busy($('.stage', el), 'Making captions');
    try { const words = await autoCaptions(P, D.assets, { onProgress: (p, m) => { bz?.set(p, m); tstat(m || ''); } }); D.captions.words = words; D.captions.on = words.length > 0; D.captions._ph = null; player?.redraw(); E.dirty(); return words.length; }
    finally { bz?.done(); }
  }
  function autoCaption(plan, a) {
    const n = athleteName(a), sch = plan.school || a.school?.short_name || '';
    const t = plan.template;
    if (t === 'commit') return `${n} is committed${sch ? ' to ' + sch : ''}. The work paid off.\n\n#LegacySportsAdvisors`;
    if (t === 'portal') return `${n} is in the transfer portal. Coaches, reach out to Legacy Sports Advisors.\n\n#TransferPortal #LegacySportsAdvisors`;
    if (t === 'offer') return `Blessed to receive an offer${sch ? ' from ' + sch : ''}. ${n} keeps stacking.\n\n#LegacySportsAdvisors`;
    if (t === 'stats') return `${n} showed out${plan.opponent ? ' against ' + plan.opponent : ''}.\n\n#LegacySportsAdvisors`;
    return '';
  }

  /* ---------- composer ---------- */
  const inp = $('[data-in]', el);
  inp.oninput = () => { inp.style.height = 'auto'; inp.style.height = Math.min(160, inp.scrollHeight) + 'px'; };
  inp.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(inp.value); } };
  $('[data-send]', el).onclick = () => send(inp.value);
  function suggs() {
    const list = vid ? (D.main?.length ? ['Faster, more cuts', 'Black and white', 'Captions on, pop style', 'Make it 15 seconds', 'Add text "Day 1"'] : ['Make a 30 second workout edit cut to the beat', 'Highlight reel with slow-mo on the best plays', 'Clean interview clip, cut the pauses, clean captions', 'Hype edit with glitch transitions']) : (D.aiTouched ? ['Make the accent red', 'Use the serif font', 'Try a different template', 'Write a caption'] : P.kind === 'carousel' ? ['Portal profile carousel for this athlete', 'Season recap carousel', 'Commitment carousel'] : ['Commitment graphic', 'Game recap stats graphic', 'Offer graphic', 'Breaking news graphic']);
    $('[data-sugg]', el).innerHTML = list.map(s => `<button class="chip" data-s="${esc(s)}">${esc(s)}</button>`).join('');
    $$('[data-s]', el).forEach(b => b.onclick = () => { inp.value = b.dataset.s; inp.focus(); });
  }
  suggs();
  renderMsgs(); renderAssets(); showStatus(); paint();
  if (E.firstPrompt) { const p = E.firstPrompt; E.firstPrompt = null; setTimeout(() => send(p), 200); }
  return { refresh() { renderMsgs(); renderAssets(); paint(); }, destroy() { player?.destroy(); el.style.gridTemplateColumns = ''; } };
}
