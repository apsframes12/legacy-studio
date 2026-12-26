// Legacy Studio AI: the creative director behind AI mode.
// Two free AI services, each doing what it's best at:
// - Gemini (secret GEMINI_API_KEY) watches footage: it only ever gets video frames, never athlete names or details.
// - Groq (secret GROQ_API_KEY) plans the edit, writes text and captions, and handles anything with athlete info.
// Either one works alone if only its key is set. Only signed-in team members can call this. Keys never leave Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

// Models, best first. If one is retired or out of free requests, the next one is tried.
// Groq retires model IDs from time to time ("model does not exist"), so the list below is only a preference:
// each call first checks Groq's live model list (/openai/v1/models, cached 30 min) and falls back to any working chat model.
const GROQ_TEXT_PREF = ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile', 'moonshotai/kimi-k2-instruct', 'qwen/qwen3-32b', 'openai/gpt-oss-20b', 'llama-3.1-8b-instant'];
const GROQ_VISION_PREF = ['meta-llama/llama-4-maverick-17b-128e-instruct', 'meta-llama/llama-4-scout-17b-16e-instruct', 'qwen/qwen3.8-27b']; // up to 3 images a request
let groqModels: { at: number; ids: string[] } | null = null;
async function groqLive(key: string): Promise<string[] | null> {
  if (groqModels && Date.now() - groqModels.at < 30 * 60 * 1000) return groqModels.ids;
  try {
    const r = await fetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: 'Bearer ' + key } });
    if (!r.ok) { console.log('groq models list ' + r.status); return null; }
    const j = await r.json();
    const ids = (j.data || []).filter((m: any) => m.active !== false).map((m: any) => String(m.id));
    groqModels = { at: Date.now(), ids }; return ids;
  } catch (e) { console.log('groq models list failed ' + String(e)); return null; }
}
// not chat models: speech, safety filters, text-to-speech
const notChat = (id: string) => /whisper|guard|tts|playai|orpheus|distil|compound|prompt-guard|safeguard/i.test(id);
async function groqPick(key: string, kind: 'text' | 'vision'): Promise<string[]> {
  const pref = kind === 'text' ? GROQ_TEXT_PREF : GROQ_VISION_PREF;
  const live = await groqLive(key);
  if (!live) return pref; // can't read the list: try the preferences and let errors move to the next one
  const ok = pref.filter(m => live.includes(m));
  if (kind === 'vision') return ok.length ? ok : live.filter(m => /llama-4|vision|vl\b/i.test(m)).slice(0, 2);
  const rest = live.filter(m => !ok.includes(m) && !notChat(m)).sort((a, b) => (/70b|120b|large|maverick|kimi/i.test(b) ? 1 : 0) - (/70b|120b|large|maverick|kimi/i.test(a) ? 1 : 0));
  return [...ok, ...rest].slice(0, 4);
}
const GEMINI_VISION = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-2.5-flash'];
const GEMINI_TEXT = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash'];
let lastModel = '';

