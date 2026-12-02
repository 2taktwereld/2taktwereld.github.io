import {useEffect,useState} from 'react';
import { Bookmark, Check, ChevronLeft, ChevronRight, Film, Info, Play, Search, SlidersHorizontal, X } from 'lucide-react';
import {AnimatePresence,motion,useReducedMotion} from 'framer-motion';
import type { Actions, HomeData, Media, Person, SearchData } from './types';
import {api, distinct, titleArtworkKey, useDebounced} from './lib';
import {Art, Card, Empty, Facts, IconButton, Loading, PersonCard} from './ui';

export function Hero({data,actions,name}:{data:HomeData;actions:Actions;name:string}) {
  const t=useLocale();
  const [index,setIndex]=useState(0);
  const reduced=useReducedMotion();
  const hour=new Date().getHours();
  const greeting=hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';
  const current=data.heroes[index%Math.max(data.heroes.length,1)];
  if(!current) return <section className="hero compact-hero"><p className="hero-greeting">{greeting}, {name}</p><h1>2taktwereld Store</h1><p>Your personal cinema</p></section>;
  const saved=actions.lookup(current)?.watchLater===true;
  const change=(direction:number)=>setIndex(i=>(i+direction+data.heroes.length)%data.heroes.length);
  return <section className={'hero '+(current.id===693134?'hero-dune':'')} aria-label="Featured titles">
    <AnimatePresence initial={false}>
      <motion.div key={current.key} className="hero-background" initial={{opacity:reduced?1:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduced?0:.48}}>
        <Art path={current.backdrop} alternate={current.poster} size="w1280" alternateSize="w780" artworkKey={titleArtworkKey(current)} preferPhoto={actions.artworkEnabled} eager landscape fallback={<span/>}/>
      </motion.div>
    </AnimatePresence>
    <div className="hero-fade"/>
    <AnimatePresence mode="wait" initial={false}>
      <motion.div className="hero-content" key={current.key} initial={{opacity:reduced?1:0,y:reduced?0:8}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:reduced?0:.2}}>
        <p className="hero-greeting">{greeting}, {name}</p>
        <div className="eyebrow hero-kicker"><span aria-hidden="true"/><Film size={15}/> Featured {current.type==='tv'?'Series':'Film'}</div>
        <h1 className={current.id===693134?'dune-title':''}>{current.id===693134?<><span>DUNE</span><small>PART TWO</small></>:current.title}</h1>
        <Facts media={current}/>
        <p className="hero-description">{current.overview}</p>
        <div className="hero-actions">
          <button className="button primary" onClick={()=>actions.watch(current)}><Play fill="currentColor" size={19}/>{t('Watch Now')}</button>
          <button className="button secondary" onClick={()=>actions.open(current)}><Info size={20}/>{t('More Info')}</button>
          <IconButton label={saved?'Remove from Watch Later':'Add to Watch Later'} className="hero-bookmark" aria-pressed={saved} onClick={()=>actions.change(current,{watchLater:!saved})}>{saved?<Check size={20}/>:<Bookmark size={20}/>}</IconButton>
        </div>
      </motion.div>
    </AnimatePresence>
    {data.heroes.length>1&&<div className="hero-controls">
      <div className="hero-dots">{data.heroes.map((item,i)=><button key={item.key} type="button" aria-current={i===index%data.heroes.length?'true':undefined} aria-label={'Feature '+item.title} onClick={()=>setIndex(i)}><span/></button>)}</div>
      <div className="hero-arrows"><IconButton label="Previous featured film" onClick={()=>change(-1)}><ChevronLeft size={19}/></IconButton><IconButton label="Next featured film" onClick={()=>change(1)}><ChevronRight size={19}/></IconButton></div>
    </div>}
  </section>;
}

import {verifiedTitles} from './track-inventory';
import {languageOptions,useLocale} from './locale';

