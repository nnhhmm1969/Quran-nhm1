import {searchCorpus} from './bayanCorpus';
self.onmessage=async(e:MessageEvent<{query:string;mode:'literal'|'partial'|'smart';limit:number}>)=>{
 try{const {query,mode,limit}=e.data;const items=await searchCorpus(query,mode,limit,(done,total)=>self.postMessage({type:'progress',done,total}));self.postMessage({type:'result',items});}
 catch(error){self.postMessage({type:'error',message:error instanceof Error?error.message:'تعذر البحث في البيان'});}
};
