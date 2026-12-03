import {useEffect,useRef,useState} from 'react';
import { Captions, Check, Copy, ExternalLink, Film, FolderOpen, Maximize, Pause, Play, RefreshCw, RotateCcw, RotateCw, Subtitles, Unlink, Volume2, VolumeX } from 'lucide-react';
import type { Details, Entry, EpisodeKey, Media, Patch, Profile, SeasonDetails, Playback } from './types';
import { clock, getLocal, imageUrl, keyOf, percent, putLocal, removeLocal, subtitleFile, useResource } from './lib';
import type { LocalMedia } from './lib';
import { Art, IconButton, Loading, Overlay, ViewingProgress } from './ui';
import {VidNest} from './vidnest';
import {usePlaybackAccess} from './playback-access';
import type {VidNestControls} from './vidnest';
import {languageOptions,useLocale} from './locale';
import {forgetTrackInventory} from './track-inventory';
import {TrackMenu,useLocalTracks} from './tracks';

export function Providers({data,region}:{data:Details['providers'];region:string}) {
  if(!data?.items?.length) return <p className="muted">No streaming providers listed for {region}.</p>;
  return <div className="providers"><div className="provider-list">
    {data.items.map(item=><a key={item.id} href={data.link} target="_blank" rel="noreferrer"><Art path={item.logo} size="w92"/>{item.name}</a>)}
  </div><a className="inline-link" href={data.link} target="_blank" rel="noreferrer">Compare availability on TMDB <ExternalLink size={14}/></a>
    <p className="muted small">Streaming availability provided by JustWatch.</p></div>;
}
export function Trailer({id,title,autoplay=false}:{id:string;title:string;autoplay?:boolean}) {
  const [play,setPlay]=useState(autoplay);
  return <div className="trailer">{play?<iframe src={'https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0'} title={title+' official trailer'} referrerPolicy="no-referrer" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen/>
    :<button type="button" className="trailer-cover" onClick={()=>setPlay(true)}><Play fill="currentColor"/> Play official trailer</button>}
    <a className="inline-link" href={'https://www.youtube.com/watch?v='+id} target="_blank" rel="noreferrer">Open on YouTube <ExternalLink size={14}/></a>
  </div>;
}
function Video({file,media,entry,profile,onProgress,autoplay}:{file:LocalMedia;media:Media;entry?:Entry;profile:Profile;onProgress:(p:Patch)=>void;autoplay:boolean}) {
  const [url,setUrl]=useState('');
  const [subtitleFiles,setSubtitleFiles]=useState<{url:string;name:string;language:string}[]>([]);
  const [playing,setPlaying]=useState(false);
  const [time,setTime]=useState(0);
  const [duration,setDuration]=useState(0);
  const [volume,setVolume]=useState(1);
  const [muted,setMuted]=useState(false);
  const [rate,setRate]=useState(1);
  const t=useLocale();
  const [trackMenu,setTrackMenu]=useState(false);
  const [error,setError]=useState('');
  const video=useRef<HTMLVideoElement>(null);
  const container=useRef<HTMLDivElement>(null);
  const tracks=useLocalTracks(video,url,subtitleFiles.map(x=>x.url).join('|'),media,profile,entry,onProgress);
  const progress=useRef(onProgress);
  progress.current=onProgress;
  const activity=useRef({elapsed:0,lastTick:0,lastSave:0,started:false,finished:false});
  const watchSession=useRef(crypto.randomUUID());
  const entryRef=useRef(entry);
  const reloadAt=useRef<{time:number;playing:boolean}|null>(null);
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
    progress.current({position:v.currentTime,duration:v.duration,manual:false,source:'local',provider:'local',status:finished?'finished':'watching',history:true,watchSession:watchSession.current,watchedDelta:a.elapsed});
    a.elapsed=0;
    a.lastSave=performance.now();
  };
  useEffect(()=>{
    const src=URL.createObjectURL(file.video);
    setUrl(src);
    return()=>URL.revokeObjectURL(src);
  },[file.video]);
  useEffect(()=>{
    const files=file.subtitleFiles||(file.subtitles?[{blob:file.subtitles,name:file.subtitleName||'Subtitles',language:file.subtitleLanguage||'und'}]:[]);
    const urls=files.map(track=>({name:track.name,language:track.language,url:URL.createObjectURL(track.blob)}));
    setSubtitleFiles(urls);
    return()=>urls.forEach(track=>URL.revokeObjectURL(track.url));
  },[file.subtitleFiles,file.subtitles,file.subtitleName,file.subtitleLanguage]);
  useEffect(()=>{
    if(!url) return;
    const element=video.current;
    const page=()=>{if(element&&!element.paused)tick(element);flush(false,element);};
    window.addEventListener('pagehide',page);
    return()=>{window.removeEventListener('pagehide',page);if(element&&!element.paused){tick(element);flush(false,element);}};
  },[url]);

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
  const refresh=()=>{
    const v=video.current;
    if(!v)return;
    if(v.readyState>=1)reloadAt.current={time:v.currentTime,playing:!v.paused&&!v.ended};
    flush(false,v);
    activity.current={elapsed:0,lastTick:0,lastSave:0,started:false,finished:false};
    setPlaying(false);setError('');
    v.load();
  };
  const fullscreen=async()=>{
    try {if(document.fullscreenElement) await document.exitFullscreen();else await container.current?.requestFullscreen();}
    catch {setError('Fullscreen is unavailable in this browser.');}
  };
  if(!url) return <Loading label="Opening local video"/>;
  return <div className={'video-shell captions-'+profile.subtitleSize+' captions-bg-'+profile.subtitleBackground} ref={container} tabIndex={0} role="region" aria-label="Video player" onKeyDown={event=>{
    if((event.target as HTMLElement).closest('button,input,select,video,a'))return;
    if(event.code==='Space'||event.key.toLowerCase()==='k'){event.preventDefault();toggle();}
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();seek((video.current?.currentTime||0)+(event.key==='ArrowLeft'?-10:10));}
    if(event.key.toLowerCase()==='f')void fullscreen();
    if(event.key.toLowerCase()==='m'&&video.current)video.current.muted=!video.current.muted;
    if(event.key.toLowerCase()==='c'&&tracks.selection.subtitles.length)tracks.chooseSubtitle(tracks.selection.selected>=0?-1:0);
  }}>
    <video ref={video} src={url} playsInline preload="metadata" poster={imageUrl(media.backdrop,'w1280')} aria-label={media.title}
      onClick={toggle}
      onLoadedMetadata={()=>{
        const v=video.current;
        if(!v)return;
        setDuration(Number.isFinite(v.duration)?v.duration:0);
        const reload=reloadAt.current;
        reloadAt.current=null;
        if(reload){
          seek(reload.time);
          if(reload.playing)void v.play().catch(()=>{});
          return;
        }
        const start=entryRef.current;
        const local=start?.localProgress;
        const legacy=start?.source&&start.source!=='local'?undefined:start;
        const position=local?.position??(legacy?.manual&&legacy.duration?legacy.position/legacy.duration*v.duration:legacy?.position);
        if(position&&!(local?local.finished:legacy?.status==='finished')&&position<v.duration)seek(position);
        if(autoplay||profile.autoplay)void v.play().catch(()=>{});
      }}
      onPlay={()=>{const a=activity.current;a.started=true;a.finished=false;a.lastTick=performance.now();setPlaying(true);flush();}}
      onPause={()=>{if(activity.current.lastTick)tick();activity.current.lastTick=0;setPlaying(false);if(!video.current?.ended)flush();}}
      onTimeUpdate={()=>{
        const v=video.current;
        if(!v)return;
        setTime(v.currentTime);
        if(!v.paused){tick();if(performance.now()-activity.current.lastSave>=5000)flush();}
      }}
      onSeeked={()=>{if(video.current?.paused)flush();}}
      onEnded={()=>{setPlaying(false);flush(true);}}
      onVolumeChange={()=>{setVolume(video.current?.volume??1);setMuted(Boolean(video.current?.muted));}}
      onError={()=>setError('This file could not be decoded. Try an MP4 or WebM encoded for your browser.')}>
      {subtitleFiles.map(track=><track key={track.url} kind="subtitles" src={track.url} srcLang={track.language} label={track.name}/>)}
    </video>
    {error&&<p className="error-box" role="alert">{error}</p>}
    {tracks.notice&&<p className="muted small track-notice" role="status">{tracks.notice}</p>}
    {trackMenu&&<TrackMenu tracks={tracks} locale={profile.websiteLanguage}/>}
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
          <IconButton label={t('Audio & Subtitles')} aria-expanded={trackMenu} onClick={()=>setTrackMenu(x=>!x)}><Captions size={21}/></IconButton>
          <select aria-label="Playback speed" value={rate} onChange={e=>{const value=Number(e.target.value);setRate(value);if(video.current)video.current.playbackRate=value;}}>{[.5,.75,1,1.25,1.5,1.75,2].map(n=><option value={n} key={n}>{n}×</option>)}</select>
          <IconButton label={t('Refresh player')} onClick={refresh}><RefreshCw size={17}/></IconButton>
          <IconButton label="Fullscreen" onClick={()=>void fullscreen()}><Maximize size={19}/></IconButton>
        </div>
      </div>
    </div>
  </div>;
}

