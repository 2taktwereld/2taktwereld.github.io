const base=code=>String(code||'').toLowerCase().split('-')[0];
export const matchesTrack=(code,language)=>Boolean(language&&language!=='auto'&&base(code)===base(language));

export function preferredAudio(tracks,{remembered,preferred,mode,originalLanguage}) {
  const original=tracks.findIndex(track=>matchesTrack(track.language,originalLanguage)||track.kind==='main');
  const requested=remembered||(mode==='original'?originalLanguage:preferred);
  let index=tracks.findIndex(track=>matchesTrack(track.language,requested));
  if(!remembered&&mode==='dubbed'&&(index<0||index===original)){
    const dubbed=tracks.findIndex(track=>track.kind==='translation'||(originalLanguage&&track.language&&!matchesTrack(track.language,originalLanguage)));
    if(dubbed>=0)index=dubbed;
  }
  if(index>=0)return {index,fallback:null};
  if(requested&&requested!=='auto')return {index:original,fallback:original>=0?'original':'default'};
  return {index:-1,fallback:null};
}

export function preferredSubtitle(tracks,language,enabled) {
  if(!enabled)return {index:-1,unavailable:false};
  const index=tracks.findIndex(track=>matchesTrack(track.language,language));
  if(index>=0)return {index,unavailable:false};
  if(language&&language!=='auto')return {index:-1,unavailable:true};
  return {index:tracks.length?0:-1,unavailable:false};
}
