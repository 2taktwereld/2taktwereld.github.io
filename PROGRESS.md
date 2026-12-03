# TIM MOVIES progress

## Implemented

- Responsive private cinema homepage, original TIM MOVIES branding, featured carousel, movie and TV shelves, and sticky navigation.
- Live TMDB integration and offline starter selections with real artwork and matched IMDb facts. Streaming IMDb bulk importer with full-text title and name search and an indexed credit database.
- Paginated browse and search, instant suggestions, filters, title details, filmographies, cast pages, official trailers, and regional JustWatch availability.
- Six library views backed by SQLite, manual and automatic progress, likes and dislikes, favorites, history, and personalized recommendations. The Home page shows My List directly below Continue Watching. Watch Later and Favorites are independent of playback status. Existing Watch Later entries with saved progress recover their viewing status.
- Browser-local video association, playback resume, subtitles, playback controls, avatar and catalog preferences, JSON backup and restore, and a full user-data reset.
- Time-aware home greeting, TMDB account/key setup guidance, and visible data-source and browser-storage notices. The app does not set cookies.
- VidNest and Emboser embed integrations remain in code but are disabled pending independent rights and terms verification. Iframe sandboxing and server-side per-provider licensing gates are in place.

## Configuration and limits

- Live TMDB calls use the v3 API key entered under Profile & Settings. The key stays in the user's browser and is not included in profile backups. Without one, the app uses its starter metadata and any locally imported IMDb data.
- The full IMDb catalog is independent of the starter selection. Import and refresh instructions are in README.md.
- A single local profile is supported. Media files and subtitles stay in the current browser and are constrained by browser codec support and storage quota.
- TMDB and IMDb report only the details they have for each title, actor, and region. Some independent titles have sparse metadata. IMDb principals are a subset of credits; TMDB supplies the additional cast and filmography where available.
- Catalog filters sort the current results from TMDB and locally available IMDb candidates. TMDB and IMDb use different popularity signals. Availability, trailers, and artwork can change upstream.

## Verification

TypeScript and the Vite production build pass. Browser and runtime verification results are recorded below as they are completed.

## Verification on 30 November 2026

- TypeScript and Vite production build passed. The production server returned the page and reported the imported IMDb catalog ready.
- The official IMDb TSV import completed in this workspace. Title and credit lookups, actor and director filmographies, title and person search, year and genre filters, and pagination passed against the imported catalog.
- Browser verification covered desktop and mobile layout, movie details, actor navigation, search suggestions, and genre filters.
- An isolated test profile passed local video and subtitle linking, play and pause, seeking, resume after reload, Continue Watching progress, library moves, profile changes, and JSON export. API checks passed for valid backup restore and rollback on invalid backups.
- TMDB authorization headers, IMDb ID joins, provider mapping, age ratings, trailers, actor credits, pagination, and response caching passed with controlled TMDB responses. A configured v3 API key later passed a live smoke test for trends, an official trailer, and regional providers.
- VidNest browser checks confirmed on-demand iframe creation, correct TMDB IDs for two movies, playback controls and an advancing position for the provider sample, iframe teardown, and continued access to trailers and regional providers.


- Automatic resume verification used live VidNest playback in a separate library. A movie and a selected TV episode both restored saved positions after reload. Switching episodes kept their positions separate.
- Catalog checks confirmed unique streaming providers, live TMDB season and episode data, and removal of rent and buy listings. Storage checks covered episode completion, separate episode positions, and backup round-trip.
- Library regression checks passed for legacy backups and the browser flow. A movie remained in Currently Watching, Watch Later, and Favorites after a reload with the same playback progress.

## Portable profiles, languages, and key-free discovery

- Shared SQLite and browser profile validation, JSON v2 transfers with v1 compatibility, deduplication and merge by playback and preference timestamp.
- Per-episode positions and completion, independent local movie progress, recent provider selection, viewing-session deduplication, manual tracking for Emboser and episode progress without external playback.
- English and Dutch main interface, separate metadata/audio/subtitle settings, available local tracks and custom subtitle options, browse filters for original language and locally verified tracks.
- CORS-compatible Wikidata and TVmaze discovery with optional TMDB and local IMDb data. Static builds use an open title selection instead of packaging the local IMDb dataset.

Remaining limits include browser-dependent access to native audio tracks, provider-owned embed language controls, and variable source data for older or less documented titles. Browser-local media files must be relinked on another device.

### Verification

- Built the Express production bundle and the static Pages bundle. Confirmed the static bundle uses the public catalog rather than the local IMDb selection.
- Exercised live key-free movie, TV and person search, original-language filtering, TVmaze episodes, TMDB-key search, and controlled metadata outages.
- Imported a local SQLite profile into the static build at phone width. Verified English/Dutch switching, export, old backup defaults, duplicate-session handling, invalid-import rollback, and a 625.5-second merge.
- Confirmed exact local playback resume after refresh, SRT and WebVTT track switching, subtitle restoration, and separate TV episode positions. Native multi-audio selection was tested with track fixtures because the verification browser did not expose native audio-track switching.

- Local production playback was verified with a live VidNest movie. Runtime detection now checks for Express on the current origin, so the built app uses the local server when available and keeps the static playback safeguards.

- The local Node app can require a password before serving the catalog, library, or application assets. The lock screen uses an original two-stroke dirt bike image. The static build also shows the password screen. Its browser-side lock uses a salted verifier and five-minute playback-based expiration. The underlying GitHub Pages files remain public.
- Version 1.2.2 pauses auto-lock while a movie or episode player is open and restarts the five-minute timer when playback is closed.
- Version 1.2.1 squares video iframe corners and removes their borders in fullscreen.
- Version 1.2.0 adds viewing, episode, and season progress bars and a December theme with candy-cane stripes, Santa hats, and motion-aware snowfall that stops when the player opens.
- Version 1.1.0 adds My List sorting, a random pick from filtered Watch Later results, and Undo after removing a title from Continue Watching.
- Version 1.0.3 explains the optional TMDB key beside the profile field and in the footer.
- Version 1.0.2 gives Continue Watching and My List → Currently Watching a visible, labeled Remove button below each title.
- Version 1.0.0 shows the build version in the footer and adds a removal control to Continue Watching and My List → Currently Watching. Removal preserves saved playback data.
- Added profile autosave with recovery after refresh, per-title or per-show player recall, library search and type filters, and artwork fallback with optional lazy TMDB lookups.
- Enabled movies default to VidNest when a local video is not linked. Added direct source switching, refresh controls, and copyable saved timestamps. Emboser positions can be saved as seconds or a timestamp, with manual seeking when returning.
- Expanded the no-key movie catalog by 114 titles and added verified public-domain posters where available. Added decade filtering and shortcuts, Surprise Me discovery, direct resume cards and quieter playback screens.
- Added automatic passcode submission and a five-minute playback-based lock timeout. The browser title, favicon, and site masthead use the 2taktwereld Store identity.
