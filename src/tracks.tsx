import {useEffect,useRef,useState} from 'react';
import type {RefObject} from 'react';
import type {Entry,Media,Patch,Profile} from './types';
import {preferredAudio,preferredSubtitle} from '../shared/track-choice.mjs';
import {rememberTrackInventory} from './track-inventory';
import {languageName,useLocale} from './locale';

type NativeAudio={id:string;label:string;language:string;kind:string;enabled:boolean};
type AudioList=ArrayLike<NativeAudio>&EventTarget;
type VideoWithTracks=HTMLVideoElement&{audioTracks?:AudioList};
type Selection={audio:NativeAudio[];subtitles:TextTrack[];enabled:number;selected:number};
const blank:Selection={audio:[],subtitles:[],enabled:-1,selected:-1};
const validText=(track:TextTrack)=>track.kind==='subtitles'||track.kind==='captions';

export function useLocalTracks(video:RefObject<HTMLVideoElement|null>,source:string,subSource:string,media:Media,profile:Profile,entry:Entry|undefined,onProgress:(patch:Patch)=>void){
  const [selection,setSelection]=useState<Selection>(blank);
  const [notice,setNotice]=useState('');
  const initialized=useRef<{video?:HTMLVideoElement;subSource?:string;audio:boolean;subtitleCount:number}>({audio:false,subtitleCount:-1});
  const remembered=useRef(profile.rememberTracks?entry?.tracks:undefined);
  const native=()=>video.current as VideoWithTracks|null;
  const refresh=()=>{
    const v=native();
    if(!v)return;
    const audio=Array.from(v.audioTracks||[]);
    const subtitles=Array.from(v.textTracks).filter(validText);
    if(v.readyState>=1)rememberTrackInventory(media,audio.map(x=>x.language),subtitles.map(x=>x.language));
    setSelection({audio,subtitles,enabled:audio.findIndex(x=>x.enabled),selected:subtitles.findIndex(x=>x.mode==='showing')});
  };
  const remember=()=>{
    if(!profile.rememberTracks)return;
    const v=native();
    if(!v)return;
    const active=Array.from(v.audioTracks||[]).find(x=>x.enabled);
    const subtitle=Array.from(v.textTracks).filter(validText).find(x=>x.mode==='showing');
    const tracks={audio:active?.language||remembered.current?.audio||'',subtitle:subtitle?.language||remembered.current?.subtitle||'',subtitles:Boolean(subtitle)};
    remembered.current=tracks;
    onProgress({tracks});
  };
  const chooseAudio=(i:number)=>{
    const tracks=Array.from(native()?.audioTracks||[]);
    if(!tracks[i])return;
    for(const [index,track] of tracks.entries())track.enabled=index===i;
    setNotice('');refresh();remember();
  };
  const chooseSubtitle=(i:number)=>{
    const v=native();
    if(!v)return;
    const tracks=Array.from(v.textTracks).filter(validText);
    for(const [index,track] of tracks.entries())track.mode=index===i?'showing':'disabled';
    setNotice('');refresh();remember();
  };
  useEffect(()=>{
    const v=native();
    if(!v||!source)return;
    const apply=()=>{
      if(v.readyState<1)return;
      const state=initialized.current;
      if(state.video!==v){state.video=v;state.audio=false;state.subtitleCount=-1;}
      if(state.subSource!==subSource){state.subSource=subSource;state.subtitleCount=-1;}
      const audio=Array.from(v.audioTracks||[]);
      const subs=Array.from(v.textTracks).filter(validText);
      if(audio.length&&!state.audio){
        state.audio=true;
        const {index,fallback}=preferredAudio(audio,{remembered:remembered.current?.audio,preferred:profile.audioLanguage,
          mode:profile.audioMode,originalLanguage:media.originalLanguage});
        if(fallback==='original')setNotice('Preferred audio is unavailable. Playing the original audio.');
        if(fallback==='default')setNotice('Preferred audio is unavailable. The file’s default audio is playing.');
        if(index>=0)for(const [i,track] of audio.entries())track.enabled=i===index;
      } else if(!audio.length&&profile.audioLanguage!=='auto') {
        setNotice('This browser does not expose audio tracks for this file. The file’s default audio is playing.');
      }
      if(state.subtitleCount!==subs.length){
        state.subtitleCount=subs.length;
        const language=remembered.current?.subtitle||profile.subtitleLanguage;
        const {index,unavailable}=preferredSubtitle(subs,language,remembered.current?.subtitles??profile.subtitles);
        if(unavailable)setNotice(previous=>previous||'Preferred subtitles are unavailable. You can link a subtitle file.');
        for(const [i,track] of subs.entries())track.mode=i===index?'showing':'disabled';
      }
      refresh();
    };
    v.addEventListener('loadedmetadata',apply);
    v.textTracks.addEventListener('addtrack',apply);
    v.textTracks.addEventListener('change',refresh);
    v.audioTracks?.addEventListener('addtrack',apply);
    v.audioTracks?.addEventListener('change',refresh);
    apply();
    return()=>{
      v.removeEventListener('loadedmetadata',apply);
      v.textTracks.removeEventListener('addtrack',apply);
      v.textTracks.removeEventListener('change',refresh);
      v.audioTracks?.removeEventListener('addtrack',apply);
      v.audioTracks?.removeEventListener('change',refresh);
    };
  },[source,subSource]);
  return {selection,notice,chooseAudio,chooseSubtitle};
}

export function TrackMenu({tracks,locale}:{tracks:ReturnType<typeof useLocalTracks>;locale:string}){
  const t=useLocale();
  const {selection,chooseAudio,chooseSubtitle}=tracks;
  return <div className="track-picker">
    <section aria-label={t('Audio')}><h4>{t('Audio')}</h4>
      {selection.audio.length?selection.audio.map((track,index)=><button type="button" key={index} aria-pressed={index===selection.enabled} onClick={()=>chooseAudio(index)}>
        {track.label||languageName(track.language,locale)||'Track '+(index+1)}
      </button>):<p className="muted small">This browser plays the file’s default audio.</p>}
    </section>
    <section aria-label={t('Subtitles')}><h4>{t('Subtitles')}</h4>
      <button type="button" aria-pressed={selection.selected===-1} onClick={()=>chooseSubtitle(-1)}>{t('Off')}</button>
      {selection.subtitles.map((track,index)=><button type="button" key={index} aria-pressed={index===selection.selected} onClick={()=>chooseSubtitle(index)}>
        {track.label||languageName(track.language,locale)||'Track '+(index+1)}{track.kind==='captions'?' · CC':''}
      </button>)}
    </section>
  </div>;
}
