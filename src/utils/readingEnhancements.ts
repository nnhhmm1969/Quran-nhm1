import type { NoteItem, TextLocationRef } from '../types';
export function noteCoversVerse(loc:TextLocationRef,surah:number,ayah:number):boolean{
  if(loc.range){const n=surah*1000+ayah;return n>=loc.surah*1000+(loc.ayah??1)&&n<=loc.range.endSurah*1000+loc.range.endAyah;}
  return loc.surah===surah&&(loc.scope==='surah'||loc.ayah===ayah);
}
export function noteHighlight(notes:NoteItem[]):'written'|'voice'|'both'|undefined{
  const written=notes.some(n=>n.kind==='note'||n.kind==='reminder');
  const voice=notes.some(n=>n.kind==='recording');
  return written&&voice?'both':written?'written':voice?'voice':undefined;
}
