import {useCallback,useEffect,useRef,useState} from 'react';
import {api,patch} from './lib';
import type {Profile} from './types';

const journalKey='tim-movies-pending-profile';
type Changes=Partial<Profile>;
type SaveStatus='saved'|'saving'|'error';

function readJournal():Changes{
  try{
    const value=JSON.parse(localStorage.getItem(journalKey)||'{}');
    return value&&typeof value==='object'&&!Array.isArray(value)?value:{};
  }catch{return {};}
}

export function useProfileAutosave(ready:boolean,apply:(profile:Profile,changes:Changes)=>void){
  const [draft,setDraft]=useState(readJournal);
  const [status,setStatus]=useState<SaveStatus>(()=>Object.keys(draft).length?'saving':'saved');
  const pending=useRef(draft);
  const sending=useRef<Changes>({});
  const request=useRef<Promise<boolean>|null>(null);
  const timer=useRef<number>(undefined);
  const active=useRef(true);
  const canSave=useRef(ready);
  canSave.current=ready;
  const onSaved=useRef(apply);
  onSaved.current=apply;

  const journal=useCallback(()=>{
    if(!active.current)return;
    const changes={...sending.current,...pending.current};
    try{
      if(Object.keys(changes).length)localStorage.setItem(journalKey,JSON.stringify(changes));
      else localStorage.removeItem(journalKey);
    }catch{/* Profile API saves still work when this storage is unavailable. */}
    setDraft(changes);
  },[]);

  const flush=useCallback(()=>{
    window.clearTimeout(timer.current);
    if(request.current)return request.current;
    if(!Object.keys(pending.current).length)return Promise.resolve(true);
    if(!canSave.current)return Promise.resolve(false);

    request.current=(async()=>{
      if(active.current)setStatus('saving');
      while(Object.keys(pending.current).length){
        const changes=pending.current;
        pending.current={};
        sending.current=changes;
        try{
          const saved=await api<Profile>('/profile',patch(changes));
          sending.current={};
          if(active.current)onSaved.current(saved,changes);
          journal();
        }catch{
          pending.current={...changes,...pending.current};
          sending.current={};
          journal();
          if(active.current)setStatus('error');
          return false;
        }
      }
      if(active.current)setStatus('saved');
      return true;
    })().finally(()=>{request.current=null;});
    return request.current;
  },[journal]);

  const stage=(changes:Changes)=>{
    pending.current={...pending.current,...changes};
    setStatus('saving');
    journal();
    window.clearTimeout(timer.current);
    timer.current=window.setTimeout(()=>void flush(),450);
  };

  const discard=()=>{
    pending.current={};
    journal();
    setStatus('saved');
  };

  useEffect(()=>{
    active.current=true;
    const leave=()=>void flush();
    window.addEventListener('pagehide',leave);
    const hide=()=>{if(document.visibilityState==='hidden')leave();};
    document.addEventListener('visibilitychange',hide);
    return()=>{
      window.clearTimeout(timer.current);
      active.current=false;
      window.removeEventListener('pagehide',leave);
      document.removeEventListener('visibilitychange',hide);
    };
  },[flush]);
  useEffect(()=>{if(ready)void flush();},[ready,flush]);

  return {draft,status,stage,flush,discard};
}

export type ProfileAutosave=ReturnType<typeof useProfileAutosave>;
