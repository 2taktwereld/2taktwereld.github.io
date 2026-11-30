# TIM MOVIES development

## Architecture

- `src/main.tsx` owns navigation, personal state, and dialog history.
- `src/browse.tsx`, `src/details.tsx`, `src/library.tsx`, and `src/player.tsx` implement the main screens. `src/ui.tsx` contains shared card, artwork, loading, shelf, and dialog components.
- `src/lib.ts` contains the JSON API client and IndexedDB video and subtitle access. `src/types.ts` describes client data contracts. `src/styles.css` owns the responsive design and loads Tailwind CSS.
- `server/index.mjs` serves Vite in development and the production bundle otherwise. `server/catalog.mjs` owns TMDB requests, IMDb enrichment, catalog search, and recommendations. `server/storage.mjs` owns SQLite and input validation.
- `server/editorial.json` contains a small starter selection from TMDB public title metadata and official IMDb dataset records. Keep IDs cross-checked. Use real source data and distinguish editorial selections from live popularity.
- `scripts/import-imdb.mjs` streams official gzipped TSVs and atomically installs a separate searchable SQLite catalog. `scripts/datasets.mjs` owns downloads and decompression.

## Working rules

- Keep the app suitable for private, personal use. Preserve loopback binding and never expose provider credentials through client bundles or responses.
- Use IMDb's official non-commercial exports for IMDb facts. Keep IMDb, TMDB, and JustWatch attribution visible. Fill absent metadata from a documented source or render an unavailable state.
- Keep movie and TV keys type-qualified. Cross-reference via IMDb IDs whenever available. Never display a TMDB score as an IMDb rating.
- Keep personal metadata and browser-local media independent of catalog refreshes. Validate backups transactionally and preserve the existing library if a restore fails.
- Keep interactions keyboard-accessible and respect reduced motion. Use the shared controls and keep hover movement independent of surrounding layout.
- Run `npm run build` before delivery. For changes to catalog, media, or persistence, start the server and verify the affected flow end to end. Update README.md and PROGRESS.md for significant changes.
