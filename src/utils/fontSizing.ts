import {fromArabicDigits} from './arabicText';
export const PRINT_MIN_PT=.5;
export const PRINT_MAX_PT=144;
export const DIGITAL_MIN_PX=1;
export const DIGITAL_MAX_PX=144;
export const MUSHAF_MIN_RATIO=.1;
export const MUSHAF_MAX_RATIO=6;
export function boundedFontSize(value:number,min:number,max:number,fallback:number){
 return Number.isFinite(value)?Math.min(max,Math.max(min,Math.round(value*100)/100)):fallback;
}
export function parseFontSize(value:string){
 const normalized=fromArabicDigits(value.trim()).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٫,]/g,'.');
 if(!/^\d+(?:\.\d+)?$|^\.\d+$/.test(normalized))return undefined;
 const num=Number(normalized);return Number.isFinite(num)&&num>0?num:undefined;
}
/** Logarithmic slider keeps the useful small-font region precise, and still
 * reaches the explicit supported bounds. The input field stays independent. */
export function fontSliderPosition(value:number,min:number,max:number){
 return 1000*Math.log(Math.max(min,Math.min(max,value))/min)/Math.log(max/min);
}
export function fontSliderValue(position:number,min:number,max:number){
 return boundedFontSize(min*Math.pow(max/min,Math.max(0,Math.min(1000,position))/1000),min,max,min);
}
