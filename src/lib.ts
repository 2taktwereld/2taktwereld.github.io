import { useEffect, useRef, useState } from 'react';
import type { Entry, Media, Profile } from './types';

export const imageUrl=(path?:string|null,size='w780')=>path?(path.startsWith('https://')?path:'https://image.tmdb.org/t/p/'+size+path):undefined;
export const runtime=(minutes?:number|null)=>minutes ? (minutes>=60?Math.floor(minutes/60)+'h ':'')+(minutes%60?minutes%60+'m':'').trim() : '';
export const clock=(seconds:number)=>{
  const s=Math.max(0,Math.floor(seconds||0));
  const hours=Math.floor(s/3600);
  return (hours?hours+':':'')+String(Math.floor(s%3600/60)).padStart(hours?2:1,'0')+':'+String(s%60).padStart(2,'0');
};
export const percent=(entry?:Entry)=>entry?.duration ? Math.min(100,Math.round(entry.position/entry.duration*100)) : 0;
export const titleArtworkKey=(media:Media)=>media.id?media.type+':'+media.id:media.imdbId?'imdb:'+media.imdbId:undefined;
export const keyOf=(media:Media)=>media.imdbId || media.key;
export const distinct=(media:Media[])=>[...new Map(media.map(x=>[keyOf(x),x])).values()];
export const statusLabels={none:'No status',watching:'Currently Watching',finished:'Finished Watching'};
export const defaultProfile:Profile={name:'Guest',avatar:'',genres:[],actors:[],language:'en-US',region:'NL',autoplay:false,subtitles:false,websiteLanguage:'en',audioLanguage:'auto',subtitleLanguage:'auto',audioMode:'auto',rememberTracks:true,subtitleSize:'medium',subtitleBackground:'dark',originalLanguages:[],updatedAt:0};
const tmdbKeyStorage='tim-movies-tmdb-api-key';
export const getTmdbApiKey=()=>window.localStorage.getItem(tmdbKeyStorage)||'';
export const saveTmdbApiKey=(value:string)=>value.trim()?window.localStorage.setItem(tmdbKeyStorage,value.trim()):window.localStorage.removeItem(tmdbKeyStorage);
export const playerName=(player?:Entry['provider'])=>player==='vidnest'?'VidNest':player==='emboser'?'Emboser':player==='local'?'Local video':undefined;
const usesTmdbApi= (path:string)=>path.startsWith('/status')||path==='/home'||path.startsWith('/search?')||path.startsWith('/title/')||path.startsWith('/artwork/')||path.startsWith('/person/')||path.startsWith('/tv/');

let runtimeCheck:Promise<boolean>|undefined;
let lockDeadline=0;
const lockEvent='2takt-access-deadline';
function syncAccessLock(response:Response){
  if(response.headers.get('X-2takt-Locked')==='1'){
    location.replace('/');
    return;
  }
  const header=response.headers.get('X-2takt-Lock-Until');
  if(header===null)return;
  const deadline=Number(header);
  if(!Number.isFinite(deadline))return;
  lockDeadline=Math.max(lockDeadline,deadline);
  window.dispatchEvent(new Event(lockEvent));
}
export function useAccessLock(){
  useEffect(()=>{
    let timeout:number|undefined;
    const schedule=()=>{
      window.clearTimeout(timeout);
      if(!lockDeadline)return;
      const timeLeft=lockDeadline-Date.now();
      if(timeLeft<=0)location.replace('/');
      else timeout=window.setTimeout(schedule,timeLeft+50);
    };
    window.addEventListener(lockEvent,schedule);
    window.addEventListener('pageshow',schedule);
    document.addEventListener('visibilitychange',schedule);
    schedule();
    return()=>{
      window.clearTimeout(timeout);
      window.removeEventListener(lockEvent,schedule);
      window.removeEventListener('pageshow',schedule);
      document.removeEventListener('visibilitychange',schedule);
    };
  },[]);
}
export function isBrowserRuntime(){
  if(location.hostname.endsWith('.github.io'))return Promise.resolve(true);
  runtimeCheck??=fetch('/api/status',{headers:{Accept:'application/json'},signal:AbortSignal.timeout(3500)})
    .then(async response=>{
      syncAccessLock(response);
      if(response.headers.get('X-2takt-Locked')==='1')return false;
      if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))return true;
      return (await response.json()).runtime!=='local';
    }).catch(()=>true);
  return runtimeCheck;
}

