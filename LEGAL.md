# TIM MOVIES — Legal, Privacy, Copyright, Terms, and Credits

Last reviewed: 30 November 2026

This document describes the current implementation and a preliminary review of linked provider information. It is not legal advice or a legal determination that any third-party content is licensed. Obtain legal review before public or commercial deployment.

## Legal Disclaimer

TIM MOVIES is an independent project. It is not affiliated with, sponsored by, or endorsed by IMDb, TMDB, JustWatch, VidNest, or Emboser. This product uses the TMDB API but is not endorsed or certified by TMDB.

TIM MOVIES does not claim ownership of, or a license to, third-party films, television programs, artwork, trailers, or video streams. Metadata, ratings, artwork, and availability may be inaccurate, incomplete, region-dependent, or changed by their sources. Check the original service for current information.

When an external playback provider is enabled, it delivers video from its own service or sources; TIM MOVIES does not host that third-party video. External hosting does not remove or transfer any legal responsibility that may apply to TIM MOVIES, its operator, the provider, or a user.

The requested statement “This site does not store any files on its server” would be inaccurate for this implementation. The app server stores profile and library data in `data/personal.sqlite` and can store the imported IMDb database in `data/imdb.sqlite`. User-linked video and subtitle files are stored in browser IndexedDB, not uploaded to the app server. The app does not host third-party movie or television video files.

## Privacy Policy

### Information and storage

- The optional local password lock uses a first-party session cookie. It contains a random session identifier. The session expires after five minutes without tracked playback or when the user locks the app. The static build stores an unlock deadline in the current browser tab. Its lock is a browser privacy screen and the build files remain publicly accessible.
- The TMDB v3 API key is stored in browser local storage. It is sent in a request header only for catalog requests that need TMDB.
- Linked personal video and subtitle files are stored in the browser's IndexedDB. They are not uploaded to the app server.
- Profile and library information, including playback history and language preferences, is stored in SQLite in local mode or browser storage on GitHub Pages. Imported IMDb data is kept in the local catalog. Profile exports include personal viewing data and exclude API credentials, linked video and subtitle files.
- The current server binds to loopback for private local use. An operator who changes the binding or deploys a remote server must reassess access controls, retention, privacy notices, and applicable law.

### Third-party requests

