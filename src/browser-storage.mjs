
// Browser storage adapter; no server or SQLite is required.
const storageKey='tim-movies-personal-v1';
const empty=()=>({library:{},settings:{},identity:{}});
let data=JSON.parse(localStorage.getItem(storageKey)||'null')||empty();
let backup=null;

const persist=()=>{
    if(!backup)localStorage.setItem(storageKey,JSON.stringify(data));
};

export const imdb=null;

export const db={
    exec(sql){
        if(sql.startsWith('BEGIN')){
            backup=structuredClone(data);
            return;
        }

        if(sql==='COMMIT'){
            localStorage.setItem(storageKey,JSON.stringify(data));
            backup=null;
            return;
        }

        if(sql==='ROLLBACK'){
            if(backup)data=backup;
            backup=null;
            return;
        }

        if(sql.includes('DELETE FROM library')){
            data.library={};
            data.settings={};
            data.identity={};
            persist();
        }
    },

    prepare(sql){
        return {
            all(){
                return Object.values(data.library).map(value=>({value}));
            },

            get(key){
                if(sql.includes('FROM identity'))
                    return {imdb:data.identity[key]};

                if(sql.includes('FROM settings'))
                    return {value:data.settings.value};

                return {value:data.library[key]};
            },

            run(...args){
                const previous=structuredClone(data);

                if(sql.includes('INTO identity'))
                    data.identity[args[0]]=args[1];

                else if(sql.includes('INTO settings'))
                    data.settings.value=args[0];

                else
                    data.library[args[0]]=args[1];

                try{
                    persist();
                }catch(e){
                    data=previous;
                    throw e;
                }
            }
        };
    }
};
const defaultProfile = {name:'Tim',avatar:'',genres:[],actors:[],language:'en-US',region:'NL',autoplay:false,subtitles:false};
const library = () => db.prepare('SELECT value FROM library').all().map(row=>normalizeEntry(JSON.parse(row.value)));
const profile = () => ({...defaultProfile,...JSON.parse(db.prepare('SELECT value FROM settings WHERE id=1').get()?.value || '{}')});
export const state = () => ({profile:profile(),library:library()});
export function resetPersonalData() {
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
const validKey = /^(?:(?:movie|tv):[1-9]\d{0,10}|imdb:tt\d{6,12})$/;
const statuses = ['none','watching','finished'];
function normalizeEntry(entry) {
  if (entry.status!=='later') return {...entry,watchLater:entry.watchLater===true};
  const started=entry.position>0 || Boolean(entry.lastEpisode || entry.movieProgress || entry.lastWatched);
  const finished=entry.media?.type!=='tv' && (entry.movieProgress?.finished || entry.duration>0 && entry.position>=entry.duration);
  return {...entry,watchLater:true,status:finished?'finished':started?'watching':'none'};
}
export function saveProfile(input) {
  if (!object(input)) throw new Error('Invalid profile.');
  const previous = profile();
  const value = {...previous};
  for (const field of ['name','avatar','genres','actors','language','region','autoplay','subtitles']) {
    if (!Object.hasOwn(input,field)) continue;
    const next=input[field];
    if (field==='avatar') value.avatar = typeof next==='string' && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(next) && next.length<1_500_000 ? next : '';
    else if (field==='name') value.name=string(next,60).trim() || 'Tim';
    else if (field==='genres'||field==='actors') value[field]=list(next,30);
    else if (field==='language' && /^[a-z]{2}-[A-Z]{2}$/.test(next)) value.language=next;
    else if (field==='region' && /^[A-Z]{2}$/.test(next)) value.region=next;
    else if (field==='autoplay'||field==='subtitles') value[field]=next===true;
  }
  db.prepare('INSERT OR REPLACE INTO settings VALUES (1,?)').run(JSON.stringify(value));
  return value;
}

function safeMedia(media,key) {
  if (!object(media) || media.key!==key || !string(media.title).trim()) throw new Error('Invalid movie data.');
  const image = value => typeof value==='string' && /^\/[\w-]+\.(?:jpg|png|webp)$/i.test(value) ? value : null;
  return {key,imdbId:/^tt\d+$/.test(media.imdbId) ? media.imdbId : null,
    id:limitNumber(media.id,10_000_000_000)||null,type:media.type==='tv'?'tv':'movie',title:string(media.title),
    originalTitle:string(media.originalTitle),date:/^\d{4}-\d{2}-\d{2}$/.test(media.date)?media.date:null,overview:string(media.overview,3500),
    poster:image(media.poster),backdrop:image(media.backdrop),genres:list(media.genres,20),
    year:limitNumber(media.year,3000)||null,runtime:limitNumber(media.runtime,50000)||null,rating:limitNumber(media.rating,10)||null,
    votes:limitNumber(media.votes,1e9)||null,popularity:limitNumber(media.popularity,1e9)};
}
const episodeId = value => object(value) && Number.isInteger(value.season) && value.season>=0 && value.season<=9999
  && Number.isInteger(value.episode) && value.episode>0 && value.episode<=99999
  ? {season:value.season,episode:value.episode} : null;
function playback(input) {
  if (!object(input)) return null;
  const duration=limitNumber(input.duration,5e7);
  if (!duration || typeof input.position!=='number' || !Number.isFinite(input.position)) return null;
  const finished=input.finished===true;
  return {position:finished?duration:limitNumber(input.position,duration),duration,finished};
}
export function updateItem(key,input,restore=false) {
  if (!validKey.test(key) || !object(input)) throw new Error('Invalid library item.');
  const stored=JSON.parse(db.prepare('SELECT value FROM library WHERE id=?').get(key)?.value || 'null');
  const next=stored ? normalizeEntry(stored) : {media:null,status:'none',watchLater:false,favorite:false,liked:0,position:0,duration:0,watched:0,lastWatched:null,updatedAt:0};
  if (input.media) next.media=safeMedia(input.media,key);
  if (!next.media) throw new Error('Movie data is required.');
  if (statuses.includes(input.status)) next.status=input.status;
  if (typeof input.watchLater==='boolean') next.watchLater=input.watchLater;
  if (input.status==='later') {
    if(restore) next.status='later';
    else next.watchLater=true;
  }
  if (typeof input.favorite==='boolean') next.favorite=input.favorite;
  if ([-1,0,1].includes(input.liked)) next.liked=input.liked;
  if (typeof input.duration==='number') next.duration=limitNumber(input.duration,5e7);
  if (typeof input.position==='number') next.position=limitNumber(input.position,next.duration || 5e7);
  if (typeof input.manual==='boolean') next.manual=input.manual;
  if (input.source==='local'||input.source==='vidnest') next.source=input.source;
  if (restore) {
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
    if(episode) {
      next.episodes={...next.episodes,[episode.season+':'+episode.episode]:saved};
      next.lastEpisode=episode;
    } else next.movieProgress=saved;
    Object.assign(next,{position:saved.position,duration:saved.duration,manual:false,source:'vidnest',
      status:saved.finished&&!episode?'finished':'watching',lastWatched:Date.now()});
  }
  if (next.duration) next.position=Math.min(next.position,next.duration);
  if (restore) {
    next.watched=limitNumber(input.watched,5e8);
    next.lastWatched=limitNumber(input.lastWatched,Date.now()) || null;
  } else {
    next.watched+=limitNumber(input.watchedDelta,45);
    if (input.history || input.status==='finished' || input.status==='watching') next.lastWatched=Date.now();
  }
  if (input.status==='finished' && next.duration) next.position=next.duration;
  if (input.clearHistory===true) { next.lastWatched=null; next.watched=0; }
  next.updatedAt=restore ? limitNumber(input.updatedAt,Date.now()) || Date.now() : Date.now();
  const saved=normalizeEntry(next);
  db.prepare('INSERT OR REPLACE INTO library VALUES (?,?)').run(key,JSON.stringify(saved));
  return saved;
}

export function importState(input) {
  if (input?.version!==1 || !object(input.profile) || !Array.isArray(input.library) || input.library.length>10000) throw new Error('Choose a valid TIM MOVIES backup.');
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec('DELETE FROM library; DELETE FROM settings');
    saveProfile(input.profile);
    for (const entry of input.library) updateItem(entry.media.key,entry,true);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return state();
}

