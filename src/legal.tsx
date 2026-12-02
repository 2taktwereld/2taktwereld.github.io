import {useState} from 'react';
import {Overlay} from './ui';

export type LegalSection='disclaimer'|'privacy'|'copyright'|'terms'|'about';
export const legalSections:{id:LegalSection;label:string}[]=[
  {id:'disclaimer',label:'Legal Disclaimer'},
  {id:'privacy',label:'Privacy Policy'},
  {id:'copyright',label:'Copyright Notice'},
  {id:'terms',label:'Terms of Use'},
  {id:'about',label:'About & Credits'}
];

export function LegalModal({section:initialSection,close}:{section:LegalSection;close:()=>void}) {
  const [section,setSection]=useState(initialSection);
  const title=legalSections.find(page=>page.id===section)?.label||'About & Credits';
  return <Overlay title={title} onClose={close} wide>
    <div className="legal-modal">
      <div className="overlay-heading"><p className="eyebrow">TIM MOVIES</p><h2>{title}</h2></div>
      <nav className="legal-nav" aria-label="Legal and about pages">
        {legalSections.map(page=><button type="button" key={page.id} className={section===page.id?'active':''} aria-current={section===page.id?'page':undefined} onClick={()=>setSection(page.id)}>{page.label}</button>)}
      </nav>
      {section==='disclaimer'&&<article className="legal-content">
        <p>TIM MOVIES is an independent personal project. It is not affiliated with, sponsored by, or endorsed by IMDb, TMDB, JustWatch, VidNest, or Emboser. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
        <p>Film and television names, metadata, ratings, artwork, trailers, and availability may be incomplete, inaccurate, region-dependent, or changed by their sources. Check the original provider for current information.</p>
        <p>TIM MOVIES does not claim ownership of or a license to third-party movies, television programs, artwork, or video streams. Where an external playback provider is enabled, playback is delivered by that provider, not hosted by TIM MOVIES.</p>
        <p>External playback through VidNest or Emboser is unavailable on GitHub Pages. It requires a local server with the provider explicitly enabled after verification of distribution rights and applicable terms. Local media and official trailers remain available where supported.</p>
        <p>This notice is informational and is not legal advice.</p>
      </article>}
      {section==='privacy'&&<article className="legal-content">
        <p>The optional local password lock uses a session cookie. TIM MOVIES uses browser storage for the TMDB API key and linked personal video and subtitle files. On GitHub Pages the key is sent directly to TMDB; in local server mode it is sent to the app server for catalog requests. Linked media files are not uploaded.</p>
        <p>On GitHub Pages the browser lock stores its timeout in the current tab. The build files remain publicly accessible. Your profile and library are stored in your browser. The local server version stores them in SQLite and binds to loopback. GitHub and external services may process connection information. The full imported IMDb database is only available in local server mode.</p>
        <p>IMDb data is imported from its official datasets. JustWatch availability is supplied through TMDB. Their services and policies are separate from TIM MOVIES.</p>
        <p>TMDB requests use <a href="https://api.themoviedb.org" target="_blank" rel="noreferrer">api.themoviedb.org</a>; artwork loads from <a href="https://image.tmdb.org" target="_blank" rel="noreferrer">image.tmdb.org</a>. Official trailers load from YouTube only when opened. These services may receive network and request information under their own policies.</p>
        <p>VidNest and Emboser playback are disabled by default. If an operator enables them after rights verification, those providers receive the browser connection and requested title/episode information. Their privacy practices and downstream domains have not been verified. See their <a href="https://vidnest.fun" target="_blank" rel="noreferrer">VidNest</a> and <a href="https://emboser.com" target="_blank" rel="noreferrer">Emboser</a> sites.</p>
        <p>Use <strong>Delete All User Data</strong> in Profile &amp; Settings to remove the app's stored profile, library, browser key, and linked browser media.</p>
      </article>}
      {section==='copyright'&&<article className="legal-content">
        <p>Copyright and other intellectual-property rights remain with their respective owners. TIM MOVIES does not claim ownership of third-party audiovisual works, artwork, or streams. No third-party video is hosted by TIM MOVIES; user-linked local files remain in the user's browser.</p>
        <p>The app uses IMDb and TMDB information and JustWatch availability data. VidNest and Emboser embed integrations are currently disabled because distribution rights have not been verified.</p>
        <p>To report a suspected infringement or request removal of a TIM MOVIES reference, use the repository's <a href="https://github.com/2taktwereld/2taktwereld.github.io/issues/new" target="_blank" rel="noreferrer">GitHub issue form</a>. Include the work, the relevant TIM MOVIES screen or URL, the rights holder, and a way to verify your authority. Issues are public; do not post sensitive personal information. For formal notices, use the applicable legal process and seek advice as needed.</p>
        <p>The operator can review and remove or disable material under their control, including an app-side integration. They cannot remove media hosted by an external service. No response deadline or automated takedown system is currently provided.</p>
      </article>}
      {section==='terms'&&<article className="legal-content">
        <p>Use TIM MOVIES only for lawful personal purposes and in accordance with applicable laws and the terms of each service. Do not use the app to download, capture, redistribute, or bypass access controls for third-party streams. Only link local media that you are authorized to use.</p>
        <p>External playback integrations remain disabled unless an administrator separately records that the provider's distribution rights and terms have been verified and enables that provider in server configuration. The operator must not treat a provider's public embed API or a claim that it does not host files as proof of authorization.</p>
        <p>Third-party services operate independently and may change or stop working. TIM MOVIES does not warrant their availability, accuracy, safety, or licensing. External hosting does not by itself excuse the operator or user from legal obligations.</p>
        <p>IMDb, TMDB, and JustWatch provide data and metadata. VidNest and Emboser are unverified playback integrations and remain disabled unless an administrator has independently verified the rights and terms and explicitly enables them.</p>
        <p>TMDB API use is subject to its <a href="https://www.themoviedb.org/api-terms-of-use" target="_blank" rel="noreferrer">API Terms of Use</a> and <a href="https://www.themoviedb.org/terms-of-use" target="_blank" rel="noreferrer">Terms of Use</a>. IMDb use is subject to its <a href="https://www.imdb.com/conditions" target="_blank" rel="noreferrer">Conditions of Use</a> and the applicable dataset license.</p>
        <p>No VidNest or Emboser terms of service or privacy policy were located in the public pages reviewed. Do not enable either integration until the provider supplies applicable terms and written distribution authorization.</p>
      </article>}
      {section==='about'&&<article className="legal-content">
        <p>TIM MOVIES is an independent private-use film library. Its interface and personal profile/library features are part of this project.</p>
        <ul>
          <li><a href="https://www.imdb.com" target="_blank" rel="noreferrer">IMDb</a> — facts and ratings from official IMDb datasets, used under the applicable license.</li>
          <li><a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">TMDB</a> — live metadata, artwork, recommendations, and regional availability. Attribution is provided in the site footer.</li>
          <li><a href="https://www.justwatch.com" target="_blank" rel="noreferrer">JustWatch</a> — streaming availability data supplied through TMDB.</li>
          <li><a href="https://vidnest.fun" target="_blank" rel="noreferrer">VidNest</a> — implemented embed integration for <code>vidnest.fun</code>; disabled pending licensing, terms, privacy, and downstream-domain verification.</li>
          <li><a href="https://emboser.com" target="_blank" rel="noreferrer">Emboser</a> — implemented embed integration for <code>emboser.com</code>; disabled pending licensing, terms, privacy, and downstream-domain verification.</li>
        </ul>
        <p>The provider pages document the following top-level embed formats: VidNest at <code>https://vidnest.fun/movie/&lt;TMDB_ID&gt;</code> and <code>/tv/&lt;TMDB_ID&gt;/&lt;SEASON&gt;/&lt;EPISODE&gt;</code>; Emboser at <code>https://emboser.com/movie/?mid=…</code> and <code>/tv/?mid=…&amp;s=…&amp;e=…</code>. Their downstream media domains are not disclosed or audited.</p>
        <p><a href="https://www.youtube-nocookie.com" target="_blank" rel="noreferrer">YouTube's no-cookie embed host</a> is used for official trailers on user action. See <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">YouTube Terms</a>.</p>
        <p>Provider licensing and distribution rights for VidNest and Emboser could not be verified from the public information reviewed on 30 November 2026. VidNest describes content aggregated from multiple sources. Emboser describes itself as scraping public sources and directs copyright notices to original providers. These statements are not evidence of a license. No provider terms or privacy policy were located at the linked sites or common <code>/terms</code>, <code>/terms-of-service</code>, and <code>/privacy</code> paths. Keep both providers disabled until written authorization, applicable terms, privacy practices, and all delivery domains are verified.</p>
      </article>}
    </div>
  </Overlay>;
}