type EmbedProvider='vidnest'|'emboser';

type PlayerSource=EmbedProvider|'local';

function Emboser({id,title,episode}:{id:number;title:string;episode?:EpisodeKey}) {
  const url=new URL(episode?'/tv/':'/movie/','https://emboser.com');
  url.searchParams.set('mid',String(id));
  if(episode) {
    url.searchParams.set('s',String(episode.season));
    url.searchParams.set('e',String(episode.episode));
  }
  return <iframe src={url.href} title={title+' on Emboser'}
    allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
    referrerPolicy="no-referrer" allowFullScreen/>;
}

export function WatchModal({media,entry,profile,playbackProviders,setViewing,serverLock,onProgress,close}:{media:Media;entry?:Entry;profile:Profile;playbackProviders:{vidnest:boolean;emboser:boolean};setViewing?:((active:boolean)=>void);serverLock:boolean;onProgress:(value:Patch)=>void;close:()=>void}) {
  const t=useLocale();
  const [local,setLocal]=useState<LocalMedia|null>(null);
  const [subtitleLanguage,setSubtitleLanguage]=useState(profile.subtitleLanguage==='auto'?'und':profile.subtitleLanguage);
  const [selection,setSelection]=useState<EpisodeKey|null>(null);
  const [choice,chooseProvider]=useState<PlayerSource|null>();
  const [embedRevision,setEmbedRevision]=useState(0);
  const [copyStatus,setCopyStatus]=useState('');
  const vidNestControls=useRef<VidNestControls>(null);
  const recentProgress=useRef<Record<string,Playback>>({});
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
  const lastPlayer=entry&&(entry.status==='watching'||entry.status==='none'&&entry.position>0)?entry.provider||entry.source:undefined;
  const remembered=lastPlayer==='local'?(local?'local':null):lastPlayer&&playbackProviders[lastPlayer]?lastPlayer:null;
  const defaultExternal=(!series||lastPlayer)&&playbackProviders.vidnest?'vidnest':lastPlayer&&playbackProviders.emboser?'emboser':null;
  const activeSource=choice===undefined?remembered||(local?'local':defaultExternal):choice;
  const useLocalPlayer=activeSource==='local'&&local;
  const seasons=data?.seasons||[];
  const last=entry?.lastEpisode;
  const lastFinished=last&&entry.episodes?.[last.season+':'+last.episode]?.finished;
  const lastSeason=seasons.find(s=>s.number===last?.season);
  const nextSeason=lastSeason&&seasons.find(s=>s.number>lastSeason.number);
  const advance=lastFinished&&lastSeason&&last.episode>=lastSeason.episodeCount&&nextSeason;
  const season=selection?.season??(advance?advance.number:lastSeason?.number)??seasons.find(s=>s.number>0)?.number??seasons[0]?.number;
  const seasonPath=data?.seasonSource==='tvmaze'&&data.tvmazeId?'/tvmaze/'+data.tvmazeId:tmdbId?'/tv/'+tmdbId:null;
  const episodeData=useResource<SeasonDetails>(series&&seasonPath&&season!==undefined?seasonPath+'/season/'+season:null,seasonRevision);
  const episodes=episodeData.data?.season===season?episodeData.data?.episodes||[]:[];
  const desired=selection?.episode??(last&&last.season===season?(lastFinished?episodes.find(e=>e.number>last.episode)?.number??last.episode:last.episode):undefined);
  const episode=episodes.find(e=>e.number===desired)??episodes[0];
  const upcomingEpisode=episode&&episodes.find(row=>row.number>episode.number);
  const canAdvance=series&&Boolean(upcomingEpisode||season!==undefined&&seasons.some(row=>row.number>season));
  const advanceEpisode=()=>{
    if(season===undefined)return;
    vidNestControls.current?.save();
    if(upcomingEpisode)setSelection({season,episode:upcomingEpisode.number});
    else {
      const upcoming=seasons.find(row=>row.number>season);
      if(!upcoming)return;
      setSelection({season:upcoming.number,episode:0});
    }
  };
  const saved=series?entry?.episodes?.[season+':'+episode?.number]:entry?.movieProgress;
  const externalEnabled=playbackProviders.vidnest||playbackProviders.emboser;
  const canEmbed=tmdbId!==null&&(!series||(season!==undefined&&Boolean(episode)));
  const provider=activeSource&&activeSource!=='local'&&playbackProviders[activeSource]?activeSource:null;
  const embedEpisode=series&&season!==undefined&&episode?{season,episode:episode.number}:undefined;
  const episodeKey=embedEpisode?embedEpisode.season+':'+embedEpisode.episode:'movie';
  const currentProgress=recentProgress.current[episodeKey]||saved||(!series?entry?.localProgress:undefined);
  const startAt=currentProgress&&!currentProgress.finished?currentProgress.position:0;
  const embedTitle=embedEpisode?media.title+' · S'+embedEpisode.season+' E'+embedEpisode.episode:media.title;
  const playerKey=[provider,tmdbId,episodeKey,embedRevision].join(':');
  usePlaybackAccess(!loading&&Boolean(useLocalPlayer||provider&&canEmbed),setViewing,serverLock);
  const commitProgress=(patch:Patch)=>{
    const value=patch.embedProgress;
    if(value)recentProgress.current[value.episode?value.episode.season+':'+value.episode.episode:'movie']=value;
    onProgress(patch);
  };
  const openSource=(next:PlayerSource)=>{
    if(next===activeSource||(next==='local'?!local:!canEmbed||!playbackProviders[next]))return;
    vidNestControls.current?.save();
    if(embedEpisode)setSelection(embedEpisode);
    setCopyStatus('');
    chooseProvider(next);
    onProgress({provider:next});
  };
  const refreshEmbed=()=>{
    vidNestControls.current?.save();
    setCopyStatus('');
    setEmbedRevision(value=>value+1);
  };
  const copyPosition=async()=>{
    if(!saved)return;
    try{await navigator.clipboard.writeText(clock(saved.position));setCopyStatus('Saved time copied.');}
    catch{setCopyStatus('Could not copy the time.');}
  };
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
    forgetTrackInventory(data||media);
    vidNestControls.current?.save();
    setLocal(next);chooseProvider('local');setAutoplay(true);setPlayerRevision(x=>x+1);
    try{await putLocal(id,next);setMessage('Video linked to this title on this device.');}
    catch{setMessage('The browser could not save the file. You can play it during this visit.');}
    finally{setBusy(false);}
  };
  const subtitles=async(file:File)=>{
    if(!local)return;
    setBusy(true);
    try{
      const previous=local.subtitleFiles||(local.subtitles?[{blob:local.subtitles,name:local.subtitleName||'Subtitles',language:local.subtitleLanguage||'und'}]:[]);
      const next={...local,subtitleFiles:[...previous.filter(track=>track.name!==file.name||track.language!==subtitleLanguage),
        {blob:await subtitleFile(file),name:file.name,language:subtitleLanguage}],subtitles:undefined,subtitleName:undefined,subtitleLanguage:undefined};
      setLocal(next);
      await putLocal(id,next);setMessage('Subtitles linked.');
    }catch(error){setMessage((error as Error).message);}
    finally{setBusy(false);}
  };
  return <Overlay title={'Watch '+media.title} onClose={close} wide>
    <section className="watch-modal"><div className="overlay-heading"><p className="eyebrow"><Film size={15}/> {t('WATCH')}</p><h2>{media.title}</h2></div>
      {!loading&&(local||canEmbed&&externalEnabled)&&<div className="watch-fallback embed-choices" role="group" aria-label={t('Playback source')}>
        {local&&<button type="button" className={'button '+(useLocalPlayer?'primary':'secondary')} aria-pressed={Boolean(useLocalPlayer)} onClick={()=>openSource('local')}>{useLocalPlayer?<Check size={18}/>:<Play size={18}/>} {t('Local video')}</button>}
        {canEmbed&&(['vidnest','emboser'] as const).filter(source=>playbackProviders[source]).map(source=><button type="button" key={source}
          className={'button '+(provider===source?'primary':'secondary')} aria-pressed={provider===source} onClick={()=>openSource(source)}>
          {provider===source?<Check size={18}/>:<Play size={18}/>} {source==='vidnest'?'VidNest':'Emboser'}
        </button>)}
      </div>}
      {loading?<Loading label="Checking your local library"/>:useLocalPlayer?<Video key={playerRevision} file={useLocalPlayer} media={data||media}
        entry={entry} profile={profile} onProgress={onProgress} autoplay={autoplay}/>
        :<>
          {series&&seasons.length>0&&<div className="episode-picker">
            <label>{t('Season')}<select value={season??''} onChange={e=>{vidNestControls.current?.save();setCopyStatus('');setSelection({season:Number(e.target.value),episode:0});}}>
              {seasons.map(s=><option key={s.number} value={s.number}>{s.name}</option>)}
            </select></label>
            <label>{t('Episode')}<select value={episode?.number??''} disabled={!episodes.length} onChange={e=>{vidNestControls.current?.save();setCopyStatus('');setSelection({season:season!,episode:Number(e.target.value)});}}>
              {!episodes.length&&<option value="">{episodeData.loading?'Loading episodes…':'No episodes available'}</option>}
              {episodes.map(e=><option key={e.number} value={e.number}>E{e.number} · {e.name}{episodeStatus(entry?.episodes?.[season+':'+e.number])}</option>)}
            </select></label>
          </div>}
          {series&&seasons.length>0&&entry?.episodes&&<div className="episode-summary muted small">
            {(() => {
              const keys=Object.entries(entry.episodes);
              const seasonFinished=keys.filter(([key,p])=>key.startsWith(season+':')&&p.finished).length;
              const totalFinished=keys.filter(([,p])=>p.finished).length;
              const seasonTotal=seasons.find(s=>s.number===season)?.episodeCount||episodes.length;
              const showTotal=seasons.filter(s=>s.number>0).reduce((sum,s)=>sum+s.episodeCount,0);
              const regularFinished=keys.filter(([key,p])=>!key.startsWith('0:')&&p.finished).length;
              return <>
                <div><span>{t('Season')} · {seasonFinished}/{seasonTotal||'–'}</span>{seasonTotal>0&&<ViewingProgress label={t('Season progress')} value={percent({position:seasonFinished,duration:seasonTotal})}/>}</div>
                <div><span>{t('TV Shows')} · {showTotal?regularFinished+'/'+showTotal:totalFinished}</span>{showTotal>0&&<ViewingProgress label={t('Show progress')} value={percent({position:regularFinished,duration:showTotal})}/>}</div>
              </>;
            })()}
          </div>}
          {saved&&saved.duration>0&&<div className="saved-playback-progress"><span className="muted small">{percent(saved)}% {t('Watched')}</span><ViewingProgress label={t(series?'Episode progress':'Viewing progress')} value={percent(saved)}/></div>}
          {canAdvance&&saved?.finished&&<button type="button" className="button secondary" onClick={advanceEpisode}>{t('Next episode')}</button>}
          {externalEnabled&&!catalogLoading&&!tmdbId&&<p className="notice" role="status">{t('This title has no verified TMDB ID for external playback.')}</p>}
          {series&&episodeData.error&&<p className="notice">{episodeData.error} <button type="button" className="text-button" onClick={()=>setSeasonRevision(x=>x+1)}>Try again</button></p>}
          {provider&&canEmbed&&tmdbId!==null?<div className="watch-fallback embed-player">
            {series&&<p className="muted small embed-episode">{embedTitle}</p>}
            <div className="embed-toolbar">
              <div className="embed-tools">
                <button type="button" className="button secondary" onClick={refreshEmbed}><RefreshCw size={17}/>{t('Refresh player')}</button>
                <button type="button" className="button subtle" onClick={()=>{vidNestControls.current?.save();chooseProvider(null);}}>{t('Close player')}</button>
              </div>
              {saved&&<div className="embed-tools saved-position"><span>{saved.finished?t('Watched'):t('Progress saved')+' · '+clock(saved.position)}</span>
                {!saved.finished&&<IconButton label={t('Copy saved time')} onClick={()=>void copyPosition()}><Copy size={16}/></IconButton>}</div>}
            </div>
            {provider==='vidnest'
              ?<VidNest key={playerKey} controls={vidNestControls} id={tmdbId} title={embedTitle} episode={embedEpisode} position={startAt} onProgress={commitProgress}/>
              :<Emboser key={playerKey} id={tmdbId} title={embedTitle} episode={embedEpisode}/>}
            {copyStatus&&<p className="muted small" role="status">{t(copyStatus)}</p>}
            <p className="muted small">{t('Use the player’s controls for audio and subtitles.')}</p>
            {provider==='emboser'&&<>
              <p className="muted small">{t('Save the player’s time here, then seek to it manually when you return.')}</p>
              <ManualPosition key={episodeKey} initial={currentProgress?.position||0} duration={currentProgress?.duration||((series?episode?.runtime:data?.runtime||media.runtime)||0)*60}
                onSave={(position,duration)=>commitProgress({provider:'emboser',manual:true,embedProgress:{position,duration,finished:position>=duration,episode:embedEpisode}})}/>
            </>}
          </div>:canEmbed?(!externalEnabled&&<p className="muted small">Link a personal video file or watch the official trailer.</p>):catalogLoading?<Loading label="Checking available sources"/>:!data?.trailer&&!seasons.length&&<p className="muted">Link a personal video file to play this title.</p>}
          {series&&season!==undefined&&episode&&!(canEmbed&&externalEnabled)&&
            <ManualPosition key={season+':'+episode.number} initial={saved?.position||0} duration={saved?.duration||(episode.runtime||0)*60}
              onSave={(position,duration)=>onProgress({manual:true,embedProgress:{position,duration,finished:position>=duration,episode:{season,episode:episode.number}}})}/>}
        </>}
      <div className="watch-options">
        <label className={'button secondary file-button '+(busy?'disabled':'')}><FolderOpen size={18}/>{t(local?'Replace video':'Link local video')}<input type="file" accept="video/*,.mkv,.m4v,.mov,.avi" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void attach(file);}}/></label>
        {local&&<><label className="subtitle-language">{t('Preferred subtitle language')}<select value={subtitleLanguage} onChange={e=>setSubtitleLanguage(e.target.value)}>
          <option value="und">Unspecified</option>{languageOptions.map(([code,name])=><option key={code} value={code}>{name}</option>)}
        </select></label><label className={'button secondary file-button '+(busy?'disabled':'')}><Subtitles size={18}/>{t('Add subtitles')}<input type="file" accept=".vtt,.srt" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void subtitles(file);}}/></label>
          <button className="button subtle" disabled={busy} onClick={async()=>{try{await removeLocal(id);if(id!==media.key)await removeLocal(media.key);forgetTrackInventory(data||media);setLocal(null);if(choice==='local')chooseProvider(undefined);setMessage('Video unlinked.');}catch(e){setMessage((e as Error).message);}}}><Unlink size={15}/>Unlink file</button></>}
      </div>
      {local&&<p className="muted small file-name"><Check size={14}/>{local.name}{local.subtitleFiles?.length?' · '+local.subtitleFiles.map(x=>x.name).join(', '):local.subtitleName?' · '+local.subtitleName:''}</p>}
      {message&&<p className="muted small" role="status">{message}</p>}
      {!useLocalPlayer&&data?.trailer&&<details className="watch-fallback watch-trailer">
        <summary>Official trailer</summary><Trailer id={data.trailer} title={media.title}/>
      </details>}
      {!useLocalPlayer&&!catalogLoading&&<div className="watch-fallback"><h3>{t('Available on')}</h3><Providers data={data?.providers} region={profile.region}/></div>}
      {error&&!useLocalPlayer&&<div className="notice">{error} <button className="text-button" onClick={()=>setRevision(x=>x+1)}>Try again</button></div>}
      {useLocalPlayer&&<p className="muted small">Player shortcuts · Space or K to play and pause, ← / → to skip, M to mute, F for fullscreen, C for subtitles.</p>}
    </section>
  </Overlay>;
}

