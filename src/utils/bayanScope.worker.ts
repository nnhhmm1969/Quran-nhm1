import {searchSelectionStatements,type BayanScopeQuery} from './bayanScopeSearch';
self.onmessage=async(e:MessageEvent<BayanScopeQuery>)=>{
 try{
  const items=await searchSelectionStatements(e.data,(done,total)=>self.postMessage({type:'progress',done,total}));
  self.postMessage({type:'result',items});
 }catch(error){self.postMessage({type:'error',message:error instanceof Error?error.message:String(error)});}
};
