
import {readFileSync as read, writeFileSync as write, mkdirSync} from 'node:fs';

const get = p => read(p, 'utf8');
const files = {};

const storage = get('server/storage.mjs');
const catalog = get('server/catalog.mjs');
const lib = get('src/lib.ts');

const shim = `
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
`;

if (
    !storage.includes('const defaultProfile') ||
    !catalog.includes('new AsyncLocalStorage()') ||
    !lib.includes('const apiKey=getTmdbApiKey();')
) {
    throw Error('Project does not match expected version; no files changed.');
}

files['src/browser-storage.mjs'] =
    shim + storage.slice(storage.indexOf('const defaultProfile'));

files['src/browser-catalog.mjs'] = catalog
    .replace(/import \{ readFileSync \}[^\n]*\n/, '')
    .replace(/import \{ AsyncLocalStorage \}[^\n]*\n/, '')
    .replace("'./storage.mjs'", "'./browser-storage.mjs'")
    .replace(
        /const editorial = [^\n]*/,
        "import editorial from '../server/editorial.json';"
    )
    .replace(
        'const requestCredentials = new AsyncLocalStorage();',
        "const requestCredentials = {getStore:()=>localStorage.getItem('tim-movies-tmdb-api-key')||'',run:(_key,callback)=>callback()};"
    );

files['src/browser-api.mjs'] = `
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

    else if(/^\\/tv\\/\\d+\\/season\\/\\d+$/.test(p)){
        const [,,id,,season]=p.split('/');
        result=await seasonDetails(id,Number(season));
    }

    if(result)return result;

    throw new Error('Details are unavailable.');
}
`;

files['src/browser-api.d.mts'] =
    'export function browserApi(path:string, options?:RequestInit):Promise<unknown>;\n';

files['src/lib.ts'] = lib.includes("import('./browser-api.mjs')")
    ? lib
    : lib.replace(
        '  const apiKey=getTmdbApiKey();',
        `  if(location.hostname.endsWith('.github.io') || (import.meta as ImportMeta & {env?:{MODE?:string}}).env?.MODE==='pages') {
    const {browserApi}=await import('./browser-api.mjs');
    const result=await browserApi(path,options);

    if(options?.signal?.aborted)
        throw new DOMException('Aborted','AbortError');

    return result as T;
  }

  const apiKey=getTmdbApiKey();`
    );

files['vite.config.ts'] = `
import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    plugins:[react(),tailwindcss()],
    base:'/'
});
`;

files['src/main.tsx'] = get('src/main.tsx').replace(
    'your profile and library are stored by the app server.',
    'your profile and library are stored in this browser on GitHub Pages, or by the app server in local mode.'
);

files['src/legal.tsx'] = get('src/legal.tsx')
    .replace(
        'The key is sent to the app server only on catalog requests that need TMDB; linked media files are not uploaded.',
        'On GitHub Pages the key is sent directly to TMDB; in local server mode it is sent to the app server for catalog requests. Linked media files are not uploaded.'
    )
    .replace(
        'The app server stores the profile and library in its SQLite database. An imported IMDb dataset may also be stored on the server. In this private-use build, the server binds to loopback. Operators who change that deployment must review their security and privacy obligations.',
        'On GitHub Pages the website is publicly accessible, but your profile and library are stored in your browser. The local server version stores them in SQLite and binds to loopback. GitHub and external services may process connection information. The full imported IMDb database is only available in local server mode.'
    );

files['.github/workflows/deploy.yml'] = `name: Deploy TIM MOVIES

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
      - run: npm ci
      - run: npm run build
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - name: Deploy
        id: deployment
        uses: actions/deploy-pages@v4
`;

for (const [path, content] of Object.entries(files)) {
    mkdirSync(
        path.split('/').slice(0, -1).join('/') || '.',
        {recursive:true}
    );

    write(path, content);
    console.log('Updated ' + path);
}

console.log('Done. Run npm ci and npm run build before committing.');
