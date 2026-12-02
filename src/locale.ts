import {createContext,useContext} from 'react';
import type {Profile} from './types';

export const WebsiteLanguage=createContext<Profile['websiteLanguage']>('en');
const nl:Record<string,string>={
  'Password':'Wachtwoord','Unlock':'Ontgrendelen','Incorrect password.':'Onjuist wachtwoord.',
  'Unlocking requires HTTPS or localhost.':'Ontgrendelen vereist HTTPS of localhost.',
  'Home':'Start','Movies':'Films','TV Shows':'Series','New & Popular':'Nieuw en populair','Genres':'Genres',
  'My List':'Mijn lijst','Search':'Zoeken','Profile and settings':'Profiel en instellingen','Profile & Settings':'Profiel en instellingen',
  'Continue Watching':'Verder kijken','Currently Watching':'Aan het kijken','Watch Later':'Later kijken','Favorites':'Favorieten',
  'Finished Watching':'Uitgekeken','Watch History':'Kijkgeschiedenis','Liked Movies':'Leuke films','View all':'Alles bekijken',
  'Top Picks for You':'Aanraders voor jou','Popular Movies':'Populaire films','Popular TV Shows':'Populaire series',
  'Trending Now':'Nu populair','Top 10 Movies':'Top 10 films','Highest Rated on IMDb':'Hoogste scores op IMDb',
  'Recently Released':'Onlangs verschenen','Upcoming Movies':'Binnenkort','Dutch Movies':'Nederlandstalige films',
  'English Movies':'Engelstalige films','German Movies':'Duitstalige films','French Movies':'Franstalige films',
  'Spanish Movies':'Spaanstalige films','International Movies & TV':'Internationale films en series',
  'Japanese Anime':'Japanse anime','Korean Movies & TV':'Koreaanse films en series','Search & Discover':'Zoeken en ontdekken',
  'Surprise Me':'Verras me','Quick discovery':'Snel ontdekken','Clear filters':'Wis filters','Decade':'Decennium','Any decade':'Elk decennium','Search the catalog':'Doorzoek de catalogus','Resume playback':'Verder kijken',
  'Refresh player':'Speler vernieuwen','Close player':'Speler sluiten','Playback source':'Afspeelbron','Copy saved time':'Opgeslagen tijd kopiëren',
  'Progress saved':'Voortgang opgeslagen','Saved time copied.':'Opgeslagen tijd gekopieerd.','Could not copy the time.':'De tijd kon niet worden gekopieerd.',
  'Use the player’s controls for audio and subtitles.':'Gebruik de bediening van de speler voor audio en ondertiteling.',
  'Save the player’s time here, then seek to it manually when you return.':'Sla de afspeeltijd hier op en spoel zelf naar dat punt wanneer je terugkomt.',
  'Playback time':'Afspeeltijd','Total duration':'Totale speelduur',
  'Enter seconds or a timestamp such as 42:15. Playback time must be within the duration.':'Voer seconden of een tijd zoals 42:15 in. De afspeeltijd moet binnen de speelduur vallen.',
  'Saving changes…':'Wijzigingen opslaan…','All changes saved':'Alle wijzigingen opgeslagen','Could not save your profile.':'Je profiel kon niet worden opgeslagen.',
  'Search your library':'Zoek in je bibliotheek','No matching titles':'Geen overeenkomende titels','Local video':'Lokale video',
  'Enter a 32-character TMDB v3 API key.':'Voer een TMDB v3 API-sleutel van 32 tekens in.',
  'Undo':'Ongedaan maken','Dismiss':'Sluiten','Restored to Continue Watching':'Teruggezet in Verder kijken',
  'Recent activity':'Recente activiteit','Title A–Z':'Titel A–Z','Most watched':'Meeste voortgang','Pick from My List':'Kies uit Mijn lijst',
  'Version':'Versie','Remove':'Verwijderen','Remove from Continue Watching':'Verwijderen uit Verder kijken','Removed from Continue Watching':'Verwijderd uit Verder kijken',
  'Filters':'Filters','Original language':'Oorspronkelijke taal','Any language':'Alle talen','Genre':'Genre','Type':'Type',
  'Release year':'Jaar van uitgave','Runtime':'Speelduur','Sort by':'Sorteren op','Titles':'Titels','Browse Titles':'Titels bekijken',
  'Search movies, TV shows, actors, and more':'Zoek films, series, acteurs en meer','No titles found':'Geen titels gevonden',
  'This title has no verified TMDB ID for external playback.':'Deze titel heeft geen geverifieerde TMDB-ID voor externe spelers.',
  'Watch Now':'Nu kijken','Resume':'Doorgaan','More Info':'Meer informatie','Available on':'Beschikbaar op',
  'Official trailer':'Officiële trailer','Season':'Seizoen','Episode':'Aflevering','Overview':'Overzicht','Cast':'Rolverdeling',
  'Trailer':'Trailer','Next episode':'Volgende aflevering','Related':'Gerelateerd','Synopsis':'Samenvatting','Audio & Subtitles':'Audio en ondertitels',
  'Audio':'Audio','Subtitles':'Ondertitels','Off':'Uit','Language & Accessibility':'Taal en toegankelijkheid',
  'Website language':'Taal van de website','Metadata language':'Taal van de catalogus','Preferred audio language':'Gewenste audiotaal',
  'Preferred subtitle language':'Gewenste ondertiteltaal','Enable subtitles by default':'Ondertitels standaard inschakelen',
  'Remember track choices':'Onthoud audiotaal en ondertitels','Audio preference':'Audiovoorkeur','Original audio':'Originele audio','Dubbed audio':'Nasynchronisatie',
  'Viewing progress':'Kijkvoortgang','Episode progress':'Afleveringsvoortgang','Season progress':'Seizoensvoortgang','Show progress':'Serievoortgang',
  'Watched':'Bekeken','WATCH':'KIJKEN','DISCOVER':'ONTDEK','PREFERENCES':'VOORKEUREN','PERSONAL LIBRARY':'PERSOONLIJKE BIBLIOTHEEK',
  'All genres':'Alle genres','Movies and TV':'Films en series','Any year':'Elk jaar','Any rating':'Elke score','Any length':'Elke speelduur',
  'Alphabetical':'Alfabetisch','Popularity':'Populariteit','Newest releases':'Nieuwste titels','Relevance':'Relevantie','Shortest runtime':'Kortste speelduur',
  'Verified audio on this device':'Geverifieerde audio op dit apparaat','Verified subtitles on this device':'Geverifieerde ondertitels op dit apparaat',
  'Link local video':'Lokaal videobestand koppelen','Replace video':'Video vervangen','Add subtitles':'Ondertitels toevoegen',
  'Check connections':'Verbindingen controleren','Available':'Beschikbaar','Currently unavailable':'Momenteel niet beschikbaar','Ready to check':'Klaar om te controleren',
  'Add a TMDB API key in Profile & Settings to see more movies and TV shows.':'Voeg een TMDB API-sleutel toe in Profiel en instellingen om meer films en series te zien.',
  'Add a TMDB API key to see more movies and TV shows, plus more artwork and trailers.':'Voeg een TMDB API-sleutel toe om meer films en series, afbeeldingen en trailers te zien.',
  'Optional key not configured':'Optionele sleutel niet ingesteld','Optional TMDB API key':'Optionele TMDB API-sleutel',
  'Choose Photo':'Foto kiezen','Favorite genres':'Favoriete genres','Favorite actors':'Favoriete acteurs','Streaming region':'Streamingregio',
  'Preferred original languages':'Gewenste oorspronkelijke talen','Loading episodes…':'Afleveringen laden…',
  'Save position':'Positie opslaan','Position in seconds':'Positie in seconden','Duration in seconds':'Duur in seconden',
  'Automatic':'Automatisch','Subtitle size':'Grootte van ondertitels','Subtitle background':'Achtergrond van ondertitels','Small':'Klein','Medium':'Gemiddeld','Large':'Groot',
  'Transparent':'Transparant','Dark':'Donker','Solid':'Ondoorzichtig','Profile name':'Profielnaam','Save Settings':'Instellingen opslaan',
  'Export Profile':'Profiel exporteren','Import Profile':'Profiel importeren','Merge Profile':'Profiel samenvoegen','Replace Profile':'Profiel vervangen',
  'Profile transfer':'Profiel overzetten','Catalog Connections':'Catalogusverbindingen','Cancel':'Annuleren','Close':'Sluiten',
  'Start watching to pick up where you left off.':'Begin met kijken om hier verder te gaan.',
  'Save a title to Watch Later to find it here.':'Bewaar een titel om deze hier terug te vinden.'
};
export function useLocale(){
  const language=useContext(WebsiteLanguage);
  return (label:string)=>language==='nl'?(nl[label]||label):label;
}
export const languageOptions=[['en','English'],['nl','Nederlands'],['de','Deutsch'],['fr','Français'],['es','Español'],
  ['it','Italiano'],['pt','Português'],['pl','Polski'],['ja','日本語'],['ko','한국어'],['zh','中文'],['ar','العربية'],['hi','हिन्दी'],['ru','Русский']];
export function languageName(code:string,locale='en'){
  if(!code)return '';
  try{return new Intl.DisplayNames([locale],{type:'language'}).of(code)||code;}catch{return code;}
}
