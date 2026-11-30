export type Media = {
  key: string; id?: number | null; imdbId?: string | null; type: 'movie' | 'tv';
  title: string; originalTitle?: string; year?: number | null; runtime?: number | null;
  date?: string | null; genres: string[]; rating?: number | null; votes?: number | null;
  poster?: string | null; backdrop?: string | null; overview?: string; popularity?: number;
};
export type Person = {key:string; id?:number; name:string; photo?:string|null; role?:string};
export type Actor = Person & {bio?:string;birthday?:string;birthYear?:number;known:Media[];popular:Media[];filmography:Media[]};
export type Season = {number:number;name:string;episodeCount:number};
export type Episode = {number:number;name:string};
export type SeasonDetails = {season:number;episodes:Episode[]};
export type Playback = {position:number;duration:number;finished:boolean};
export type EpisodeKey = {season:number;episode:number};
export type EmbedProgress = Playback & {episode?:EpisodeKey};
export type Details = Media & {
  age?:string;trailer?:string;cast:Person[];directors:Person[];similar:Media[];recommendations:Media[];
  seasons?:Season[]; providers?:{link:string;items:{id:number;name:string;logo?:string}[]}|null;
};
export type ShelfData = {id:string;title:string;items:Media[];ranked?:boolean;subtitle?:string};
export type HomeData = {heroes:Media[];shelves:ShelfData[];configured:boolean;imdbReady:boolean;live:boolean};
export type Status = 'none'|'watching'|'finished';
export type Entry = {media:Media;status:Status;watchLater:boolean;favorite:boolean;liked:-1|0|1;position:number;duration:number;watched:number;manual?:boolean;source?:'vidnest'|'local';movieProgress?:Playback;episodes?:Record<string,Playback>;lastEpisode?:EpisodeKey;lastWatched:number|null;updatedAt:number};
export type Profile = {name:string;avatar:string;genres:string[];actors:string[];language:string;region:string;autoplay:boolean;subtitles:boolean};
export type Personal = {profile:Profile;library:Entry[]};
export type Patch = Partial<Omit<Entry,'media'|'watched'|'lastWatched'|'updatedAt'|'movieProgress'|'episodes'|'lastEpisode'>> & {embedProgress?:EmbedProgress;watchedDelta?:number;history?:boolean;clearHistory?:boolean};
export type Actions = {
  open:(m:Media)=>void; watch:(m:Media)=>void; change:(m:Media,p:Patch)=>void;
  lookup:(m:Media)=>Entry|undefined;
};
export type SearchData = {items:Media[];people:Person[];next:boolean;live:boolean};
export type Availability = {tmdb:boolean;imdb:boolean;genres:string[];playbackProviders:{vidnest:boolean;emboser:boolean}};

