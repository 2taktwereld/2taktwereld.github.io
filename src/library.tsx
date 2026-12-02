import {useState} from 'react';
import { Bookmark, Check, Clapperboard, Download, Heart, History, Search, Settings2, Shuffle, ThumbsUp, Trash2, Upload, UserRound } from 'lucide-react';
import type {Actions, Availability, Personal, Profile} from './types';
import {api,clearLocalMedia,clock,getTmdbApiKey,percent,saveTmdbApiKey} from './lib';
import {languageOptions,useLocale} from './locale';
import {forgetTrackInventory} from './track-inventory';
import {Card,Empty,Overlay} from './ui';
import type {ProfileAutosave} from './profile-autosave';

const filters=[
  {id:'later',label:'Watch Later',icon:Bookmark},{id:'watching',label:'Currently Watching',icon:Clapperboard},
  {id:'finished',label:'Finished Watching',icon:Check},{id:'favorites',label:'Favorites',icon:Heart},
  {id:'history',label:'Watch History',icon:History},{id:'liked',label:'Liked Movies',icon:ThumbsUp}
];
export function Library({data,actions,onBrowse,initial='later'}:{data:Personal;actions:Actions;onBrowse:()=>void;initial?:string}) {
  const t=useLocale();
  const [tab,setTab]=useState(initial);
  const [query,setQuery]=useState('');
  const [type,setType]=useState('');
  const [sort,setSort]=useState('recent');
  const selected=filters.find(x=>x.id===tab)||filters[0];
  const items=data.library.filter(x=>tab==='later'?x.watchLater:tab==='favorites'?x.favorite:tab==='history'?x.lastWatched:tab==='liked'?x.liked===1:x.status===tab);
  const queryText=query.trim().toLocaleLowerCase();
  const visible=items.filter(({media})=>(!type||media.type===type)&&(!queryText||[media.title,media.originalTitle].some(title=>title?.toLocaleLowerCase().includes(queryText))));
  const byTitle=(a:typeof visible[number],b:typeof visible[number])=>a.media.title.localeCompare(b.media.title,undefined,{numeric:true,sensitivity:'base'});
  visible.sort((a,b)=>{
    if(sort==='title')return byTitle(a,b);
    if(sort==='year')return (b.media.year||0)-(a.media.year||0)||byTitle(a,b);
    if(sort==='progress')return percent(b)-percent(a)||byTitle(a,b);
    return tab==='history'||tab==='watching'?(b.lastWatched||0)-(a.lastWatched||0):b.updatedAt-a.updatedAt;
  });
  return <main className="page library-page">
    <div className="page-heading"><p className="eyebrow"><Bookmark size={16}/> PERSONAL LIBRARY</p><h1>{t('My List')}</h1></div>
    <div className="tabs library-tabs" aria-label="Library views">{filters.map(item=><button key={item.id} className={tab===item.id?'active':''} aria-pressed={tab===item.id} onClick={()=>setTab(item.id)}><item.icon size={16}/>{t(item.label)}</button>)}</div>
    <div className="library-controls"><div className="search-form"><Search size={19} aria-hidden="true"/><input type="search" aria-label={t('Search your library')} placeholder={t('Search your library')} value={query} onChange={event=>setQuery(event.target.value)}/></div>
      <select aria-label={t('Type')} value={type} onChange={event=>setType(event.target.value)}><option value="">{t('Movies and TV')}</option><option value="movie">{t('Movies')}</option><option value="tv">{t('TV Shows')}</option></select>
      <select aria-label={t('Sort by')} value={sort} onChange={event=>setSort(event.target.value)}><option value="recent">{t('Recent activity')}</option><option value="title">{t('Title A–Z')}</option><option value="year">{t('Release year')}</option><option value="progress">{t('Most watched')}</option></select>
      {tab==='later'&&visible.length>1&&<button type="button" className="button secondary library-pick" onClick={()=>actions.open(visible[Math.floor(Math.random()*visible.length)].media)}><Shuffle size={17}/>{t('Pick from My List')}</button>}</div>
    {visible.length?<><div className="poster-grid">{visible.map(entry=><div key={entry.media.key}><Card media={entry.media} actions={actions} poster resume={tab==='watching'}/>
      {tab==='history'&&entry.lastWatched&&<div className="history-label">{new Date(entry.lastWatched).toLocaleDateString()}<button className="text-button" onClick={()=>actions.change(entry.media,{clearHistory:true})}>Remove</button></div>}
      {tab==='history'&&entry.historySessions&&<details className="history-label">
        <summary>Viewing sessions</summary><ul>{Object.entries(entry.historySessions).sort(([,a],[,b])=>b.endedAt-a.endedAt).map(([id,session])=>
          <li key={id}>{new Date(session.endedAt).toLocaleString()} · {session.episode?'S'+session.episode.season+' E'+session.episode.episode+' · ':''}{clock(session.seconds)}</li>)}</ul>
      </details>}
    </div>)}</div></>:items.length?<Empty title={t('No matching titles')}><button type="button" className="button secondary" onClick={()=>{setType('');setQuery('');}}>{t('Clear filters')}</button></Empty>:<Empty title={selected.label+' is empty'}><p>Manage your library from any title’s details.</p><button type="button" className="button secondary" onClick={onBrowse}>Browse Titles</button></Empty>}
  </main>;
}
export function Settings({data,status,close,autosave,refreshCatalog,restore,history}:{data:Personal;status:Availability;close:()=>void;autosave:ProfileAutosave;refreshCatalog:()=>void;restore:(data:Personal)=>void;history:()=>void}) {
  const t=useLocale();
  const [profile,setProfile]=useState(()=>({...data.profile,...autosave.draft}));
  const [actors,setActors]=useState(profile.actors.join(', '));
  const [tmdbApiKey,setTmdbApiKey]=useState(getTmdbApiKey);
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState('');
  const [backup,setBackup]=useState<File|null>(null);
  const [checking,setChecking]=useState(false);
  const [checkedSources,setCheckedSources]=useState<Availability['sources']>();
  const update=<K extends keyof Profile,>(field:K,value:Profile[K])=>{
    setProfile(previous=>({...previous,[field]:value}));
    if(field!=='region'||/^[A-Z]{2}$/.test(String(value)))autosave.stage({[field]:value});
  };
  const replace=(value:Personal)=>{
    setProfile(value.profile);
    setActors(value.profile.actors.join(', '));
    restore(value);
  };
  const invalidKey=Boolean(tmdbApiKey.trim()&&!/^[a-f0-9]{32}$/i.test(tmdbApiKey.trim()));
  const saveKey=(value:string)=>{
    setTmdbApiKey(value);
    if(value.trim()&&!/^[a-f0-9]{32}$/i.test(value.trim()))return;
    try{
      if(value.trim()!==getTmdbApiKey()){saveTmdbApiKey(value);refreshCatalog();}
    }catch{setNotice('The browser could not save the TMDB API key.');}
  };
  const totalTime=data.library.reduce((sum,item)=>sum+item.watched,0);
  const totalMovies=data.library.filter(item=>item.status==='finished'&&item.media.type==='movie').length;
  const download=async()=>{
    try {
      if(!await autosave.flush())throw Error(t('Could not save your profile.'));
      const latest=await api<Personal>('/library');
      const blob=new Blob([JSON.stringify({version:2,exportedAt:Date.now(),profile:latest.profile,library:latest.library},null,2)],{type:'application/json'});
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');link.href=url;link.download='TIM-MOVIES-Profile-'+new Intl.DateTimeFormat('sv-SE').format(new Date())+'.json';link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch(e){setNotice((e as Error).message);}
  };
  const importProfile=async(mode:'merge'|'replace')=>{
    if(!backup)return;
    setSaving(true);
    try {
      if(backup.size>10_000_000)throw Error('Choose a profile file smaller than 10 MB.');
      const input=JSON.parse(await backup.text());
      await autosave.flush();
      const result=await api<Personal & {summary:{imported:number;total:number;watching:number}}>('/library/import',{
        method:'POST',body:JSON.stringify({...input,mode})
      });
      replace(result);setBackup(null);
      setNotice('Imported '+result.summary.imported+' titles. '+result.summary.total+' in your library, '+result.summary.watching+' currently watching.');
    } catch(e){setNotice(e instanceof SyntaxError?'Choose a valid JSON profile.':(e as Error).message);}
    finally{setSaving(false);}
  };
  return <Overlay title={t('Profile and settings')} onClose={()=>{void autosave.flush();close();}}>
    <div className="settings-modal">
      <div className="overlay-heading"><p className="eyebrow"><Settings2 size={15}/> PREFERENCES</p><h2>{t('Profile & Settings')}</h2></div>
      <div className="stats"><div><strong>{totalMovies}</strong><span>Movies finished</span></div><div><strong>{clock(totalTime)}</strong><span>Local watch time</span></div><button className="button subtle" onClick={()=>{void autosave.flush();history();}}><History size={18}/>Watch History</button></div>
      <div className="profile-save-status" role="status">
        {autosave.status==='saved'&&<Check size={16} aria-hidden="true"/>}
        <span>{t(autosave.status==='saving'?'Saving changes…':autosave.status==='error'?'Could not save your profile.':'All changes saved')}</span>
        {autosave.status==='error'&&<button type="button" className="text-button" onClick={()=>void autosave.flush()}>{t('Try again')}</button>}
      </div>
      <form className="settings-form" onSubmit={event=>{event.preventDefault();void autosave.flush();}}>
       <fieldset className="profile-fields" disabled={saving}>
        <div className="profile-photo">
          <div className="avatar large">{profile.avatar?<img src={profile.avatar} alt=""/>:<UserRound size={26}/>}</div>
          <label className="button secondary file-button"><Upload size={16}/>{t('Choose Photo')}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{
            const file=e.target.files?.[0];e.target.value='';
            if(!file)return;
            if(file.size>1_000_000 || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)){setNotice('Choose a PNG, JPEG, WebP, or GIF under 1 MB.');return;}
            const reader=new FileReader();reader.onload=()=>update('avatar',String(reader.result));reader.onerror=()=>setNotice('Could not open the image.');reader.readAsDataURL(file);
          }}/></label>
          {profile.avatar&&<button type="button" className="text-button" onClick={()=>update('avatar','')}>Remove photo</button>}
        </div>
        <label>{t('Profile name')}<input value={profile.name} maxLength={60} onChange={e=>update('name',e.target.value)}/></label>
        <div className="settings-pair">
          <label>{t('Metadata language')}<select value={profile.language} onChange={e=>update('language',e.target.value)}>{[['en-US','English (US)'],['en-GB','English (UK)'],['nl-NL','Nederlands'],['de-DE','Deutsch'],['fr-FR','Français'],['es-ES','Español'],['it-IT','Italiano'],['pt-BR','Português (Brasil)'],['ja-JP','日本語'],['ko-KR','한국어']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
          <label>{t('Streaming region')}<input value={profile.region} maxLength={2} minLength={2} pattern="[A-Z]{2}" required placeholder="NL" onChange={e=>update('region',e.target.value.toUpperCase())}/><span className="muted small">Two-letter country code, such as NL or US.</span></label>
        </div>
        <fieldset><legend>{t('Favorite genres')}</legend><div className="chips">{status.genres.map(genre=><button type="button" className={profile.genres.includes(genre)?'selected':''} aria-pressed={profile.genres.includes(genre)} key={genre} onClick={()=>update('genres',profile.genres.includes(genre)?profile.genres.filter(g=>g!==genre):[...profile.genres,genre])}>{genre}</button>)}</div></fieldset>
        <label>{t('Favorite actors')}<input value={actors} onChange={event=>{const value=event.target.value;setActors(value);autosave.stage({actors:value.split(',').map(name=>name.trim()).filter(Boolean)});}} placeholder="Enter names separated by commas"/></label>
        <label>{t('Optional TMDB API key')}<input type="password" autoComplete="new-password" value={tmdbApiKey} aria-invalid={invalidKey} onChange={e=>saveKey(e.target.value)} placeholder="Enter your TMDB v3 API key"/><span className="muted small">{t('Add a TMDB API key to see more movies and TV shows, plus more artwork and trailers.')} See the <a className="inline-link" href="https://developer.themoviedb.org/docs/getting-started" target="_blank" rel="noreferrer">official getting-started guide</a> to request your own v3 API key. The key is stored in this browser and excluded from backups.</span>{invalidKey&&<span className="muted small">{t('Enter a 32-character TMDB v3 API key.')}</span>}</label>
        <label className="check-field"><input type="checkbox" checked={profile.autoplay} onChange={e=>update('autoplay',e.target.checked)}/>Autoplay linked videos when opened</label>
        <fieldset className="language-settings"><legend>{t('Language & Accessibility')}</legend>
          <div className="settings-pair">
            <label>{t('Website language')}<select value={profile.websiteLanguage} onChange={e=>update('websiteLanguage',e.target.value as Profile['websiteLanguage'])}><option value="en">English</option><option value="nl">Nederlands</option></select></label>
            <label>{t('Audio preference')}<select value={profile.audioMode} onChange={e=>update('audioMode',e.target.value as Profile['audioMode'])}>
              <option value="auto">{t('Automatic')}</option><option value="original">{t('Original audio')}</option><option value="dubbed">{t('Dubbed audio')}</option>
            </select></label>
            {([['audioLanguage','Preferred audio language'],['subtitleLanguage','Preferred subtitle language']] as const).map(([key,label])=><label key={key}>{t(label)}
              <select value={profile[key]} onChange={e=>update(key,e.target.value)}><option value="auto">{t('Automatic')}</option>{languageOptions.map(([code,name])=><option key={code} value={code}>{name}</option>)}</select>
            </label>)}
            <label>{t('Subtitle size')}<select value={profile.subtitleSize} onChange={e=>update('subtitleSize',e.target.value as Profile['subtitleSize'])}>
              <option value="small">{t('Small')}</option><option value="medium">{t('Medium')}</option><option value="large">{t('Large')}</option>
            </select></label>
            <label>{t('Subtitle background')}<select value={profile.subtitleBackground} onChange={e=>update('subtitleBackground',e.target.value as Profile['subtitleBackground'])}>
              <option value="transparent">{t('Transparent')}</option><option value="dark">{t('Dark')}</option><option value="solid">{t('Solid')}</option>
            </select></label>
          </div>
          <label className="check-field"><input type="checkbox" checked={profile.subtitles} onChange={e=>update('subtitles',e.target.checked)}/>{t('Enable subtitles by default')}</label>
          <label className="check-field"><input type="checkbox" checked={profile.rememberTracks} onChange={e=>update('rememberTracks',e.target.checked)}/>{t('Remember track choices')}</label>
          <label>{t('Preferred original languages')}</label><div className="chips">{languageOptions.map(([code,name])=><button key={code} type="button" className={profile.originalLanguages.includes(code)?'selected':''} aria-pressed={profile.originalLanguages.includes(code)} onClick={()=>update('originalLanguages',profile.originalLanguages.includes(code)?profile.originalLanguages.filter(x=>x!==code):[...profile.originalLanguages,code])}>{name}</button>)}</div>
        </fieldset>
       </fieldset>
      </form>
      <section className="settings-section"><h3>{t('Profile transfer')}</h3><p className="muted">Transfer your library, preferences and playback progress with a profile file.</p>
        <div className="watch-options"><button className="button secondary" onClick={()=>void download()}><Download size={18}/>{t('Export Profile')}</button>
          <label className="button secondary file-button"><Upload size={18}/>{t('Import Profile')}<input type="file" accept=".json,application/json" onChange={e=>{setBackup(e.target.files?.[0]||null);e.target.value='';}}/></label></div>
        {backup&&<div className="notice"><p>{backup.name} · Merge with this profile or replace its entire library and settings.</p><div className="watch-options">
          <button className="button primary" disabled={saving} onClick={()=>void importProfile('merge')}>{t('Merge Profile')}</button>
          <button className="button secondary" disabled={saving} onClick={()=>void importProfile('replace')}>{t('Replace Profile')}</button>
          <button className="button subtle" onClick={()=>setBackup(null)}>{t('Cancel')}</button>
        </div></div>}
      </section>
      <section className="settings-section"><h3>Delete User Data</h3><p className="muted">Permanently deletes your profile, library, watch history, TMDB key, and linked video and subtitle files from this browser. Export your data first if you want to keep a backup.</p>
        <button type="button" className="button danger" disabled={saving} onClick={async()=>{
          if(!window.confirm('Delete all saved profile, library, watch history, TMDB key, and linked video and subtitle files? This cannot be undone.'))return;
          setSaving(true);setNotice('');
          try{
            await autosave.flush();
            const empty=await api<Personal>('/library/reset',{method:'POST'});
            replace(empty);
            const failed:string[]=[];
            try{saveTmdbApiKey('');setTmdbApiKey('');}catch{failed.push('the TMDB API key');}
            try{await clearLocalMedia();forgetTrackInventory();}catch{failed.push('linked video and subtitle files');}
            setNotice(failed.length?'Profile, library, and watch history were deleted, but could not clear '+failed.join(' and ')+'. Try resetting again.':'All stored user data has been deleted.');
          }catch(e){setNotice((e as Error).message);}
          finally{setSaving(false);}
        }}><Trash2 size={17}/>{saving?'Deleting…':'Delete All User Data'}</button>
      </section>
      <section className="settings-section"><h3>{t('Catalog Connections')}</h3><dl className="connection-list">{Object.entries(checkedSources||status.sources||{}).map(([source,error])=><div className="connection-row" key={source}><dt>{source}</dt><dd>{t(error||'Available')}</dd></div>)}<dt>IMDb</dt><dd>{status.imdb?'Local dataset available':'Local dataset optional'}</dd></dl><button type="button" className="button secondary" disabled={checking} onClick={async()=>{setChecking(true);try{setCheckedSources((await api<Availability>('/status?check=1')).sources);}catch(e){setNotice((e as Error).message);}finally{setChecking(false);}}}>{checking?'Checking…':t('Check connections')}</button></section>
      {notice&&<p className="notice" role="status">{notice}</p>}
    </div>
  </Overlay>;
}
