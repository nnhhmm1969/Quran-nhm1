import { toArabicDigits } from '../utils/arabicText';
export function AyahMedallion({ayahNumber}:{ayahNumber:number}) {
  return <span className="noon-ayah-medallion" aria-label={`الآية ${toArabicDigits(ayahNumber)}`}>
    <span aria-hidden="true">﴿</span><b>{toArabicDigits(ayahNumber)}</b><span aria-hidden="true">﴾</span>
  </span>;
}
