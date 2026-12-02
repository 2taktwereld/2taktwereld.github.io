import {useImperativeHandle,useLayoutEffect,useRef,useState} from 'react';
import type {Ref} from 'react';
import type {EpisodeKey,Patch} from './types';

const origin='https://vidnest.fun';
const playbackEvents=['play','pause','seeked','timeupdate','ended'];

export type VidNestControls={save:()=>void};

export function VidNest({id,title,episode,position,onProgress,controls}:{
  controls?:Ref<VidNestControls>;
  id:number;title:string;episode?:EpisodeKey;position:number;onProgress:(value:Patch)=>void;
}) {
  const iframe=useRef<HTMLIFrameElement>(null);
  const flush=useRef<()=>void>(()=>{});
  useImperativeHandle(controls,()=>({save:()=>flush.current()}),[]);
  const watchSession=useRef(crypto.randomUUID());
  const callback=useRef(onProgress);
  callback.current=onProgress;
  const [start]=useState(position);
  const [playingEpisode]=useState(episode);
  const [url]=useState(()=>{
    const path=episode?'/tv/'+id+'/'+episode.season+'/'+episode.episode:'/movie/'+id;
    const src=new URL(path,origin);
    src.searchParams.set('startAt',String(Math.max(0,start)));
    if(episode) {
      src.searchParams.set('prevepisode','hide');
      src.searchParams.set('nextepisode','hide');
    }
    return src.href;
  });

  useLayoutEffect(()=>{
    let previous:{position:number;at:number}|undefined;
    let pending:Patch|undefined;
    let played=0;
    let playing=false;
    let closed=false;
    let lastSave=-Infinity;
    const save=()=>{
      if(!pending)return;
      callback.current({...pending,watchSession:watchSession.current,watchedDelta:played});
      pending=undefined;
      played=0;
      lastSave=performance.now();
    };
    const receive=(message:MessageEvent)=>{
      if(message.origin!==origin || message.source!==iframe.current?.contentWindow || message.data?.type!=='PLAYER_EVENT')return;
      const data=message.data.data;
      if(!data||!playbackEvents.includes(data.event)||data.tmdbId!==id||data.mediaType!==(playingEpisode?'tv':'movie'))return;
      if(playingEpisode&&(data.season!==playingEpisode.season||data.episode!==playingEpisode.episode))return;
      const {event,duration}=data;
      if(closed||!Number.isFinite(data.currentTime)||!Number.isFinite(duration)||duration<=0||duration>5e7)return;
      const time=Math.min(duration,Math.max(0,data.currentTime));
      if(!previous&&start>0&&time===0&&event!=='ended')return;
      const now=performance.now();
      if(previous&&event!=='seeked'&&playing) {
        const elapsed=(now-previous.at)/1000;
        const movement=time-previous.position;
        if(movement>0&&movement<=elapsed*3+0.5) played+=Math.min(45,movement,elapsed);
      }
      if(event==='play'||event==='timeupdate')playing=true;
      if(event==='pause'||event==='ended')playing=false;
      previous={position:time,at:now};
      pending={provider:'vidnest',embedProgress:{position:time,duration,finished:event==='ended',episode:playingEpisode},history:true};
      if(event!=='timeupdate'||now-lastSave>=4800)save();
      if(event==='ended')closed=true;
    };
    flush.current=save;
    window.addEventListener('message',receive);
    window.addEventListener('pagehide',save);
    return()=>{
      window.removeEventListener('message',receive);
      window.removeEventListener('pagehide',save);
      save();
      flush.current=()=>{};
    };
  },[id,start,playingEpisode]);
 return (
    <iframe
        ref={iframe}
        src={url}
        title={title + ' on VidNest'}
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        referrerPolicy="no-referrer"
        allowFullScreen
    />
);
}