const DIRECTOR = `You are the creative director and editor inside Legacy Studio, the content tool of Legacy Sports Advisors, a sports agency that works with football players on the transfer portal, high school recruiting and NIL deals. You make sports media at the level of Bleacher Report, House of Highlights, Overtime and CBS Sports: bold, clean, confident and professional. Never cheesy, no emojis inside graphics, nothing that looks generic or AI-made.

How each kind of edit is made:
- Workout or training edit: driven by the music. Cut every 1 or 2 beats (about 0.5 to 1 second at 120 BPM). Punchy color, zoom punches on the beat, flash transitions on downbeats, one or two slow-motion moments on the most explosive reps, a short title card with a small kicker (like "Day 1" or "Off-season") and a strong word or two. No captions unless someone talks.
- Highlight reel: the best plays only, 1.5 to 3 seconds each, building to the best play last. Whip or zoom transitions used sparingly, slow motion on the top play, stat pops with real numbers, an intro card with name, position and class, an end card with contact.
- Hype edit: the fastest pacing, a cut on every beat, glitch and flash transitions, pop captions for any voice, stat pops.
- Interview or talking clip: cut out the pauses (jump cuts), clean captions, a lower third with name and role, light or no music, no flashy transitions.
- Long form recap (16:9): chapters with title cards, crossfades, clean captions, music low under any talking.
- Cinematic: slower shots, film look, fades and dips, slow motion, serif captions.
- Commitment video: gold or school-color look, builds to a commitment card at the end.
- Transfer portal letter (template "letter"): the player's thank-you letter that ends with entering the transfer portal. Use it whenever someone asks for a portal letter, a thank-you or farewell post. Fill first, last, school and years; fill nation (fan base) and city only when you are sure. Leave "letter" empty unless the request gives the words (the app writes it), and never send layout, seed or words: the app rotates the design so no two players look the same.
- Workout tape (recipe "tape"), mic'd up (recipe "micd"), clips with on-screen text the whole way (recipe "textpost") and game highlight tape (recipe "gamehl"): the app cuts these to the song's real beats and rotates the style itself, so send no segments, transitions or filter for them. For "micd" add "micdMode": "talk" when the player talks or "effort" when it's only effort sounds, and captions "none" unless the request asks for captions. For "textpost" put the on-screen words in "title" (use | between lines to change the text per drill) and captions "none".
- Stat graphic (template "statline"): one player's real numbers (fields stats as [{"v","l"}], heading like "Last 3 weeks" or "Career", game like "Week 6 | vs Alabama"); for two players also fill first2, last2 and stats2. Use the athlete data or the request only.
- Player comparison (template "comp"): fill "players" with one line per player: "Name | School or team | Height | Weight | Tag", our client first; stats and stats2 for a two-player stat comparison; headline if the request gives one.
- Graphics: one clear message, the name huge, little text. Use only real facts from the athlete data or the request. Never invent stats, schools, scores, dates or quotes. Leave a field empty instead.
Style names: the request may name one of the team's styles (the list comes in "styles", the words to say first, then what it is). If "named_style" is set, the person said that style's keyword: use exactly its recipe or template and the fields in "use", and don't pick another. If it isn't set, work out from the wording which of the listed styles the request means, even when it's worded loosely (for example "captions the whole time" is the captions throughout style, "him breathing and grunting, no talking" is audio mic'd up, "the one where the coach talks to the team" is huddle style), and use it. Only when the request clearly asks for a style by name and you can't tell which one, reply with one short question that names the two or three closest styles and return "plan": null.
The team's presets and reference notes (their own rules per kind of post) come before your defaults. Pick clip moments from the clip notes (best action times, talking parts, what each clip shows).

Reply with JSON only, in this shape:
{"reply": "one to three short, friendly sentences in plain words about what you made or what you need",
 "plan": null or a plan,
 "ops": [] }

A video plan: {"kind":"short" or "long","size":"9x16"|"16x9"|"1x1"|"4x5","recipe":one of options.recipes,"target":seconds,"pace":"beat"|"fast"|"medium"|"slow"|"speech","transitions":[from options.transitions],"filter":one of options.filters,"zoom":"punch"|"in"|"out"|"none"|"shake","slowmo":true|false,"captions":"none" or one of options.captions,"music_volume":0 to 1,"removeSilence":true|false,"title":"short title","kicker":"small text above the title","intro":{"template":"title" or a graphic template id,"data":{},"dur":seconds} or null,"outro":{...} or null,"segments":[{"clip":clip index,"in":seconds,"out":seconds,"speed":1,"transition":"cut","text":"optional callout"}],"texts":[{"text":"","at":seconds,"dur":seconds}],"stat_pops":[{"value":"","label":""}],"lower":{"name":"","role":""},"style":{"accent":"#hex","font":"anton"|"barlow"|"bebas"|"oswald"|"archivo"|"serif"},"athlete":"exact athlete name or empty"}
Only include "segments" when the clip notes let you choose specific moments; keep every in and out inside that clip's length. Leave out any key you don't need.
A graphic or carousel plan: {"kind":"graphic"|"carousel","template":template id,"size":"4x5"|"1x1"|"9x16","style":{...},"graphic":{"template":id,"data":{field:value}},"slides":[{"template":id,"data":{}}],"caption":"a social caption in the team's voice, at most two hashtags","athlete":"exact athlete name or empty"}
Ops change the current project: captions{on,style,color,highlight}, filter{value,clip}, transition{value,clip}, speed{clip,value}, trim{clip,in,out}, remove{clip}, move{clip,to}, zoom{value,clip}, text{text,at,dur,y,anim,color,bg}, remove_text{index}, accent{value}, font{value}, motion{value}, music_volume{value}, size{value}, field{slide,key,value}, template{slide,value}, add_slide{template,data}, remove_slide{slide}, pace{value}, target{value}, slowmo{value}, remove_silence{}, rebuild{}. Clip and slide numbers start at 0.
Use a plan to make something new or start over, and ops to change what exists. If the request needs footage and no clips are attached, ask for them and return "plan": null.`;

