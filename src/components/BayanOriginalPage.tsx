import {useEffect,useRef,useState} from 'react';
import type {PDFDocumentProxy,RenderTask} from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
export function BayanOriginalPage({url,page}:{url:string;page:number}){
 const [doc,setDoc]=useState<PDFDocumentProxy|null>(null),[width,setWidth]=useState(0),[status,setStatus]=useState('جاري فتح الأصل…');
 const host=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{let stale=false,task:ReturnType<typeof import('pdfjs-dist')['getDocument']>|undefined;setDoc(null);setStatus('جاري فتح الأصل…');(async()=>{const pdf=await import('pdfjs-dist/legacy/build/pdf.mjs');pdf.GlobalWorkerOptions.workerSrc=workerUrl;const r=await fetch(url);if(!r.ok)throw Error();const data=new Uint8Array(await r.arrayBuffer());if(stale)return;task=pdf.getDocument({data,disableFontFace:true});const d=await task.promise;if(!stale)setDoc(d);})().catch(()=>{if(!stale)setStatus('تعذر فتح الأصل');});return()=>{stale=true;void task?.destroy().catch(()=>{});};},[url]);
 useEffect(()=>{if(!host.current)return;const el=host.current;const update=()=>setWidth(el.clientWidth);update();const o=new ResizeObserver(update);o.observe(el);return()=>o.disconnect();},[]);
 useEffect(()=>{if(!doc||!width||!canvas.current)return;let stale=false,render:RenderTask|undefined;setStatus('جاري عرض الصفحة…');const target=canvas.current;(async()=>{const p=await doc.getPage(page);if(stale)return;const original=p.getViewport({scale:1});const viewport=p.getViewport({scale:width/original.width*Math.min(devicePixelRatio||1,2)});target.width=Math.ceil(viewport.width);target.height=Math.ceil(viewport.height);render=p.render({canvas:target,viewport});await render.promise;if(!stale)setStatus('');})().catch(()=>{if(!stale)setStatus('تعذر عرض الصفحة');});return()=>{stale=true;render?.cancel();};},[doc,width,page]);
 return <div ref={host} className="bayan-original">{status&&<p role="status">{status}</p>}<canvas ref={canvas} style={{width:'100%',display:status?'none':'block'}} aria-label={'صورة صفحة '+page+' من الأصل'}/></div>
}
