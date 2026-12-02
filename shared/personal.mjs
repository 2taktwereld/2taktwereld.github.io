export const defaultProfile = {name:'Guest',avatar:'',genres:[],actors:[],language:'en-US',region:'NL',autoplay:false,subtitles:false,
  websiteLanguage:'en',audioLanguage:'auto',subtitleLanguage:'auto',audioMode:'auto',rememberTracks:true,
  subtitleSize:'medium',subtitleBackground:'dark',originalLanguages:[],updatedAt:0};

export function createPersonal(db) {
  const library = () => db.prepare('SELECT value FROM library').all().map(row=>normalizeEntry(JSON.parse(row.value)));
  const profile = () => ({...defaultProfile,...JSON.parse(db.prepare('SELECT value FROM settings WHERE id=1').get()?.value || '{}')});
  const state = () => ({profile:profile(),library:library()});
  function resetPersonalData() {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec('DELETE FROM library; DELETE FROM settings');
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    return state();
  }
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const string = (value,limit=250) => typeof value === 'string' ? value.slice(0,limit) : '';
  const limitNumber = (value,max) => typeof value === 'number' && Number.isFinite(value) ? Math.min(max,Math.max(0,value)) : 0;
  const list = (value,n) => Array.isArray(value) ? [...new Set(value.map(v=>string(v)).filter(Boolean))].slice(0,n) : [];
  const validKey = /^(?:(?:movie|tv):[1-9]\d{0,10}|imdb:tt\d{6,12}|tvmaze:[1-9]\d{0,10}|wikidata:Q[1-9]\d{0,14})$/;
  const statuses = ['none','watching','finished'];
  const sessionId=/^[a-f0-9-]{36}$/i;
  const sessionTotal=sessions=>Object.values(sessions||{}).reduce((sum,row)=>sum+row.seconds,0);
  const percent=(position,duration)=>duration?Math.min(100,position/duration*100):0;
  const sessionData=row=>({
    startedAt:limitNumber(row.startedAt,Date.now()),endedAt:limitNumber(row.endedAt,Date.now()),
    seconds:limitNumber(row.seconds,1e7),episode:episodeId(row.episode)||undefined
  });
  function normalizeEntry(entry) {
    if (entry.status!=='later') return {...entry,watchLater:entry.watchLater===true};
    const started=entry.position>0 || Boolean(entry.lastEpisode || entry.movieProgress || entry.lastWatched);
    const finished=entry.media?.type!=='tv' && (entry.movieProgress?.finished || entry.duration>0 && entry.position>=entry.duration);
    return {...entry,watchLater:true,status:finished?'finished':started?'watching':'none'};
  }
  function saveProfile(input,restoreTimestamp) {
    if (!object(input)) throw new Error('Invalid profile.');
    const previous = profile();
    const value = {...previous};
    for (const field of ['name','avatar','genres','actors','language','region','autoplay','subtitles','websiteLanguage','audioLanguage','subtitleLanguage','audioMode','rememberTracks','subtitleSize','subtitleBackground','originalLanguages']) {
      if (!Object.hasOwn(input,field)) continue;
      const next=input[field];
      if (field==='avatar') value.avatar = typeof next==='string' && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(next) && next.length<1_500_000 ? next : '';
      else if (field==='name') value.name=string(next,60).trim() || 'Guest';
      else if(field==='originalLanguages') value[field]=list(next,30).filter(code=>/^[a-z]{2,3}$/.test(code));
      else if(field==='websiteLanguage'&&['en','nl'].includes(next)) value[field]=next;
      else if((field==='audioLanguage'||field==='subtitleLanguage')&&typeof next==='string'&&/^(?:[a-z]{2,3}(?:-[a-zA-Z]{2,8})*|auto)$/.test(next)) value[field]=next;
      else if(field==='audioMode'&&['auto','original','dubbed'].includes(next)) value[field]=next;
      else if(field==='rememberTracks') value[field]=next===true;
      else if(field==='subtitleSize'&&['small','medium','large'].includes(next)) value[field]=next;
      else if(field==='subtitleBackground'&&['transparent','dark','solid'].includes(next)) value[field]=next;
      else if (field==='genres'||field==='actors') value[field]=list(next,30);
      else if (field==='language' && /^[a-z]{2}-[A-Z]{2}$/.test(next)) value.language=next;
      else if (field==='region' && /^[A-Z]{2}$/.test(next)) value.region=next;
      else if (field==='autoplay'||field==='subtitles') value[field]=next===true;
    }
    value.updatedAt=restoreTimestamp===undefined?Date.now():limitNumber(restoreTimestamp,Date.now());
    db.prepare('INSERT OR REPLACE INTO settings VALUES (1,?)').run(JSON.stringify(value));
    return value;
  }

  function safeMedia(media,key) {
    if (!object(media) || media.key!==key || !string(media.title).trim()) throw new Error('Invalid movie data.');
    const image = value => typeof value==='string' && (/^(?:\/[\w-]+\.(?:jpg|png|webp)|https:\/\/(?:static\.tvmaze\.com|upload\.wikimedia\.org|commons\.wikimedia\.org)\/[^\s]+)$/i.test(value)) ? value : null;
    return {key,originalLanguage:string(media.originalLanguage,12),originalLanguages:list(media.originalLanguages,20),tvmazeId:limitNumber(media.tvmazeId,1e9)||null,wikidataId:/^Q\d+$/.test(media.wikidataId)?media.wikidataId:null,imdbId:/^tt\d+$/.test(media.imdbId) ? media.imdbId : null,
      id:limitNumber(media.id,10_000_000_000)||null,type:media.type==='tv'?'tv':'movie',title:string(media.title),
      originalTitle:string(media.originalTitle),date:/^\d{4}-\d{2}-\d{2}$/.test(media.date)?media.date:null,overview:string(media.overview,3500),
      poster:image(media.poster),backdrop:image(media.backdrop),genres:list(media.genres,20),
      year:limitNumber(media.year,3000)||null,runtime:limitNumber(media.runtime,50000)||null,rating:limitNumber(media.rating,10)||null,
      votes:limitNumber(media.votes,1e9)||null,externalRating:typeof media.externalRating==='number'?limitNumber(media.externalRating,10):null,ratingSource:string(media.ratingSource,40),popularity:limitNumber(media.popularity,1e9)};
  }
  const episodeId = value => object(value) && Number.isInteger(value.season) && value.season>=0 && value.season<=9999
    && Number.isInteger(value.episode) && value.episode>0 && value.episode<=99999
    ? {season:value.season,episode:value.episode} : null;
  function playback(input) {
    if (!object(input)) return null;
    const duration=limitNumber(input.duration,5e7);
    if (!duration || typeof input.position!=='number' || !Number.isFinite(input.position)) return null;
    const finished=input.finished===true;
    const position=finished?duration:limitNumber(input.position,duration);
    return {position,duration,finished,percent:percent(position,duration),updatedAt:limitNumber(input.updatedAt,Date.now())};
  }
  function updateItem(key,input,restore=false) {
    if (!validKey.test(key) || !object(input)) throw new Error('Invalid library item.');
    const stored=JSON.parse(db.prepare('SELECT value FROM library WHERE id=?').get(key)?.value || 'null');
    const next=stored ? normalizeEntry(stored) : {media:null,status:'none',watchLater:false,favorite:false,liked:0,position:0,duration:0,watched:0,lastWatched:null,updatedAt:0};
    if (input.media) next.media=safeMedia(input.media,key);
    if (!next.media) throw new Error('Movie data is required.');
    const hidesFromWatching=next.status==='watching'&&input.status==='none';
    const restoresWatching=!restore&&stored&&next.status==='none'&&input.restoreWatching===true;
    if (restoresWatching) next.status='watching';
    else if (statuses.includes(input.status)) next.status=input.status;
    if (typeof input.watchLater==='boolean') next.watchLater=input.watchLater;
    if (input.status==='later') {
      if(restore) next.status='later';
      else next.watchLater=true;
    }
    if (typeof input.favorite==='boolean') next.favorite=input.favorite;
    if ([-1,0,1].includes(input.liked)) next.liked=input.liked;
    if (typeof input.duration==='number') next.duration=limitNumber(input.duration,5e7);
    if (typeof input.position==='number') next.position=limitNumber(input.position,next.duration || 5e7);
    if (object(input.tracks)) {
      const language = code => typeof code==='string' && /^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(code)?code:'';
      next.tracks={audio:language(input.tracks.audio),subtitle:language(input.tracks.subtitle),subtitles:input.tracks.subtitles===true,updatedAt:restore?limitNumber(input.tracks.updatedAt,Date.now()):Date.now()};
    }
    if (['local','vidnest','emboser'].includes(input.provider)) {
      next.provider=input.provider;
      next.providerUpdatedAt=restore?limitNumber(input.providerUpdatedAt,Date.now()):Date.now();
    }
    if (restore) next.progressUpdatedAt=limitNumber(input.progressUpdatedAt??input.lastWatched,Date.now());
    else if (typeof input.position==='number'||input.embedProgress||input.status==='watching'||input.status==='finished'||hidesFromWatching||restoresWatching) next.progressUpdatedAt=Date.now();
    if (typeof input.manual==='boolean') next.manual=input.manual;
    if (['local','vidnest','emboser'].includes(input.source)) next.source=input.source;
    if (restore) {
      const savedLocal=playback(input.localProgress);
      if(savedLocal)next.localProgress=savedLocal;
      const savedMovie=playback(input.movieProgress);
      if (next.media.type==='movie' && savedMovie) next.movieProgress=savedMovie;
      if (next.media.type==='tv' && object(input.episodes)) {
        next.episodes=Object.fromEntries(Object.entries(input.episodes).filter(([key])=>/^\d{1,4}:[1-9]\d{0,4}$/.test(key))
          .slice(0,5000).flatMap(([key,value])=>{const saved=playback(value);return saved?[[key,saved]]:[];}));
        const last=episodeId(input.lastEpisode);
        if(last&&next.episodes[last.season+':'+last.episode]) next.lastEpisode=last;
      }
    } else if (input.embedProgress!==undefined) {
      const saved=playback(input.embedProgress);
      const episode=episodeId(input.embedProgress?.episode);
      if(!saved || (next.media.type==='tv' ? !episode : input.embedProgress.episode!==undefined)) throw new Error('Invalid player progress.');
      saved.updatedAt=Date.now();
      if(episode) {
        next.episodes={...next.episodes,[episode.season+':'+episode.episode]:saved};
        next.lastEpisode=episode;
      } else next.movieProgress=saved;
      Object.assign(next,{position:saved.position,duration:saved.duration,manual:input.manual===true,source:input.provider==='emboser'?'emboser':input.manual===true?undefined:'vidnest',
        status:saved.finished&&!episode?'finished':'watching',lastWatched:Date.now()});
    }
    if (!restore && input.source==='local' && next.duration && typeof input.position==='number') next.localProgress={position:next.position,duration:next.duration,finished:input.status==='finished',updatedAt:Date.now()};
    if (next.duration) next.position=Math.min(next.position,next.duration);
    if (restore) {
      next.watched=limitNumber(input.watched,5e8);
      if(object(input.historySessions)){
        next.historySessions=Object.fromEntries(Object.entries(input.historySessions).filter(([key,entry])=>sessionId.test(key)&&object(entry))
          .map(([key,row])=>[key,sessionData(row)]));
        next.legacyWatched=limitNumber(input.legacyWatched,5e8);
        next.watched=next.legacyWatched+sessionTotal(next.historySessions);
      }
      next.lastWatched=limitNumber(input.lastWatched,Date.now()) || null;
    } else {
      const watchedDelta=limitNumber(input.watchedDelta,45);
      if(typeof input.watchSession==='string'&&sessionId.test(input.watchSession)){
        next.legacyWatched??=next.watched;
        next.historySessions??={};
        const now=Date.now();
        const session=next.historySessions[input.watchSession]||{startedAt:now,seconds:0};
        next.historySessions[input.watchSession]={...session,endedAt:now,seconds:session.seconds+watchedDelta,episode:episodeId(input.embedProgress?.episode)||undefined};
        next.watched=next.legacyWatched+sessionTotal(next.historySessions);
      }else {
        next.watched+=watchedDelta;
        if(next.historySessions)next.legacyWatched=(next.legacyWatched||0)+watchedDelta;
      }
      if (input.history || input.status==='finished' || input.status==='watching') next.lastWatched=Date.now();
    }
    if (input.status==='finished' && next.duration) next.position=next.duration;
    if (input.clearHistory===true) { next.lastWatched=null; next.watched=0; delete next.historySessions; delete next.legacyWatched; }
    next.completion=percent(next.position,next.duration);
    next.updatedAt=restore ? limitNumber(input.updatedAt,Date.now()) || Date.now() : Date.now();
    const saved=normalizeEntry(next);
    db.prepare('INSERT OR REPLACE INTO library VALUES (?,?)').run(key,JSON.stringify(saved));
    return saved;
  }

  function mergeEntry(left,right) {
    const newest=right.updatedAt>left.updatedAt?right:left;
    const recent=(right.progressUpdatedAt??right.lastWatched??0)>(left.progressUpdatedAt??left.lastWatched??0)?right:left;
    const pick=(a,b,at,bt)=>(bt||0)>(at||0)?b:(a??b);
    const episodes={...left.episodes};
    for(const [key,value] of Object.entries(right.episodes||{})){
      const old=episodes[key];
      episodes[key]=pick(old,value,old?.updatedAt??left.lastWatched,value.updatedAt||right.lastWatched);
    }
    const historySessions={...left.historySessions};
    for(const [key,watch] of Object.entries(right.historySessions||{})){
      const old=historySessions[key];
      historySessions[key]=pick(old,watch,old?.endedAt,watch?.endedAt);
    }
    const legacyWatched=Math.max(left.legacyWatched??(left.historySessions?0:left.watched||0),right.legacyWatched??(right.historySessions?0:right.watched||0));
    return {...newest,media:{...left.media,...right.media,...newest.media,key:left.media.key,
        imdbId:left.media.imdbId||right.media.imdbId,id:left.media.id||right.media.id,
        tvmazeId:left.media.tvmazeId||right.media.tvmazeId,wikidataId:left.media.wikidataId||right.media.wikidataId},
      status:recent.status,position:recent.position,duration:recent.duration,source:recent.source,manual:recent.manual,
      progressUpdatedAt:recent.progressUpdatedAt,lastEpisode:recent.lastEpisode,
      localProgress:pick(left.localProgress,right.localProgress,left.localProgress?.updatedAt||left.lastWatched,right.localProgress?.updatedAt||right.lastWatched),
      movieProgress:pick(left.movieProgress,right.movieProgress,left.movieProgress?.updatedAt||left.lastWatched,right.movieProgress?.updatedAt||right.lastWatched),
      episodes:Object.keys(episodes).length?episodes:undefined,
      tracks:pick(left.tracks,right.tracks,left.tracks?.updatedAt,right.tracks?.updatedAt),
      provider:pick(left.provider,right.provider,left.providerUpdatedAt,right.providerUpdatedAt),
      providerUpdatedAt:Math.max(left.providerUpdatedAt||0,right.providerUpdatedAt||0),
      historySessions:Object.keys(historySessions).length?historySessions:undefined,legacyWatched,watched:legacyWatched+sessionTotal(historySessions),lastWatched:Math.max(left.lastWatched||0,right.lastWatched||0)||null};
  }
  const identityKeys=media=>[media.key,...['imdbId','id','tvmazeId','wikidataId'].flatMap(field=>media[field]?[media.type+':'+field+':'+media[field]]:[])];
  function importState(input) {
    if (![1,2].includes(input?.version) || !object(input.profile) || !Array.isArray(input.library) || input.library.length>10000 ||
        (input.mode!==undefined&&!['merge','replace'].includes(input.mode))) throw new Error('Choose a valid TIM MOVIES profile.');
    for(const entry of input.library) {
      if (!object(entry)||!object(entry.media)||!validKey.test(entry.media.key)||!['movie','tv'].includes(entry.media.type)) throw new Error('Invalid title in profile.');
      safeMedia(entry.media,entry.media.key);
    }
    const existing=state();
    const merging=input.mode==='merge';
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec('DELETE FROM library; DELETE FROM settings');
      const incomingTime=input.profile.updatedAt??input.exportedAt??0;
      const useImported=!merging||!existing.profile.updatedAt||incomingTime>(existing.profile.updatedAt||0);
      saveProfile(useImported?input.profile:existing.profile,useImported?incomingTime:existing.profile.updatedAt||0);
      const index=new Map();
      const entries=new Set();
      for(const candidate of [...(merging?existing.library:[]),...input.library]){
        let combined=normalizeEntry(candidate);
        const aliases=new Set(identityKeys(combined.media));
        const duplicates=new Set([...aliases].map(key=>index.get(key)).filter(Boolean));
        for(const duplicate of duplicates){
          combined=mergeEntry(duplicate.entry,combined);
          for(const alias of duplicate.aliases)aliases.add(alias);
          entries.delete(duplicate);
        }
        const group={entry:combined,aliases};
        for(const alias of aliases)index.set(alias,group);
        entries.add(group);
      }
      for(const {entry} of entries)updateItem(entry.media.key,entry,true);
      db.exec('COMMIT');
    } catch(error) {
      db.exec('ROLLBACK');
      throw error;
    }
    const updated=state();
    return {...updated,summary:{imported:input.library.length,total:updated.library.length,watching:updated.library.filter(row=>row.status==='watching').length}};
  }
  return {state,resetPersonalData,saveProfile,updateItem,importState};
}
