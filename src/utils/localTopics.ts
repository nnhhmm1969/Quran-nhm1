import {normalizeSearchText} from './smartTextSearch';
/** Transparent, finite topic vocabulary for offline retrieval. This is not a
 * theological interpretation model: results remain actual source quotations. */
const TOPICS=[
 ['الصبر','صابر','صابرين','اصبر','الصابرين','الصابرات','صبور','صبر'],
 ['الرحمة','رحيم','رحمن','يرحم','رحمته','رحم'],
 ['المغفرة','استغفار','استغفر','يغفر','غفور','غفار','مغفرة'],
 ['التوبة','تائب','تاب','يتوب','التواب','توبوا'],
 ['الرزق','ارزق','يرزق','رزق','الرزاق','رزقنا'],
 ['العدل','القسط','عدل','اقسطوا','ميزان'],
 ['الدعاء','ادعوا','دعاء','دعوة','يجيب','دعان'],
 ['الشكر','اشكروا','شاكر','شكر','شكور'],
 ['العلم','العلماء','يعلم','علم','العليم'],
 ['الهدى','هداية','يهدي','هدى','اهتدى'],
 ['الصلاة','صلوا','صلات','المصلين','اقيموا الصلاة'],
 ['السكينة','الطمأنينة','تطمئن','سكينة','اطمئنان'],
 ['الوالدين','الوالد','والديه','والدين','الوالدة'],
 ['الصدقة','الصدقات','صدقات','تصدقوا','متصدقين','الانفاق'],
 ['المؤمنين','الايمان','مؤمن','مؤمنون','امنوا'],
 ['الصدق','صادقين','صدق','صادق','الصادقين'],
] as const;
export function localTopicSuggestions(query:string):string[]{
 const phrase=' '+normalizeSearchText(query)+' ';
 const groups=TOPICS.filter(g=>g.some(t=>phrase.includes(' '+normalizeSearchText(t)+' ')));
 return [...new Set(groups.flatMap(g=>[...g]))].filter(w=>!phrase.includes(' '+normalizeSearchText(w)+' '));
}
export function localTopicTerms(query:string):string[]{return [...new Set(localTopicSuggestions(query).map(normalizeSearchText))];}
export function createLocalTopicMatcher(query:string){
 const terms=localTopicTerms(query);
 return {terms,match(text:string){
  if(!terms.length)return undefined;
  return matchNormalized(normalizeSearchText(text));
 },matchNormalized};
 function matchNormalized(n:string){
  if(!terms.length)return undefined;
  const spaced=' '+n+' ';
  const exact=terms.filter(t=>spaced.includes(' '+t+' '));
  // Normalize once per document, and consider only actual lexical occurrences.
  const words=exact.length?exact:terms.filter(t=>t.length>=3&&n.includes(t));
  if(!words.length)return;
  return {score:35+Math.min(words.length,9)*5,words,kind:'smart' as const,corrections:[] as string[]};
 }
}
