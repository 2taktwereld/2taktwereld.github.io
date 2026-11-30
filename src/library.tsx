import {useEffect,useState} from 'react';
import { Bookmark, Check, Clapperboard, Download, Heart, History, Settings2, ThumbsUp, Trash2, Upload, UserRound } from 'lucide-react';
import type {Actions, Availability, Personal, Profile} from './types';
import {api,clearLocalMedia,clock,getTmdbApiKey,patch,saveTmdbApiKey} from './lib';
import {Card,Empty,Overlay} from './ui';

const filters=[
  {id:'later',label:'Watch Later',icon:Bookmark},{id:'watching',label:'Currently Watching',icon:Clapperboard},
  {id:'finished',label:'Finished Watching',icon:Check},{id:'favorites',label:'Favorites',icon:Heart},
  {id:'history',label:'Watch History',icon:History},{id:'liked',label:'Liked Movies',icon:ThumbsUp}
];
export function Library({data,actions,onBrowse,initial='later'}:{data:Personal;actions:Actions;onBrowse:()=>void;initial?:string}) {
  const [tab,setTab]=useState(initial);
  const selected=filters.find(x=>x.id===tab)||filters[0];
  const items=data.library.filter(x=>tab==='later'?x.watchLater:tab==='favorites'?x.favorite:tab==='history'?x.lastWatched:tab==='liked'?x.liked===1:x.status===tab);
  items.sort((a,b)=>tab==='history'||tab==='watching'?(b.lastWatched||0)-(a.lastWatched||0):b.updatedAt-a.updatedAt);
  return <main className="page library-page">
    <div className="page-heading"><p className="eyebrow"><Bookmark size={16}/> PERSONAL LIBRARY</p><h1>My List</h1></div>
    <div className="tabs library-tabs" aria-label="Library views">{filters.map(item=><button key={item.id} className={tab===item.id?'active':''} aria-pressed={tab===item.id} onClick={()=>setTab(item.id)}><item.icon size={16}/>{item.label}</button>)}</div>
    {items.length?<><div className="poster-grid">{items.map(entry=><div key={entry.media.key}><Card media={entry.media} actions={actions} poster/>
      {tab==='history'&&entry.lastWatched&&<div className="history-label">{new Date(entry.lastWatched).toLocaleDateString()}<button className="text-button" onClick={()=>actions.change(entry.media,{clearHistory:true})}>Remove</button></div>}
    </div>)}</div></>:<Empty title={selected.label+' is empty'}><p>Manage your library from any title’s details.</p><button type="button" className="button secondary" onClick={onBrowse}>Browse Titles</button></Empty>}
  </main>;
}
export function Settings({data,status,close,save,restore,history}:{data:Personal;status:Availability;close:()=>void;save:(profile:Profile)=>void;restore:(data:Personal)=>void;history:()=>void}) {
  const [profile,setProfile]=useState(data.profile);
  const [actors,setActors]=useState(profile.actors.join(', '));
  const [tmdbApiKey,setTmdbApiKey]=useState(getTmdbApiKey);
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState('');
  const [backup,setBackup]=useState<File|null>(null);
  useEffect(()=>{setProfile(data.profile);setActors(data.profile.actors.join(', '));},[data.profile]);
  const update=<K extends keyof Profile,>(field:K,value:Profile[K])=>setProfile(p=>({...p,[field]:value}));
  const totalTime=data.library.reduce((sum,item)=>sum+item.watched,0);
  const totalMovies=data.library.filter(item=>item.status==='finished'&&item.media.type==='movie').length;
  const download=async()=>{
    try {
      const latest=await api<Personal>('/library');
      const blob=new Blob([JSON.stringify({version:1,...latest},null,2)],{type:'application/json'});
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');link.href=url;link.download='tim-movies-backup.json';link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch(e){setNotice((e as Error).message);}
  };
  return <Overlay title="Profile and settings" onClose={close}>
    <div className="settings-modal">
      <div className="overlay-heading"><p className="eyebrow"><Settings2 size={15}/> PREFERENCES</p><h2>Profile & Settings</h2></div>
      <div className="stats"><div><strong>{totalMovies}</strong><span>Movies finished</span></div><div><strong>{clock(totalTime)}</strong><span>Local watch time</span></div><button className="button subtle" onClick={history}><History size={18}/>Watch History</button></div>
      <form className="settings-form" onSubmit={async event=>{
        event.preventDefault();setSaving(true);setNotice('');
        try{const result=await api<Profile>('/profile',patch({...profile,actors:actors.split(',').map(x=>x.trim()).filter(Boolean)}));saveTmdbApiKey(tmdbApiKey);save(result);setNotice('Profile saved.');}
        catch(e){setNotice((e as Error).message);}
        finally{setSaving(false);}
      }}>
        <div className="profile-photo">
          <div className="avatar large">{profile.avatar?<img src={profile.avatar} alt=""/>:<UserRound size={26}/>}</div>
          <label className="button secondary file-button"><Upload size={16}/>Choose Photo<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{
            const file=e.target.files?.[0];e.target.value='';
            if(!file)return;
            if(file.size>1_000_000 || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)){setNotice('Choose a PNG, JPEG, WebP, or GIF under 1 MB.');return;}
            const reader=new FileReader();reader.onload=()=>update('avatar',String(reader.result));reader.onerror=()=>setNotice('Could not open the image.');reader.readAsDataURL(file);
          }}/></label>
          {profile.avatar&&<button type="button" className="text-button" onClick={()=>update('avatar','')}>Remove photo</button>}
        </div>
        <label>Profile name<input value={profile.name} maxLength={60} onChange={e=>update('name',e.target.value)}/></label>
        <div className="settings-pair">
          <label>Catalog language<select value={profile.language} onChange={e=>update('language',e.target.value)}>{[['en-US','English (US)'],['en-GB','English (UK)'],['nl-NL','Nederlands'],['de-DE','Deutsch'],['fr-FR','Français'],['es-ES','Español'],['it-IT','Italiano'],['pt-BR','Português (Brasil)'],['ja-JP','日本語'],['ko-KR','한국어']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
          <label>Streaming region<input value={profile.region} maxLength={2} minLength={2} pattern="[A-Z]{2}" required placeholder="NL" onChange={e=>update('region',e.target.value.toUpperCase())}/><span className="muted small">Two-letter country code, such as NL or US.</span></label>
        </div>
        <fieldset><legend>Favorite genres</legend><div className="chips">{status.genres.map(genre=><button type="button" className={profile.genres.includes(genre)?'selected':''} aria-pressed={profile.genres.includes(genre)} key={genre} onClick={()=>update('genres',profile.genres.includes(genre)?profile.genres.filter(g=>g!==genre):[...profile.genres,genre])}>{genre}</button>)}</div></fieldset>
        <label>Favorite actors<input value={actors} onChange={e=>setActors(e.target.value)} placeholder="Enter names separated by commas"/></label>
        <label>TMDB API key<input type="password" autoComplete="new-password" value={tmdbApiKey} onChange={e=>setTmdbApiKey(e.target.value)} placeholder="Enter your TMDB v3 API key"/><span className="muted small">To use live TMDB features, create a TMDB account first, then follow the <a className="inline-link" href="https://developer.themoviedb.org/docs/getting-started" target="_blank" rel="noreferrer">official getting-started guide</a> to request your own v3 API key. The key is stored in this browser and excluded from backups.</span></label>
        <label className="check-field"><input type="checkbox" checked={profile.autoplay} onChange={e=>update('autoplay',e.target.checked)}/>Autoplay linked videos when opened</label>
        <label className="check-field"><input type="checkbox" checked={profile.subtitles} onChange={e=>update('subtitles',e.target.checked)}/>Show linked subtitles by default</label>
        <button className="button primary" disabled={saving} type="submit">{saving?'Saving…':'Save Settings'}</button>
      </form>
      <section className="settings-section"><h3>Backup</h3><p className="muted">Export your profile, library, and viewing history. Linked video files stay on this device.</p>
        <div className="watch-options"><button className="button secondary" onClick={()=>void download()}><Download size={18}/>Export Data</button>
          <label className="button secondary file-button"><Upload size={18}/>Select Backup<input type="file" accept=".json,application/json" onChange={e=>{setBackup(e.target.files?.[0]||null);e.target.value='';}}/></label></div>
        {backup&&<div className="notice"><p>Restore {backup.name}? This replaces your current profile and library.</p><div className="watch-options"><button className="button primary" disabled={saving} onClick={async()=>{
          setSaving(true);
          try{const body=JSON.stringify(JSON.parse(await backup.text()));restore(await api('/library/import',{method:'POST',body}));setBackup(null);setNotice('Backup restored.');}
          catch(e){setNotice(e instanceof SyntaxError?'Choose a valid JSON backup.':(e as Error).message);}
          finally{setSaving(false);}
        }}>Restore Backup</button><button className="button subtle" onClick={()=>setBackup(null)}>Cancel</button></div></div>}
      </section>
      <section className="settings-section"><h3>Delete User Data</h3><p className="muted">Permanently deletes your profile, library, watch history, TMDB key, and linked video and subtitle files from this browser. Export your data first if you want to keep a backup.</p>
        <button type="button" className="button danger" disabled={saving} onClick={async()=>{
          if(!window.confirm('Delete all saved profile, library, watch history, TMDB key, and linked video and subtitle files? This cannot be undone.'))return;
          setSaving(true);setNotice('');
          try{
            const empty=await api<Personal>('/library/reset',{method:'POST'});
            restore(empty);
            const failed:string[]=[];
            try{saveTmdbApiKey('');setTmdbApiKey('');}catch{failed.push('the TMDB API key');}
            try{await clearLocalMedia();}catch{failed.push('linked video and subtitle files');}
            setNotice(failed.length?'Profile, library, and watch history were deleted, but could not clear '+failed.join(' and ')+'. Try resetting again.':'All stored user data has been deleted.');
          }catch(e){setNotice((e as Error).message);}
          finally{setSaving(false);}
        }}><Trash2 size={17}/>{saving?'Deleting…':'Delete All User Data'}</button>
      </section>
      <section className="settings-section"><h3>Catalog Connections</h3><dl className="connection-list"><dt>TMDB</dt><dd>{status.tmdb?'Credentials configured':'Starter collection'}</dd><dt>IMDb</dt><dd>{status.imdb?'Official datasets imported':'Starter IMDb metadata'}</dd></dl></section>
      {notice&&<p className="notice" role="status">{notice}</p>}
    </div>
  </Overlay>;
}
