export type WordRange={anchor:number;end:number};
/** Only show the reachable continuation handle when all selected words are off-page. */
export function selectionPageEdges(range:WordRange,lo:number,hi:number){
 const left=Math.min(range.anchor,range.end),right=Math.max(range.anchor,range.end);
 const start=right<lo?null:Math.max(lo,Math.min(hi,left));
 const end=left>hi?null:Math.max(lo,Math.min(hi,right));
 return range.anchor<=range.end?{anchor:start,end}:{anchor:end,end:start};
}
