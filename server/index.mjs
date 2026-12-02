import express from 'express';
import {resolve} from 'node:path';
import {installAccessLock} from './access-lock.mjs';
import {home,details,artwork,seasonDetails,person,search,hasTmdbApiKey,withTmdbApiKey,genres,sources,checkSources} from './catalog.mjs';
import {mazeSeason} from '../shared/open-catalog.mjs';
import {imdb,state,saveProfile,updateItem,importState,resetPersonalData} from './storage.mjs';

const app=express();
const port=Number(process.env.PORT||4173);
const host='127.0.0.1';
app.disable('x-powered-by');
app.use((req,res,next)=>{
  if (!['127.0.0.1','localhost','::1','[::1]'].includes(req.hostname)) return res.status(403).send('Use the local TIM MOVIES address.');
  res.set('X-Content-Type-Options','nosniff');
  res.set('Referrer-Policy','strict-origin-when-cross-origin');
  if (req.path.startsWith('/api/')) {
    res.set('Cache-Control','no-store');
    const origin=req.get('origin');
    if(!['GET','HEAD','OPTIONS'].includes(req.method)&&origin&&!['http://127.0.0.1:'+port,'http://localhost:'+port].includes(origin)) return res.status(403).json({error:'Request origin is not local.'});
  }
  next();
});
installAccessLock(app,process.env.TIM_MOVIES_PASSCODE);
app.use('/api',express.json({limit:'12mb'}));
app.use('/api',(req,res,next)=>{
  const apiKey=req.get('x-tmdb-api-key')?.trim()||process.env.TMDB_API_KEY||'';
  if(apiKey.length>512) return res.status(400).json({error:'TMDB API key is too long.'});
  withTmdbApiKey(apiKey,next);
});
const mediaKey=/^(?:(?:movie|tv):[1-9]\d{0,10}|imdb:tt\d{6,12}|tvmaze:[1-9]\d{0,10}|wikidata:Q[1-9]\d{0,14})$/;
const personKey=/^(?:person:[1-9]\d{0,10}|imdb-person:nm\d{6,12}|maze-person:[1-9]\d{0,10}|wiki-person:Q[1-9]\d{0,14})$/;
app.get('/api/status',async(req,res)=>res.json({
  runtime:'local',accessLock:Boolean(process.env.TIM_MOVIES_PASSCODE),
  tmdb:hasTmdbApiKey(),
  imdb:Boolean(imdb),sources:req.query.check==='1'?await checkSources():sources(),
  genres:[...new Set([...Object.values(genres),'Biography','Sport','Musical','Film-Noir'])].sort(),
  playbackProviders:{
    vidnest:process.env.VIDNEST_ENABLED==='true'&&process.env.VIDNEST_LICENSE_VERIFIED==='true',
    emboser:process.env.EMBOSER_ENABLED==='true'&&process.env.EMBOSER_LICENSE_VERIFIED==='true'
  }
}));
app.get('/api/home',async(_req,res)=>res.json(await home()));
app.get('/api/search',async(req,res)=>res.json(await search(req.query)));
app.get('/api/artwork/:key',async(req,res)=>res.json(await artwork(req.params.key)));
app.get('/api/title/:key',async(req,res)=>{
  if(!mediaKey.test(req.params.key)) return res.status(400).json({error:'Invalid title.'});
  const result=await details(req.params.key);
  return result?res.json(result):res.status(404).json({error:'Title details are unavailable.'});
});
app.get('/api/tv/:id/season/:season',async(req,res)=>{
  const {id,season}=req.params;
  if(!/^[1-9]\d{0,10}$/.test(id)||!/^\d{1,4}$/.test(season)) return res.status(400).json({error:'Invalid season.'});
  const result=await seasonDetails(id,Number(season));
  return result?res.json(result):res.status(404).json({error:'Episode details are unavailable.'});
});
app.get('/api/tvmaze/:id/season/:season',async(req,res)=>{
  const {id,season}=req.params;
  if(!/^[1-9]\d{0,10}$/.test(id)||!/^\d{1,4}$/.test(season)) return res.status(400).json({error:'Invalid season.'});
  const result=await mazeSeason(id,Number(season));
  return result?res.json(result):res.status(404).json({error:'Episode details are unavailable.'});
});
app.get('/api/person/:key',async(req,res)=>{
  if(!personKey.test(req.params.key)) return res.status(400).json({error:'Invalid person.'});
  const result=await person(req.params.key);
  return result?res.json(result):res.status(404).json({error:'Person details are unavailable.'});
});
app.get('/api/library',(_req,res)=>res.json(state()));
app.patch('/api/profile',(req,res)=>{
  try{res.json(saveProfile(req.body));}catch{res.status(400).json({error:'Invalid profile data.'});}
});
app.patch('/api/library/:key',(req,res)=>{
  try{
    const updated=updateItem(req.params.key,req.body);
    const input=req.body;
    if(input.watchSession&&Object.hasOwn(updated.historySessions||{},input.watchSession)&&Number.isFinite(input.watchedDelta)&&input.watchedDelta>0&&
      (input.source==='local'||input.provider==='vidnest'&&input.embedProgress)){
      res.locals.recordPlaybackActivity?.();
    }
    res.json(updated);
  }catch(error){res.status(400).json({error:error.message});}
});
app.post('/api/library/import',(req,res)=>{
  try{res.json(importState(req.body));}catch{res.status(400).json({error:'The backup could not be imported. Your existing library was preserved.'});}
});
app.post('/api/library/reset',(_req,res)=>{
  try{res.json(resetPersonalData());}catch(error){console.error(error.message);res.status(500).json({error:'Your profile and library could not be reset.'});}
});
app.use('/api',(_req,res)=>res.status(404).json({error:'Unknown endpoint.'}));
app.use('/api',(error,_req,res,_next)=>{
  console.error(error.message);
  res.status(error.status||502).json({error:error.status===413?'The file is too large.':'The catalog is temporarily unavailable. Please try again.'});
});
if(process.argv.includes('--dev')){
  const {createServer}=await import('vite');
  const vite=await createServer({server:{middlewareMode:true,hmr:{port:port+1}},appType:'spa'});
  app.use(vite.middlewares);
}else{
  app.use(express.static(resolve('dist')));
  app.get(/.*/,(_req,res)=>res.sendFile(resolve('dist/index.html')));
}
app.listen(port,host,()=>console.log('TIM MOVIES is running at http://'+host+':'+port));
