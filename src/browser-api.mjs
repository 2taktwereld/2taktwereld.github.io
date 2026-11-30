
import {
    home,
    details,
    seasonDetails,
    person,
    search,
    hasTmdbApiKey,
    genres
} from './browser-catalog.mjs';

import {
    state,
    saveProfile,
    updateItem,
    importState,
    resetPersonalData
} from './browser-storage.mjs';

export async function browserApi(path,options){
    const url=new URL(path,location.origin);
    const p=url.pathname;
    const method=options?.method||'GET';
    const body=options?.body?JSON.parse(options.body):null;

    if(p==='/status')
        return {
            tmdb:hasTmdbApiKey(),
            imdb:false,
            genres:[
                ...new Set([
                    ...Object.values(genres),
                    'Biography',
                    'Sport',
                    'Musical',
                    'Film-Noir'
                ])
            ].sort(),
            playbackProviders:{
                vidnest:false,
                emboser:false
            }
        };

    if(p==='/home')
        return home();

    if(p==='/search')
        return search(Object.fromEntries(url.searchParams));

    if(p==='/library'&&method==='GET')
        return state();

    if(p==='/profile'&&method==='PATCH')
        return saveProfile(body);

    if(p==='/library/import'&&method==='POST')
        return importState(body);

    if(p==='/library/reset'&&method==='POST')
        return resetPersonalData();

    if(p.startsWith('/library/')&&method==='PATCH')
        return updateItem(decodeURIComponent(p.slice(9)),body);

    let result;

    if(p.startsWith('/title/'))
        result=await details(decodeURIComponent(p.slice(7)));

    else if(p.startsWith('/person/'))
        result=await person(decodeURIComponent(p.slice(8)));

    else if(/^\/tv\/\d+\/season\/\d+$/.test(p)){
        const [,,id,,season]=p.split('/');
        result=await seasonDetails(id,Number(season));
    }

    if(result)return result;

    throw new Error('Details are unavailable.');
}
