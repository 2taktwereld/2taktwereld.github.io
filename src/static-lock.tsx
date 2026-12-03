import {useCallback,useEffect,useRef,useState} from 'react';
import type {FormEvent,ReactNode} from 'react';
import {isBrowserRuntime} from './lib';
import {useLocale} from './locale';
import config from './static-access-config.json';
import './static-lock.css';

const timeoutMs=5*60*1000;
const sessionKey='2takt-access-'+config.salt;
const salt=Uint8Array.from(config.salt.match(/../g)!,pair=>parseInt(pair,16));

function savedDeadline(){
  try{return Number(sessionStorage.getItem(sessionKey))||0;}catch{return 0;}
}

async function verify(passcode:string){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(passcode),'PBKDF2',false,['deriveBits']);
  const result=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},key,256);
  return Array.from(new Uint8Array(result),byte=>byte.toString(16).padStart(2,'0')).join('')===config.digest;
}

function LockForm({unlock}:{unlock:()=>void}){
  const t=useLocale();
  const field=useRef<HTMLInputElement>(null);
  const pending=useRef(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const input=field.current;
    if(!input||pending.current)return;
    pending.current=true;
    setBusy(true);
    setError('');
    try{
      if(await verify(input.value)){unlock();return;}
      setError('Incorrect password.');
      input.select();
    }catch{setError('Unlocking requires HTTPS or localhost.');}
    finally{pending.current=false;setBusy(false);}
  }
  return <main className="static-lock"><section>
    <h1>2taktwereld Store</h1>
    <form onSubmit={submit} aria-busy={busy}>
      <label htmlFor="static-passcode">{t('Password')}</label>
      <input id="static-passcode" type="password" autoComplete="current-password" inputMode={config.numeric?'numeric':undefined}
        maxLength={config.length} required autoFocus ref={field}
        onChange={event=>{setError('');if(event.currentTarget.value.length===config.length)event.currentTarget.form?.requestSubmit();}}/>
      <button type="submit" disabled={busy}>{t('Unlock')}</button>
      {error&&<p role="alert">{t(error)}</p>}
    </form>
  </section></main>;
}

export type StaticAccess={lock:()=>void;setViewing:(active:boolean)=>void};

export function StaticLock({children}:{children:(access?:StaticAccess)=>ReactNode}){
  const [browser,setBrowser]=useState<boolean>();
  const [deadline,setDeadline]=useState(savedDeadline);
  const current=useRef(deadline);
  const viewing=useRef(false);
  useEffect(()=>{void isBrowserRuntime().then(setBrowser);},[]);
  const update=useCallback((value:number)=>{
    current.current=value;
    try{
      if(value)sessionStorage.setItem(sessionKey,String(value));
      else sessionStorage.removeItem(sessionKey);
    }catch{/* This tab can still unlock without persistent browser storage. */}
    setDeadline(value);
  },[]);
  const setViewing=useCallback((active:boolean)=>{
    if(active===viewing.current||!current.current)return;
    if(active&&current.current<=Date.now()){update(0);return;}
    viewing.current=active;
    update(Date.now()+timeoutMs);
  },[update]);
  useEffect(()=>{
    if(!browser||!deadline)return;
    const expire=()=>{if(!viewing.current&&current.current<=Date.now())update(0);};
    const timer=window.setTimeout(expire,Math.max(0,deadline-Date.now()));
    window.addEventListener('pageshow',expire);
    document.addEventListener('visibilitychange',expire);
    return()=>{
      window.clearTimeout(timer);
      window.removeEventListener('pageshow',expire);
      document.removeEventListener('visibilitychange',expire);
    };
  },[browser,deadline,update]);
  if(browser===undefined)return <div className="static-lock" aria-busy="true"/>;
  if(!browser)return children();
  if(!viewing.current&&deadline<=Date.now())return <LockForm unlock={()=>update(Date.now()+timeoutMs)}/>;
  return children({
    lock:()=>{viewing.current=false;update(0);},
    setViewing,
  });
}
