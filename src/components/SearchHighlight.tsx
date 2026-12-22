import {stripDiacriticsForSearch} from '../utils/arabicText';
/** Highlight without changing any character of the original displayed source. */
export function SearchHighlight({text,query}:{text:string;query:string}){
 const terms=stripDiacriticsForSearch(query).split(/\s+/).filter(Boolean);
 if(!terms.length)return <>{text}</>;
 return <>{text.split(/(\s+)/).map((part,i)=>terms.some(t=>stripDiacriticsForSearch(part).includes(t))?<mark className="qk-search-match" key={i}>{part}</mark>:part)}</>;
}