export async function api<T>(path:string,options?:RequestInit):Promise<T> {
  if(await isBrowserRuntime()) {
    const {browserApi}=await import('./browser-api.mjs');
    const result=await browserApi(path,options);

    if(options?.signal?.aborted)
        throw new DOMException('Aborted','AbortError');

    return result as T;
  }

  const apiKey=getTmdbApiKey();
  const res=await fetch('/api'+path,{...options,headers:{Accept:'application/json',...(options?.body?{'Content-Type':'application/json'}:{}),...(apiKey&&usesTmdbApi(path)?{'X-TMDB-API-Key':apiKey}:{}),...options?.headers}});
  syncAccessLock(res);
  if(!res.ok) throw new Error((await res.json().catch(()=>null))?.error || 'Something went wrong. Please try again.');
  return res.json() as Promise<T>;
}
export const patch=(body:unknown)=>({method:'PATCH',body:JSON.stringify(body),keepalive:JSON.stringify(body).length<48_000});
export const useDebounced=<T,>(value:T,delay=240)=>{
  const [debounced,setDebounced]=useState(value);
  useEffect(()=>{const id=window.setTimeout(()=>setDebounced(value),delay);return()=>window.clearTimeout(id);},[value,delay]);
  return debounced;
};
export function useResource<T>(path:string|null,revision=0) {
  const [state,setState]=useState<{data:T|null;error:string;loading:boolean}>({data:null,error:'',loading:Boolean(path)});
  const previous=useRef<string|null>(null);
  useEffect(()=>{
    if(!path) return;
    const controller=new AbortController();
    setState(s=>({data:previous.current===path?s.data:null,error:'',loading:true}));
    previous.current=path;
    api<T>(path,{signal:controller.signal}).then(data=>setState({data,error:'',loading:false})).catch(error=>{
      if(!controller.signal.aborted)setState(s=>({data:s.data,error:error.message,loading:false}));
    });
    return()=>controller.abort();
  },[path,revision]);
  return state;
}

export type LocalMedia = {video:Blob;name:string;subtitles?:Blob;subtitleName?:string;subtitleLanguage?:string;subtitleFiles?:{blob:Blob;name:string;language:string}[]};
function files() {
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('tim-movies-media',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('files');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(new Error('Browser storage is unavailable.'));
  });
}
async function mediaTransaction<T>(mode:IDBTransactionMode, operation:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T> {
  const db=await files();
  try{
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction('files',mode);
      const request=operation(tx.objectStore('files'));
      tx.oncomplete=()=>resolve(request.result);
      tx.onerror=()=>reject(new Error('The browser could not access this file. Check available storage.'));
      tx.onabort=()=>reject(new Error('The file operation was interrupted.'));
    });
  } finally {db.close();}
}
export const getLocal=(key:string)=>mediaTransaction<LocalMedia|undefined>('readonly',store=>store.get(key));
export const putLocal=(key:string,data:LocalMedia)=>mediaTransaction('readwrite',store=>store.put(data,key));
export const removeLocal=(key:string)=>mediaTransaction('readwrite',store=>store.delete(key));
export const clearLocalMedia=()=>mediaTransaction<undefined>('readwrite',store=>store.clear());

export async function subtitleFile(file:File) {
  const text=await file.text();
  if (/^\s*WEBVTT/.test(text)) return new Blob([text],{type:'text/vtt'});
  if (!/\.srt$/i.test(file.name)) throw new Error('Choose a WebVTT or SRT subtitle file.');
  return new Blob(['WEBVTT\n\n'+text.replace(/^\uFEFF/,'').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g,'$1.$2')],{type:'text/vtt'});
}
