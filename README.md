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

## Media: Legacy ARM vault, Google Drive, this device

Add media opens one picker for every editor:
- **Legacy ARM media vault**: photos and clips already filed under an athlete in Legacy ARM. AI mode pulls an athlete's vault photos or clips by itself when you name them and nothing is attached.
- **Upload from this device**: photos can be filed under an athlete in Legacy ARM as you upload. Videos stay on the device unless you tick Videos too, because Supabase's free plan has 1 GB of file storage. Files over 50 MB always stay on the device.
- **Google Drive**: pick photos and videos from Drive. They're filed in Legacy ARM as a link only, so they use no Supabase storage. Legacy ARM's athlete Media panel has the same From Google Drive button.

### Turning on Google Drive (once, free, about 10 minutes)
An adult's Google account may be needed for Google Cloud.
1. console.cloud.google.com: create a project named Legacy Apps.
2. APIs & Services, Library: turn on the Google Drive API and the Google Picker API.
3. OAuth consent screen: External, app name Legacy Apps, add your email, and add each teammate's Google email under Test users.
4. Credentials: create an OAuth client ID, type Web application, with https://apsframes12.github.io under Authorized JavaScript origins.
5. Credentials: create an API key, restricted to websites https://apsframes12.github.io/* and to the Google Picker API.
6. Put both in `js/config.js` (`GOOGLE = { clientId, apiKey }`) here and in Legacy ARM. Both are public IDs.

The apps ask only for the drive.file permission, so they see just the files someone picks.

## Demo

Add `?demo` to the address to try it with fake data and no sign-in.
