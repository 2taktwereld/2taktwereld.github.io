import {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {version} from '../package.json';
import { Bookmark, ChevronDown, Clapperboard, Film, LockKeyhole, Menu, Search, Shuffle, Tv, UserRound } from 'lucide-react';
import {MotionConfig} from 'framer-motion';
import type {Actions,Availability,Entry,HomeData,Media,Patch,Personal,Person,Profile} from './types';
import {api, defaultProfile, distinct, patch, useAccessLock, useResource} from './lib';
import {Brand, Empty, IconButton, Loading, Overlay, Shelf} from './ui';
import {Browse,Hero} from './browse';
import {ActorPage,MovieDetails} from './details';
import {Library,Settings} from './library';
import {useProfileAutosave} from './profile-autosave';
import {WatchModal} from './player';
import {Snowfall,useDecemberTheme} from './december';
import {LegalModal,legalSections} from './legal';
import type {LegalSection} from './legal';
import {WebsiteLanguage,useLocale} from './locale';
import {StaticLock} from './static-lock';
import type {StaticAccess} from './static-lock';
import './styles.css';

type Screen = {kind:'title'|'watch';media:Media}|{kind:'person';person:Person}|{kind:'settings'}|{kind:'legal';section:LegalSection};
const filters=['q','type','genre','sort','shelf','year','decade','rating','runtime','originalLanguage'] as const;
const pages = [['home','Home'],['movies','Movies'],['tv','TV Shows'],['new','New & Popular']] as const;
const defaultGenres=['Action','Adventure','Animation','Comedy','Crime','Documentary','Drama','Family','Fantasy','History','Horror','Music','Mystery','Romance','Sci-Fi','Thriller','War','Western'];
const initialPersonal:Personal={profile:defaultProfile,library:[]};
const currentHash=()=>window.location.hash.slice(1)||'home';
const idFor=(media:Media,library:Entry[])=>library.find(x=>x.media.type===media.type&&(x.media.key===media.key||Boolean(media.imdbId&&x.media.imdbId===media.imdbId)||Boolean(media.id&&x.media.id===media.id)||Boolean(media.tvmazeId&&x.media.tvmazeId===media.tvmazeId)||Boolean(media.wikidataId&&x.media.wikidataId===media.wikidataId)));
function App({websiteLanguage,changeLanguage,staticAccess}:{staticAccess?:StaticAccess;websiteLanguage:Profile['websiteLanguage'];changeLanguage:(value:Profile['websiteLanguage'])=>void}){
  const t=useLocale();
  useAccessLock();
  const december=useDecemberTheme();
  const [hash,setHash]=useState(currentHash);
  const token=hash.split('?')[0];
  const args=new URLSearchParams(hash.split('?')[1]);
  const [personal,setPersonal]=useState<Personal>(initialPersonal);
  const [ready,setReady]=useState(false);
  useEffect(()=>{if(ready&&personal.profile.websiteLanguage!==websiteLanguage)changeLanguage(personal.profile.websiteLanguage);},[ready,personal.profile.websiteLanguage,websiteLanguage,changeLanguage]);
  const [savingMessage,setSavingMessage]=useState('');
  const [announce,setAnnounce]=useState('');
  const [removedTitle,setRemovedTitle]=useState<Media|null>(null);
  const [revision,setRevision]=useState(0);
  const [scrolled,setScrolled]=useState(window.scrollY>20);
  const [mobile,setMobile]=useState(false);
  const [stack,setStack]=useState<Screen[]>([]);
  const [libraryRetry,setLibraryRetry]=useState(0);
  const stateRef=useRef(personal);
  stateRef.current=personal;
  const queue=useRef<Promise<unknown>>(Promise.resolve());
  const genresMenu=useRef<HTMLDetailsElement>(null);
  const browsing=token!=='home'&&token!=='list';
  const home=useResource<HomeData>(browsing?null:'/home',revision);
  const {data:status}=useResource<Availability>('/status',revision);
  const availability=status||{tmdb:false,imdb:false,genres:defaultGenres,playbackProviders:{vidnest:false,emboser:false}};
  const active=stack.at(-1);
  const open=(value:Screen)=>setStack(prior=>prior.at(-1)?.kind===value.kind&&value.kind==='settings'?prior:[...prior,value]);
  const close=()=>setStack(prior=>prior.slice(0,-1));
  const go=(value:string)=>{
    if(genresMenu.current)genresMenu.current.open=false;
    setMobile(false);
    setStack([]);
    if(currentHash()!==value)window.location.hash=value;
    else window.scrollTo({top:0,behavior:'instant'});
  };
  useEffect(()=>{
    const onHash=()=>{setHash(currentHash());setStack([]);window.scrollTo({top:0,behavior:'instant'});};
    const scroll=()=>setScrolled(window.scrollY>20);
    window.addEventListener('hashchange',onHash);window.addEventListener('scroll',scroll,{passive:true});
    return()=>{window.removeEventListener('hashchange',onHash);window.removeEventListener('scroll',scroll);};
  },[]);
  useEffect(()=>{
    const controller=new AbortController();
    api<Personal>('/library',{signal:controller.signal}).then(data=>{setPersonal(data);setReady(true);setSavingMessage('');}).catch(e=>{
      if(!controller.signal.aborted)setSavingMessage(e.message);
    });
    return()=>controller.abort();
  },[libraryRetry]);
  useEffect(()=>{
    if(!announce)return;
    const timer=setTimeout(()=>setAnnounce(''),2300);
    return()=>clearTimeout(timer);
  },[announce]);
  const change=(media:Media,changes:Patch)=>{
    const perform=async()=>{
      const old=idFor(media,stateRef.current.library);
      const existingKey=old?.media.key||media.key;
      const existingMedia={...old?.media,...media,key:existingKey,imdbId:media.imdbId||old?.media.imdbId,id:media.id||old?.media.id,tvmazeId:media.tvmazeId||old?.media.tvmazeId,wikidataId:media.wikidataId||old?.media.wikidataId};
      try{
        const updated=await api<Entry>('/library/'+existingKey,patch({media:existingMedia,...changes}));
        if(changes.source==='local'&&(changes.watchedDelta??0)>0)staticAccess?.renew();
        const library=[updated,...stateRef.current.library.filter(x=>x.media.key!==updated.media.key)];
        const next={...stateRef.current,library};
        stateRef.current=next;
        setPersonal(next);
        setSavingMessage('');
        if(changes.status==='none'&&old?.status==='watching'&&updated.status==='none')setRemovedTitle(updated.media);
        else if(changes.restoreWatching){
          setRemovedTitle(value=>value?.key===existingKey?null:value);
          if(updated.status==='watching')setAnnounce(t('Restored to Continue Watching'));
        }
        else if(changes.watchLater!==undefined)setAnnounce(changes.watchLater?'Added to Watch Later':'Removed from Watch Later');
        else if(changes.favorite!==undefined)setAnnounce(changes.favorite?'Added to Favorites':'Removed from Favorites');
        if ((updated.status!==old?.status)||changes.liked!==undefined||changes.favorite!==undefined||changes.clearHistory) setRevision(v=>v+1);
      }catch(e){setSavingMessage((e as Error).message);}
    };
    queue.current=queue.current.then(perform);
  };
  const actions:Actions={
    open:media=>open({kind:'title',media}),watch:media=>open({kind:'watch',media}),
    change,lookup:media=>idFor(media,personal.library),artworkEnabled:availability.tmdb
  };
  const openPerson=(person:Person)=>open({kind:'person',person});
  const refreshCatalog=()=>setRevision(value=>value+1);
  const autosave=useProfileAutosave(ready,(profile,changes)=>{
    const next={...stateRef.current,profile};
    stateRef.current=next;
    setPersonal(next);
    if(['genres','actors','language','region','originalLanguages'].some(key=>key in changes))refreshCatalog();
  });
  const restore=(value:Personal)=>{
    autosave.discard();
    setRemovedTitle(null);
    stateRef.current=value;
    setPersonal(value);
    refreshCatalog();
  };
  const toBrowse=(options:Record<string,string>)=>go('browse?'+new URLSearchParams(options));
  const watching=personal.library.filter(item=>item.status==='watching').sort((a,b)=>(b.lastWatched||0)-(a.lastWatched||0)).map(x=>x.media);
  const watchLater=personal.library.filter(item=>item.watchLater).sort((a,b)=>b.updatedAt-a.updatedAt).map(x=>x.media);
  const discoverable=distinct(home.data?.shelves.flatMap(shelf=>shelf.items)||[]).filter(media=>{
    const entry=actions.lookup(media);
    return !entry?.lastWatched&&entry?.status!=='watching'&&entry?.status!=='finished'&&entry?.liked!==-1;
  });
  const selectShelf=(id:string)=>{
    if(id.startsWith('language-'))toBrowse({originalLanguage:id.slice(9),...(id==='language-ja'?{genre:'Animation',type:'movie'}:{})});
    else if(id==='tv')go('tv');
    else if(id.startsWith('genre-')){
      const name=home.data?.shelves.find(s=>s.id===id)?.title;
      if(name)toBrowse({type:'movie',genre:name==='Animated Movies'?'Animation':name==='Documentaries'?'Documentary':name.replace(/ Movies$/,'')});
    } else if(id==='picks'||id==='because')toBrowse({shelf:id});
    else toBrowse({type:'movie',shelf:id,...(id==='rated'?{sort:'rating'}:id==='recent'?{sort:'newest'}:{})});
  };
  const browseTitle=token==='movies'||args.has('decade')?'Movies':token==='tv'?'TV Shows':token==='new'?'New & Popular':args.get('genre')||({popular:'Popular Movies',trending:'Trending Now',top10:'Top 10 Movies',recent:'Recently Released',upcoming:'Upcoming Movies',rated:'Highest Rated on IMDb',picks:'Top Picks for You',because:'Because You Watched'} as Record<string,string>)[args.get('shelf')||'']||'Search & Discover';
  const initialFilters=Object.fromEntries(filters.flatMap(key=>args.has(key)?[[key,args.get(key)]]:[]));
  const watchMedia=active?.kind==='watch'?active.media:null;
  return <div className={december?'december-theme':undefined}>
    {december&&!watchMedia&&<Snowfall/>}
    <a className="skip" href="#main-content" onClick={e=>{e.preventDefault();document.querySelector<HTMLElement>('#main-content')?.focus();}}>Skip to content</a>
    <header className={'topbar '+(scrolled||token!=='home'?'solid':'')}>
      <Brand onClick={()=>go('home')}/>
      <nav className={mobile?'nav-open':''} aria-label="Main navigation">
        {pages.map(([key,label])=><a key={key} href={'#'+key} aria-current={token===key?'page':undefined} onClick={e=>{e.preventDefault();go(key);}}>{t(label)}</a>)}
        <details className="genre-menu" ref={genresMenu}><summary>{t('Genres')} <ChevronDown size={14}/></summary><div className="genre-content">{availability.genres.map(genre=><button type="button" key={genre} onClick={()=>toBrowse({genre})}>{genre}</button>)}</div></details>
        <a href="#list" aria-current={token==='list'?'page':undefined} onClick={e=>{e.preventDefault();go('list');}}>{t('My List')}</a>
      </nav>
      <div className="header-tools">
        <IconButton label="Search" className="search-button" onClick={()=>go(token==='search'?'search?focus='+Date.now():'search')}><Search size={22}/></IconButton>
        <span className="tool-divider" aria-hidden="true"/>
        <button type="button" className="profile-button" aria-label="Profile and settings" onClick={()=>open({kind:'settings'})}>
          <span className="avatar">{personal.profile.avatar?<img src={personal.profile.avatar} alt=""/>:<UserRound size={17}/>}</span><ChevronDown size={13}/>
        </button>
        {staticAccess?<IconButton label="Lock 2taktwereld Store" onClick={staticAccess.lock}><LockKeyhole size={19}/></IconButton>:status?.accessLock&&<form action="/__lock/logout" method="post">
          <button type="submit" className="icon-button" aria-label="Lock 2taktwereld Store" title="Lock 2taktwereld Store"><LockKeyhole size={19}/></button>
        </form>}
        <IconButton label={mobile?'Close navigation':'Open navigation'} aria-expanded={mobile} className="menu-toggle" onClick={()=>setMobile(x=>!x)}><Menu size={23}/></IconButton>
      </div>
    </header>
    <div id="main-content" tabIndex={-1}>
      {token==='home'&&<main className="home">
        {home.data?<><Hero data={home.data} actions={actions} name={personal.profile.name}/>
          <div className="home-shelves">
            <nav className="discovery-strip" aria-label={t('Quick discovery')}>
              <div className="discovery-links">
                <button className="discovery-link" onClick={()=>go('movies')}><Film size={16}/>{t('Movies')}</button>
                <button className="discovery-link" onClick={()=>go('tv')}><Tv size={16}/>{t('TV Shows')}</button>
                <button className="discovery-link" onClick={()=>toBrowse({type:'movie',decade:'1990'})}>1990s</button>
                <button className="discovery-link" onClick={()=>toBrowse({type:'movie',decade:'2000'})}>2000s</button>
                <button className="discovery-link" onClick={()=>toBrowse({type:'movie',decade:'2010'})}>2010s</button>
              </div>
              {discoverable.length>0&&<button className="discovery-link surprise-link" onClick={()=>actions.open(discoverable[Math.floor(Math.random()*discoverable.length)])}><Shuffle size={17}/>{t('Surprise Me')}</button>}
            </nav>
            <Shelf shelf={{id:'continue',title:'Continue Watching',items:watching}} actions={actions}
              seeAll={()=>go('list?tab=watching')} empty="Start watching to pick up where you left off." first/>
            <Shelf shelf={{id:'my-list',title:'My List',items:watchLater}} actions={actions} seeAll={()=>go('list')}
              empty="Save a title to Watch Later to find it here."/>
            {home.data.shelves.map(shelf=><Shelf key={shelf.id} shelf={{...shelf,items:distinct(shelf.items)}} actions={actions}
              seeAll={()=>selectShelf(shelf.id)} empty={shelf.id==='trending'&&!home.data?.live?'Connect TMDB in your local configuration to see live trends.':shelf.id==='upcoming'?'No upcoming releases available in the current catalog.':undefined}/>)}
          </div>
        </>:home.error?<div className="page"><Empty title="The catalog couldn’t load"><p>{home.error}</p><button className="button secondary" onClick={()=>setRevision(x=>x+1)}>Try Again</button></Empty></div>:<div role="status" aria-label="Loading catalog"><div className="hero hero-skeleton"><img src="/2takt.svg" alt=""/><div className="skeleton-bar"/><div className="skeleton-bar"/></div><div className="skeleton-rail">{[1,2,3,4,5].map(x=><div key={x}/>)}</div></div>}
      </main>}
      {token==='list'&&(ready?<Library key={hash} data={personal} actions={actions} onBrowse={()=>go('movies')} initial={args.get('tab')||'later'}/>:<div className="page"><Empty title={savingMessage?'Library unavailable':'Loading your library'}>{savingMessage&&<button className="button secondary" onClick={()=>setLibraryRetry(x=>x+1)}>Try Again</button>}</Empty></div>)}
      {browsing&&<Browse key={hash} initial={{...(token==='movies'?{type:'movie'}:token==='tv'?{type:'tv'}:token==='new'?{shelf:'recent',sort:'newest'}:{}),...initialFilters}} title={t(browseTitle)} genres={availability.genres} actions={actions} openPerson={openPerson} queryFocus={token==='search'}/>}
    </div>
    <footer className="footer">
      <div className="footer-brand"><Brand onClick={()=>go('home')}/><span>Private cinema & film library</span><small className="footer-version">{t('Version')} {version}</small></div>
      <div className="credits"><a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer"><img src="/tmdb.svg" alt="TMDB"/></a>
      <div><p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p><p>{t('Add a TMDB API key in Profile & Settings to see more movies and TV shows.')}</p><p>Information courtesy of <a href="https://www.imdb.com" target="_blank" rel="noreferrer">IMDb</a> (https://www.imdb.com). Used with permission.</p><p>Streaming availability provided by JustWatch.</p><p>Additional title facts from <a href="https://www.wikidata.org/" target="_blank" rel="noreferrer">Wikidata</a>. Series data from <a href="https://www.tvmaze.com/api" target="_blank" rel="noreferrer">TVmaze</a>.</p><p>Ratings, metadata, trailers, and availability may be incomplete or change; check the provider for current information.</p><p>The optional local password lock uses a session cookie. 2taktwereld Store stores your TMDB key and linked media in this browser; your profile and library are stored in this browser on GitHub Pages, or by the app server in local mode.</p></div></div>
      <nav className="legal-links" aria-label="Legal and about">{legalSections.map(page=><button type="button" key={page.id} onClick={()=>open({kind:'legal',section:page.id})}>{page.label}</button>)}</nav>
    </footer>
    {active?.kind==='title'&&<MovieDetails key={'detail-'+active.media.key} media={active.media} profile={personal.profile} actions={actions} openPerson={openPerson} close={close}/>}
    {active?.kind==='person'&&<ActorPage key={'person-'+active.person.key} person={active.person} actions={actions} close={close}/>}
    {watchMedia&&<WatchModal key={'watch-'+watchMedia.key} media={watchMedia} entry={actions.lookup(watchMedia)} profile={personal.profile} playbackProviders={availability.playbackProviders} onProgress={value=>change(watchMedia,value)} close={close}/>}
    {active?.kind==='settings'&&(ready?<Settings data={personal} status={availability} close={close} autosave={autosave} refreshCatalog={refreshCatalog} restore={restore} history={()=>go('list?tab=history')}/>:<Overlay title={t('Profile and settings')} onClose={close}>{savingMessage?<Empty title="Profile unavailable"><button type="button" className="button secondary" onClick={()=>setLibraryRetry(x=>x+1)}>Try Again</button></Empty>:<Loading label="Loading your profile"/>}</Overlay>)}
    {active?.kind==='legal'&&<LegalModal section={active.section} close={close}/>}
    <div className="toast-area" aria-live="polite">{removedTitle&&<div className="toast removal-toast"><Bookmark size={18}/><span>{t('Removed from Continue Watching')} · {removedTitle.title}</span><button type="button" className="text-button" onClick={()=>change(removedTitle,{restoreWatching:true})}>{t('Undo')}</button><button type="button" className="text-button" onClick={()=>setRemovedTitle(null)}>{t('Dismiss')}</button></div>}{savingMessage?<div className="toast"><Clapperboard size={18}/>{savingMessage}<button className="text-button" onClick={()=>setSavingMessage('')}>Dismiss</button></div>:announce?<div className="toast"><Bookmark size={18}/>{announce}</div>:null}</div>
  </div>;
}
function LocalizedApp({staticAccess}:{staticAccess?:StaticAccess}){
  const [language,setLanguage]=useState<Profile['websiteLanguage']>('en');
  useEffect(()=>{document.documentElement.lang=language;},[language]);
  return <WebsiteLanguage.Provider value={language}><App websiteLanguage={language} changeLanguage={setLanguage} staticAccess={staticAccess}/></WebsiteLanguage.Provider>;
}
createRoot(document.getElementById('root')!).render(<MotionConfig reducedMotion="user"><StaticLock>{access=><LocalizedApp staticAccess={access}/>}</StaticLock></MotionConfig>);

