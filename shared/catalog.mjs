import {catalogSources,checkOpenSources,mazeHighlights,mazeLookup,openDetails,openPerson,openSearch} from './open-catalog.mjs';
export function createCatalog({editorial,db,imdb,state,requestCredentials}) {
  const byEditorial = new Map(editorial.map(x=>[x.key,x]));
  const byEditorialImdb = new Map(editorial.map(x=>[x.imdbId,x]));
  const byWiki=new Map(editorial.filter(row=>row.wikidataId).map(row=>[row.wikidataId,row]));
  const known = db.prepare('SELECT imdb FROM identity WHERE key=?');
  const remember = db.prepare('INSERT OR REPLACE INTO identity VALUES (?,?)');
  const titleRow=imdb?.prepare('SELECT * FROM title WHERE id=?');
  const personRow=imdb?.prepare('SELECT * FROM person WHERE id=?');
  const creditRows=imdb?.prepare('SELECT p.id,p.name,c.role,c.characters FROM credit c JOIN person p ON p.id=c.person WHERE c.title=? ORDER BY c.ordering');
  const withTmdbApiKey=(apiKey,callback)=>requestCredentials.run(apiKey,callback);
  const hasTmdbApiKey=()=>Boolean(requestCredentials.getStore());
  const genres = {28:'Action',12:'Adventure',16:'Animation',35:'Comedy',80:'Crime',99:'Documentary',18:'Drama',10751:'Family',14:'Fantasy',36:'History',27:'Horror',10402:'Music',9648:'Mystery',10749:'Romance',878:'Sci-Fi',10770:'TV Movie',53:'Thriller',10752:'War',37:'Western',10759:'Action & Adventure',10762:'Kids',10763:'News',10764:'Reality',10765:'Sci-Fi & Fantasy',10766:'Soap',10767:'Talk',10768:'War & Politics'};
  const genreLabels = label => label==='Science Fiction'?'Sci-Fi':label;
  const genreMatch=(labels,filter)=>labels.includes(filter)||((filter==='Action'||filter==='Adventure')&&labels.includes('Action & Adventure'))||((filter==='Sci-Fi'||filter==='Fantasy')&&labels.includes('Sci-Fi & Fantasy'));
  const cache = new Map();
  let tmdbError=null;
  const sources=()=>({TVmaze:'Ready to check',Wikidata:'Ready to check',...catalogSources(),TMDB:hasTmdbApiKey()?tmdbError:'Optional key not configured'});
  let active=0;
  const waiters=[];
  async function checkSources(){await Promise.allSettled([checkOpenSources(),tmdb('/configuration')]);return sources();}
  async function throttle(task) {
    if (active>=10) await new Promise(resolve=>waiters.push(resolve));
    else active++;
    try { return await task(); }
    finally { if(waiters.length) waiters.shift()(); else active--; }
  }
  async function tmdb(path,params={},language='en-US') {
    const apiKey=requestCredentials.getStore();
    if (!apiKey) return null;
    const url=new URL('https://api.themoviedb.org/3'+path);
    if (/^[a-z]{2}-[A-Z]{2}$/.test(language)) url.searchParams.set('language',language);
    for (const [key,value] of Object.entries(params)) if (value!==null && value!==undefined && value!=='') url.searchParams.set(key,String(value));
    const cacheKey=url.href;
    const saved=cache.get(cacheKey);
    if(saved && saved.expires>Date.now()) return saved.promise;
    url.searchParams.set('api_key',apiKey);
    const promise=throttle(async()=>{
      try {
        const response=await fetch(url,{signal:AbortSignal.timeout(8500)});
        if (!response.ok) throw new Error('TMDB returned HTTP '+response.status);
        tmdbError=null;
        return await response.json();
      } catch (error) {
        tmdbError='Currently unavailable';
        cache.delete(cacheKey);
        throw error;
      }
    });
    if(cache.size>=1800) cache.delete(cache.keys().next().value);
    cache.set(cacheKey,{expires:Date.now()+1000*60*45,promise});
    return promise;
  }
  const unique = rows => {
    const result=new Map();
    for(const row of rows.filter(Boolean)){
      const identity=row.imdbId?row.type+':'+row.imdbId:row.key;
      const prev=result.get(identity);
      result.set(identity,prev?{...row,...prev,key:prev.key.startsWith('imdb:')&&/^(tvmaze|wikidata):/.test(row.key)?row.key:prev.key,originalLanguage:prev.originalLanguage||row.originalLanguage,
        poster:prev.poster||row.poster,backdrop:prev.backdrop||row.backdrop,titleLogo:prev.titleLogo||row.titleLogo,overview:prev.overview||row.overview,
        originalLanguages:prev.originalLanguages?.length?prev.originalLanguages:row.originalLanguages,externalRating:prev.externalRating||row.externalRating,ratingSource:prev.ratingSource||row.ratingSource,tvmazeId:prev.tvmazeId||row.tvmazeId,wikidataId:prev.wikidataId||row.wikidataId,id:prev.id||row.id}:row);
    }
    return [...result.values()];
  };
  const rowGenres = row => row?.genres?.split(',').filter(Boolean).map(genreLabels) || [];
  function merge(media,imdbId) {
    const local=imdbId ? titleRow?.get(imdbId) : null;
    const seed=imdbId ? byEditorialImdb.get(imdbId) : null;
    return {...media,titleLogo:media.titleLogo||seed?.titleLogo,originalLanguage:media.originalLanguage||seed?.originalLanguage,originalLanguages:media.originalLanguages?.length?media.originalLanguages:seed?.originalLanguages,imdbId:imdbId || null,year:local?.year || seed?.year || media.year || null,
      runtime:[local?.runtime,seed?.runtime,media.runtime].find(n=>Number.isFinite(n)&&n>0&&(media.type!=='tv'||n<=300)) || null,
      genres:rowGenres(local).length ? rowGenres(local) : media.genres?.length ? media.genres : seed?.genres || [],
      rating:local?.rating ?? seed?.rating ?? null,votes:local?.votes ?? seed?.votes ?? null};
  }
  function fromImdb(row) {
    return merge(byEditorialImdb.get(row.id) || {key:'imdb:'+row.id,type:row.type,title:row.name,originalTitle:row.original,year:row.year,genres:rowGenres(row)},row.id);
  }
  function fromTmdb(raw,type) {
    if (!raw?.id || raw.adult || (type!=='movie' && type!=='tv')) return null;
    const key=type+':'+raw.id;
    const date=raw.release_date || raw.first_air_date || null;
    const imdbId=raw.imdb_id || raw.external_ids?.imdb_id || known.get(key)?.imdb || byEditorial.get(key)?.imdbId;
    if (raw.imdb_id || raw.external_ids?.imdb_id) remember.run(key,imdbId);
    return merge({key,id:raw.id,type,title:raw.title||raw.name,originalTitle:raw.original_title||raw.original_name,originalLanguage:raw.original_language,date,
      year:Number(date?.slice(0,4))||null,runtime:raw.runtime||raw.episode_run_time?.[0],poster:raw.poster_path,backdrop:raw.backdrop_path,
      overview:raw.overview,popularity:raw.popularity,genres:(raw.genres?.map(g=>g.name) || raw.genre_ids?.map(id=>genres[id]) || []).filter(Boolean).map(genreLabels)},imdbId);
  }
  async function artwork(key){
    const imdbKey=/^imdb:tt\d{6,12}$/.test(key);
    const seed=imdbKey?byEditorialImdb.get(key.slice(5)):byEditorial.get(key);
    const fallback={posters:seed?.poster?[seed.poster]:[],backdrops:seed?.backdrop?[seed.backdrop]:[],titleLogo:seed?.titleLogo};
    if(!hasTmdbApiKey())return fallback;
    const language=state().profile.language;
    if(imdbKey)key=seed?.id?seed.type+':'+seed.id:await findTmdb(key.slice(5),language);
    if(!/^(movie|tv):[1-9]\d{0,10}$/.test(key))return fallback;
    const [type,id]=key.split(':');
    const imageLanguages=[...new Set([language.slice(0,2),'en','null'])].join(',');
    const data=await tmdb('/'+type+'/'+id,{append_to_response:'images',include_image_language:imageLanguages},language);
    if(data?.id!==Number(id)||data.adult)return fallback;
    const paths=(first,images,known)=>[...new Set([first,...(images||[]).map(image=>image.file_path).slice(0,3),...known].filter(Boolean))];
    return {posters:paths(data.poster_path,data.images?.posters,fallback.posters),backdrops:paths(data.backdrop_path,data.images?.backdrops,fallback.backdrops),titleLogo:fallback.titleLogo};
  }
  const curated=()=>editorial.map(x=>merge(x,x.imdbId));
  const byType=(items,type)=>items.filter(x=>x.type===type);
  const best=(items)=>[...items].filter(x=>x.rating).sort((a,b)=>b.rating-a.rating||b.votes-a.votes);
  const newest=items=>[...items].sort((a,b)=>(b.date||String(b.year||'')).localeCompare(a.date||String(a.year||'')));
  const genreShelves = {'Action':28,'Comedy':35,'Horror':27,'Sci-Fi':878,'Thriller':53,'Romance':10749,'Adventure':12,'Crime':80,'Fantasy':14,'Animation':16,'Documentary':99};
  const weights = (map,value,weight) => map.set(value,(map.get(value)||0)+weight);
  function picks(items,recommendations,regionState) {
    const interests=new Map(regionState.profile.genres.map(x=>[x,6]));
    for (const row of regionState.library) {
      const weight=(row.liked===1?6:row.liked===-1?-11:0)+(row.favorite?4:0)+(row.lastWatched?2:0)+(row.status==='finished'?1:0);
      for(const label of row.media.genres) weights(interests,label,weight);
    }
    const seen=new Set(regionState.library.filter(x=>x.lastWatched || x.liked===-1 || x.status==='finished').flatMap(x=>[x.media.key,x.media.imdbId].filter(Boolean)));
    const suggested=new Set(recommendations.map(x=>x.key));
    const score=x=>(x.rating||6)*1.5+Math.log10(1+(x.votes||x.popularity||0))*0.8+x.genres.reduce((total,label)=>total+(interests.get(label)||0),0)/Math.max(1,x.genres.length)+(suggested.has(x.key)?9:0)+(regionState.profile.originalLanguages?.includes(x.originalLanguage)?3:0);
    return unique([...recommendations,...items]).filter(x=>!seen.has(x.key)&&!seen.has(x.imdbId)).map((item,index)=>({item,score:score(item)+(index<12?1:0)})).sort((a,b)=>b.score-a.score).slice(0,18).map(x=>x.item);
  }
  async function list(path,type,params,language) {
    const result=await tmdb(path,params,language);
    return (result?.results || []).map(raw=>fromTmdb(raw,type || raw.media_type)).filter(Boolean);
  }
  async function findTmdb(imdbId,lang) {
    const result=await tmdb('/find/'+imdbId,{external_source:'imdb_id'},lang);
    const movie=result?.movie_results?.[0];
    const tv=result?.tv_results?.[0];
    const person=result?.person_results?.[0];
    if(movie || tv) { const key=(movie?'movie':'tv')+':'+(movie||tv).id; remember.run(key,imdbId); return key; }
    return person ? 'person:'+person.id : null;
  }
  async function hydrate(media,language) {
    if (!hasTmdbApiKey() || media.imdbId || !media.id) return media;
    try {
      const result=await tmdb('/'+media.type+'/'+media.id+'/external_ids',{},language);
      if (result?.imdb_id) { remember.run(media.type+':'+media.id,result.imdb_id); return merge(media,result.imdb_id); }
    } catch {}
    return media;
  }
  async function home() {
    const configured=hasTmdbApiKey();
    const current=state();
    const language=current.profile.language;
    const region=current.profile.region;
    const seed=curated();
    const openTVRequest=mazeHighlights().catch(()=>[]);
    const movies=byType(seed,'movie');
    const tv=byType(seed,'tv');
    const latest=current.library.filter(x=>x.lastWatched && x.liked!==-1).sort((a,b)=>b.lastWatched-a.lastWatched)[0]?.media;
    const fallbackRelated=latest ? seed.filter(x=>x.key!==latest.key && x.genres.some(g=>latest.genres.includes(g))).slice(0,16) : [];
    const date=new Date().toISOString().slice(0,10);
    const group=[
      ['popular','Popular Movies','/movie/popular','movie',{},movies.slice(0,19)],
      ['trending','Trending Now','/trending/movie/week','movie',{},[]],
      ['recent','Recently Released','/movie/now_playing','movie',{region},newest(movies).filter(x=>!x.date||x.date<=date).slice(0,15)],
      ['upcoming','Upcoming Movies','/discover/movie','movie',{'release_date.gte':date,sort_by:'popularity.desc',region},newest(movies).filter(x=>x.date>date)],
      ['tv','Popular TV Shows','/tv/popular','tv',{},tv],
      ...Object.entries(genreShelves).map(([name,id])=>['genre-'+id,name==='Animation'?'Animated Movies':name==='Documentary'?'Documentaries':name+' Movies','/discover/movie','movie',{with_genres:id,sort_by:'popularity.desc'},movies.filter(x=>x.genres.includes(name)).slice(0,22)])
    ];
    const requests=group.map(async ([id,title,path,type,params,fallback])=>{
      try { const live=await list(path,type,params,language); return {id,title,items:live.length?live:fallback,live:live.length>0}; }
      catch { return {id,title,items:fallback,live:false}; }
    });
    const relatedRequest=(async()=>{
      if(!latest || !configured) return fallbackRelated;
      try {
        const key=latest.id?latest.type+':'+latest.id:await findTmdb(latest.imdbId,language);
        if(!key) return fallbackRelated;
        const [type,id]=key.split(':');
        const [suggested,similar]=await Promise.all([list('/'+type+'/'+id+'/recommendations',type,{},language),list('/'+type+'/'+id+'/similar',type,{},language)]);
        return unique([...suggested,...similar,...fallbackRelated]);
      } catch {return fallbackRelated;}
    })();
    const favoriteNames=new Set(current.profile.actors.map(name=>name.trim().toLowerCase()));
    const favoriteActorTitles=seed.filter(x=>x.cast?.some(p=>favoriteNames.has(p.name.toLowerCase())));
    const actorRequests=current.profile.actors.slice(0,4).map(async name=>{
      try {
        const person=(await tmdb('/search/person',{query:name},language))?.results?.[0];
        if(!person) return [];
        const data=await tmdb('/person/'+person.id+'/combined_credits',{},language);
        return (data?.cast||[]).sort((a,b)=>b.popularity-a.popularity).slice(0,12).map(r=>fromTmdb(r,r.media_type));
      } catch { return []; }
    });
    const [liveShelves,related,actors,openTV]=await Promise.all([Promise.all(requests),relatedRequest,Promise.all(actorRequests),openTVRequest]);
    const tvShelf=liveShelves.find(row=>row.id==='tv');
    if(!liveShelves[0].live)liveShelves[0].subtitle='Selected titles from the local catalog';
    if(!tvShelf.live)tvShelf.subtitle='Starter picks and a TVmaze selection';
    if(!tvShelf.live)tvShelf.items=unique([...tvShelf.items,...openTV]).slice(0,18);
    const languageGroups=Object.entries(languageShelves).map(([code,title])=>({
      id:'language-'+code,title,items:unique([...seed,...liveShelves.flatMap(s=>s.items)]).filter(row=>matchesLanguage(row,code)&&(!['nl','en','de','fr','es','ja'].includes(code)||row.type==='movie')&&(code!=='ja'||row.genres.includes('Animation'))).slice(0,18)
    }));
    const popular=liveShelves[0].items;
    const trending=liveShelves[1].items;
    const filteredTrending=trending.length ? trending : [];
    const ratedRows=imdb?.prepare("SELECT * FROM title WHERE type='movie' AND votes>=100000 ORDER BY rating DESC,votes DESC LIMIT 20").all() || [];
    const rated=ratedRows.length ? ratedRows.map(fromImdb) : best(movies).slice(0,15);
    const findArtwork=async media=>{
      if (media.poster || !configured) return media;
      try {
        const result=await tmdb('/find/'+media.imdbId,{external_source:'imdb_id'},language);
        const raw=result?.movie_results?.[0];
        if(!raw) return media;
        remember.run('movie:'+raw.id,media.imdbId);
        return fromTmdb(raw,'movie');
      } catch {return media;}
    };
    const noHistory=!current.library.length && !current.profile.genres.length && !current.profile.actors.length && !current.profile.originalLanguages?.length;
    const editorialPicks=[157336,872585,329865,335984,27205,438631,76341,496243,569094,244786].flatMap(id=>movies.filter(x=>x.id===id));
    const heroes=unique([...(noHistory?seed.filter(x=>x.id===693134):[]),...trending.slice(0,8),...popular.slice(0,8),...seed]).filter(x=>x.backdrop&&x.overview).slice(0,5);
    const [heroItems,ratedItems,topItems]=await Promise.all([
      Promise.all(heroes.map(x=>hydrate(x,language))),
      Promise.all(rated.map(findArtwork)),
      Promise.all((noHistory?unique([...editorialPicks,...popular]).slice(0,18):picks([...popular,...filteredTrending,...seed],unique([...favoriteActorTitles,...actors.flat(),...related]),current)).slice(0,16).map(x=>hydrate(x,language)))
    ]);
    const ratedCache=new Map([...heroItems,...ratedItems,...topItems].map(x=>[x.key,x]));
    return {heroes:heroItems,configured,imdbReady:Boolean(imdb),live:liveShelves.some(s=>s.live),shelves:[
      {id:'picks',title:'Top Picks for You',items:topItems},
      ...liveShelves.slice(0,2).filter(row=>row.items.length),
       ...(trending.length?[{id:'top10',title:'Top 10 Movies',items:trending.slice(0,10),ranked:true,subtitle:'Based on this week’s TMDB trends'}]:[]),
      {id:'rated',title:'Highest Rated on IMDb',items:ratedItems},
      liveShelves[2],liveShelves[3],
      ...(latest? [{id:'because',title:'Because You Watched '+latest.title,items:related.slice(0,18)}] : []),
      ...liveShelves.slice(4),...languageGroups
    ].map(s=>({...s,items:s.items.map(x=>ratedCache.get(x.key)||x)}))};
  }

  const asPerson=raw=>({key:'person:'+raw.id,id:raw.id,name:raw.name,photo:raw.profile_path,role:raw.character||raw.job||raw.known_for_department});
  function localCredits(imdbId) {
    return (imdbId?creditRows?.all(imdbId)||[]:[]).map(row=>{
      let characters;
      try {characters=JSON.parse(row.characters)?.join(', ');} catch {}
      return {key:'imdb-person:'+row.id,name:row.name,role:characters||row.role,director:row.role==='director'};
    });
  }
  function fallbackDetail(seed, imdbRow) {
    const media=seed || (imdbRow&&fromImdb(imdbRow));
    if(!media) return null;
    const credits=localCredits(media.imdbId);
    const catalogCast=(seed?.cast||[]).map(x=>({...x,key:'person:'+x.id}));
    const cast=unique([...catalogCast,...credits.filter(x=>!x.director&&!catalogCast.some(person=>person.name.toLowerCase()===x.name.toLowerCase()))]);
    const similar=best(curated().filter(x=>x.key!==media.key && x.genres.some(g=>media.genres.includes(g)))).slice(0,12);
    return {...media,cast,directors:unique([...(seed?.directors||[]),...credits.filter(x=>x.director&&!seed?.directors?.some(p=>p.name===x.name))]),similar,recommendations:similar.slice(0,6),providers:null};
  }
  async function details(inputKey) {
    const configured=hasTmdbApiKey();
    const {profile}=state();
    const {language,region}=profile;
    if(/^(tvmaze:|wikidata:)/.test(inputKey)) {
      const seed=byEditorial.get(inputKey);
      const open=await openDetails(inputKey,language).catch(error=>{if(!seed)throw error;return null;});
      if(!open)return fallbackDetail(seed);
      const fallback=enrichOpen(open,inputKey);
      if(!configured||fallback.id||!fallback.imdbId)return fallback;
      try {
        const matched=await findTmdb(fallback.imdbId,language);
        if(matched&&matched.startsWith(fallback.type+':')){
          const id=Number(matched.split(':')[1]);
          if(Number.isSafeInteger(id)&&id>0)return {...fallback,id};
        }
      } catch {}
      return fallback;
    }
    let key=inputKey;
    const seed=byEditorial.get(key)||byEditorialImdb.get(key.slice(5));
    const imdbRow=key.startsWith('imdb:')?titleRow?.get(key.slice(5)):null;
    if(key.startsWith('imdb:')&&configured) {
      try { key=seed?.key || await findTmdb(key.slice(5),language) || key; } catch {}
    }
    const [type,id]=key.split(':');
    const fallback=fallbackDetail(seed,imdbRow);
    const offline=async()=>{
      const imdbId=seed?.imdbId||imdbRow?.id||known.get(inputKey)?.imdb;
      const open=seed?.wikidataId?await openDetails('wikidata:'+seed.wikidataId,language).catch(()=>null):
        (type==='tv'||imdbRow?.type==='tv')?await mazeLookup(imdbId).catch(()=>null):null;
      if(!open)return fallback?{...fallback,key:inputKey}:null;
      return enrichOpen({...fallback,...open,id:open.id||fallback?.id,backdrop:fallback?.backdrop||open.backdrop,
        overview:open.overview||fallback?.overview,similar:fallback?.similar||open.similar,recommendations:fallback?.recommendations||open.recommendations},inputKey);
    };
    if(!configured || type==='imdb') return offline();
    try {
      const raw=await tmdb('/'+type+'/'+id,{
        append_to_response:'external_ids,credits,videos,similar,recommendations,watch/providers,'+(type==='movie'?'release_dates':'content_ratings')
      },language);
      let media=fromTmdb(raw,type);
      if (inputKey.startsWith('imdb:')) media=merge(media,inputKey.slice(5));
      const credits=localCredits(media.imdbId);
      const cast=(raw.credits?.cast||[]).map(asPerson);
      const directors=(raw.credits?.crew||[]).filter(x=>x.job==='Director').map(asPerson);
      const certification=type==='movie'
        ? raw.release_dates?.results?.find(x=>x.iso_3166_1===region)?.release_dates?.find(x=>x.certification)?.certification
        : raw.content_ratings?.results?.find(x=>x.iso_3166_1===region)?.rating;
      let videos=raw.videos?.results||[];
      const selectTrailer=items=>items.find(x=>x.official && x.site==='YouTube' && x.type==='Trailer' && /^[\w-]{11}$/.test(x.key));
      if(!selectTrailer(videos)&&language!=='en-US'){
        try {videos=(await tmdb('/'+type+'/'+id+'/videos',{},'en-US'))?.results||videos;} catch {}
      }
      const provider=raw['watch/providers']?.results?.[region];
      const offers=[...(provider?.flatrate||[]),...(provider?.free||[]),...(provider?.ads||[])];
      const providers=[...new Map(offers.map(item=>[item.provider_id,{id:item.provider_id,name:item.provider_name,logo:item.logo_path}])).values()];
      const seasons=(raw.seasons||[]).filter(row=>row.episode_count>0).map(row=>({
        number:row.season_number,name:row.name,episodeCount:row.episode_count
      }));
      return {...media,key:inputKey,age:certification,cast:unique([...cast,...credits.filter(x=>!x.director&&!cast.some(person=>person.name.toLowerCase()===x.name.toLowerCase()))]),
        directors:unique([...directors,...credits.filter(x=>x.director&&!directors.some(person=>person.name.toLowerCase()===x.name.toLowerCase()))]),
        trailer:selectTrailer(videos)?.key || seed?.trailer || null,
        similar:(raw.similar?.results||[]).map(x=>fromTmdb(x,type)).filter(Boolean),
        recommendations:(raw.recommendations?.results||[]).map(x=>fromTmdb(x,type)).filter(Boolean),
        seasons, providers:provider&&providers.length ? {link:provider.link,items:providers} : null};
    } catch(error) {
      const recovered=await offline();
      if(recovered)return recovered;
      throw error;
    }
  }
  async function seasonDetails(id, season) {
    const {profile:{language}}=state();
    const data=await tmdb('/tv/'+id+'/season/'+season,{},language);
    if(!data) return null;
    return {season,episodes:(data.episodes||[]).filter(row=>Number.isSafeInteger(row.episode_number)&&row.episode_number>0)
      .map(row=>({number:row.episode_number,name:row.name,runtime:row.runtime}))};
  }
  function localFilmography(imdbId) {
    if(!imdb || !imdbId) return [];
    return imdb.prepare('SELECT DISTINCT t.* FROM credit c JOIN title t ON t.id=c.title WHERE c.person=? ORDER BY t.year DESC,t.votes DESC').all(imdbId).map(fromImdb);
  }
  async function person(key) {
    const configured=hasTmdbApiKey();
    const {profile:{language}}=state();
    if(/^(maze-person:|wiki-person:)/.test(key))return openPerson(key,language);
    let imdbId=key.startsWith('imdb-person:')?key.split(':')[1]:null;
    let local=imdbId ? personRow?.get(imdbId) : null;
    let tmdbKey=key;
    if(imdbId&&configured) { try {tmdbKey=await findTmdb(imdbId,language)||key;} catch {} }
    const id=Number(tmdbKey.split(':')[1]);
    const seedPeople=title=>[...(title.cast||[]),...(title.directors||[])];
    const seeds=curated().filter(x=>seedPeople(x).some(p=>p.id===id));
    const initial=seeds.length?seedPeople(seeds[0]).find(x=>x.id===id):null;
    if (!imdbId && initial && imdb) {
      const matched=seeds.flatMap(title=>creditRows.all(title.imdbId)).find(row=>row.name.toLowerCase()===initial.name.toLowerCase());
      if (matched) { imdbId=matched.id; local=personRow.get(imdbId); }
    }
    const externalKnown=(local?.known||'').split(',').map(id=>titleRow?.get(id)).filter(Boolean).map(fromImdb);
    if(configured && id) {
      try {
        const raw=await tmdb('/person/'+id,{append_to_response:'combined_credits,external_ids'},language);
        const localId=raw.imdb_id||raw.external_ids?.imdb_id||imdbId;
        const cast=raw.combined_credits?.cast||[];
        const crew=(raw.combined_credits?.crew||[]).filter(x=>x.job==='Director');
        const media=[...cast,...crew].map(r=>fromTmdb(r,r.media_type)).filter(Boolean);
        const fromLocal=localFilmography(localId);
        const matched=new Set(media.map(x=>x.imdbId).filter(Boolean));
        const mediaTitles=new Set(media.map(x=>x.type+'|'+x.title.toLowerCase()+'|'+x.year));
        const filmography=newest(unique([...media,...fromLocal.filter(r=>!matched.has(r.imdbId)&&!mediaTitles.has(r.type+'|'+r.title.toLowerCase()+'|'+r.year))]));
        const popular=[...media].sort((a,b)=>(b.popularity||0)-(a.popularity||0));
        return {...asPerson(raw),bio:raw.biography,birthday:raw.birthday,birthYear:(localId?personRow?.get(localId)?.birth:null),known:externalKnown.length?externalKnown:unique(popular).slice(0,6),filmography,popular:unique(popular).slice(0,12)};
      } catch(error) { if(!initial&&!local) throw error; }
    }
    if(!initial&&!local) return null;
    const filmography=unique([...seeds,...localFilmography(imdbId)]);
    return {...initial,key,name:local?.name||initial?.name,birthYear:local?.birth,known:externalKnown.length?externalKnown:best(seeds).slice(0,6),popular:best(filmography).slice(0,12),filmography:newest(filmography)};
  }
  function searchLocal(q) {
    if(!q) return {titles:curated(),people:[]};
    const query=q.toLowerCase();
    const seed=curated();
    const matchingPeople=new Map();
    const titles=seed.filter(row=>{
      const names=[...(row.cast||[]),...(row.directors||[])].filter(p=>p.name.toLowerCase().includes(query));
      for(const p of names) matchingPeople.set(p.id,{...p,key:'person:'+p.id});
      return names.length || [row.title,row.originalTitle,...(row.aliases||[]),row.year,...row.genres].some(x=>String(x??'').toLowerCase().includes(query));
    });
    const tokens=q.match(/[\p{L}\p{N}]+/gu)?.slice(0,8)||[];
    const fts=tokens.map(t=>'"'+t+'"*').join(' AND ');
    if(!imdb || !fts) return {titles,people:[...matchingPeople.values()]};
    const people=imdb.prepare('SELECT p.* FROM person_search f JOIN person p ON p.id=f.id WHERE person_search MATCH ? ORDER BY rank LIMIT 12').all(fts);
    const titleMatches=imdb.prepare('SELECT t.* FROM title_search f JOIN title t ON t.id=f.id WHERE title_search MATCH ? ORDER BY COALESCE(t.votes,0) DESC LIMIT 150').all(fts);
    const extra=[];
    if(/^\d{4}$/.test(q)) extra.push(...imdb.prepare('SELECT * FROM title WHERE year=? AND votes>0 ORDER BY votes DESC LIMIT 150').all(Number(q)));
    for(const person of people.slice(0,6)) extra.push(...imdb.prepare('SELECT DISTINCT t.* FROM credit c JOIN title t ON t.id=c.title WHERE c.person=? ORDER BY t.votes DESC LIMIT 18').all(person.id));
    return {titles:unique([...titles,...titleMatches.map(fromImdb),...extra.map(fromImdb)]),people:[...matchingPeople.values(),...people.filter(p=>![...matchingPeople.values()].some(x=>x.name===p.name)).map(p=>({key:'imdb-person:'+p.id,name:p.name}))]};
  }
  async function search(params) {
    const configured=hasTmdbApiKey();
    const {profile:{language}}=state();
    const q=String(params.q||'').slice(0,100).trim();
    const page=Math.min(500,Math.max(1,Math.trunc(Number(params.page)||1)));
    const types=params.type==='movie'||params.type==='tv'?[params.type]:['movie','tv'];
    const genre=String(params.genre||'').slice(0,40);
    const year=Math.min(2200,Math.max(0,Math.trunc(Number(params.year)||0)));
    const minRating=Math.min(10,Math.max(0,Number(params.rating)||0));
    const maxRuntime=Math.min(10000,Math.max(0,Number(params.runtime)||0));
    const decade=Number(params.decade);
    const hasDecade=Number.isInteger(decade)&&decade>=1880&&decade<=2030&&decade%10===0;
    const matchesDate=x=>(!year||x.year===year)&&(!hasDecade||(x.year>=decade&&x.year<decade+10));
    const sort=String(params.sort||'');
    const shelf=String(params.shelf||'');
    const originalLanguage=String(params.originalLanguage||'').slice(0,20);
    if (shelf==='picks'||shelf==='because') {
      const data=await home();
      const rows=(data.shelves.find(row=>row.id===shelf)?.items||[]).filter(x=>types.includes(x.type)&&(!genre||genreMatch(x.genres,genre))&&matchesDate(x)&&matchesLanguage(x,originalLanguage)&&(!q||x.title.toLowerCase().includes(q.toLowerCase()))&&(!minRating||x.rating>=minRating)&&(!maxRuntime||(x.runtime&&x.runtime<=maxRuntime)));
      const sorted=sort==='rating'?best(rows):sort==='newest'?newest(rows):sort==='alpha'?[...rows].sort((a,b)=>a.title.localeCompare(b.title)):sort==='runtime'?[...rows].sort((a,b)=>(a.runtime||Infinity)-(b.runtime||Infinity)):sort==='popular'?[...rows].sort((a,b)=>(b.popularity||b.votes||0)-(a.popularity||a.votes||0)):rows;
      return {items:sorted,people:[],next:false,live:data.live};
    }
    const typedGenre=Object.values(genres).find(name=>name.toLowerCase()===q.toLowerCase());
    const typedYear=/^\d{4}$/.test(q) && Number(q)>=1880 ? q : '';
    if((typedGenre&&!genre)||(typedYear&&!year)) return search({...params,q:'',...(typedGenre?{genre:typedGenre}:{year:typedYear})});
    const local=searchLocal(q);
    const date=new Date().toISOString().slice(0,10);
    const localBrowse=()=>{
      if(q||!imdb||['trending','upcoming','recent','top10'].includes(shelf)) return [];
      const clauses=['type IN ('+types.map(()=>'?').join(',')+')'];
      const args=[...types];
      if(year){clauses.push('year=?');args.push(year);}
      if(hasDecade){clauses.push('year BETWEEN ? AND ?');args.push(decade,decade+9);}
      if(genre){clauses.push("(','||genres||',') LIKE ?");args.push('%,'+genre+',%');}
      if(minRating){clauses.push('rating>=?');args.push(minRating);}
      if(maxRuntime){clauses.push('runtime<=?');args.push(maxRuntime);}
      if(shelf==='rated'){clauses.push('votes>=100000');} else if(!year&&!minRating){clauses.push('votes>=50');}
      const order=sort==='alpha'?'name COLLATE NOCASE':sort==='newest'?'year DESC,votes DESC':sort==='runtime'?'runtime ASC NULLS LAST,votes DESC':minRating||sort==='rating'||shelf==='rated'?'rating DESC,votes DESC':'votes DESC';
      return imdb.prepare('SELECT * FROM title WHERE '+clauses.join(' AND ')+' ORDER BY '+order+' LIMIT 480').all(...args).map(fromImdb);
    };
    let hasNext=false;
    let livePeople=[];
    let liveResults=[];
    async function browse(specific,pageNumber) {
      const tvGenre=specific==='tv'?(genre==='Action'||genre==='Adventure'?10759:genre==='Sci-Fi'||genre==='Fantasy'?10765:null):null;
      const genreId=tvGenre||Object.keys(genres).find(key=>genres[key]===genre);
      const prefix=specific==='tv'?'first_air_date':'primary_release_date';
      const filter={page:pageNumber,include_adult:false,with_genres:genreId,with_original_language:/^[a-z]{2,3}$/.test(originalLanguage)?originalLanguage:undefined, [specific==='tv'?'first_air_date_year':'primary_release_year']:year||undefined,
        'with_runtime.lte':maxRuntime||undefined,sort_by:sort==='newest'?prefix+'.desc':'popularity.desc'};
      let path='/discover/'+specific;
      if(shelf==='trending'||shelf==='top10') path='/trending/'+specific+'/week';
      if(!hasDecade&&(shelf==='popular'||shelf==='tv')) path='/'+specific+'/popular';
      if(shelf==='recent') {path='/'+specific+'/'+(specific==='tv'?'on_the_air':'now_playing');filter.region=state().profile.region;}
      if(hasDecade&&path.startsWith('/discover/')){
        filter[prefix+'.gte']=decade+'-01-01';
        filter[prefix+'.lte']=(decade+9)+'-12-31';
      }
      if(shelf==='upcoming'&&specific==='movie') filter['release_date.gte']=date;
      const result=await tmdb(path,filter,language);
      hasNext ||= pageNumber<(result?.total_pages||0);
      return (result?.results||[]).map(x=>fromTmdb(x,specific)).filter(Boolean);
    }
    let failed=false;
    const openRequest=q&&page===1?openSearch(q,language):!q&&types.includes('tv')?mazeHighlights().then(items=>({items,people:[]})).catch(()=>null):null;
    if(configured) {
      try {
        if(q) {
          const result=await tmdb('/search/multi',{query:q,page,include_adult:false},language);
          hasNext=page<(result?.total_pages||0);
          const found=(result?.results||[]).filter(x=>x.media_type==='person'&&!x.adult);
          livePeople=found.map(asPerson);
          const appearances=await Promise.allSettled(found.slice(0,3).map(p=>tmdb('/person/'+p.id+'/combined_credits',{},language)));
          liveResults=[...(result?.results||[]).map(x=>fromTmdb(x,x.media_type)),...appearances.flatMap(result=>result.status==='fulfilled'
            ? [...(result.value?.cast||[]),...(result.value?.crew||[]).filter(x=>x.job==='Director')].sort((a,b)=>b.popularity-a.popularity).slice(0,24).map(x=>fromTmdb(x,x.media_type)) : [])].filter(Boolean);
        } else {
          liveResults=(await Promise.all(types.map(t=>browse(t,page)))).flat();
        }
      } catch {failed=true;}
    }
    const open=await openRequest||{items:[],people:[]};
    const localResults=unique([...local.titles,...open.items.map(row=>merge(row,row.imdbId)),...(!configured||!liveResults.length||q||minRating||maxRuntime||shelf==='rated'?localBrowse():[])]).filter(x=>{
      if(shelf==='upcoming') return x.date>date;
      if(shelf==='recent') return x.date && x.date<=date;
      if(shelf==='rated'||shelf==='top10') return x.rating && x.type==='movie';
      if(shelf==='trending') return false;
      return true;
    });
    const needsFacts=Boolean(minRating||maxRuntime||sort==='rating');
    if(needsFacts) liveResults=await Promise.all(unique(liveResults).map(x=>hydrate(x,language)));
    const liveIds=new Set(liveResults.map(x=>x.imdbId).filter(Boolean));
    const liveKeys=new Set(liveResults.map(x=>x.type+'|'+x.title.toLowerCase()+'|'+x.year));
    const filtered=items=>items.filter(x=>types.includes(x.type)&&matchesLanguage(x,originalLanguage)&&(!genre||genreMatch(x.genres,genre))&&matchesDate(x)
      &&(!minRating||x.rating>=minRating)&&(!maxRuntime||(x.runtime&&x.runtime<=maxRuntime)));
    const sorted=items=>{
      if(sort==='rating'||shelf==='rated'||(shelf==='top10'&&!configured)) return best(items);
      if(sort==='newest'||shelf==='recent') return newest(items);
      if(sort==='alpha') return [...items].sort((a,b)=>a.title.localeCompare(b.title));
      if(sort==='runtime') return [...items].sort((a,b)=>(a.runtime||Infinity)-(b.runtime||Infinity));
      if(sort==='popular') return [...items].sort((a,b)=>(b.popularity||0)-(a.popularity||0)||(b.votes||0)-(a.votes||0));
      return items;
    };
    const localSorted=sorted(filtered(localResults)).filter(x=>!liveIds.has(x.imdbId)&&!liveKeys.has(x.type+'|'+x.title.toLowerCase()+'|'+x.year));
    const activeLive=liveResults.length>0||hasNext;
    let items=activeLive ? sorted(filtered(unique([...liveResults,...(page===1?localSorted.slice(0,20):[])]))) : localSorted.slice((page-1)*24,page*24);
    if(shelf==='top10') {items=items.slice(0,10);hasNext=false;}
    const candidates=[...new Map([...open.people,...local.people,...livePeople].map(row=>[row.name.toLowerCase(),row])).values()];
    if(configured) inBackground(items,language);
    return {items,people:q&&page===1?candidates.slice(0,16):[],next:shelf!=='top10'&&(hasNext||(!activeLive&&localSorted.length>page*24)),live:configured&&!failed};
  }
  function inBackground(items,lang) {
    void Promise.all(items.slice(0,12).map(item=>hydrate(item,lang)));
  }

  const languageShelves={nl:'Dutch Movies',en:'English Movies',de:'German Movies',fr:'French Movies',es:'Spanish Movies',international:'International Movies & TV',ja:'Japanese Anime',ko:'Korean Movies & TV'};
  function matchesLanguage(row,code){
    if(!code)return true;
    if(code==='international')return Boolean(row.originalLanguage&&row.originalLanguage!=='en');
    return row.originalLanguage===code||row.originalLanguages?.includes(code);
  }
  function enrichOpen(media,key){
    const seed=byWiki.get(media.wikidataId)||byEditorialImdb.get(media.imdbId);
    const data=merge({...seed,...media,key,id:media.id||seed?.id,poster:seed?.poster||media.poster,backdrop:media.backdrop||seed?.backdrop,
      genres:seed?.genres?.length?seed.genres:media.genres},media.imdbId);
    const similar=curated().filter(row=>row.key!==data.key&&row.imdbId!==data.imdbId&&
      (row.originalLanguage&&row.originalLanguage===data.originalLanguage||row.genres.some(g=>data.genres.includes(g)))).slice(0,12);
    return {...data,similar:data.similar?.length?data.similar:similar,recommendations:data.recommendations?.length?data.recommendations:similar.slice(0,6)};
  }
  return {withTmdbApiKey,hasTmdbApiKey,genres,home,details,artwork,seasonDetails,person,search,sources,checkSources};
}
