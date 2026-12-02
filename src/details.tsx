import {useState} from 'react';
import { Bookmark, Check, ExternalLink, Film, Heart, Play, ThumbsDown, ThumbsUp, UserRound } from 'lucide-react';
import type { Actions, Actor, Details, Media, Person, Profile, Status } from './types';
import {languageName,useLocale} from './locale';
import {verifiedTracks} from './track-inventory';
import { percent, runtime, statusLabels, useResource } from './lib';
import { Art, Card, Empty, Facts, IconButton, Loading, Overlay, PersonCard, Shelf, ViewingProgress } from './ui';
import { Providers, Trailer } from './player';

export function MovieDetails({media,actions,profile,openPerson,close}:{media:Media;actions:Actions;profile:Profile;openPerson:(p:Person)=>void;close:()=>void}) {
  const t=useLocale();
  const [revision,setRevision]=useState(0);
  const [tab,setTab]=useState('Overview');
  const {data,loading,error}=useResource<Details>('/title/'+media.key,revision);
  const film=data||media;
  const entry=actions.lookup(film);
  const tracks=verifiedTracks(film);
  const save=entry?.watchLater===true;
  const [draft,setDraft]=useState<number|null>(null);
  const savedProgress=percent(entry);
  const progress=draft??savedProgress;
  const lastEpisode=film.type==='tv'?entry?.lastEpisode:undefined;
  return <Overlay title={film.title} onClose={close} wide>
    <div className="detail-hero">
      <Art className="detail-backdrop" path={film.backdrop||media.backdrop} alternate={film.poster||media.poster} eager size="w1280" alternateSize="w780" landscape fallback={<span/>}/>
      <Art className="detail-poster" path={film.poster||media.poster} alternate={film.backdrop||media.backdrop} artworkKey={actions.artworkEnabled&&film.id?film.type+':'+film.id:undefined} eager size="w342" alternateSize="w300"/>
      <div>
        <p className="eyebrow"><Film size={15}/>{film.type==='tv'?'TV SERIES':'MOVIE'}</p>
        <h2>{film.title}</h2>
        <Facts media={film}/>
        {entry?.duration?<div className="detail-progress"><span className="small">{lastEpisode&&'S'+lastEpisode.season+' E'+lastEpisode.episode+' · '}{savedProgress}% {t('Watched')}</span>
          <ViewingProgress label={t(lastEpisode?'Episode progress':'Viewing progress')} value={savedProgress}/></div>:null}
        <div className="detail-actions">
          <button className="button primary" onClick={()=>actions.watch(film)}><Play size={18} fill="currentColor"/>{t(entry?.status==='watching'?'Resume':'Watch Now')}</button>
          <IconButton label={save?'Remove from Watch Later':'Add to Watch Later'} className="detail-icon" aria-pressed={save} onClick={()=>actions.change(film,{watchLater:!save})}>{save?<Check size={20}/>:<Bookmark size={19}/>}</IconButton>
          <IconButton label="Favorite" className="detail-icon" aria-pressed={Boolean(entry?.favorite)} onClick={()=>actions.change(film,{favorite:!entry?.favorite})}><Heart size={19} fill={entry?.favorite?'currentColor':'none'}/></IconButton>
          <IconButton label="Like" className="detail-icon" aria-pressed={entry?.liked===1} onClick={()=>actions.change(film,{liked:entry?.liked===1?0:1})}><ThumbsUp size={18}/></IconButton>
          <IconButton label="Dislike" className="detail-icon" aria-pressed={entry?.liked===-1} onClick={()=>actions.change(film,{liked:entry?.liked===-1?0:-1})}><ThumbsDown size={18}/></IconButton>
        </div>
      </div>
    </div>
    <div className="detail-body">
      <div className="tabs" aria-label="Title sections">{['Overview','Cast','Trailer','Available on','Related'].map(name=><button key={name} className={tab===name?'active':''} aria-pressed={tab===name} onClick={()=>setTab(name)}>{t(name)}</button>)}</div>
      {error&&<p className="notice" role="status">{error} <button className="text-button" onClick={()=>setRevision(x=>x+1)}>Try again</button></p>}
      {tab==='Overview'&&<>
        <div className="detail-overview">
          <div><h3>{t('Synopsis')}</h3><p>{film.overview||'A synopsis is unavailable for this title.'}</p>
            {film.wikidataId&&<a className="inline-link" href={'https://www.wikidata.org/wiki/'+film.wikidataId} target="_blank" rel="noreferrer">Wikidata <ExternalLink size={15}/></a>}
            {film.tvmazeId&&<a className="inline-link" href={'https://www.tvmaze.com/shows/'+film.tvmazeId} target="_blank" rel="noreferrer">TVmaze <ExternalLink size={15}/></a>}
            {film.imdbId&&<a className="inline-link" href={'https://www.imdb.com/title/'+film.imdbId+'/'} target="_blank" rel="noreferrer">Official IMDb page <ExternalLink size={15}/></a>}
          </div>
          <dl>
            {(film.date||film.year)&&<><dt>Release</dt><dd>{film.date?new Intl.DateTimeFormat(profile.language,{dateStyle:'long',timeZone:'UTC'}).format(new Date(film.date+'T00:00:00Z')):film.year}</dd></>}
            {film.runtime&&<><dt>Runtime</dt><dd>{runtime(film.runtime)}</dd></>}
            {data?.age&&<><dt>Age rating</dt><dd>{data.age}</dd></>}
            {film.originalLanguage&&<><dt>{t('Original language')}</dt><dd>{[...new Set([film.originalLanguage,...(film.originalLanguages||[])])].map(x=>languageName(x,profile.websiteLanguage)).join(', ')}</dd></>}
            {tracks?.audio.length?<><dt>{t('Audio')}</dt><dd>{tracks.audio.map(x=>languageName(x,profile.websiteLanguage)).join(', ')}</dd></>:null}
            {tracks?.subtitles.length?<><dt>{t('Subtitles')}</dt><dd>{tracks.subtitles.map(x=>languageName(x,profile.websiteLanguage)).join(', ')}</dd></>:null}
            {film.genres.length>0&&<><dt>Genres</dt><dd>{film.genres.join(', ')}</dd></>}
            {data?.directors.length ? <><dt>Director</dt><dd>{data.directors.map(p=><button className="text-button" key={p.key} onClick={()=>openPerson(p)}>{p.name}</button>)}</dd></>:null}
          </dl>
        </div>
        <div className="track-panel">
          <label>Viewing status<select value={entry?.status||'none'} onChange={event=>actions.change(film,{status:event.target.value as Status})}>{Object.entries(statusLabels).map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>
          <label>{t('Viewing progress')} <span>{progress}%</span><input type="range" min="0" max="100" value={progress} aria-label="Manual viewing progress" onChange={event=>setDraft(Number(event.target.value))}/></label>
          <button className="button secondary" disabled={draft===null} onClick={()=>{
            const duration=entry?.duration||(film.runtime?film.runtime*60:100);
            actions.change(film,{duration,manual:true,position:duration*progress/100,status:progress===100?'finished':progress>0?'watching':entry?.status==='finished'?'none':entry?.status||'none',history:progress>0});
            setDraft(null);
          }}>Save Progress</button>
        </div>
        {data?.cast.length ? <section><h3>Featured cast</h3><div className="person-rail">{data.cast.slice(0,8).map(p=><PersonCard key={p.key} person={p} open={()=>openPerson(p)}/>)}</div></section>:null}
      </>}
      {tab!=='Overview'&&loading&&!data&&<Loading label="Loading title information"/>}
      {tab==='Cast'&&!loading&&<section><h3>Cast</h3>{data?.cast.length?<div className="person-grid">{data.cast.map(p=><PersonCard key={p.key} person={p} open={()=>openPerson(p)}/>)}</div>:<p className="muted">Cast information is unavailable.</p>}</section>}
      {tab==='Trailer'&&!loading&&<section><h3>Official trailer</h3>{data?.trailer?<Trailer id={data.trailer} title={film.title}/>:<p className="muted">An official trailer is unavailable.</p>}</section>}
      {tab==='Available on'&&!loading&&<section><h3>{t('Available on')}</h3><Providers data={data?.providers} region={profile.region}/></section>}
      {tab==='Related'&&!loading&&<section>{data?.similar.length||data?.recommendations.length?<><Shelf shelf={{id:'similar',title:'Similar Movies & Shows',items:data?.similar||[]}} actions={actions}/><Shelf shelf={{id:'recommendations',title:'Recommended Titles',items:data?.recommendations||[]}} actions={actions}/></>:<p className="muted">Related titles are unavailable.</p>}</section>}
    </div>
  </Overlay>;
}

export function ActorPage({person,actions,close}:{person:Person;actions:Actions;close:()=>void}) {
  const [amount,setAmount]=useState(30);
  const [revision,setRevision]=useState(0);
  const {data,loading,error}=useResource<Actor>('/person/'+person.key,revision);
  const actor=data||person;
  return <Overlay title={actor.name} onClose={close} wide>
    <div className="actor-hero">
      <Art path={actor.photo} size="w342" person eager className="actor-photo"/>
      <div><p className="eyebrow"><UserRound size={15}/> PEOPLE</p><h2>{actor.name}</h2>
        {data?.birthday||data?.birthYear?<p className="muted">Born {data.birthday?new Intl.DateTimeFormat(undefined,{dateStyle:'long',timeZone:'UTC'}).format(new Date(data.birthday+'T00:00:00Z')):data.birthYear}</p>:null}
        {data?.bio&&<p className="bio">{data.bio}</p>}
      </div>
    </div>
    <div className="detail-body actor-body">
      {loading&&!data&&<Loading label="Loading filmography"/>}
      {error&&<p className="notice">{error} <button className="text-button" onClick={()=>setRevision(x=>x+1)}>Try again</button></p>}
      {data&&<>
        <Shelf shelf={{id:'actor-known',title:'Known For',items:data.known}} actions={actions}/>
        <Shelf shelf={{id:'actor-popular',title:'Popular Appearances',items:data.popular}} actions={actions}/>
        <h3>Filmography <span className="muted">· {data.filmography.length}</span></h3>
        {data.filmography.length?<div className="poster-grid">{data.filmography.slice(0,amount).map(m=><Card key={m.key} media={m} actions={actions} poster/>)}</div>:<Empty title="No filmography available"/>}
        {data.filmography.length>amount&&<button className="button secondary load-more" onClick={()=>setAmount(n=>n+30)}>Show More</button>}
      </>}
    </div>
  </Overlay>;
}


