import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import express from 'express';

const cookie='tim_movies_access';
const sessionLifetime=5*60*1000;
const attemptWindow=10*60*1000;
const attemptLimit=5;
const digest=value=>createHash('sha256').update(value).digest();
const assets=file=>fileURLToPath(new URL('./lock-assets/'+file,import.meta.url));
const parser=express.urlencoded({extended:false,limit:'2kb',parameterLimit:3});

function screen(res,status=200,error='',codeLength=0,numeric=false){
  res.set('Content-Security-Policy',"default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
  res.set('Cache-Control','no-store');
  return res.status(status).type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <meta name="theme-color" content="#000000">
  <title>2taktwereld Store</title>
  <link rel="icon" href="/__lock/2takt.svg" type="image/svg+xml">
  <script src="/__lock/auto-unlock.js" defer></script>
  <link rel="stylesheet" href="/__lock/lock.css">
</head>
<body>
  <main>
    <h1>2taktwereld Store</h1>
    <form action="/__lock/unlock" method="post">
      <label for="passcode">Password</label>
      <input id="passcode" name="passcode" type="password" autocomplete="current-password" maxlength="128" data-length="${codeLength}" ${numeric?'inputmode="numeric"':''} required ${error?'aria-describedby="lock-error"':''}>
      <button type="submit">Unlock</button>
      ${error?'<p class="error" id="lock-error" role="alert">'+error+'</p>':''}
    </form>
  </main>
</body>
</html>`);
}

export function installAccessLock(app,passcode){
  if(!passcode)return;
  const expected=digest(passcode);
  const lockPage=(res,status,error)=>screen(res,status,error,passcode.length,/^\d+$/.test(passcode));
  const sessions=new Map();
  const attempts=new Map();
  const options=req=>({httpOnly:true,sameSite:'strict',secure:req.secure,path:'/'});
  const tokenOf=req=>req.headers.cookie?.match(/(?:^|;\s*)tim_movies_access=([a-f0-9]{64})(?=;|$)/)?.[1];
  function sweep(now){
    for(const [key,until] of sessions)if(until<=now)sessions.delete(key);
    for(const [ip,record] of attempts)if(record.until<=now)attempts.delete(ip);
  }
  app.get('/__lock/auto-unlock.js',(_req,res)=>res.sendFile(assets('auto-unlock.js')));
  app.get('/__lock/2takt.svg',(_req,res)=>res.sendFile(fileURLToPath(new URL('../public/2takt.svg',import.meta.url))));
  app.get('/__lock/lock.css',(_req,res)=>res.sendFile(assets('lock.css')));
  app.get('/__lock/dirt-bike.png',(_req,res)=>res.sendFile(assets('dirt-bike.png'),{maxAge:'1d'}));
  app.post('/__lock/unlock',parser,(req,res)=>{
    const origin=req.get('origin');
    if(origin&&origin!==req.protocol+'://'+req.get('host'))return lockPage(res,403,'Unlock from the 2taktwereld Store page.');
    const now=Date.now();
    sweep(now);
    const ip=req.ip;
    const record=attempts.get(ip)||{count:0,until:now+attemptWindow};
    if(record.count>=attemptLimit){
      res.set('Retry-After',String(Math.ceil((record.until-now)/1000)));
      return lockPage(res,429,'Too many attempts. Try again in a few minutes.');
    }
    const candidate=req.body?.passcode;
    if(typeof candidate!=='string'||candidate.length>128||!timingSafeEqual(expected,digest(candidate))){
      record.count++;
      attempts.set(ip,record);
      return lockPage(res,401,'Incorrect password.');
    }
    attempts.delete(ip);
    const token=randomBytes(32).toString('hex');
    const previous=tokenOf(req);
    if(previous)sessions.delete(previous);
    sessions.set(token,now+sessionLifetime);
    res.cookie(cookie,token,options(req));
    res.set('Cache-Control','no-store');
    return res.redirect(303,'/');
  });
  app.use((req,res,next)=>{
    res.set('Cache-Control','no-store');
    const token=tokenOf(req);
    const expires=token?sessions.get(token):0;
    if(expires>Date.now()){
      res.set('X-2takt-Lock-Until',String(expires));
      return next();
    }
    if(token){
      sessions.delete(token);
      res.clearCookie(cookie,options(req));
    }
    if(req.path==='/'||req.get('accept')?.includes('text/html')){
      if(req.method==='GET'||req.method==='HEAD')return lockPage(res);
    }
    if(req.path.startsWith('/api/'))return res.set('X-2takt-Locked','1').status(401).json({error:'2taktwereld Store is locked.'});
    return res.sendStatus(401);
  });
  app.post('/api/lock/playback',(req,res)=>{
    const origin=req.get('origin');
    if(origin&&origin!==req.protocol+'://'+req.get('host'))return res.sendStatus(403);
    const deadline=Date.now()+sessionLifetime;
    sessions.set(tokenOf(req),deadline);
    return res.set('X-2takt-Lock-Until',String(deadline)).json({});
  });
  app.post('/__lock/logout',(req,res)=>{
    const origin=req.get('origin');
    if(origin&&origin!==req.protocol+'://'+req.get('host'))return res.sendStatus(403);
    const token=tokenOf(req);
    if(token)sessions.delete(token);
    res.clearCookie(cookie,options(req)).redirect(303,'/');
  });
}
