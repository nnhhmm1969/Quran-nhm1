import { toArabicDigits } from '../utils/arabicText';
export function AyahMedallion({ayahNumber}:{ayahNumber:number}) {
  return <span className={'noon-ayah-medallion'+(ayahNumber>=100?' noon-ayah-medallion-wide':'')} aria-label={`الآية ${toArabicDigits(ayahNumber)}`}>
    <b>{toArabicDigits(ayahNumber)}</b>
  </span>;
}
