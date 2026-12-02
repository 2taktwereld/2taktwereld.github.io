import { useEffect, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Bookmark, Check, ChevronLeft, ChevronRight, Clapperboard, Film, Info, Play, Star, ThumbsDown, ThumbsUp, UserRound, X } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import type { Actions, Media, Person, ShelfData } from './types';
import { api, imageUrl, percent, playerName, runtime, titleArtworkKey } from './lib';

export function IconButton({label,className='',children,...props}:ButtonHTMLAttributes<HTMLButtonElement> & {label:string}) {
  return <button type="button" className={'icon-button '+className} title={label} aria-label={label} {...props}>{children}</button>;
}
type TitleArt={posters?:string[];backdrops?:string[];titleLogo?:string|null};
type ArtRequest={expires:number;result:Promise<TitleArt>};
const artworkRequests=new Map<string,ArtRequest>();
function lookupArt(key:string,cacheKey:string){
  const prior=artworkRequests.get(cacheKey);
  if(prior&&prior.expires>Date.now())return prior.result;
  const result=api<TitleArt>('/artwork/'+key).catch(error=>{
    if(artworkRequests.get(cacheKey)?.result===result)artworkRequests.delete(cacheKey);
    throw error;
  });
  if(artworkRequests.size>=200)artworkRequests.delete(artworkRequests.keys().next().value!);
  artworkRequests.set(cacheKey,{expires:Date.now()+5*60*1000,result});
  return result;
}

