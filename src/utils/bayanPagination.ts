import {boundedFontSize} from './fontSizing';
/** Column geometry is measured only after a layout change, not a page turn.
 * CSS pixels are local to the reading surface (including its own zoom). */
export type BayanPageGeometry={width:number;pages:number};
export function measureBayanColumns(width:number,scrollWidth:number):BayanPageGeometry|null{
 if(!Number.isFinite(width)||width<=0||!Number.isFinite(scrollWidth))return null;
 return {width,pages:Math.max(1,Math.ceil((Math.max(width,scrollWidth)-1)/width))};
}
export function bayanPagePosition(geometry:BayanPageGeometry,page:number){
 const index=Math.max(0,Math.min(geometry.pages-1,Math.floor(Number.isFinite(page)?page:0)));
 return {index,left:-index*geometry.width};
}
export function bayanFittedPaperHeight(viewport:number,toolbar:number,pager:number,bottom:number){
 // 4px outer inset, 2 flex gaps, breathing space above the navigation bar.
 return Math.max(180,Math.floor(viewport-toolbar-pager-bottom-14));
}

/** The reader uses the same bounds for its slider, buttons and pinch gesture. */
export const BAYAN_MIN_SIZE=10;
export const BAYAN_MAX_SIZE=250;
export function clampBayanSize(size:number){return boundedFontSize(size,BAYAN_MIN_SIZE,BAYAN_MAX_SIZE,82);}