function episodeStatus(progress?:{finished:boolean;duration:number;position:number}){
  if(progress?.finished)return ' · Watched';
  if(progress?.duration&&progress.position>0)return ' · '+Math.round(progress.position/progress.duration*100)+'%';
  return '';
}

function parseTime(value:string){
  const parts=value.trim().split(':');
  if(parts.length>3||!parts.every((part,index)=>index===parts.length-1?/^\d+(?:\.\d+)?$/.test(part):/^\d+$/.test(part)))return NaN;
  if(parts.length>1&&parts.slice(1).some(part=>Number(part)>=60))return NaN;
  return parts.reduce((seconds,part)=>seconds*60+Number(part),0);
}

function ManualPosition({initial,duration,onSave}:{initial:number;duration:number;onSave:(position:number,duration:number)=>void}){
  const t=useLocale();
  const [time,setTime]=useState(initial?String(initial):'');
  const [length,setLength]=useState<string>();
  const [invalid,setInvalid]=useState(false);
  return <form className="manual-position" onSubmit={event=>{
    event.preventDefault();
    const position=parseTime(time);
    const total=parseTime(length??String(duration));
    const valid=Number.isFinite(position)&&Number.isFinite(total)&&total>0&&total<=5e7&&position<=total;
    setInvalid(!valid);
    if(valid)onSave(position,total);
  }}>
    <label>{t('Playback time')}<input type="text" placeholder="42:15" required value={time} onChange={e=>{setTime(e.target.value);setInvalid(false);}}/></label>
    <label>{t('Total duration')}<input type="text" placeholder="1:45:00" required={!duration} value={length??String(duration||'')} onChange={e=>{setLength(e.target.value);setInvalid(false);}}/></label>
    <button type="submit" className="button secondary">{t('Save position')}</button>
    {invalid&&<p className="muted small" role="alert">{t('Enter seconds or a timestamp such as 42:15. Playback time must be within the duration.')}</p>}
  </form>;
}