type Filters={q:string;genre:string;year:string;decade:string;rating:string;runtime:string;sort:string;type:string;shelf:string;originalLanguage:string;availableAudio:string;availableSubtitle:string};
const emptyFilters:Filters={q:'',genre:'',year:'',decade:'',rating:'',runtime:'',sort:'',type:'',shelf:'',originalLanguage:'',availableAudio:'',availableSubtitle:''};
const decades:[string,string][]=[['','Any decade'],...Array.from({length:11},(_,i):[string,string]=>{const year=2020-i*10;return [String(year),year+'s'];})];
export function Browse({initial,title,genres,actions,openPerson,queryFocus}:{initial:Partial<Filters>;title:string;genres:string[];actions:Actions;openPerson:(p:Person)=>void;queryFocus:boolean}) {
  const t=useLocale();
  const [filters,setFilters]=useState<Filters>({...emptyFilters,...initial});
  const debounced=useDebounced(filters);
  const [results,setResults]=useState<SearchData>({items:[],people:[],next:false,live:false});
  const query=JSON.stringify(debounced);
  const [pagination,setPagination]=useState({query,page:1});
  const page=pagination.query===query?pagination.page:1;
  const [loading,setLoading]=useState(true);
  const [message,setMessage]=useState('');
  const [retry,setRetry]=useState(0);
  const [focused,setFocused]=useState(false);
  const [suggestions,setSuggestions]=useState(false);
  const [showFilters,setShowFilters]=useState(false);
  const activeFilters=(Object.keys(emptyFilters) as (keyof Filters)[]).filter(key=>
    key!=='q'&&key!=='shelf'&&Boolean(filters[key])&&(key!=='type'||filters.type!==initial.type)).length;
  useEffect(()=>{
    setPagination(previous=>previous.query===query?previous:{query,page:1});
  },[query]);
  useEffect(()=>{
    const controller=new AbortController();
    setMessage('');
    setLoading(true);
    const values=JSON.parse(query) as Filters;
    if(values.availableAudio||values.availableSubtitle){
      const q=values.q.trim().toLowerCase();
      const items=verifiedTitles().filter(({media,audio,subtitles})=>
        (!values.availableAudio||audio.includes(values.availableAudio))&&(!values.availableSubtitle||subtitles.includes(values.availableSubtitle))
        &&(!q||[media.title,media.originalTitle].some(x=>x?.toLowerCase().includes(q)))
        &&(!values.type||media.type===values.type)&&(!values.genre||media.genres.includes(values.genre))
        &&(!values.originalLanguage||media.originalLanguage===values.originalLanguage||(values.originalLanguage==='international'&&Boolean(media.originalLanguage&&media.originalLanguage!=='en')))
        &&(!values.year||media.year===Number(values.year))&&(!values.decade||Math.floor((media.year||0)/10)===Number(values.decade)/10)&&(!values.rating||(media.rating||0)>=Number(values.rating))
        &&(!values.runtime||Boolean(media.runtime&&media.runtime<=Number(values.runtime)))).map(({media})=>media);
      setResults({items,people:[],next:false,live:false});setLoading(false);
      return ()=>controller.abort();
    }
    const params=new URLSearchParams({...values,page:String(page)});
    api<SearchData>('/search?'+params,{signal:controller.signal}).then(data=>{
      if(controller.signal.aborted)return;
      setResults(prev=>({...data,items:page===1?distinct(data.items):distinct([...prev.items,...data.items]),people:page===1?data.people:prev.people}));
      setLoading(false);
    }).catch(error=>{if(!controller.signal.aborted){setLoading(false);setMessage(error.message);}});
    return()=>controller.abort();
  },[query,page,retry]);
  const update=(name:keyof Filters,value:string)=>{
    setFilters(f=>({...f,[name]:value}));
    if(name==='q')setSuggestions(true);
  };
  const options=(key:keyof Filters,label:string,items:[string,string][])=> <label>{t(label)}<select value={filters[key]} onChange={e=>update(key,e.target.value)}>{items.map(([value,name])=><option key={value} value={value}>{t(name)}</option>)}</select></label>;
  const activeSuggestions=focused&&suggestions&&filters.q.trim().length>1&&filters.q===debounced.q&&!loading&&Boolean(results.items.length||results.people.length);
  return <main className="page catalog-page">
    <div className="page-heading">
      <h1>{/^\d{4}$/.test(filters.decade)?filters.decade+'s '+title:title}</h1>
    </div>
    <div className="browse-controls">
      <form className="search-form" role="search" onSubmit={event=>{event.preventDefault();setSuggestions(false);setFocused(false);}}>
        <Search size={23} aria-hidden="true"/><input type="search" value={filters.q} autoFocus={queryFocus} placeholder={t('Search movies, TV shows, actors, and more')} aria-label={t('Search the catalog')}
          autoComplete="off" onFocus={()=>{setFocused(true);setSuggestions(true);}} onBlur={event=>{if(!event.currentTarget.form?.contains(event.relatedTarget))setFocused(false);}}
          onKeyDown={event=>{if(event.key==='Escape'){setSuggestions(false);setFocused(false);}}} onChange={e=>update('q',e.target.value)}/>
        {activeSuggestions&&<div className="autocomplete" aria-label="Suggestions">
          {results.items.slice(0,5).map(m=><button type="button" key={m.key} onFocus={()=>setFocused(true)} onClick={()=>{setSuggestions(false);actions.open(m);}}><Art path={m.poster} alternate={m.backdrop} titleLogo={m.titleLogo} size="w92" alternateSize="w300" artworkKey={titleArtworkKey(m)} preferPhoto={actions.artworkEnabled}/><span>{m.title}<small>{m.year|| (m.type==='tv'?'TV show':'Movie')}</small></span></button>)}
          {results.people.slice(0,2).map(p=><button type="button" key={p.key} onFocus={()=>setFocused(true)} onClick={()=>{setSuggestions(false);openPerson(p);}}><Art path={p.photo} size="w92" person/><span>{p.name}<small>Person</small></span></button>)}
        </div>}
      </form>
      <button className="button secondary filter-toggle" aria-expanded={showFilters} onClick={()=>setShowFilters(v=>!v)}><SlidersHorizontal size={18}/>{t('Filters')}{activeFilters>0&&<span aria-hidden="true" className="filter-count">{activeFilters}</span>}</button>
    </div>
    {showFilters&&<div className="filters">
      {options('decade','Decade',decades)}
      {options('originalLanguage','Original language',[['','Any language'],['international','International Movies & TV'],...languageOptions as [string,string][]])}
      {options('availableAudio','Verified audio on this device',[['','Any language'],...languageOptions as [string,string][]])}
      {options('availableSubtitle','Verified subtitles on this device',[['','Any language'],...languageOptions as [string,string][]])}
      {options('type','Type',[['','Movies and TV'],['movie','Movies'],['tv','TV shows']])}
      {options('genre','Genre',[['','All genres'],...genres.map(g=>[g,g] as [string,string])])}
      <label>Release year<input type="number" min="1880" max="2200" placeholder="Any year" value={filters.year} onChange={e=>update('year',e.target.value)}/></label>
      {options('rating','IMDb rating',[['','Any rating'],['6','6+'],['7','7+'],['8','8+'],['9','9+']])}
      {options('runtime','Runtime',[['','Any length'],['60','Up to 1h'],['90','Up to 1h 30m'],['120','Up to 2h'],['180','Up to 3h']])}
      {options('sort','Sort by',[['','Relevance'],['popular','Popularity'],['newest','Newest releases'],['rating','IMDb rating'],['runtime','Shortest runtime'],['alpha','Alphabetical']])}
      {activeFilters>0&&<button className="clear-filters" type="button" onClick={()=>setFilters({...emptyFilters,q:filters.q,type:initial.type||'',shelf:initial.shelf||''})}><X size={15}/>{t('Clear filters')}</button>}
    </div>}
    {results.people.length>0&&<section className="people-results"><h2>People</h2><div className="person-rail">{results.people.map(p=><PersonCard key={p.key} person={p} open={()=>openPerson(p)}/>)}</div></section>}
    {message&&<p className="error-box" role="alert">{message} <button className="text-button" onClick={()=>setRetry(x=>x+1)}>Try again</button></p>}
    {results.items.length>0&&<><div className="results-heading"><h2>{t(filters.q?'Titles':'Browse Titles')}</h2><span aria-live="polite">{!loading&&results.items.length}</span></div><div className="poster-grid">{results.items.map((media,index)=><Card key={media.key} media={media} poster actions={actions} eager={index<8}/>)}</div></>}
    {loading&&<Loading label={page===1?'Finding titles':'Loading more titles'}/>}
    {!loading&&!message&&!results.items.length&&<Empty title={t('No titles found')}><p>Try a different search or adjust your filters.</p></Empty>}
    {!loading&&results.next&&<button type="button" className="button secondary load-more" onClick={()=>setPagination({query,page:page+1})}>Load More Titles</button>}
  </main>;
}
