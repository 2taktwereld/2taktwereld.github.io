import {db,imdb,state} from './browser-storage.mjs';
import editorial from '../shared/public-catalog.json' with {type:'json'};
import {createCatalog} from '../shared/catalog.mjs';
const requestCredentials={getStore:()=>localStorage.getItem('tim-movies-tmdb-api-key')||'',run:(_key,callback)=>callback()};
export const {withTmdbApiKey,hasTmdbApiKey,genres,home,details,artwork,seasonDetails,person,search,sources,checkSources}=createCatalog({editorial,db,imdb,state,requestCredentials});
