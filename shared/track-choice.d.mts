type Track={kind?:string;language:string};
export function preferredAudio(tracks:Track[],options:{remembered?:string;preferred:string;mode:string;originalLanguage?:string}):{index:number;fallback:'original'|'default'|null};
export function preferredSubtitle(tracks:Track[],language:string,enabled:boolean):{index:number;unavailable:boolean};
export function matchesTrack(code:string,language?:string):boolean;
