import {useEffect,useRef,useState} from 'react';
import { Captions, Check, ExternalLink, Film, FolderOpen, Maximize, Pause, Play, RotateCcw, RotateCw, Subtitles, Unlink, Volume2, VolumeX } from 'lucide-react';
import type { Details, Entry, EpisodeKey, Media, Patch, Profile, SeasonDetails } from './types';
import { clock, getLocal, imageUrl, keyOf, putLocal, removeLocal, subtitleFile, useResource } from './lib';
import type { LocalMedia } from './lib';
import { Art, IconButton, Loading, Overlay } from './ui';
import {VidNest} from './vidnest';

export function Providers({data,region}:{data:Details['providers'];region:string}) {
  if(!data?.items?.length) return <p className="muted">No streaming providers listed for {region}.</p>;
  return <div className="providers"><div className="provider-list">
    {data.items.map(item=><a key={item.id} href={data.link} target="_blank" rel="noreferrer"><Art path={item.logo} size="w92"/>{item.name}</a>)}
  </div><a className="inline-link" href={data.link} target="_blank" rel="noreferrer">Compare availability on TMDB <ExternalLink size={14}/></a>
    <p className="muted small">Streaming availability provided by JustWatch.</p></div>;
}
export function Trailer({id,title,autoplay=false}:{id:string;title:string;autoplay?:boolean}) {
  const [play,setPlay]=useState(autoplay);
  return <div className="trailer">{play?<iframe src={'https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0'} title={title+' official trailer'} sandbox="allow-scripts allow-same-origin allow-presentation" referrerPolicy="no-referrer" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen/>
    :<button type="button" className="trailer-cover" onClick={()=>setPlay(true)}><Play fill="currentColor"/> Play official trailer</button>}
    <a className="inline-link" href={'https://www.youtube.com/watch?v='+id} target="_blank" rel="noreferrer">Open on YouTube <ExternalLink size={14}/></a>
  </div>;
}
function Video({file,media,entry,profile,onProgress,autoplay}:{file:LocalMedia;media:Media;entry?:Entry;profile:Profile;onProgress:(p:Patch)=>void;autoplay:boolean}) {
  const [url,setUrl]=useState('');
  const [subtitleUrl,setSubtitleUrl]=useState('');
  const [playing,setPlaying]=useState(false);
  const [time,setTime]=useState(0);
  const [duration,setDuration]=useState(0);
  const [volume,setVolume]=useState(1);
  const [muted,setMuted]=useState(false);
  const [rate,setRate]=useState(1);
  const [captions,setCaptions]=useState(profile.subtitles);
  const [error,setError]=useState('');
  const video=useRef<HTMLVideoElement>(null);
  const container=useRef<HTMLDivElement>(null);
  const progress=useRef(onProgress);
  progress.current=onProgress;
  const activity=useRef({elapsed:0,lastTick:0,lastSave:0,started:false,finished:false});
  const entryRef=useRef(entry);
  const tick=(v=video.current)=>{
    const now=performance.now();
    const a=activity.current;
    if(a.lastTick && v && !v.seeking && v.readyState>=2) a.elapsed+=Math.min(1.2,Math.max(0,(now-a.lastTick)/1000));
    a.lastTick=now;
  };
  const flush=(finished=false,v=video.current)=>{
    const a=activity.current;
    if(!v||!a.started||a.finished||!Number.isFinite(v.duration)||!v.duration) return;
    if(finished) a.finished=true;
    progress.current({position:v.currentTime,duration:v.duration,manual:false,source:'local',status:finished?'finished':'watching',history:true,watchedDelta:a.elapsed});
    a.elapsed=0;
    a.lastSave=performance.now();
  };
  useEffect(()=>{
    const src=URL.createObjectURL(file.video);
    setUrl(src);
    return()=>URL.revokeObjectURL(src);
  },[file.video]);
  useEffect(()=>{
    if(!file.subtitles){setSubtitleUrl('');return;}
    const src=URL.createObjectURL(file.subtitles);
    setSubtitleUrl(src);
    return()=>URL.revokeObjectURL(src);
  },[file.subtitles]);
  useEffect(()=>{
    if(!url) return;
    const element=video.current;
    const page=()=>{if(element&&!element.paused)tick(element);flush(false,element);};
    window.addEventListener('pagehide',page);
    return()=>{window.removeEventListener('pagehide',page);if(element&&!element.paused){tick(element);flush(false,element);}};
  },[url]);
  useEffect(()=>{
    const track=video.current?.textTracks[0];
    if(track) track.mode=captions?'showing':'hidden';
  },[captions,url,subtitleUrl]);
  const toggle=()=>{
    const v=video.current;
    if(!v)return;
    if(v.paused) void v.play().catch(()=>setError('Playback could not start. Check the video format and try again.'));
    else v.pause();
  };
  const seek=(value:number)=>{
    const v=video.current;
    if(v&&Number.isFinite(v.duration)){v.currentTime=Math.min(v.duration,Math.max(0,value));setTime(v.currentTime);}
  };
  const fullscreen=async()=>{
    try {if(document.fullscreenElement) await document.exitFullscreen();else await container.current?.requestFullscreen();}
    catch {setError('Fullscreen is unavailable in this browser.');}
  };
  if(!url) return <Loading label="Opening local video"/>;
  return <div className="video-shell" ref={container} tabIndex={0} role="region" aria-label="Video player" onKeyDown={event=>{
    if((event.target as HTMLElement).closest('button,input,select,video,a'))return;
    if(event.code==='Space'||event.key.toLowerCase()==='k'){event.preventDefault();toggle();}
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();seek((video.current?.currentTime||0)+(event.key==='ArrowLeft'?-10:10));}
    if(event.key.toLowerCase()==='f')void fullscreen();
    if(event.key.toLowerCase()==='m'&&video.current)video.current.muted=!video.current.muted;
    if(event.key.toLowerCase()==='c'&&subtitleUrl)setCaptions(x=>!x);
  }}>
    <video ref={video} src={url} playsInline preload="metadata" poster={imageUrl(media.backdrop,'w1280')} aria-label={media.title}
      onClick={toggle}
      onLoadedMetadata={()=>{
        const v=video.current;
        if(!v)return;
        setDuration(Number.isFinite(v.duration)?v.duration:0);
        const start=entryRef.current;
        const position=start?.manual&&start.duration ? start.position/start.duration*v.duration : start?.position;
        if(position&&start?.status!=='finished'&&position<v.duration-1) seek(position);
        if(autoplay||profile.autoplay)void v.play().catch(()=>{});
      }}
      onPlay={()=>{const a=activity.current;a.started=true;a.finished=false;a.lastTick=performance.now();setPlaying(true);flush();}}
      onPause={()=>{if(activity.current.lastTick)tick();activity.current.lastTick=0;setPlaying(false);if(!video.current?.ended)flush();}}
      onTimeUpdate={()=>{
        const v=video.current;
        if(!v)return;
        setTime(v.currentTime);
        if(!v.paused){tick();if(performance.now()-activity.current.lastSave>=7000)flush();}
      }}
      onSeeked={()=>{if(video.current?.paused)flush();}}
      onEnded={()=>{setPlaying(false);flush(true);}}
      onVolumeChange={()=>{setVolume(video.current?.volume??1);setMuted(Boolean(video.current?.muted));}}
      onError={()=>setError('This file could not be decoded. Try an MP4 or WebM encoded for your browser.')}>
      {subtitleUrl&&<track kind="subtitles" src={subtitleUrl} srcLang={profile.language.slice(0,2)} label={file.subtitleName||'Subtitles'} default={profile.subtitles}/>}
    </video>
    {error&&<p className="error-box" role="alert">{error}</p>}
    <div className="video-controls">
      <input type="range" min="0" max={duration||1} value={Math.min(duration,time)} step=".1" onChange={event=>seek(Number(event.target.value))} aria-label="Playback position"/>
      <div className="video-tools">
        <IconButton label={playing?'Pause':'Play'} onClick={toggle}>{playing?<Pause size={21} fill="currentColor"/>:<Play size={20} fill="currentColor"/>}</IconButton>
        <IconButton label="Back 10 seconds" onClick={()=>seek(time-10)}><RotateCcw size={19}/></IconButton>
        <IconButton label="Forward 10 seconds" onClick={()=>seek(time+10)}><RotateCw size={19}/></IconButton>
        <IconButton label={muted?'Unmute':'Mute'} onClick={()=>{if(video.current)video.current.muted=!muted;}}>{muted?<VolumeX size={19}/>:<Volume2 size={19}/>}</IconButton>
        <input className="volume-slider" type="range" min="0" max="1" value={muted?0:volume} step=".01" aria-label="Volume" onChange={e=>{if(video.current){video.current.muted=false;video.current.volume=Number(e.target.value);}}}/>
        <span className="time">{clock(time)} / {clock(duration)}</span>
        <div className="video-right">
          <IconButton label={captions?'Turn subtitles off':'Turn subtitles on'} aria-pressed={captions&&Boolean(subtitleUrl)} disabled={!subtitleUrl} onClick={()=>setCaptions(x=>!x)}><Captions size={21}/></IconButton>
          <select aria-label="Playback speed" value={rate} onChange={e=>{const value=Number(e.target.value);setRate(value);if(video.current)video.current.playbackRate=value;}}>{[.5,.75,1,1.25,1.5,1.75,2].map(n=><option value={n} key={n}>{n}×</option>)}</select>
          <IconButton label="Fullscreen" onClick={()=>void fullscreen()}><Maximize size={19}/></IconButton>
        </div>
      </div>
    </div>
  </div>;
}

