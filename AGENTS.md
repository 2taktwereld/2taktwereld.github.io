# TIM MOVIES development

Run `npm ci` and `npm run build` before delivery. Verify both the Express app and the static Pages mode when changing shared features. Use Node.js 24 or later.

- `shared/personal.mjs` owns validation, portable profile versions, merging, playback positions and viewing sessions. The SQLite adapter is in `server/storage.mjs`. The static browser adapter is in `src/browser-storage.mjs`.
- `shared/catalog.mjs` owns catalog combination and filters. `shared/open-catalog.mjs` contains TVmaze and Wikidata adapters, CORS-compatible requests, throttling and caching. Local and browser entry points are `server/catalog.mjs` and `src/browser-catalog.mjs`.
- Pages builds load the public discovery selection in `shared/public-catalog.json`. Add only verified title metadata and link artwork only when its rights are verified. Keep local IMDb dataset rows and credentials out of the static module graph, build output, and repository changes.
- `src/player.tsx` and `src/tracks.tsx` handle local playback and options. Accept external player messages only from the selected provider origin and active frame, and check title and episode identifiers. Never claim availability for tracks an integration does not expose.
- Profile autosave queues field-level edits in `src/profile-autosave.ts`. Keep credentials separate and flush pending edits before exporting or replacing a profile. Lazy artwork looks up visible titles with TMDB or IMDb IDs. Use verified Commons title logos only as a fallback for poster and backdrop art.
- Keep profile imports transactional. Preserve older backup compatibility, keep secrets and files out of exports, and reuse stable viewing session IDs when calculating totals.
- The Express server remains loopback-only. External playback requires the existing operator authorization settings. Static Pages keeps external provider gates closed.
- The static lock uses a public salted verifier. Keep the passcode in the ignored local environment and document that Pages files remain public.
- Put new interface strings in `src/locale.ts`. UI language, metadata language, audio and subtitle settings are separate.
