# 2taktwereld.github.io

## TMDB setup

To use live TMDB features, create a TMDB account first, then follow the [official getting-started guide](https://developer.themoviedb.org/docs/getting-started) to request your own v3 API key. Add it under **Profile & Settings**. The key is stored in that browser, sent to the app server only for catalog requests, and excluded from profile exports. Do not put an API key in source files or commit it to the repository. The starter catalog works without a key.

Use **Export Data** in Profile & Settings to save a JSON backup. **Delete All User Data** clears the profile, library and watch history, browser-stored TMDB key, and linked video and subtitle files. This action cannot be undone; export first if you want to keep a backup.

TIM MOVIES does not set cookies. It uses browser storage for your TMDB key and linked media, and the app server stores your profile and library. Catalog data, ratings, trailers, and streaming availability come from third parties and may be incomplete or change.

See [LEGAL.md](./LEGAL.md) for the legal disclaimer, privacy policy, copyright reporting process, terms, provider review, and credits. Unverified VidNest and Emboser playback integrations are disabled by default.