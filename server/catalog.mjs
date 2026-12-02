import editorial from './editorial.json' with {type:'json'};
import publicCatalog from '../shared/public-catalog.json' with {type:'json'};
import {AsyncLocalStorage} from 'node:async_hooks';
import {db,imdb,state} from './storage.mjs';
import {createCatalog} from '../shared/catalog.mjs';
const publicById=new Map(publicCatalog.map(row=>[row.imdbId,row]));
const catalog=editorial.map(row=>({...publicById.get(row.imdbId),...row}));
const known=new Set(catalog.map(row=>row.imdbId));
export const {withTmdbApiKey,hasTmdbApiKey,genres,home,details,artwork,seasonDetails,person,search,sources,checkSources}=createCatalog({
  editorial:[...catalog,...publicCatalog.filter(row=>!known.has(row.imdbId))],db,imdb,state,requestCredentials:new AsyncLocalStorage()
});