export function Art({path,alternate,size='w780',alternateSize=size,alt='',className='',eager=false,person=false,fallback,artworkKey,titleLogo,preferPhoto=false,landscape=false}:{
  path?:string|null;alternate?:string|null;size?:string;alternateSize?:string;alt?:string;className?:string;eager?:boolean;
  person?:boolean;fallback?:ReactNode;artworkKey?:string;titleLogo?:string|null;preferPhoto?:boolean;landscape?:boolean;
}) {
  const host=useRef<HTMLDivElement>(null);
  const [failed,setFailed]=useState<string[]>([]);
  const [remote,setRemote]=useState<{key:string;art:TitleArt}>();
  const requestKey=(preferPhoto?'live:':'catalog:')+(artworkKey||'');
  const art=remote&&remote.key===requestKey?remote.art:undefined;
  const primary=landscape?art?.backdrops:art?.posters;
  const secondary=landscape?art?.posters:art?.backdrops;
  const photo=[imageUrl(path,size),imageUrl(alternate,alternateSize),...(primary||[]).map(path=>imageUrl(path,size)),
    ...(secondary||[]).map(path=>imageUrl(path,alternateSize))].find(url=>url&&!failed.includes(url));
  const logo=imageUrl(titleLogo||art?.titleLogo);
  const showLogo=!photo&&logo&&!failed.includes(logo);
  const src=photo||(showLogo?logo:undefined);
  useEffect(()=>{
    if(photo||!artworkKey||art||showLogo&&!preferPhoto)return;
    let active=true;
    let retryTimer:number|undefined;
    const load=(retry=true)=>void lookupArt(artworkKey,requestKey).then(art=>{if(active)setRemote({key:requestKey,art});}).catch(()=>{
      if(active&&retry)retryTimer=window.setTimeout(()=>load(false),1400);
    });
    const stop=()=>{active=false;window.clearTimeout(retryTimer);};
    if(eager||typeof IntersectionObserver==='undefined'){load();return stop;}
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();load();}
    },{rootMargin:'150px'});
    if(host.current)observer.observe(host.current);
    return()=>{stop();observer.disconnect();};
  },[photo,artworkKey,eager,art,showLogo,preferPhoto,requestKey]);
  return <div ref={host} className={'art '+(showLogo?'art-with-logo ':'')+className}>{src
    ?<img key={src} src={src} alt={alt} loading={eager?'eager':'lazy'} fetchPriority={eager?'high':undefined} decoding="async" onError={()=>setFailed(previous=>[...previous,src])}/>
    :fallback??(person?<UserRound aria-hidden="true"/>:<Film aria-hidden="true"/>)}</div>;
}
export function Rating({value,votes}:{value?:number|null;votes?:number|null}) {
  if(!value) return null;
  return <span className="rating" title={votes?'IMDb · '+votes.toLocaleString()+' votes':'IMDb rating'}><Star size={13} fill="currentColor" aria-hidden="true"/><strong>{value.toFixed(1)}</strong><span>IMDb</span></span>;
}
export function Facts({media,genre=true}:{media:Media;genre?:boolean}) {
  return <div className="facts"><Rating value={media.rating} votes={media.votes}/>{!media.rating&&media.externalRating!=null&&<span>{media.externalRating.toFixed(1)} {media.ratingSource}</span>}{media.year&&<span>{media.year}</span>}
    {media.runtime&&<span>{runtime(media.runtime)}</span>}{genre&&media.genres.slice(0,2).map(label=><span key={label}>{label}</span>)}</div>;
}
export function Brand({onClick}:{onClick:()=>void}) {
  return <button type="button" className="brand" onClick={onClick} aria-label="2taktwereld Store home"><span className="brand-mark" aria-hidden="true"><img src="/2takt.svg" alt=""/></span><span>2taktwereld Store</span></button>;
}
export function Card({media,actions,poster=false,rank,eager=false,resume=false}:{media:Media;actions:Actions;poster?:boolean;rank?:number;eager?:boolean;resume?:boolean}) {
  const entry=actions.lookup(media);
  const t=useLocale();
  const saved=entry?.watchLater===true;
  const progress=entry?.status==='watching'?percent(entry):0;
  const removeLabel=t('Remove from Continue Watching');
  const lastPlayer=resume?playerName(entry?.provider||entry?.source):undefined;
  const artworkKey=titleArtworkKey(media);
  return <article className={'movie-card '+(poster?'poster-card ':'')+(rank?'ranked-card':'')}>
    <div className="card-visual">
      {rank&&<span className="rank-number" aria-hidden="true">{rank}</span>}
      <button className="card-open" aria-label={(resume?t('Resume playback')+' · ':'More info about ')+media.title} onClick={()=>resume?actions.watch(media):actions.open(media)}>
        <Art path={poster?media.poster:media.backdrop} alternate={poster?media.backdrop:media.poster} size={poster?'w342':'w780'} alternateSize={poster?'w300':'w342'} artworkKey={artworkKey} preferPhoto={actions.artworkEnabled} titleLogo={media.titleLogo} landscape={!poster} eager={eager} fallback={<div className="card-art-fallback" aria-hidden="true"><Film size={16}/><strong>{media.title}</strong><span>{[media.year,media.genres[0]].filter(Boolean).join(' · ')}</span></div>}/>
      </button>
      <div className="card-shade" aria-hidden="true"/>
      {resume&&<span className="resume-mark" aria-hidden="true"><Play size={16} fill="currentColor"/></span>}
      {resume&&entry?.status==='watching'&&<IconButton className="remove-watching" label={removeLabel} aria-label={removeLabel+' · '+media.title}
        onClick={()=>actions.change(media,{status:'none'})}><X size={17} aria-hidden="true"/></IconButton>}
      {progress>0&&<div className="card-progress" aria-label={progress+'% watched'}><span style={{width:progress+'%'}}/></div>}
      <div className="card-hover">
        <div className="card-actions">
          <IconButton label={'Watch '+media.title} className="round light" onClick={()=>actions.watch(media)}><Play size={15} fill="currentColor"/></IconButton>
          <IconButton label={saved?'Remove from Watch Later':'Add to Watch Later'} className="round" aria-pressed={saved} onClick={()=>actions.change(media,{watchLater:!saved})}>{saved?<Check size={15}/>:<Bookmark size={15}/>}</IconButton>
          <IconButton label="Like" className="round" aria-pressed={entry?.liked===1} onClick={()=>actions.change(media,{liked:entry?.liked===1?0:1})}><ThumbsUp size={14}/></IconButton>
          <IconButton label="Dislike" className="round" aria-pressed={entry?.liked===-1} onClick={()=>actions.change(media,{liked:entry?.liked===-1?0:-1})}><ThumbsDown size={14}/></IconButton>
          <IconButton label="More information" className="round more-icon" onClick={()=>actions.open(media)}><Info size={16}/></IconButton>
        </div>
        <p className="card-genres">{[runtime(media.runtime),...media.genres.slice(0,2)].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
    <button className="card-name" onClick={()=>actions.open(media)} title={media.title}>{media.title}</button>
    {lastPlayer&&<span className="card-player">{t(lastPlayer)}</span>}
    <div className="card-meta"><span>{entry?.status==='watching'&&entry.lastEpisode?'S'+entry.lastEpisode.season+' E'+entry.lastEpisode.episode:media.year||(media.type==='tv'?'TV show':'Movie')}</span><Rating value={media.rating}/>{!media.rating&&media.externalRating!=null&&<span>{media.externalRating.toFixed(1)} {media.ratingSource}</span>}</div>
  </article>;
}
import {useLocale} from './locale';

export function Shelf({shelf,actions,seeAll,first=false,empty}:{shelf:ShelfData;actions:Actions;seeAll?:()=>void;first?:boolean;empty?:string}) {
  const t=useLocale();
  const ref=useRef<HTMLDivElement>(null);
  const [edges,setEdges]=useState({left:false,right:false});
  const reduce=useReducedMotion();
  const measure=()=>{
    const el=ref.current;
    if(el)setEdges({left:el.scrollLeft>4,right:el.scrollLeft+el.clientWidth<el.scrollWidth-4});
  };
  useEffect(()=>{
    const el=ref.current;
    if(!el) return;
    const observer=new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return()=>observer.disconnect();
  },[shelf.items.length]);
  const scroll=(direction:number)=>ref.current?.scrollBy({left:direction*(ref.current.clientWidth*.86),behavior:reduce?'instant':'smooth'});
  if(!shelf.items.length&&!empty) return null;
  return <section className="shelf" aria-labelledby={'shelf-'+shelf.id}>
    <div className="shelf-header">
      <div><h2 id={'shelf-'+shelf.id}>{t(shelf.title)}</h2>{shelf.subtitle&&<p className="shelf-subtitle">{shelf.subtitle}</p>}</div>
      <div className="shelf-tools">{seeAll&&shelf.items.length>0&&<button className="see-all" onClick={seeAll}>{t('View all')} <ChevronRight size={15}/></button>}
        {(edges.left||edges.right)&&<div className="shelf-scroll-buttons"><IconButton label={'Scroll '+shelf.title+' left'} disabled={!edges.left} onClick={()=>scroll(-1)}><ChevronLeft size={19}/></IconButton><IconButton label={'Scroll '+shelf.title+' right'} disabled={!edges.right} onClick={()=>scroll(1)}><ChevronRight size={19}/></IconButton></div>}</div>
    </div>
    {shelf.items.length?<div className="rail" ref={ref} onScroll={measure}>{shelf.items.map((media,index)=><Card key={media.key} media={media} actions={actions} resume={shelf.id==='continue'} rank={shelf.ranked?index+1:undefined} eager={first&&index<5}/>)}</div>
    :<div className="empty-inline"><Clapperboard size={21}/>{empty?t(empty):null}</div>}
  </section>;
}
export function PersonCard({person,open}:{person:Person;open:()=>void}) {
  return <button className="person-card" onClick={open}><Art path={person.photo} size="w185" person/><strong>{person.name}</strong>{person.role&&<span>{person.role}</span>}</button>;
}
export function Loading({label='Loading titles'}:{label?:string}) {
  return <div className="loading" role="status"><img src="/2takt.svg" alt=""/><span>{label}</span></div>;
}
export function Empty({title,children}:{title:string;children?:ReactNode}) {
  return <div className="empty"><Clapperboard size={30}/><h2>{title}</h2>{children}</div>;
}
export function Overlay({title,onClose,children,wide=false}:{title:string;onClose:()=>void;children:ReactNode;wide?:boolean}) {
  const t=useLocale();
  const ref=useRef<HTMLDialogElement>(null);
  const reduce=useReducedMotion();
  useEffect(()=>{
    const dialog=ref.current;
    if(!dialog) return;
    dialog.showModal();
    const previous=document.body.style.overflow;
    document.body.style.overflow='hidden';
    return()=>{dialog.close();document.body.style.overflow=previous;};
  },[]);
  return <dialog ref={ref} aria-label={title} className={'overlay '+(wide?'overlay-wide':'')} onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <motion.div className="overlay-inner" initial={reduce?false:{opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{duration:.23}}>
      <IconButton label={t('Close')} className="overlay-close" onClick={onClose}><X size={22}/></IconButton>{children}
    </motion.div>
  </dialog>;
}
