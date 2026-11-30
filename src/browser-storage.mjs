import {createPersonal} from '../shared/personal.mjs';

// Browser storage adapter; no server or SQLite is required.
const storageKey='tim-movies-personal-v1';
const empty=()=>({library:{},settings:{},identity:{}});
let data;
try {data=JSON.parse(localStorage.getItem(storageKey)||'null')||empty();} catch {data=empty();}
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
                const previous=backup?null:structuredClone(data);

                if(sql.includes('INTO identity'))
                    data.identity[args[0]]=args[1];

                else if(sql.includes('INTO settings'))
                    data.settings.value=args[0];

                else
                    data.library[args[0]]=args[1];

                try{
                    persist();
                }catch(e){
                    if(previous)data=previous;
                    throw e;
                }
            }
        };
    }
};

export const {state,resetPersonalData,saveProfile,updateItem,importState}=createPersonal(db);