const clean = (t: string) => t.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
async function groq(key: string, kind: 'text' | 'vision', messages: unknown[], jsonOut = true) {
  let err = '';
  const models = await groqPick(key, kind);
  if (!models.length) throw new Error('groq: no ' + kind + ' model available on this account');
  for (const model of models) {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, temperature: 0.4, max_completion_tokens: 4000, ...(jsonOut ? { response_format: { type: 'json_object' } } : {}) })
    });
    if (r.ok) { const j = await r.json(); lastModel = model; return clean(j.choices?.[0]?.message?.content || ''); }
    err = 'groq ' + model + ' ' + r.status + ' ' + (await r.text()).slice(0, 160);
    console.log(err);
    if (r.status === 401) break; // bad key: no point trying other models
    if (r.status === 404 || /does not exist|decommissioned|not found/i.test(err)) groqModels = null; // the list changed: read it fresh next time
  }
  throw new Error(err);
}
async function gemini(key: string, models: string[], system: string, parts: unknown[], jsonOut = true) {
  let err = '';
  for (const model of models) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts }], generationConfig: { temperature: 0.4, ...(jsonOut ? { responseMimeType: 'application/json' } : {}) } })
    });
    if (r.ok) { const j = await r.json(); lastModel = model; return clean(j.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') || ''); }
    err = 'gemini ' + model + ' ' + r.status + ' ' + (await r.text()).slice(0, 160);
    console.log(err);
    if (r.status === 400 && /API key/i.test(err)) break;
  }
  throw new Error(err);
}
const img64 = (d: string) => ({ mime: (d.match(/^data:([^;]+);/) || [])[1] || 'image/jpeg', data: d.split(',')[1] || '' });
function parse(s: string) { try { return JSON.parse(s); } catch { const m = s.match(/\{[\s\S]*\}/); if (m) { try { return JSON.parse(m[0]); } catch { /* fall through */ } } return null; } }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
    const ok = await sb.rpc('is_team_member');
    if (ok.error || ok.data !== true) return json({ error: 'not_team' }, 403);
    const GROQ = Deno.env.get('GROQ_API_KEY'), GEM = Deno.env.get('GEMINI_API_KEY');
    const provider = GROQ && GEM ? 'Groq + Gemini' : GROQ ? 'Groq' : GEM ? 'Gemini' : null;
    const body = await req.json();
    if (body.mode === 'ping') console.log(JSON.stringify({ mode: 'ping', groq: !!GROQ, gemini: !!GEM }));
    if (body.mode === 'ping') {
      if (!provider) return json({ error: 'no_key' });
      const tm = GROQ ? (await groqPick(GROQ, 'text'))[0] || null : null;
      console.log(JSON.stringify({ mode: 'ping', groqModel: tm, groqListed: groqModels?.ids.length ?? null }));
      return json({ provider, model: tm || GEMINI_TEXT[0], vision: GEM ? 'Gemini' : 'Groq', thinking: GROQ && tm ? 'Groq' : 'Gemini' });
    }
    if (!provider) return json({ error: 'no_key' });

    if (body.mode === 'look') {
      // short descriptions of what each clip shows, so the director can pick moments
      const looks: Record<string, string> = {};
      const ask = 'Describe what this sports clip shows in one short sentence: the action, the setting, and anything notable (like a catch, a sprint, a lift, a celebration, someone talking to the camera). No intro words.';
      for (const c of (body.clips || []).slice(0, 8)) {
        const frames = (c.frames || []).slice(0, GEM ? 4 : 3);
        if (!frames.length) continue;
        try {
          // footage goes to Gemini when it's set up (frames only, no names); Groq's vision model is the backup
          const viaGroq = () => groq(GROQ!, 'vision', [{ role: 'user', content: [{ type: 'text', text: ask }, ...frames.slice(0, 3).map((f: string) => ({ type: 'image_url', image_url: { url: f } }))] }], false);
          let text = '';
          if (GEM) { try { text = await gemini(GEM, GEMINI_VISION, 'You describe sports footage briefly.', [{ text: ask }, ...frames.map((f: string) => { const i = img64(f); return { inline_data: { mime_type: i.mime, data: i.data } }; })], false); } catch (e) { if (!GROQ) throw e; text = await viaGroq(); } }
          else text = await viaGroq();
          looks[c.id] = text.trim().slice(0, 300);
        } catch (e) { looks[c.id] = ''; console.log('look failed', String(e)); }
      }
      console.log(JSON.stringify({ mode: 'look', model: lastModel, clips: Object.keys(looks).length, described: Object.values(looks).filter(Boolean).length }));
      return json({ looks, by: GEM ? 'Gemini' : 'Groq' });
    }

    if (body.mode === 'describe_ref') {
      const ask = `This is a reference post the team likes${body.post_type ? ' for ' + body.post_type + ' posts' : ''}.${body.notes ? ' Their note: ' + body.notes : ''} In two or three short sentences, describe the style to copy: layout, type (fonts, weight, case), colors, photo treatment, motion or editing feel if shown. Plain words, no intro.`;
      const viaGemini = () => gemini(GEM!, GEMINI_VISION, 'You are a sports media art director.', [{ text: ask }, { inline_data: { mime_type: img64(body.image).mime, data: img64(body.image).data } }], false);
      let text = '';
      if (GROQ) { try { text = await groq(GROQ, 'vision', [{ role: 'user', content: [{ type: 'text', text: ask }, { type: 'image_url', image_url: { url: body.image } }] }], false); } catch (e) { if (!GEM) throw e; text = await viaGemini(); } }
      else text = await viaGemini();
      console.log(JSON.stringify({ mode: 'describe_ref', model: lastModel, ok: !!text.trim() }));
      return json({ description: text.trim().slice(0, 600) });
    }

    if (body.mode === 'chat') {
      const ctx = { ...body }; delete ctx.mode; delete ctx.history;
      const history = (body.history || []).slice(-10).map((m: any) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: String(m.text || '').slice(0, 1500) }));
      const user = `Context (JSON):\n${JSON.stringify(ctx).slice(0, 12000)}\n\nRequest: ${body.message}`;
      const viaGemini = () => gemini(GEM!, GEMINI_TEXT, DIRECTOR, [{ text: history.map((h: any) => h.role + ': ' + h.content).join('\n') + '\n\n' + user }]);
      let text = '';
      if (GROQ) { try { text = await groq(GROQ, 'text', [{ role: 'system', content: DIRECTOR }, ...history, { role: 'user', content: user }]); } catch (e) { if (!GEM) throw e; console.log('groq failed, using gemini: ' + String(e).slice(0, 160)); text = await viaGemini(); } }
      else text = await viaGemini();
      const out = parse(text);
      console.log(JSON.stringify({ mode: 'chat', by: GROQ ? 'Groq' : 'Gemini', model: lastModel, parsed: !!out, plan: out?.plan ? (out.plan.kind || 'yes') : null, ops: Array.isArray(out?.ops) ? out.ops.length : 0 }));
      if (!out) return json({ error: 'bad_reply' });
      return json({ reply: out.reply || '', plan: out.plan || null, ops: Array.isArray(out.ops) ? out.ops : [], provider, model: lastModel });
    }
    return json({ error: 'unknown_mode' }, 400);
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
