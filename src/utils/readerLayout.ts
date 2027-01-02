import {boundedFontSize,DIGITAL_MIN_PX,DIGITAL_MAX_PX,MUSHAF_MIN_RATIO,MUSHAF_MAX_RATIO} from './fontSizing';
/** The reading surface uses measured chrome rather than a hard-coded device height. */
export function availableReadingHeight(viewportBottom:number,top:number,bottomChrome:number,controls:number,gaps=12){
 return Math.max(120,Math.floor(viewportBottom-Math.max(0,top)-Math.max(0,bottomChrome)-Math.max(0,controls)-gaps));
}
export function fittedLeafScale(width:number,height:number,leafWidth:number,leafHeight:number,pages:number){
 return Math.max(.05,Math.min(Math.max(1,width-10)/(leafWidth*Math.max(1,pages)),Math.max(1,height-12)/leafHeight));
}
/** Very small font sizes may not be readable. Keep manual zoom within the supported range. */
export function readingSizeBounds(printed:boolean,spread=false){
 const baseline=spread?10:16;
 return printed?{min:baseline*MUSHAF_MIN_RATIO,max:baseline*MUSHAF_MAX_RATIO}:{min:DIGITAL_MIN_PX,max:DIGITAL_MAX_PX};
}
export function boundedReadingSize(size:number,printed:boolean,spread=false){
 const {min,max}=readingSizeBounds(printed,spread);
 return boundedFontSize(size,min,max,printed?(spread?10:16):16);
}
export function mushafTextRatio(size:number,spread=false){return boundedReadingSize(size,true,spread)/(spread?10:16);}
