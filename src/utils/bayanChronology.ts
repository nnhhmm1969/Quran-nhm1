import type {BayanEntry} from './bayanReader';
export function bayanDateKey(e:Pick<BayanEntry,'date'>):number|null{
 const m=e.date.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
 if(!m)return null;
 const day=+m[1],month=+m[2],year=+m[3],t=Date.UTC(year,month-1,day),d=new Date(t);
 return d.getUTCFullYear()===year&&d.getUTCMonth()===month-1&&d.getUTCDate()===day?t:null;
}
export function chronology(a:BayanEntry,b:BayanEntry,newest=false){
 const x=bayanDateKey(a),y=bayanDateKey(b);
 if(x===null||y===null)return x===y?(a.sourcePage??0)-(b.sourcePage??0):x===null?1:-1;
 return (newest?y-x:x-y)||(a.sourcePage??0)-(b.sourcePage??0)||a.id.localeCompare(b.id);
}
