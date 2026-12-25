# Legacy Studio · sports content studio

Legacy Studio makes sports graphics, carousels, short videos and long videos for Legacy Sports Advisors, in the Legacy look. It is its own app, on the same sign-in as Legacy ARM and ProgramFit.

- **Live:** `apsframes12.github.io/legacy-studio/` (same address as Legacy ARM and ProgramFit, so one sign-in opens all three).
- **App:** plain HTML, CSS and JavaScript, no build step. GitHub Pages serves it as is.
- **Data:** the Legacy ARM Supabase project (`legacy-crm`). Studio tables: `studio_presets`, `studio_refs`, `studio_projects`, private storage bucket `studio`. Setup SQL in `supabase/migration-studio.sql` (already applied).
- **AI:** Supabase Edge Function `studio-ai` (code in `supabase/functions/studio-ai`), with two free services saved as Edge Function secrets. Gemini (`GEMINI_API_KEY`) watches the footage and only gets video frames. Groq (`GROQ_API_KEY`) plans edits, writes text and captions, and handles athlete details. Either works alone; with neither, AI mode uses the built-in editor.

## Two ways to work

- **AI mode:** describe what you want ("make a 30 second workout edit cut to the beat"). The Studio watches the clips (action peaks, scene changes, talking), finds the music's beat, then cuts, styles, adds text, cards, transitions and captions. Follow-up messages change it ("faster", "black and white", "captions on, pop style").
- **Manual mode / Timeline:** templates and free layers for graphics; a timeline for video with cut (S), trim, reorder, speed, looks, transitions, text, stat pops, lower thirds, full-screen cards, music, ducking, captions and beat snapping.

## What runs where

- Everything is made in the browser for free. Video export uses WebCodecs through [Mediabunny](https://mediabunny.dev) (MPL-2.0, in `vendor/`), so exporting needs Chrome, Edge or Safari on a computer.
- Auto captions run Whisper in the browser (Transformers.js). The first run downloads the speech model.
- Footage stays on the computer it was added from (browser storage). Photos, logos and music under 50 MB also go to the `studio` bucket so projects open anywhere. Clips can be backed up from the Timeline export panel.
- **Send to Legacy ARM** uploads the finished post to the athlete's media and adds a draft to the Legacy ARM content queue.

## Demo

Add `?demo` to the address to try it with fake data and no sign-in.