The app requests public catalog data from Wikidata and TVmaze, with optional metadata from TMDB and linked artwork from the relevant source. Requests can include search text or title IDs. See [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing) and [TVmaze API attribution](https://www.tvmaze.com/api). Official trailers are embedded from `www.youtube-nocookie.com` only after a user opens a trailer; a link to YouTube is also provided.

VidNest and Emboser playback are disabled by default. If an operator enables an integration, the user's browser connects to that provider and sends the requested TMDB title or episode identifier in the URL. The providers may receive network and device information and may load other domains. Their privacy terms and downstream delivery domains have not been verified. A provider link can also take a user to that provider's own site.

Third-party sites operate under their own privacy practices. TIM MOVIES cannot control their collection, cookies, tracking, redirects, or retention. The current disabled-by-default setting avoids loading VidNest and Emboser players unless an operator explicitly enables them after review.

Use **Delete All User Data** in Profile & Settings to clear the app's stored profile, library, viewing history, browser TMDB key, and linked browser media.

## Copyright Notice and Reporting

Copyright and other intellectual-property rights remain with their respective owners. TIM MOVIES does not claim ownership of third-party audiovisual works, artwork, or streams. Users must only link local media they are authorized to use.

To report a suspected infringement or request removal of a TIM MOVIES reference, submit a report through the [repository's GitHub issue form](https://github.com/2taktwereld/2taktwereld.github.io/issues/new). Include the title, the relevant TIM MOVIES screen or URL, the rights holder, and enough information to verify your authority. GitHub issues are public; do not include sensitive personal information. For formal notices, use the applicable legal process and seek advice as needed.

The operator can review and remove or disable material under their control, including an app-side integration. TIM MOVIES cannot remove content from a third-party host. There is no automated takedown system or response-time guarantee.

## Terms of Use

Use TIM MOVIES only for lawful personal purposes and in accordance with applicable laws and third-party service terms. Do not use the app to download, capture, redistribute, or bypass access controls for third-party streams. Do not link local files unless you have the right to use them.

Third-party services are independent and may change or stop working. Their content, safety, availability, and licensing are not guaranteed. The fact that a provider offers an embed or says it does not host files is not proof that the provider has distribution rights. External hosting does not remove the operator's legal responsibilities.

TMDB API use is subject to the [TMDB API Terms of Use](https://www.themoviedb.org/api-terms-of-use) and [TMDB Terms of Use](https://www.themoviedb.org/terms-of-use). IMDb use is subject to its [Conditions of Use](https://www.imdb.com/conditions) and the applicable official-dataset license. These terms can change; consult the current terms directly.

The TMDB API terms reviewed on 30 November 2026 require TMDB attribution, prohibit commercial use without a separate written agreement, and limit caching of API information to six months. This app's catalog cache is 45 minutes; operators must still follow the current terms. IMDb exports are official non-commercial datasets and must only be used within their applicable license.

## About and Credits

- **IMDb** — title facts, ratings, and credits from official IMDb datasets, used under the applicable license. The app displays IMDb attribution.
- **TMDB** — live title metadata, artwork, recommendations, and regional availability. See the [TMDB API terms](https://www.themoviedb.org/api-terms-of-use). Attribution is displayed in the site footer.
- **JustWatch** — streaming-availability data supplied through TMDB; TIM MOVIES does not claim an independent JustWatch integration.
- **VidNest** — code integration targets `https://vidnest.fun/movie/<TMDB_ID>` and `https://vidnest.fun/tv/<TMDB_ID>/<SEASON>/<EPISODE>`. Its public page describes an embed API and content aggregated from multiple sources. Authorization to distribute the requested content has not been verified.
- **Emboser** — code integration targets `https://emboser.com/movie/?mid=<TMDB_ID>` and `https://emboser.com/tv/?mid=<TMDB_ID>&s=<SEASON>&e=<EPISODE>`. Its public page describes free movie/TV embeds and says it scrapes publicly available sources; its disclaimer directs copyright claims to original providers. This is not evidence of authorization.
- **YouTube** — official trailers use `https://www.youtube-nocookie.com`; see [YouTube Terms](https://www.youtube.com/t/terms).

- **Wikidata** — public structured facts and identifiers used under [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing). Commons images have their own licenses.
- **TVmaze** — public series and episode metadata and artwork, with [TVmaze API attribution](https://www.tvmaze.com/api). TVmaze scores are labeled separately from IMDb ratings.

### Provider review and current status

| Provider | Exact top-level domains used or linked | Terms / licensing evidence reviewed | Status |
|---|---|---|---|
| TMDB | `api.themoviedb.org`, `image.tmdb.org`, `www.themoviedb.org` | Official API Terms and Terms of Use are published at the links above. The operator must comply with attribution, use, and other current terms. | Optional source for enhanced metadata, artwork, and live TMDB features. |
| IMDb | `www.imdb.com` | IMDb Conditions of Use and official dataset terms. | Dataset import and IMDb attribution are used by the app. |
| JustWatch | Availability is received through TMDB; external comparison link points to `www.themoviedb.org`. | No direct JustWatch API integration is implemented here. | Availability data is attributed to JustWatch. |
| VidNest | `vidnest.fun`; downstream media domains are not disclosed in the reviewed documentation. | The homepage documents embed routes and says content is aggregated from multiple sources. No licensing grant or clear terms/privacy page was found. Common `/terms`, `/terms-of-service`, and `/privacy` paths returned 404 when checked on 30 November 2026. | **Disabled. Rights, terms, privacy, downstream hosts, and tracking remain unverified.** |
| Emboser | `emboser.com`; downstream media domains are not disclosed in the reviewed documentation. | The homepage documents embed routes and says it scrapes public sources; its DMCA disclaimer directs claims to original providers. No licensing grant or clear terms/privacy page was found. Common `/terms`, `/terms-of-service`, and `/privacy` paths returned 404 when checked on 30 November 2026. | **Disabled. Rights, terms, privacy, downstream hosts, and tracking remain unverified.** |
| YouTube | `www.youtube-nocookie.com`, `www.youtube.com` | YouTube Terms are linked above. | Only official trailers; iframe is created after user action. |

The VidNest homepage includes Google Tag Manager/Analytics code. Whether the embedded player uses that or additional tracking was not verified. The exact video-source domains used behind either streaming embed were not disclosed in the reviewed pages. These are unresolved legal, privacy, and security risks.

### Playback safeguards and administrator controls

VidNest and Emboser are both off by default. The server reports either provider as available only when both of that provider's server-only environment settings are set to `true`:

- `VIDNEST_LICENSE_VERIFIED` and `VIDNEST_ENABLED`
- `EMBOSER_LICENSE_VERIFIED` and `EMBOSER_ENABLED`

Keep both settings false unless the operator has independently verified written distribution authorization, current terms, privacy practices, and all delivery domains. These server settings let an administrator disable either provider individually; users cannot enable providers from the browser.

If a provider is enabled, its iframe is created only after user action and uses a `no-referrer` policy. The browser enforces cross-origin isolation. For playback progress the app checks the provider origin, selected title and episode, and active iframe. This reduces some risks but cannot guarantee the provider's page or media is safe, prevent all navigation inside the frame, or eliminate third-party tracking. There is no app feature to download external streams. The provider is visibly identified during playback.