type EmbedProvider='vidnest'|'emboser';

function Emboser({id,title,episode}:{id:number;title:string;episode?:EpisodeKey}) {
  const url=new URL(episode?'/tv/':'/movie/','https://emboser.com');
  url.searchParams.set('mid',String(id));
  if(episode) {
    url.searchParams.set('s',String(episode.season));
    url.searchParams.set('e',String(episode.episode));
  }
  return <iframe src={url.href} title={title+' on Emboser'}
    sandbox="allow-scripts allow-same-origin allow-presentation"
    allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
    referrerPolicy="no-referrer" allowFullScreen/>;
}

export function WatchModal({media,entry,profile,playbackProviders,onProgress,close}:{media:Media;entry?:Entry;profile:Profile;playbackProviders:{vidnest:boolean;emboser:boolean};onProgress:(value:Patch)=>void;close:()=>void}) {
  const [local,setLocal]=useState<LocalMedia|null>(null);
  const [selection,setSelection]=useState<EpisodeKey|null>(null);
  const [embed,setEmbed]=useState<{provider:EmbedProvider;id:number;position:number;episode?:EpisodeKey}|null>(null);
  const [seasonRevision,setSeasonRevision]=useState(0);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [autoplay,setAutoplay]=useState(false);
  const [revision,setRevision]=useState(0);
  const [message,setMessage]=useState('');
  const [playerRevision,setPlayerRevision]=useState(0);
  const {data,error,loading:catalogLoading}=useResource<Details>('/title/'+media.key,revision);
  const id=keyOf(data||media);
  const rawId=data?.id??media.id;
  const tmdbId=typeof rawId==='number'&&Number.isSafeInteger(rawId)&&rawId>0?rawId:null;
  const series=media.type==='tv';
  const seasons=data?.seasons||[];
  const last=entry?.lastEpisode;
  const lastFinished=last&&entry.episodes?.[last.season+':'+last.episode]?.finished;
  const lastSeason=seasons.find(s=>s.number===last?.season);
  const nextSeason=lastSeason&&seasons.find(s=>s.number>lastSeason.number);
  const advance=lastFinished&&lastSeason&&last.episode>=lastSeason.episodeCount&&nextSeason;
  const season=selection?.season??(advance?advance.number:lastSeason?.number)??seasons.find(s=>s.number>0)?.number??seasons[0]?.number;
  const episodeData=useResource<SeasonDetails>(!local&&series&&tmdbId&&season!==undefined?'/tv/'+tmdbId+'/season/'+season:null,seasonRevision);
  const episodes=episodeData.data?.season===season?episodeData.data?.episodes||[]:[];
  const desired=selection?.episode??(last&&last.season===season?(lastFinished?episodes.find(e=>e.number>last.episode)?.number??last.episode:last.episode):undefined);
  const episode=episodes.find(e=>e.number===desired)??episodes[0];
  const saved=series?entry?.episodes?.[season+':'+episode?.number]:entry?.movieProgress;
  const canEmbed=tmdbId!==null&&(!series||(season!==undefined&&Boolean(episode)));
  const resume=saved&&!saved.finished&&saved.position>0;
  const openEmbed=(provider:EmbedProvider)=>{
    if(provider==='vidnest'&&!playbackProviders.vidnest||provider==='emboser'&&!playbackProviders.emboser)return;
    if(tmdbId===null)return;
    const chosen=series&&season!==undefined&&episode?{season,episode:episode.number}:undefined;
    if(series&&!chosen)return;
    if(chosen)setSelection(chosen);
    setEmbed({provider,id:tmdbId,position:resume&&saved?saved.position:0,episode:chosen});
  };
  const embedTitle=embed?.episode?media.title+' · S'+embed.episode.season+' E'+embed.episode.episode:media.title;
  const lastMedia=useRef(media.key);
  useEffect(()=>{
    let active=true;
    if(lastMedia.current!==media.key){setLocal(null);lastMedia.current=media.key;}
    getLocal(id).then(async value=>value || (id!==media.key?await getLocal(media.key):undefined)).then(value=>{
      if(active)setLocal(previous=>value||previous);
    }).catch(error=>{if(active)setMessage(error.message);}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[id,media.key]);
  const attach=async(file:File)=>{
    if(!file.type.startsWith('video/')&&!/\.(mp4|webm|m4v|mov|ogv|mkv|avi)$/i.test(file.name)){setMessage('Choose a video file. MP4 and WebM have the broadest support.');return;}
    setBusy(true);setMessage('');
    const next={video:file,name:file.name};
    setLocal(next);setEmbed(null);setAutoplay(true);setPlayerRevision(x=>x+1);
    try{await putLocal(id,next);setMessage('Video linked to this title on this device.');}
    catch{setMessage('The browser could not save the file. You can play it during this visit.');}
    finally{setBusy(false);}
  };
  const subtitles=async(file:File)=>{
    if(!local)return;
    setBusy(true);
    try{
      const next={...local,subtitles:await subtitleFile(file),subtitleName:file.name};
      setLocal(next);
      await putLocal(id,next);setMessage('Subtitles linked.');
    }catch(error){setMessage((error as Error).message);}
    finally{setBusy(false);}
  };
  return <Overlay title={'Watch '+media.title} onClose={close} wide>
    <section className="watch-modal"><div className="overlay-heading"><p className="eyebrow"><Film size={15}/> WATCH</p><h2>{media.title}</h2></div>
      {loading?<Loading label="Checking your local library"/>:local?<Video key={playerRevision} file={local} media={data||media}
        entry={entry?.source==='vidnest'&&!entry.manual?undefined:entry} profile={profile} onProgress={onProgress} autoplay={autoplay}/>
        :<>
          {series&&seasons.length>0&&<div className="episode-picker">
            <label>Season<select value={season??''} onChange={e=>{setEmbed(null);setSelection({season:Number(e.target.value),episode:0});}}>
              {seasons.map(s=><option key={s.number} value={s.number}>{s.name}</option>)}
            </select></label>
            <label>Episode<select value={episode?.number??''} disabled={!episodes.length} onChange={e=>{setEmbed(null);setSelection({season:season!,episode:Number(e.target.value)});}}>
              {!episodes.length&&<option value="">{episodeData.loading?'Loading episodes…':'No episodes available'}</option>}
              {episodes.map(e=><option key={e.number} value={e.number}>E{e.number} · {e.name}{entry?.episodes?.[season+':'+e.number]?.finished?' (Watched)':''}</option>)}
            </select></label>
          </div>}
          {series&&episodeData.error&&<p className="notice">{episodeData.error} <button type="button" className="text-button" onClick={()=>setSeasonRevision(x=>x+1)}>Try again</button></p>}
          {embed?<div className="watch-fallback embed-player">
            <p className="muted small">External playback from {embed.provider==='vidnest'
              ?<a href="https://vidnest.fun" target="_blank" rel="noreferrer">VidNest</a>
              :<a href="https://emboser.com" target="_blank" rel="noreferrer">Emboser</a>}. TIM MOVIES does not host this video.</p>
            {embed.provider==='vidnest'
              ?<VidNest id={embed.id} title={embedTitle} episode={embed.episode} position={embed.position} onProgress={onProgress}/>
              :<Emboser id={embed.id} title={embedTitle} episode={embed.episode}/>}
            <div className="embed-footer">
              <button type="button" className="text-button" onClick={()=>setEmbed(null)}>Close {embed.provider==='vidnest'?'VidNest':'Emboser'} player</button>
              {embed.provider==='vidnest'
                ?saved&&<span className="muted small">{saved.finished?'Watched':'Progress saved · '+clock(saved.position)}</span>
                :<span className="muted small">TIM MOVIES resume is available through VidNest.</span>}
            </div>
          </div>:canEmbed&&(playbackProviders.vidnest||playbackProviders.emboser)?<div className="watch-fallback embed-choices" role="group" aria-label="External playback providers">
            {playbackProviders.vidnest&&<button type="button" className="button primary" onClick={()=>openEmbed('vidnest')}>
              <Play size={19} fill="currentColor"/>{resume&&saved?'Resume on VidNest · '+clock(saved.position):'Play on VidNest (external)'}
            </button>}
            {playbackProviders.emboser&&<button type="button" className="button secondary" onClick={()=>openEmbed('emboser')}><Play size={19}/>Play on Emboser (external)</button>}
          </div>:canEmbed?<p className="muted small">External playback is disabled pending independent verification of provider rights and terms. You can link your own local video file or watch the official trailer.</p>:catalogLoading?<Loading label="Checking available sources"/>:!data?.trailer&&!seasons.length&&<p className="muted">Link a personal video file to play this title.</p>}
        </>}
      <div className="watch-options">
        <label className={'button secondary file-button '+(busy?'disabled':'')}><FolderOpen size={18}/>{local?'Replace video':'Link local video'}<input type="file" accept="video/*,.mkv,.m4v,.mov,.avi" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void attach(file);}}/></label>
        {local&&<><label className={'button secondary file-button '+(busy?'disabled':'')}><Subtitles size={18}/>Add subtitles<input type="file" accept=".vtt,.srt" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void subtitles(file);}}/></label>
          <button className="button subtle" disabled={busy} onClick={async()=>{try{await removeLocal(id);if(id!==media.key)await removeLocal(media.key);setLocal(null);setMessage('Video unlinked.');}catch(e){setMessage((e as Error).message);}}}><Unlink size={15}/>Unlink file</button></>}
      </div>
      {local&&<p className="muted small file-name"><Check size={14}/>{local.name}{local.subtitleName?' · '+local.subtitleName:''}</p>}
      {message&&<p className="muted small" role="status">{message}</p>}
      {!local&&data?.trailer&&<details className="watch-fallback watch-trailer">
        <summary>Official trailer</summary><Trailer id={data.trailer} title={media.title}/>
      </details>}
      {!local&&!catalogLoading&&<div className="watch-fallback"><h3>Available on</h3><Providers data={data?.providers} region={profile.region}/></div>}
      {error&&!local&&<div className="notice">{error} <button className="text-button" onClick={()=>setRevision(x=>x+1)}>Try again</button></div>}
      {local&&<p className="muted small">Player shortcuts · Space or K to play and pause, ← / → to skip, M to mute, F for fullscreen, C for subtitles.</p>}
    </section>
  </Overlay>;
}
