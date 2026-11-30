const zoo='https://api.tvmaze.com';
const wiki='https://www.wikidata.org/w/api.php';
const cache=new Map();
const providerErrors={};
const nextRequest={};
export const catalogSources=()=>({...providerErrors});
export async function getOpen(url,source) {
  const key=String(url);
  const old=cache.get(key);
  if(old?.until>Date.now())return old.result;
  const now=Date.now();
  const slot=Math.max(nextRequest[source]||0,now);
  nextRequest[source]=slot+(source==='TVmaze'?540:140);
  const result=(async()=>{
    if(slot>now)await new Promise(resolve=>setTimeout(resolve,slot-now));
    try{
      const response=await fetch(url,{signal:AbortSignal.timeout(6500)});
      if(response.status===404){providerErrors[source]=null;return null;}
      if(!response.ok)throw Error('HTTP '+response.status);
      const data=await response.json();
      providerErrors[source]=null;
      return data;
    }catch(error){providerErrors[source]='Currently unavailable';cache.delete(key);throw error;}
  })();
  if(cache.size>=500)cache.delete(cache.keys().next().value);
  cache.set(key,{until:now+45*60*1000,result});
  return result;
}
const maze=(path)=>getOpen(zoo+path,'TVmaze');
function wd(params){
  const url=new URL(wiki);
  url.search=new URLSearchParams({...params,format:'json',origin:'*'});
  return getOpen(url,'Wikidata');
}
const plain=value=>String(value||'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim();
const dateOf=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')&&!value.includes('-00')?value:null;
const langNames={english:'en',dutch:'nl',german:'de',french:'fr',spanish:'es',italian:'it',portuguese:'pt',polish:'pl',japanese:'ja',korean:'ko',chinese:'zh',russian:'ru',arabic:'ar',turkish:'tr',hindi:'hi',swedish:'sv',danish:'da',norwegian:'no'};
const langIds={Q1860:'en',Q7411:'nl',Q188:'de',Q150:'fr',Q1321:'es',Q652:'it',Q5146:'pt',Q809:'pl',Q5287:'ja',Q9176:'ko',Q7850:'zh',Q7737:'ru',Q13955:'ar',Q256:'tr',Q1568:'hi',Q9027:'sv',Q9035:'da',Q9043:'no'};
const value=(entity,key)=>entity.claims?.[key]?.find(x=>x.mainsnak.snaktype==='value')?.mainsnak.datavalue.value;
const values=(entity,key)=>(entity.claims?.[key]||[]).flatMap(x=>x.mainsnak.datavalue?[x.mainsnak.datavalue.value]:[]);
const commons=name=>typeof name==='string'?'https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(name)+'?width=500':null;
async function entities(ids,language){
  const list=[...new Set(ids)].filter(x=>/^Q\d+$/.test(x)).slice(0,50);
  if(!list.length)return {};
  return (await wd({action:'wbgetentities',ids:list.join('|'),props:'claims|labels|descriptions|aliases',languages:[...new Set([language,'en'])].join('|')}))?.entities||{};
}
function wikiTitle(entity,language){
  const text=entity.descriptions?.[language]?.value||entity.descriptions?.en?.value||'';
  const instances=values(entity,'P31').map(x=>x.id);
  const movieId=Number(value(entity,'P4947'))||null;
  const tvId=Number(value(entity,'P4983'))||null;
  const imdbId=value(entity,'P345');
  const series=tvId||instances.some(x=>['Q5398426','Q1259759','Q581714','Q3464665','Q15416'].includes(x))||(/television|tv series/i.test(text)&&!/film/i.test(text));
  const film=movieId||instances.some(x=>['Q11424','Q24862','Q506240','Q202866','Q1261214','Q93204','Q20650540'].includes(x))||(/\bfilm\b/i.test(text)&&!instances.includes('Q5')&&Boolean(imdbId));
  if(!series&&!film)return null;
  const type=series?'tv':'movie';
  const id=series?tvId:movieId;
  const title=entity.labels?.[language]?.value||entity.labels?.en?.value||value(entity,'P1476')?.text;
  if(!title)return null;
  const date=values(entity,'P577').map(x=>dateOf(x.time?.slice(1,11))).filter(Boolean).sort()[0]||null;
  const length=value(entity,'P2047');
  return {key:'wikidata:'+entity.id,type,id,imdbId,wikidataId:entity.id,title,overview:text,date,year:date?Number(date.slice(0,4)):null,
    originalTitle:value(entity,'P1476')?.text,originalLanguage:langIds[value(entity,'P364')?.id],originalLanguages:[...new Set(values(entity,'P364').map(row=>langIds[row.id]).filter(Boolean))],
    runtime:length?.unit?.endsWith('/Q7727')?Number(length.amount):null,genres:[],
    poster:commons(value(entity,'P3383'))||commons(value(entity,'P18')),aliases:Object.values(entity.aliases||{}).flatMap(rows=>rows.map(x=>x.value))};
}
export function mazeTitle(row){
  const date=dateOf(row.premiered);
  return {key:'tvmaze:'+row.id,tvmazeId:row.id,type:'tv',imdbId:row.externals?.imdb,title:row.name,
    date,year:date?Number(date.slice(0,4)):null,originalLanguage:langNames[row.language?.toLowerCase()],
    genres:(row.genres||[]).map(x=>x==='Science-Fiction'?'Sci-Fi':x),runtime:row.averageRuntime||row.runtime,overview:plain(row.summary),
    poster:row.image?.medium||row.image?.original,externalRating:row.rating?.average,ratingSource:'TVmaze',externalUrl:row.url};
}
const mazePerson=row=>({key:'maze-person:'+row.id,name:row.name,photo:row.image?.medium||row.image?.original});
const wikiPerson=(row,language)=>({key:'wiki-person:'+row.id,name:row.labels?.[language]?.value||row.labels?.en?.value,photo:commons(value(row,'P18'))});
export async function openSearch(query,lang,{tv=true,wikidata=true}={}){
  const language=lang.slice(0,2);
  const results=await Promise.allSettled([
    tv?maze('/search/shows?q='+encodeURIComponent(query)):[],
    tv?maze('/search/people?q='+encodeURIComponent(query)):[],
    !wikidata?{}:(async()=>{
      const queries=await Promise.allSettled([...new Set([language,'en'])].map(code=>wd({action:'wbsearchentities',search:query,language:code,limit:15})));
      return entities(queries.flatMap(result=>result.status==='fulfilled'?(result.value?.search||[]).map(row=>row.id):[]),language);
    })()
  ]);
  const [shows,people,rows]=results.map(r=>r.status==='fulfilled'?r.value:null);
  const found=Object.values(rows||{});
  return {items:[...(shows||[]).map(x=>mazeTitle(x.show)),...found.map(x=>wikiTitle(x,language)).filter(Boolean)],
    people:[...(people||[]).slice(0,6).map(x=>mazePerson(x.person)),...found.filter(x=>values(x,'P31').some(v=>v.id==='Q5'))
      .filter(x=>/actor|actress|director|filmmaker/i.test(x.descriptions?.en?.value||'')).map(x=>wikiPerson(x,language)).filter(x=>x.name)]};
}
export async function mazeDetails(id){
  const row=await maze('/shows/'+id+'?embed[]=seasons&embed[]=cast');
  if(!row)return null;
  const media=mazeTitle(row);
  return {...media,seasonSource:'tvmaze',seasons:(row._embedded?.seasons||[]).map(x=>({number:x.number,name:x.name||'Season '+x.number,episodeCount:x.episodeOrder||0})),
    cast:(row._embedded?.cast||[]).map(x=>({...mazePerson(x.person),role:x.character?.name})),directors:[],similar:[],recommendations:[]};
}
export async function mazeLookup(imdbId){
  if(!/^tt\d+$/.test(imdbId||''))return null;
  const row=await maze('/lookup/shows?imdb='+imdbId);
  return row?mazeDetails(row.id):null;
}
export async function mazeSeason(id,season){
  const episodes=await maze('/shows/'+id+'/episodes'+(season===0?'?specials=1':''));
  return episodes?{season,episodes:episodes.filter(x=>x.season===season&&Number.isInteger(x.number)&&x.number>0)
    .map(x=>({number:x.number,name:x.name,runtime:x.runtime}))}:null;
}
export async function openDetails(key,lang){
  if(key.startsWith('tvmaze:'))return mazeDetails(key.slice(7));
  const language=lang.slice(0,2);
  const id=key.split(':')[1];
  const row=(await entities([id],language))[id];
  const media=row&&wikiTitle(row,language);
  if(!media)return null;
  const refs=['P161','P57','P136'].flatMap(property=>values(row,property).slice(0,18).map(x=>x.id));
  const people=await entities(refs,language).catch(()=>({}));
  const names=property=>values(row,property).slice(0,18).flatMap(x=>people[x.id]?[wikiPerson(people[x.id],language)]:[]).filter(x=>x.name);
  const details={...media,cast:names('P161'),directors:names('P57'),genres:names('P136').map(x=>x.name),similar:[],recommendations:[]};
  if(media.type==='tv'&&media.imdbId){
    const match=await mazeLookup(media.imdbId).catch(()=>null);
    if(match)return {...match,...details,tvmazeId:match.tvmazeId,seasonSource:match.seasonSource,seasons:match.seasons,
      cast:match.cast.length?match.cast:details.cast,overview:match.overview||media.overview,poster:match.poster||media.poster};
  }
  return details;
}
export async function openPerson(key,lang){
  const id=key.split(':')[1];
  if(key.startsWith('maze-person:')){
    const row=await maze('/people/'+id+'?embed=castcredits');
    if(!row)return null;
    const filmography=(row._embedded?.castcredits||[]).flatMap(x=>x._embedded?.show?[mazeTitle(x._embedded.show)]:[]);
    return {...mazePerson(row),birthday:row.birthday,known:filmography.slice(0,6),popular:filmography.slice(0,12),filmography};
  }
  const language=lang.slice(0,2);
  const row=(await entities([id],language))[id];
  if(!row||!values(row,'P31').some(x=>x.id==='Q5'))return null;
  const films=Object.values(await entities(values(row,'P800').map(x=>x.id),language)).map(x=>wikiTitle(x,language)).filter(Boolean);
  return {...wikiPerson(row,language),bio:row.descriptions?.[language]?.value||row.descriptions?.en?.value,
    birthday:dateOf(value(row,'P569')?.time?.slice(1,11)),known:films,popular:films,filmography:films};
}
export async function checkOpenSources(){
  await Promise.allSettled([maze('/shows?page=0'),wd({action:'wbgetentities',ids:'Q11424',props:'labels',languages:'en'})]);
}
export async function mazeHighlights(){
  const rows=await maze('/shows?page=0');
  return (rows||[]).filter(x=>x.weight>50).sort((a,b)=>b.weight-a.weight).slice(0,18).map(mazeTitle);
}
