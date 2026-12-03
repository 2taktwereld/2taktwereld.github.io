import {useEffect} from 'react';
import {api} from './lib';

export function usePlaybackAccess(active:boolean,setViewing:((active:boolean)=>void)|undefined,serverLock:boolean){
  useEffect(()=>{
    if(!active)return;
    const renew=()=>void api('/lock/playback',{method:'POST',keepalive:true}).catch(()=>{});
    const start=()=>setViewing?setViewing(true):renew();
    const stop=()=>setViewing?setViewing(false):renew();
    if(!setViewing&&!serverLock)return;

    start();
    const heartbeat=setViewing?undefined:window.setInterval(renew,30_000);
    const onVisibility=()=>{if(document.visibilityState==='visible')start();};
    window.addEventListener('pageshow',start);
    window.addEventListener('pagehide',stop);
    document.addEventListener('visibilitychange',onVisibility);
    return()=>{
      window.clearInterval(heartbeat);
      window.removeEventListener('pageshow',start);
      window.removeEventListener('pagehide',stop);
      document.removeEventListener('visibilitychange',onVisibility);
      stop();
    };
  },[active,setViewing,serverLock]);
}
