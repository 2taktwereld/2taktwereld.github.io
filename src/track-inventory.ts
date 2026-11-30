import type {Media} from './types';
import {keyOf} from './lib';

const storageKey='tim-movies-local-tracks-v1';
type Inventory={media:Media;audio:string[];subtitles:string[]};
function inventory():Record<string,Inventory>{
  try{return JSON.parse(localStorage.getItem(storageKey)||'{}');}catch{return {};}
}
export function verifiedTracks(media:Media){return inventory()[keyOf(media)];}
export function verifiedTitles(){return Object.values(inventory());}
export function rememberTrackInventory(media:Media,audio:string[],subtitles:string[]){
  const key=keyOf(media);
  const initial=inventory();
  const describe=(languages:string[])=>[...new Set(languages.map(x=>x.toLowerCase().split('-')[0]).filter(x=>/^[a-z]{2,3}$/.test(x)&&x!=='und'))].sort();
  const current={media,audio:describe(audio),subtitles:describe(subtitles)};
  const before=initial[key];
  if(before&&JSON.stringify([before.audio,before.subtitles])===JSON.stringify([current.audio,current.subtitles]))return;
  try {localStorage.setItem(storageKey,JSON.stringify({...initial,[key]:current}));}catch{}
}
export function forgetTrackInventory(media?:Media){
  if(!media){localStorage.removeItem(storageKey);return;}
  const catalog=inventory();
  delete catalog[keyOf(media)];
  try{localStorage.setItem(storageKey,JSON.stringify(catalog));}catch{}
}
