export type Media = {
  key: string; id?: number | null; imdbId?: string | null; type: 'movie' | 'tv';
  title: string; originalLanguage?:string; originalLanguages?:string[]; wikidataId?:string|null; tvmazeId?:number|null; externalRating?:number|null; ratingSource?:string; externalUrl?:string; originalTitle?: string; year?: number | null; runtime?: number | null;
  date?: string | null; genres: string[]; rating?: number | null; votes?: number | null;
  poster?: string | null; backdrop?: string | null; overview?: string; popularity?: number;
};
export type Person = {key:string; id?:number; name:string; photo?:string|null; role?:string};
export type Actor = Person & {bio?:string;birthday?:string;birthYear?:number;known:Media[];popular:Media[];filmography:Media[]};
export type Season = {number:number;name:string;episodeCount:number};
export type Episode = {number:number;name:string;runtime?:number|null};
export type SeasonDetails = {season:number;episodes:Episode[]};
export type Playback = {position:number;duration:number;finished:boolean;percent?:number;updatedAt?:number};
export type EpisodeKey = {season:number;episode:number};
export type EmbedProgress = Playback & {episode?:EpisodeKey};
export type Details = Media & {
  age?:string;trailer?:string;cast:Person[];directors:Person[];similar:Media[];recommendations:Media[];
  seasons?:Season[]; seasonSource?:'tvmaze'; providers?:{link:string;items:{id:number;name:string;logo?:string}[]}|null;
};
export type ShelfData = {id:string;title:string;items:Media[];ranked?:boolean;subtitle?:string};
export type HomeData = {heroes:Media[];shelves:ShelfData[];configured:boolean;imdbReady:boolean;live:boolean};
export type Status = 'none'|'watching'|'finished';
export type WatchSession={startedAt:number;endedAt:number;seconds:number;episode?:EpisodeKey};
export type Entry = {media:Media;status:Status;watchLater:boolean;favorite:boolean;liked:-1|0|1;position:number;duration:number;watched:number;manual?:boolean;source?:'vidnest'|'emboser'|'local';provider?:'vidnest'|'emboser'|'local';providerUpdatedAt?:number;tracks?:TrackPreferences;progressUpdatedAt?:number;completion?:number;historySessions?:Record<string,WatchSession>;legacyWatched?:number;localProgress?:Playback;movieProgress?:Playback;episodes?:Record<string,Playback>;lastEpisode?:EpisodeKey;lastWatched:number|null;updatedAt:number};
export type TrackPreferences={audio:string;subtitle:string;subtitles:boolean;updatedAt?:number};
export type Profile = {name:string;avatar:string;genres:string[];actors:string[];language:string;region:string;autoplay:boolean;subtitles:boolean;websiteLanguage:'en'|'nl';audioLanguage:string;subtitleLanguage:string;audioMode:'auto'|'original'|'dubbed';rememberTracks:boolean;subtitleSize:'small'|'medium'|'large';subtitleBackground:'transparent'|'dark'|'solid';originalLanguages:string[];updatedAt:number};
export type Personal = {profile:Profile;library:Entry[]};
export type Patch = Partial<Omit<Entry,'media'|'watched'|'lastWatched'|'updatedAt'|'movieProgress'|'episodes'|'lastEpisode'|'historySessions'|'legacyWatched'>> & {embedProgress?:EmbedProgress;watchedDelta?:number;watchSession?:string;history?:boolean;clearHistory?:boolean;restoreWatching?:boolean};
export type Actions = {
  open:(m:Media)=>void; watch:(m:Media)=>void; change:(m:Media,p:Patch)=>void;
  lookup:(m:Media)=>Entry|undefined;
  artworkEnabled?:boolean;
};
export type SearchData = {items:Media[];people:Person[];next:boolean;live:boolean};
export type Availability = {runtime?:'local'|'static';accessLock?:boolean;tmdb:boolean;imdb:boolean;genres:string[];sources?:Record<string,string|null>;playbackProviders:{vidnest:boolean;emboser:boolean}};

