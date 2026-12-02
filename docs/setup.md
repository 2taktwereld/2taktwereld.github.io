# 2taktwereld Store setup

Website and application source for **2taktwereld Store**. GitHub Pages stores its profile in the browser. The local Node.js version uses SQLite.

## Run locally

Use Node.js 24 or later. Run `npm ci` and `npm run dev`, then open http://127.0.0.1:4173. For a production run, use `npm run build` and `npm start`. Local Node binds to loopback. Run the compiled app with `npm start` after building to use SQLite and server-configured players. A static preview and GitHub Pages use browser storage and leave external players disabled. GitHub Pages uses the existing deployment workflow and serves the contents of `dist`. To verify static behavior locally, build with `npm run build -- --mode pages` and run `npm exec -- vite preview`.

## Access lock

Set `TIM_MOVIES_PASSCODE` in the local `.env` and restart the Node server. The server serves the lock screen and its artwork until the password is accepted. The form submits automatically once the password is complete. Playback activity from the local player or a supported VidNest stream keeps the app unlocked. The app relocks after five minutes without tracked playback. The header lock button ends the session immediately. Emboser does not send supported playback events to the app, so the five-minute timer continues there.

The static build shows the same password screen, submits automatically, and relocks after five minutes without tracked local playback. Unlocking is remembered across reloads in the same tab until the deadline. The build contains a salted password verifier. GitHub Pages serves the build publicly, so the browser-side screen provides a privacy lock for casual visitors. For enforced authentication, use a host that checks access before serving the app. To update the static passcode, set `TIM_MOVIES_PASSCODE` in the ignored local `.env`, run `node --env-file-if-exists=.env scripts/update-static-passcode.mjs`, then build and deploy the updated verifier. Keep the actual passcode in the local environment.

## Discovery and optional data sources

Search movies, series, and people without an API credential. The bundled selection now includes additional films from the 1920s through 2026 using [Wikidata structured data](https://www.wikidata.org/wiki/Wikidata:Licensing). Selected archive posters use public-domain artwork hosted by Wikimedia Commons. Cards try the other artwork format if a poster or backdrop fails. With TMDB configured, missing art is looked up as cards approach the viewport. The app can try alternate TMDB artwork, including for titles known by their IMDb ID. Selected titles use [Wikimedia Commons public-domain title logos](https://commons.wikimedia.org/wiki/Commons:Licensing) when a poster or backdrop cannot be shown. Titles without verified images show a text card. Use the homepage decade shortcuts or the Decade filter to browse film eras, and Surprise Me to open a title outside your viewing history. Continue Watching artwork opens the player directly. Wikidata supplies film facts, aliases, original languages, and available credits. TVmaze supplies series metadata, ratings, cast, artwork, and episode lists. The local installation can additionally import the official IMDb non-commercial datasets with `npm run imdb:import`. Keep the downloaded data and private credentials in the local data directory or environment file.

For enhanced artwork, trailers, discovery, and regional availability, optionally add a personal TMDB v3 API key in **Profile & Settings**. The Express environment can also use `TMDB_API_KEY` from the local `.env`. The Pages build never contains a deployment credential. Use **Check connections** to see which sources are reachable. [TMDB setup](https://developer.themoviedb.org/docs/getting-started)

Original-language filters use source metadata. Verified audio and subtitle filters search tracks detected on this device in linked local files. Translated descriptions and titles do not determine playback languages.

## Your profile and playback

Profile and preference changes save automatically. Pending changes are retried when the app reopens after a refresh. The save indicator shows when changes are ready to export. Search My List by title or narrow it to movies or series. Continue Watching uses the last available player saved for that title or show and displays the saved player on its cards. A linked file remains available in the source picker.

## Transfer a profile

1. Open **Profile & Settings → Export Profile** on the first device.
2. Transfer the dated JSON file to your other device.
3. Open **Import Profile**, then choose **Merge Profile** or **Replace Profile**.

Version 2 files include profile settings, avatar, library flags, language preferences, watch history and statistics, playback provider, and movie and episode progress. Version 1 backups still import. Merge matches titles by source identifiers, preserves separate episode progress, and uses newer progress and preference timestamps. Viewing sessions use stable IDs across exports, so importing the same backup again does not add the same viewing time. Older aggregate watch times merge conservatively using the larger value.

The file contains personal viewing information. It excludes API keys, linked videos, and subtitle files. Relink your local media on the destination device to use its saved position and available tracks.

## Playback and accessibility

**Continue Watching** reopens saved movie or episode positions. A completed episode advances the picker to the next listed episode when available. The local player and enabled VidNest integrations record supported playback events. Movies open in VidNest when it is enabled and no local file is linked. The source buttons switch players directly. Refresh player reloads the selected player and preserves the latest known position for local media and VidNest. Emboser has no verified playback-event or resume interface. Enter seconds or a timestamp such as 42:15 and save it to the title or episode. Copy the saved time and seek there manually in Emboser. Authorized external players are offered only when enabled by the local operator. Public Pages uses the local player, official trailers, and links to availability.

**Profile & Settings → Language & Accessibility** separates website, catalog metadata, audio, and subtitle preferences. English and Dutch are available for the main interface. The local **Audio & Subtitles** panel lists tracks exposed by the browser and accepts linked SRT or WebVTT subtitles. Embedded playback uses the provider’s own controls for audio and subtitles. Browser audio track support varies, including browsers that expose only the default file audio.

See [LEGAL.md](../LEGAL.md) for data sources, privacy, and playback terms.
